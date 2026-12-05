import { BOOKING_STATUS_LABELS, type BookingStatus } from '@pbm/shared';
import { StatusPill, type StatusTone } from '@pbm/ui';

const tones: Record<BookingStatus, StatusTone> = {
  REQUESTED: 'waiting',
  ACCEPTED: 'waiting',
  CONFIRMED: 'done',
  COMPLETED: 'done',
  DECLINED: 'stopped',
  EXPIRED: 'stopped',
  CANCELLED: 'stopped',
};

export function BookingStatusPill({ status }: { status: BookingStatus }) {
  return <StatusPill tone={tones[status]}>{BOOKING_STATUS_LABELS[status]}</StatusPill>;
}
