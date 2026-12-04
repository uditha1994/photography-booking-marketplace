import { z } from 'zod';
import { UserRole } from './enums.js';

const Email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));

export const PASSWORD_MIN_LENGTH = 10;

export const RegisterVendorInput = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100),
  email: Email,
  phone: z
    .string()
    .trim()
    .transform((value) => value.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^(?:\+94|0)\d{9}$/, 'Enter a Sri Lankan phone number')),
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
    .max(200),
});
export type RegisterVendorInput = z.infer<typeof RegisterVendorInput>;

/** A client signs up with the same details. The phone number is shown to their
    photographer once a booking is confirmed. */
export const RegisterClientInput = RegisterVendorInput;
export type RegisterClientInput = RegisterVendorInput;

export const LoginInput = z.object({
  email: Email,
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
