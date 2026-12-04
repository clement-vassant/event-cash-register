/**
 * Tests never reset the database: each test creates its own data with a unique name,
 * so tests can run in any order, against a stack that already holds data.
 */
export function uniqueName(base: string): string {
  return `${base} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** ISO calendar day, `days` from today (negative: in the past), as the API takes an event date. */
export function isoDateInDays(days: number): string {
  const day = new Date();
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}
