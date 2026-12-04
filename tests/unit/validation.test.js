import { describe, it, expect, vi } from 'vitest';
import { registerSchema, loginSchema } from '../../src/modules/auth/auth.validation.js';
import { validate } from '../../src/middleware/validate.js';

describe('registerSchema', () => {
  const ok = { username: 'valid_user1', password: 'longenough' };

  it('accepts a valid body and an optional display name', () => {
    expect(registerSchema.safeParse(ok).success).toBe(true);
    expect(registerSchema.safeParse({ ...ok, displayName: 'Ada' }).success).toBe(true);
  });

  it.each([
    ['too-short username', { ...ok, username: 'ab' }],
    ['too-long username', { ...ok, username: 'a'.repeat(21) }],
    ['username with spaces', { ...ok, username: 'bad name' }],
    ['username with symbols', { ...ok, username: 'bad-name!' }],
    ['short password', { ...ok, password: 'short' }],
    ['empty display name', { ...ok, displayName: '' }],
    ['missing password', { username: 'valid_user1' }],
  ])('rejects %s', (_label, body) => {
    expect(registerSchema.safeParse(body).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('requires username and password', () => {
    expect(loginSchema.safeParse({ username: 'a', password: 'b' }).success).toBe(true);
    expect(loginSchema.safeParse({ username: 'a' }).success).toBe(false);
  });
});

describe('validate middleware', () => {
  it('passes parsed data on and strips unknown fields', () => {
    const req = { body: { username: 'valid_user1', password: 'longenough', isAdmin: true } };
    const next = vi.fn();
    validate(registerSchema)(req, {}, next);
    expect(next).toHaveBeenCalledWith();
    expect(req.body).not.toHaveProperty('isAdmin');
  });

  it('forwards a 400 VALIDATION_ERROR AppError for bad input', () => {
    const next = vi.fn();
    validate(registerSchema)({ body: { username: 'x', password: 'longenough' } }, {}, next);
    const err = next.mock.calls[0][0];
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.statusCode).toBe(400);
  });
});
