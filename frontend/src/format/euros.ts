// Presentation only: turns what the organizer typed in euros ("150,50") into the cents the API expects.
// Returns null when the text is not an amount; business rules (such as refusing a negative cash float) stay in the API.
// At most 9 digits of euros: beyond that a typing slip, not a cash float, and cents would lose precision.
const AMOUNT = /^(-?)(\d{1,9})(?:[.,](\d{1,2}))?$/

export function parseEurosToCents(text: string): number | null {
  const compact = text
    .trim()
    .replace(/\s*€$/, '')
    .replace(/[\s\u00a0\u202f]/g, '')
  const match = AMOUNT.exec(compact)
  if (match === null) return null
  const [, sign, euros, decimals = ''] = match
  // Built from the digits rather than with parseFloat, so that 19,99 stays exactly 1999 cents.
  const cents = Number(euros) * 100 + Number(decimals.padEnd(2, '0'))
  return sign === '-' ? -cents : cents
}

const euroFormat = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

export function formatCents(cents: number): string {
  return euroFormat.format(cents / 100)
}

// The amount as the organizer would type it back ("2,50"), to fill in the price field of a revision.
export function formatCentsForInput(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const absolute = Math.abs(cents)
  return `${sign}${Math.trunc(absolute / 100)},${String(absolute % 100).padStart(2, '0')}`
}
