import { formatDateTime, formatDay, formatIsoDate, formatTime } from './dates'

describe('formatIsoDate', () => {
  it('reads the day as a calendar day', () => {
    expect(formatIsoDate('2027-06-14')).toBe('lundi 14 juin 2027')
  })
})

describe('formatDateTime', () => {
  it('shows the day and the time of an instant on the clock of the device', () => {
    const closedAt = new Date(2027, 5, 13, 23, 10).toISOString()
    expect(formatDateTime(closedAt)).toBe('13/06/2027 à 23:10')
  })
})

describe('formatTime', () => {
  it('shows hours and minutes on two digits', () => {
    expect(formatTime(new Date(2027, 5, 13, 9, 5))).toBe('09:05')
  })
})

describe('formatDay', () => {
  it('shows the day of an instant on the clock of the device', () => {
    expect(formatDay(new Date(2027, 5, 13, 23, 50))).toBe('dimanche 13 juin 2027')
  })
})
