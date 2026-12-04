import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/utils/password.js';

describe('password hashing', () => {
  it('uses argon2id and never stores the plaintext', async () => {
    const hash = await hashPassword('correct horse battery staple');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toContain('correct horse');
  });

  it('salts: hashing the same password twice gives different hashes', async () => {
    expect(await hashPassword('same-password')).not.toBe(await hashPassword('same-password'));
  });

  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('hunter2hunter2');
    expect(await verifyPassword(hash, 'hunter2hunter2')).toBe(true);
    expect(await verifyPassword(hash, 'hunter3hunter3')).toBe(false);
  });
});
