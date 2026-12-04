import { describe, it, expect } from 'vitest';
import { parseDuration, hashToken, generateRawToken } from '../../src/utils/token.js';

describe('parseDuration', () => {
  it.each([
    ['45s', 45_000],
    ['15m', 900_000],
    ['2h', 7_200_000],
    ['30d', 2_592_000_000],
  ])('parses %s', (input, ms) => {
    expect(parseDuration(input)).toBe(ms);
  });

  it.each(['', '15', 'm15', '1.5h', '10w', '-5m', ' 5m'])('rejects %j', (input) => {
    expect(() => parseDuration(input)).toThrow(/Invalid duration/);
  });
});

describe('refresh token helpers', () => {
  it('generates unique, high-entropy raw tokens', () => {
    const a = generateRawToken();
    const b = generateRawToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[0-9a-f]{80}$/); // 40 random bytes, hex
  });

  it('hashes deterministically to sha256 hex, never returning the raw token', () => {
    const raw = generateRawToken();
    expect(hashToken(raw)).toBe(hashToken(raw));
    expect(hashToken(raw)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(raw)).not.toBe(raw);
  });
});
