// Kept on the phone until the cup return is recorded, so that a reload or a closed tab loses no returned cup.
const returnedCupsKey = (eventId: string) => `volunteerReturnedCups:${eventId}`

// Without its id: the next refund draws a new one, even when the count comes back to the same number.
export function keepReturnedCups(eventId: string, cups: number) {
  if (cups === 0) forgetReturnedCups(eventId)
  else localStorage.setItem(returnedCupsKey(eventId), JSON.stringify({ cups }))
}

// Written before the cup return is sent: the tab may close during the call, and refunding the same cups again
// must send the same id for the back to record one cup return only.
export function keepCupReturn(eventId: string, cups: number, cupReturnId: string) {
  localStorage.setItem(returnedCupsKey(eventId), JSON.stringify({ cups, cupReturn: { id: cupReturnId } }))
}

export function keptCupReturnId(eventId: string): string | undefined {
  const { cupReturn } = keptEntry(eventId) as { cupReturn?: { id?: unknown } }
  if (typeof cupReturn?.id === 'string' && cupReturn.id !== '') return cupReturn.id
  return undefined
}

export function keptReturnedCups(eventId: string): number {
  const { cups } = keptEntry(eventId) as { cups?: unknown }
  return typeof cups === 'number' && Number.isInteger(cups) && cups > 0 ? cups : 0
}

export function forgetReturnedCups(eventId: string) {
  localStorage.removeItem(returnedCupsKey(eventId))
}

function keptEntry(eventId: string): object {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(returnedCupsKey(eventId)) ?? '{}')
    if (typeof kept === 'object' && kept !== null) return kept
  } catch {
    // An unreadable entry holds no returned cup.
  }
  return {}
}
