import type { ListedSaleView } from '../api/organizerApi'
import { formatDay } from '../format/dates'

export type SalesOfADay = { day: string; sales: ListedSaleView[] }

// Puts the sales that follow each other on the same day of the device under that day, in the order received:
// a sale paid after midnight opens a new day without moving any sale.
export function salesByDay(sales: ListedSaleView[]): SalesOfADay[] {
  return sales.reduce<SalesOfADay[]>((days, sale) => {
    const day = formatDay(new Date(sale.paidAt))
    const last = days.at(-1)
    if (last?.day === day) {
      last.sales.push(sale)
      return days
    }
    return [...days, { day, sales: [sale] }]
  }, [])
}
