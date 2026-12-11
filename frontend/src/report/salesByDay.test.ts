import { listedSale } from '../test/organizerApi'
import { salesByDay } from './salesByDay'

const at = (day: number, hours: number, minutes: number) => new Date(2027, 5, day, hours, minutes).toISOString()

describe('salesByDay', () => {
  it('groups the sales that follow each other on the same day under that day, then under their hour', () => {
    const afterMidnight = listedSale({ paidAt: at(14, 0, 15) })
    const late = listedSale({ paidAt: at(13, 23, 50) })
    const lateToo = listedSale({ paidAt: at(13, 23, 5) })
    const earlier = listedSale({ paidAt: at(13, 9, 42) })

    expect(salesByDay([afterMidnight, late, lateToo, earlier])).toEqual([
      { day: 'lundi 14 juin 2027', hours: [{ hour: '0 h', sales: [afterMidnight] }] },
      {
        day: 'dimanche 13 juin 2027',
        hours: [
          { hour: '23 h', sales: [late, lateToo] },
          { hour: '9 h', sales: [earlier] },
        ],
      },
    ])
  })

  it('keeps the order it is given, without sorting the sales again', () => {
    const first = listedSale({ paidAt: at(13, 15, 42) })
    const second = listedSale({ paidAt: at(14, 0, 15) })
    const third = listedSale({ paidAt: at(13, 15, 50) })
    const fourth = listedSale({ paidAt: at(13, 14, 10) })
    const fifth = listedSale({ paidAt: at(13, 15, 5) })

    expect(salesByDay([first, second, third, fourth, fifth])).toEqual([
      { day: 'dimanche 13 juin 2027', hours: [{ hour: '15 h', sales: [first] }] },
      { day: 'lundi 14 juin 2027', hours: [{ hour: '0 h', sales: [second] }] },
      {
        day: 'dimanche 13 juin 2027',
        hours: [
          { hour: '15 h', sales: [third] },
          { hour: '14 h', sales: [fourth] },
          { hour: '15 h', sales: [fifth] },
        ],
      },
    ])
  })
})
