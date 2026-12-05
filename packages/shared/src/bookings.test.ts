import { describe, expect, it } from 'vitest';
import {
  availableActions,
  BookingAction,
  BookingParty,
  BookingStatus,
  BookingTransitionInput,
  DepositInput,
  nextStatus,
} from './bookings.js';

describe('nextStatus', () => {
  it('follows the lifecycle table', () => {
    expect(nextStatus('accept', 'REQUESTED', 'VENDOR')).toBe('ACCEPTED');
    expect(nextStatus('decline', 'REQUESTED', 'VENDOR')).toBe('DECLINED');
    expect(nextStatus('cancel', 'REQUESTED', 'CLIENT')).toBe('CANCELLED');
    expect(nextStatus('confirm', 'ACCEPTED', 'VENDOR')).toBe('CONFIRMED');
    expect(nextStatus('cancel', 'ACCEPTED', 'VENDOR')).toBe('CANCELLED');
    expect(nextStatus('complete', 'CONFIRMED', 'VENDOR')).toBe('COMPLETED');
    expect(nextStatus('cancel', 'CONFIRMED', 'CLIENT')).toBe('CANCELLED');
  });

  it('rejects the wrong side', () => {
    expect(nextStatus('accept', 'REQUESTED', 'CLIENT')).toBeNull();
    expect(nextStatus('confirm', 'ACCEPTED', 'CLIENT')).toBeNull();
    expect(nextStatus('cancel', 'REQUESTED', 'VENDOR')).toBeNull();
  });

  it('allows nothing out of a final status', () => {
    for (const from of ['DECLINED', 'EXPIRED', 'COMPLETED', 'CANCELLED'] as const) {
      for (const action of BookingAction.options) {
        for (const party of BookingParty.options) {
          expect(nextStatus(action, from, party)).toBeNull();
        }
      }
    }
  });

  it('never skips a step', () => {
    expect(nextStatus('confirm', 'REQUESTED', 'VENDOR')).toBeNull();
    expect(nextStatus('complete', 'ACCEPTED', 'VENDOR')).toBeNull();
    expect(nextStatus('accept', 'CONFIRMED', 'VENDOR')).toBeNull();
  });

  it('counts every allowed change', () => {
    let allowed = 0;
    for (const from of BookingStatus.options)
      for (const action of BookingAction.options)
        for (const party of BookingParty.options) if (nextStatus(action, from, party)) allowed += 1;
    // Cancel from ACCEPTED and CONFIRMED is open to both sides.
    expect(allowed).toBe(9);
  });
});

describe('availableActions', () => {
  it('lists what each side can do', () => {
    expect(availableActions('REQUESTED', 'VENDOR')).toEqual(['accept', 'decline']);
    expect(availableActions('REQUESTED', 'CLIENT')).toEqual(['cancel']);
    expect(availableActions('ACCEPTED', 'VENDOR')).toEqual(['cancel', 'confirm']);
    expect(availableActions('CANCELLED', 'CLIENT')).toEqual([]);
  });
});

describe('inputs', () => {
  it('reads a deposit amount sent as form text', () => {
    expect(DepositInput.parse({ amountCents: '700000', paidOn: '2026-12-01' })).toEqual({
      amountCents: 700000,
      paidOn: '2026-12-01',
    });
    expect(DepositInput.safeParse({ amountCents: '0', paidOn: '2026-12-01' }).success).toBe(false);
  });

  it('drops an empty note', () => {
    expect(BookingTransitionInput.parse({ from: 'REQUESTED', note: '  ' })).toEqual({
      from: 'REQUESTED',
    });
  });
});
