import { expect, it } from 'vitest';
import { LoginInput } from './auth.js';

it('normalises the email before validating it', () => {
  expect(LoginInput.parse({ email: '  Client@Example.COM ', password: 'x' }).email).toBe(
    'client@example.com',
  );
  expect(LoginInput.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(false);
});
