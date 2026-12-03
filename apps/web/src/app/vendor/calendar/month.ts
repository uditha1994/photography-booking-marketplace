import { addDays } from '@pbm/shared';

/** YYYY-MM of a YYYY-MM-DD date. */
export const monthOf = (date: string) => date.slice(0, 7);

export function addMonths(month: string, count: number): string {
  const [year = 0, index = 1] = month.split('-').map(Number);
  const value = new Date(Date.UTC(year, index - 1 + count, 1));
  return value.toISOString().slice(0, 7);
}

/** Every day of the month, with the weekday it falls on, Monday first (0). */
export function daysOfMonth(month: string): { date: string; weekday: number }[] {
  const first = `${month}-01`;
  const next = `${addMonths(month, 1)}-01`;
  const days = [];
  for (let date = first; date < next; date = addDays(date, 1)) {
    days.push({ date, weekday: (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7 });
  }
  return days;
}

export function lastDayOfMonth(month: string): string {
  return addDays(`${addMonths(month, 1)}-01`, -1);
}

export function monthName(month: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));
}

export function dayName(date: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}
