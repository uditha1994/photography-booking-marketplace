import { describe, expect, it } from 'vitest';
import { RegisterVendorInput } from './auth.js';
import { ApplicationDecision } from './vendors.js';

describe('ApplicationDecision', () => {
  it('needs a reason to reject and none to approve', () => {
    expect(ApplicationDecision.safeParse({ decision: 'APPROVED' }).success).toBe(true);
    expect(ApplicationDecision.safeParse({ decision: 'REJECTED' }).success).toBe(false);
    expect(ApplicationDecision.safeParse({ decision: 'REJECTED', reason: '   ' }).success).toBe(
      false,
    );
  });
});

describe('RegisterVendorInput', () => {
  const input = { name: 'Test', email: 'a@example.test', password: 'long enough password' };

  it.each(['0771234567', '+94771234567', '077 123-4567'])('accepts the phone %s', (phone) => {
    expect(RegisterVendorInput.safeParse({ ...input, phone }).success).toBe(true);
  });

  it.each(['12345', '+1 555 123 4567'])('rejects the phone %s', (phone) => {
    expect(RegisterVendorInput.safeParse({ ...input, phone }).success).toBe(false);
  });
});
