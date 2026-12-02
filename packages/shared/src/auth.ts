import { z } from 'zod';
import { UserRole } from './enums.js';

export const LoginInput = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Enter your password').max(200),
});
export type LoginInput = z.infer<typeof LoginInput>;

export const SessionUser = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  role: UserRole,
});
export type SessionUser = z.infer<typeof SessionUser>;

export const LoginResponse = z.object({
  accessToken: z.string(),
  expiresAt: z.iso.datetime(),
  user: SessionUser,
});
export type LoginResponse = z.infer<typeof LoginResponse>;
