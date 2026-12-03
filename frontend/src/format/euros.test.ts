import { formatCentsForInput, parseEurosToCents } from './euros'

describe('parseEurosToCents', () => {
  it('converts whole euros to cents', () => {
    expect(parseEurosToCents('150')).toBe(15000)
  })

  it('reads a comma as the decimal separator', () => {
    expect(parseEurosToCents('150,50')).toBe(15050)
  })

  it('reads a dot as the decimal separator', () => {
    expect(parseEurosToCents('150.5')).toBe(15050)
  })

  it('reads a single decimal digit as tens of cents', () => {
    expect(parseEurosToCents('0,5')).toBe(50)
  })

  it('converts zero euros to zero cents', () => {
    expect(parseEurosToCents('0')).toBe(0)
  })

  it.each([
    ['19,99', 1999],
    ['0,29', 29],
    ['1,10', 110],
  ])('keeps %s euros exact as %i cents, without floating-point drift', (text, cents) => {
    expect(parseEurosToCents(text)).toBe(cents)
  })

  it('converts a negative amount so that the API can refuse it', () => {
    expect(parseEurosToCents('-10')).toBe(-1000)
  })

  it('ignores spaces around the amount', () => {
    expect(parseEurosToCents(' 150,50 ')).toBe(15050)
  })

  it('ignores spaces between thousands', () => {
    expect(parseEurosToCents('1 500,00')).toBe(150000)
  })

  it('ignores a trailing euro sign', () => {
    expect(parseEurosToCents('150,50 €')).toBe(15050)
  })

  it.each(['1 500', '1\u00a0500', '1\u202f500'])(
    'ignores a space between thousands, even a non-breaking one, in %j',
    (text) => {
      expect(parseEurosToCents(text)).toBe(150000)
    },
  )

  it.each(['', '   ', 'abc', '12abc', '12,345', '1,2,3', '1e3', '--5', '1234567890'])(
    'returns null when "%s" is not an amount in euros',
    (text) => {
      expect(parseEurosToCents(text)).toBeNull()
    },
  )
})

describe('formatCentsForInput', () => {
  it.each([
    [200, '2,00'],
    [250, '2,50'],
    [1999, '19,99'],
    [5, '0,05'],
    [100000, '1000,00'],
  ])('writes %i cents as "%s", ready to be typed over in the price field', (cents, text) => {
    expect(formatCentsForInput(cents)).toBe(text)
  })

  it.each([200, 1999, 100000])('gives back a text that parseEurosToCents reads as the same %i cents', (cents) => {
    expect(parseEurosToCents(formatCentsForInput(cents))).toBe(cents)
  })
})
