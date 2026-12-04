import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import mongoose from 'mongoose';
import { startTestDb, clearTestDb, stopTestDb } from '../helpers/db.js';

// Real-time layer is not under test here — capture emits instead of needing a socket server.
const emit = vi.fn();
vi.mock('../../src/sockets/ioInstance.js', () => ({
  getIO: () => ({ to: () => ({ emit }) }),
  setIO: () => {},
}));
// Don't hit Cloudinary; keep every other export real.
vi.mock('../../src/utils/cloudinary.js', async (importOriginal) => ({
  ...(await importOriginal()),
  deleteAssets: vi.fn().mockResolvedValue(undefined),
}));

const { User } = await import('../../src/modules/users/user.model.js');
const { Chat } = await import('../../src/modules/chats/chat.model.js');
const { ChatMember } = await import('../../src/modules/chats/chatMember.model.js');
const { Message } = await import('../../src/modules/messages/message.model.js');
const { IncognitoSession } = await import('../../src/modules/incognito/incognitoSession.model.js');
const { deleteAssets } = await import('../../src/utils/cloudinary.js');
const incognito = await import('../../src/modules/incognito/incognito.service.js');
const { addConnection, removeConnection } = await import('../../src/sockets/presence.js');

let alice, bob, chat;

async function makeUser(name) {
  return User.create({ username: name, usernameLower: name, passwordHash: 'x', displayName: name });
}

beforeAll(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await startTestDb();
});
afterAll(stopTestDb);

beforeEach(async () => {
  await clearTestDb();
  emit.mockClear();
  deleteAssets.mockClear();
  alice = await makeUser('alice');
  bob = await makeUser('bob');
  chat = await Chat.create({ type: 'direct', directPairKey: `${alice._id}_${bob._id}` });
  await ChatMember.create([
    { chatId: chat._id, userId: alice._id },
    { chatId: chat._id, userId: bob._id },
  ]);
});

describe('starting a session', () => {
  it('is idempotent — a double start returns the same session', async () => {
    const a = await incognito.startSession(alice.id, chat.id);
    const b = await incognito.startSession(bob.id, chat.id);
    expect(b.id).toBe(a.id);
    expect(await IncognitoSession.countDocuments({ chatId: chat._id })).toBe(1);
  });

  it('refuses non-members', async () => {
    const mallory = await makeUser('mallory');
    await expect(incognito.startSession(mallory.id, chat.id)).rejects.toMatchObject({
      code: 'CHAT_NOT_MEMBER',
    });
  });

  it('enforces one ACTIVE session per chat at the database level', async () => {
    await IncognitoSession.create({ chatId: chat._id, startedBy: alice._id });
    await expect(
      IncognitoSession.create({ chatId: chat._id, startedBy: bob._id })
    ).rejects.toMatchObject({ code: 11000 });
  });
});

describe('ending a session', () => {
  it('hard-deletes ONLY the session’s messages and clears the chat pointer', async () => {
    const before = await Message.create({ chatId: chat._id, senderId: alice._id, content: { text: 'before' } });
    const session = await incognito.startSession(alice.id, chat.id);
    await Message.create([
      { chatId: chat._id, senderId: alice._id, content: { text: 'secret 1' }, incognitoSessionId: session._id },
      { chatId: chat._id, senderId: bob._id, content: { text: 'secret 2' }, incognitoSessionId: session._id },
    ]);

    await incognito.endSession(bob.id, chat.id);

    const remaining = await Message.find({ chatId: chat._id });
    expect(remaining.map((m) => m.id)).toEqual([before.id]); // real deletion, not a status flip
    expect((await IncognitoSession.findById(session._id)).status).toBe('ended');
    expect((await Chat.findById(chat._id)).activeIncognitoSessionId).toBeNull();
    expect(emit).toHaveBeenCalledWith('incognito:ended', expect.objectContaining({ sessionId: session._id }));
  });

  it('purges Cloudinary media for the deleted messages', async () => {
    const session = await incognito.startSession(alice.id, chat.id);
    await Message.create({
      chatId: chat._id,
      senderId: alice._id,
      type: 'image',
      content: { imageUrl: 'https://res.cloudinary.com/d/image/upload/v1/m/p1.jpg', imagePublicId: 'm/p1' },
      incognitoSessionId: session._id,
    });

    await incognito.endSession(alice.id, chat.id);
    expect(deleteAssets).toHaveBeenCalledWith(['m/p1'], 'image');
  });

  it('is safe to finalize twice (sweep job and explicit end can race)', async () => {
    const session = await incognito.startSession(alice.id, chat.id);
    await incognito.finalizeSessionEnd(session.id);
    await expect(incognito.finalizeSessionEnd(session.id)).resolves.toBeUndefined();
  });
});

describe('presence-driven grace period', () => {
  const online = (u) => addConnection(u.id, `sock-${u.id}`);
  const offline = (u) => removeConnection(u.id, `sock-${u.id}`);

  it('starts when fewer than 2 members are online and cancels when they return', async () => {
    const session = await incognito.startSession(alice.id, chat.id);
    online(alice); // only one of two members online

    await incognito.reevaluateIncognitoPresence(chat.id);
    expect((await IncognitoSession.findById(session._id)).gracePeriodExpiresAt).toBeInstanceOf(Date);
    expect(emit).toHaveBeenCalledWith('incognito:grace_period_started', expect.anything());

    online(bob);
    await incognito.reevaluateIncognitoPresence(chat.id);
    expect((await IncognitoSession.findById(session._id)).gracePeriodExpiresAt).toBeNull();
    expect(emit).toHaveBeenCalledWith('incognito:grace_period_cancelled', expect.anything());

    offline(alice);
    offline(bob);
  });
});
