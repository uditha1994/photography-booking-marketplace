/** How many requests one subject may make in a window. */
export interface Limit {
  /** Part of the stored key, such as sign-in:account. */
  name: string;
  max: number;
  windowSeconds: number;
}

/** Who a limit counts: the caller's address, the signed-in user, or the email in the body. */
export type Subject = 'ip' | 'user' | 'email';

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Every limit in one place. They stop guessing and flooding, and sit well above what
 * one honest person does: nobody sends 60 photos in an hour by hand.
 */
export const LIMITS = {
  /** Password guessing against one account, from anywhere. */
  signInAccount: { name: 'sign-in:account', max: 10, windowSeconds: 15 * MINUTE },
  /** Password guessing across accounts from one address. */
  signInAddress: { name: 'sign-in:ip', max: 50, windowSeconds: 15 * MINUTE },
  signUpAddress: { name: 'sign-up:ip', max: 10, windowSeconds: HOUR },
  upload: { name: 'upload:user', max: 60, windowSeconds: HOUR },
  message: { name: 'message:user', max: 60, windowSeconds: 10 * MINUTE },
  bookingRequest: { name: 'booking-request:user', max: 20, windowSeconds: DAY },
  report: { name: 'report:user', max: 10, windowSeconds: DAY },
} as const satisfies Record<string, Limit>;
