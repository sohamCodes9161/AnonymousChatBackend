import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { startTestDb, clearTestDb, stopTestDb } from '../helpers/db.js';

const emit = vi.fn();
vi.mock('../../src/sockets/ioInstance.js', () => ({
  getIO: () => ({ to: () => ({ emit }) }),
  setIO: () => {},
}));

const { User } = await import('../../src/modules/users/user.model.js');
const { Chat } = await import('../../src/modules/chats/chat.model.js');
const { ChatMember } = await import('../../src/modules/chats/chatMember.model.js');
const { Message } = await import('../../src/modules/messages/message.model.js');
const { IncognitoSession } = await import('../../src/modules/incognito/incognitoSession.model.js');
const messages = await import('../../src/modules/messages/messages.service.js');

let alice, bob, outsider, chat;
const makeUser = (name) =>
  User.create({ username: name, usernameLower: name, passwordHash: 'x', displayName: name });

beforeAll(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await startTestDb();
});
afterAll(stopTestDb);

beforeEach(async () => {
  await clearTestDb();
  emit.mockClear();
  [alice, bob, outsider] = await Promise.all([makeUser('alice'), makeUser('bob'), makeUser('eve')]);
  chat = await Chat.create({ type: 'direct', directPairKey: `${alice._id}_${bob._id}` });
  await ChatMember.create([
    { chatId: chat._id, userId: alice._id },
    { chatId: chat._id, userId: bob._id },
  ]);
});

describe('sendMessage', () => {
  it('stores the message, updates the chat preview and broadcasts to the chat room', async () => {
    const msg = await messages.sendMessage(alice.id, chat.id, { content: { text: 'hello bob' } });

    expect(msg.content.text).toBe('hello bob');
    const updated = await Chat.findById(chat._id);
    expect(updated.lastMessagePreview).toBe('hello bob');
    expect(updated.lastMessageId.toString()).toBe(msg.id);
    expect(emit).toHaveBeenCalledWith('message:new', expect.objectContaining({ id: msg._id }));
  });

  it('is idempotent for a retried clientMessageId (no duplicate row)', async () => {
    const send = () =>
      messages.sendMessage(alice.id, chat.id, { content: { text: 'hi' }, clientMessageId: 'abc-123' });
    const first = await send();
    const retry = await send();

    expect(retry.id).toBe(first.id);
    expect(await Message.countDocuments({ chatId: chat._id })).toBe(1);
  });

  it('allows the same clientMessageId from different senders', async () => {
    await messages.sendMessage(alice.id, chat.id, { content: { text: 'a' }, clientMessageId: 'same' });
    await messages.sendMessage(bob.id, chat.id, { content: { text: 'b' }, clientMessageId: 'same' });
    expect(await Message.countDocuments({ chatId: chat._id })).toBe(2);
  });

  it('rejects someone who is not a member of the chat', async () => {
    await expect(
      messages.sendMessage(outsider.id, chat.id, { content: { text: 'let me in' } })
    ).rejects.toMatchObject({ code: 'CHAT_NOT_MEMBER', statusCode: 403 });
    expect(await Message.countDocuments()).toBe(0);
  });

  it('rejects a member who has left', async () => {
    await ChatMember.updateOne({ chatId: chat._id, userId: bob._id }, { leftAt: new Date() });
    await expect(
      messages.sendMessage(bob.id, chat.id, { content: { text: 'still here?' } })
    ).rejects.toMatchObject({ code: 'CHAT_NOT_MEMBER' });
  });

  it('tags messages with the active incognito session', async () => {
    const session = await IncognitoSession.create({ chatId: chat._id, startedBy: alice._id });
    await Chat.updateOne({ _id: chat._id }, { activeIncognitoSessionId: session._id });

    const msg = await messages.sendMessage(alice.id, chat.id, { content: { text: 'off the record' } });
    expect(msg.incognitoSessionId.toString()).toBe(session.id);
  });

  it('refuses unsupported message types sent through the text path', async () => {
    await expect(
      messages.sendMessage(alice.id, chat.id, { type: 'exe', content: { text: 'x' } })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
