const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Colombo',
});

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

/** A YYYY-MM-DD day, such as an event date. */
export function formatDate(day: string): string {
  return date.format(new Date(`${day}T00:00:00Z`));
}

/** Basis points as a percentage, or a dash when there was nothing to count. */
export function formatRate(rateBps: number | null): string {
  return rateBps === null ? 'None yet' : `${(rateBps / 100).toFixed(rateBps % 100 === 0 ? 0 : 1)}%`;
}
