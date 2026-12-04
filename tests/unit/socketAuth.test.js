import { describe, it, expect, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import { socketAuthMiddleware } from '../../src/sockets/authMiddleware.js';
import { signAccessToken } from '../../src/utils/jwt.js';

const run = (auth) => {
  const socket = { handshake: { auth } };
  const next = vi.fn();
  socketAuthMiddleware(socket, next);
  return { socket, next };
};

describe('socket handshake auth', () => {
  it('accepts a valid access token and attaches the user id', () => {
    const { socket, next } = run({ token: signAccessToken('user-42') });
    expect(next).toHaveBeenCalledWith(); // no error
    expect(socket.userId).toBe('user-42');
  });

  it('rejects a missing token', () => {
    const { next } = run({});
    expect(next.mock.calls[0][0]).toBeInstanceOf(Error);
  });

  it('rejects a token signed with the wrong secret', () => {
    const { socket, next } = run({ token: jwt.sign({ sub: 'x' }, 'wrong') });
    expect(next.mock.calls[0][0]).toBeInstanceOf(Error);
    expect(socket.userId).toBeUndefined();
  });
});
