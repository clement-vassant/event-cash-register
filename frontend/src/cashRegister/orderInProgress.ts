import type { Order } from '../api/volunteerApi'

// Kept on the phone until the volunteer clears it, so that a reload or a closed tab loses no order.
const orderKey = (eventId: string) => `volunteerOrder:${eventId}`

export const EMPTY_ORDER: Order = { quantities: {}, cups: 0 }

export function keepOrder(eventId: string, order: Order) {
  localStorage.setItem(orderKey(eventId), JSON.stringify(order))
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
