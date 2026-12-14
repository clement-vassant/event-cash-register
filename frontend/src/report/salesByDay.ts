import type { ListedSaleView } from '../api/organizerApi'
import { formatDay, formatHour } from '../format/dates'

export type SalesOfAnHour = { hour: string; sales: ListedSaleView[] }
export type SalesOfADay = { day: string; hours: SalesOfAnHour[] }

// Puts the sales that follow each other on the same day of the device under that day, then under their hour, in the
// order received: a sale paid after midnight opens a new day, and one paid in another hour a new hour, without moving
// any sale.
export function salesByDay(sales: ListedSaleView[]): SalesOfADay[] {
  return inRuns(sales, (sale) => formatDay(new Date(sale.paidAt))).map(({ key, items }) => ({
    day: key,
    hours: inRuns(items, (sale) => formatHour(new Date(sale.paidAt))).map((run) => ({ hour: run.key, sales: run.items })),
  }))
}

function inRuns<T>(items: T[], keyOf: (item: T) => string): { key: string; items: T[] }[] {
  return items.reduce<{ key: string; items: T[] }[]>((runs, item) => {
    const key = keyOf(item)
    const last = runs.at(-1)
    if (last?.key === key) {
      last.items.push(item)
      return runs
    }
    return [...runs, { key, items: [item] }]
  }, [])
}
