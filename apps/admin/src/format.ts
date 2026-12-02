const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Colombo',
});

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}
