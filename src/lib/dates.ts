/** Same day next month (clamped: 31 Jan → 28/29 Feb). Quotes are valid for
 *  one calendar month from issue unless a date is entered. */
export function oneMonthAfter(date: Date): Date {
  const d = new Date(date)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + 1)
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, lastDay))
  return d
}

/** yyyy-mm-dd in local time, for <input type="date">. */
export function isoDay(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}
