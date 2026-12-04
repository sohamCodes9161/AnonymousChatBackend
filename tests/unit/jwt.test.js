import { describe, it, expect, vi, afterEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { signAccessToken, verifyAccessToken } from '../../src/utils/jwt.js';

afterEach(() => vi.useRealTimers());

describe('access tokens', () => {
  it('round-trips the user id as the subject', () => {
    const token = signAccessToken('64b000000000000000000001');
    expect(verifyAccessToken(token).sub).toBe('64b000000000000000000001');
  });

  it('rejects a token signed with a different secret', () => {
    const forged = jwt.sign({ sub: 'attacker' }, 'some-other-secret');
    expect(() => verifyAccessToken(forged)).toThrow();
  });

  it('rejects a tampered payload', () => {
    const [header, , signature] = signAccessToken('user-1').split('.');
    const payload = Buffer.from(JSON.stringify({ sub: 'user-2' })).toString('base64url');
    expect(() => verifyAccessToken(`${header}.${payload}.${signature}`)).toThrow();
  });

  it('rejects an expired token (default expiry is 15 minutes)', () => {
    vi.useFakeTimers();
    const token = signAccessToken('user-1');
    vi.advanceTimersByTime(16 * 60 * 1000);
    expect(() => verifyAccessToken(token)).toThrow(/expired/i);
  });
});
