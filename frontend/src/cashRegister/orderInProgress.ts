import type { Order } from '../api/volunteerApi'

// Kept on the phone until the volunteer clears it, so that a reload or a closed tab loses no order.
const orderKey = (eventId: string) => `volunteerOrder:${eventId}`

export const EMPTY_ORDER: Order = { quantities: {}, cups: 0 }

export function keepOrder(eventId: string, order: Order) {
  localStorage.setItem(orderKey(eventId), JSON.stringify(order))
}

// Written before the payment is sent: the tab may close during the call, and paying the same order again
// must send the same id for the back to record one sale only.
export function keepSale(eventId: string, order: Order, saleId: string) {
  localStorage.setItem(orderKey(eventId), JSON.stringify({ ...order, sale: { id: saleId } }))
}

export function keptSaleId(eventId: string): string | undefined {
  try {
    const { sale } = JSON.parse(localStorage.getItem(orderKey(eventId)) ?? '{}') as { sale?: { id?: unknown } }
    if (typeof sale?.id === 'string' && sale.id !== '') return sale.id
  } catch {
    // An unreadable entry holds no sale.
  }
  return undefined
}

export function forgetOrder(eventId: string) {
  localStorage.removeItem(orderKey(eventId))
}

export function keptOrder(eventId: string): Order {
  const stored = localStorage.getItem(orderKey(eventId))
  if (stored === null) return EMPTY_ORDER
  try {
    const { quantities, cups } = JSON.parse(stored) as { quantities?: unknown; cups?: unknown }
    if (
      typeof quantities === 'object' &&
      quantities !== null &&
      !Array.isArray(quantities) &&
      Object.values(quantities).every((quantity) => typeof quantity === 'number') &&
      typeof cups === 'number'
    ) {
      return { quantities: quantities as Record<string, number>, cups }
    }
  } catch {
    // An unreadable entry is the empty order.
  }
  return EMPTY_ORDER
}
