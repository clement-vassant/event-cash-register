import { listedSale } from '../test/organizerApi'
import { salesByDay } from './salesByDay'

const at = (day: number, hours: number, minutes: number) => new Date(2027, 5, day, hours, minutes).toISOString()

describe('salesByDay', () => {
  it('groups the sales that follow each other on the same day under that day', () => {
    const afterMidnight = listedSale({ paidAt: at(14, 0, 15) })
    const late = listedSale({ paidAt: at(13, 23, 50) })
    const earlier = listedSale({ paidAt: at(13, 15, 42) })

    expect(salesByDay([afterMidnight, late, earlier])).toEqual([
      { day: 'lundi 14 juin 2027', sales: [afterMidnight] },
      { day: 'dimanche 13 juin 2027', sales: [late, earlier] },
    ])
  })

  it('keeps the order it is given, without sorting the sales again', () => {
    const first = listedSale({ paidAt: at(13, 15, 42) })
    const second = listedSale({ paidAt: at(14, 0, 15) })
    const third = listedSale({ paidAt: at(13, 15, 50) })

    expect(salesByDay([first, second, third])).toEqual([
      { day: 'dimanche 13 juin 2027', sales: [first] },
      { day: 'lundi 14 juin 2027', sales: [second] },
      { day: 'dimanche 13 juin 2027', sales: [third] },
    ])
  })
})
