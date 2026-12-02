import { expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

it('accepts the right password and rejects others', async () => {
  const stored = await hashPassword('a long enough secret');
  expect(await verifyPassword('a long enough secret', stored)).toBe(true);
  expect(await verifyPassword('a long enough secreT', stored)).toBe(false);
  expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
});

it('salts each hash', async () => {
  expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
});
