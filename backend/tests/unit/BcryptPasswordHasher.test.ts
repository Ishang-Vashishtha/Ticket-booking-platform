import { BcryptPasswordHasher } from '../../src/services/impl/BcryptPasswordHasher';

describe('BcryptPasswordHasher', () => {
  const hasher = new BcryptPasswordHasher(4);

  it('hashes a plaintext password into a distinct bcrypt hash', async () => {
    const plain = 'SecurePass123';
    const hash = await hasher.hash(plain);

    expect(hash).not.toBe(plain);
    expect(hash).toMatch(/^\$2[aby]\$/);
  });

  it('produces different salted hashes for the same plaintext password', async () => {
    const plain = 'SecurePass123';
    const hash1 = await hasher.hash(plain);
    const hash2 = await hasher.hash(plain);

    expect(hash1).not.toBe(hash2);
  });

  it('returns true when comparing matching plaintext and hash', async () => {
    const plain = 'SecurePass123';
    const hash = await hasher.hash(plain);

    await expect(hasher.compare(plain, hash)).resolves.toBe(true);
  });

  it('returns false when comparing non-matching plaintext and hash', async () => {
    const hash = await hasher.hash('SecurePass123');

    await expect(hasher.compare('WrongPass123', hash)).resolves.toBe(false);
  });
});
