import { z } from 'zod';

const calendarDate = z.iso.date();

// Historical Pipedrive rows use 0000-00-00 for an unset deadline. Normalize
// this optional field on both import and read, including older snapshots.
export function expectedCloseDate(value: string) {
  return calendarDate.safeParse(value).success ? value : '';
}
