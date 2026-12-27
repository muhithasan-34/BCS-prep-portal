// All schedules run on Bangladesh time (UTC+6, no daylight saving).
const OFFSET = 6 * 3600e3, DAY = 864e5;
export const dateKey = (t = Date.now()) => new Date(+t + OFFSET).toISOString().slice(0, 10);
export const dayNumber = (key) => Math.floor(Date.parse(`${key}T00:00:00Z`) / DAY);
export const keyFromDay = (n) => new Date(n * DAY).toISOString().slice(0, 10);
export const addDays = (key, n) => keyFromDay(dayNumber(key) + n);
export const isFriday = (key) => new Date(`${key}T00:00:00Z`).getUTCDay() === 5;
export const endOfDay = (key) => new Date((dayNumber(key) + 1) * DAY - OFFSET);

export function streak(days, today = dateKey()) {
  const set = new Set(days);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) { n += 1; d = addDays(d, -1); }
  return n;
}
