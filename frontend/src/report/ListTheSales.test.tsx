import { screen, waitFor, within } from '@testing-library/react'
import {
  eventFound,
  eventReportFound,
  eventWithMenu,
  listedSale,
  listTheSalesHref,
  organizerSession,
  salesListed,
  salesListFailsOnce,
  salesListPending,
  salesListRefused,
  salesListUnauthorizedOnce,
  showTheEventReportHref,
  villageFair,
  villageFairClosed,
  villageFairOpen,
  type EventReport,
  type ListedSale,
} from '../test/organizerApi'
import {
  descriptionListPairs,
  eventReportPage,
  findReportTitle,
  findSalesRegion,
  openSale,
  querySalesRegion,
  readingAs,
  readingExactly,
  saleSummaries,
  saleSummary,
  saleTimes,
  salesOfDay,
  salesOfHour,
  salesRegion,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { requestsTo, server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`
const reportPage = eventReportPage(villageFair.id)
const salesHref = listTheSalesHref(villageFair.id)

const NO_SALE = 'Aucune vente enregistrée.'
const NOT_YET = 'Le bilan sera disponible une fois la buvette ouverte.'
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

// Built from local time, so that every time zone reads the same hours and the same days.
const onJune13At = (hours: number, minutes: number) => new Date(2027, 5, 13, hours, minutes).toISOString()
const onJune14At = (hours: number, minutes: number) => new Date(2027, 5, 14, hours, minutes).toISOString()

// « Fête du village » serves « Lemonade 25 cl » at 2,00 € and « Crêpe » at 2,50 €, with a cup deposit of 1,00 €.
const cashSaleOf1542 = listedSale({
  paidAt: onJune13At(15, 42),
  paymentMethod: 'CASH',
  totalCents: 400,
  lines: [{ name: 'Lemonade 25 cl', quantity: 2 }],
})
const cardSaleOf1550 = listedSale({
  paidAt: onJune13At(15, 50),
  paymentMethod: 'CARD',
  totalCents: 250,
  lines: [{ name: 'Crêpe', quantity: 1 }],
})
const cardSaleWithCupsOf1542 = listedSale({
  paidAt: onJune13At(15, 42),
  paymentMethod: 'CARD',
  totalCents: 850,
  lines: [
    { name: 'Lemonade 25 cl', quantity: 2 },
    { name: 'Crêpe', quantity: 1 },
  ],
  cups: 2,
})

// The report of the two sales of 15:42 and 15:50: the back computed it, the list does not add anything up.
const twoSales: EventReport = {
  provisional: true,
  salesCount: 2,
  totalPaidCents: 650,
  paidInCashCents: 400,
  paidByCardCents: 250,
  expectedCashCents: 5400,
  lines: [
    { name: 'Lemonade 25 cl', quantitySold: 2, amountCents: 400 },
    { name: 'Crêpe', quantitySold: 1, amountCents: 250 },
  ],
  itemsTotalCents: 650,
  lendsCups: true,
  cupsLent: 0,
  cupDepositsPaidCents: 0,
  cupsReturned: 0,
  cupDepositsRefundedCents: 0,
  cupsNotReturned: 0,
  cancelledSalesCount: 0,
  cancelledSalesTotalCents: 0,
}

const noSale: EventReport = {
  ...twoSales,
  salesCount: 0,
  totalPaidCents: 0,
  paidInCashCents: 0,
  paidByCardCents: 0,
  expectedCashCents: 5000,
  lines: [
    { name: 'Lemonade 25 cl', quantitySold: 0, amountCents: 0 },
    { name: 'Crêpe', quantitySold: 0, amountCents: 0 },
  ],
  itemsTotalCents: 0,
}

const final = (report: EventReport): EventReport => ({ ...report, provisional: false })

function showTheSales(sales: ListedSale[], { event = villageFairOpen, report = twoSales } = {}) {
  server.use(...eventFound(event), eventReportFound(report), salesListed(sales))
  return renderAppAt(reportPage)
}

async function showTheListedSales(sales: ListedSale[], options: Parameters<typeof showTheSales>[1] = {}) {
  const rendered = showTheSales(sales, options)
  await findSalesRegion()
  return rendered
}

describe('List the sales', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  describe('the sales come the most recent first', () => {
    it('lists the sales in the order the API gives them, 15:50 then 15:42', async () => {
      await showTheListedSales([cardSaleOf1550, cashSaleOf1542])

      expect(saleTimes()).toEqual(['15:50', '15:42'])
    })

    it('keeps the order of the API, without sorting the sales again', async () => {
      await showTheListedSales([cashSaleOf1542, cardSaleOf1550])

      expect(saleTimes()).toEqual(['15:42', '15:50'])
    })

    it('reads « Aucune vente enregistrée. » once and shows no « Ventes » section without sale', async () => {
      showTheSales([], { report: noSale })

      expect(await screen.findByText(NO_SALE)).toBeInTheDocument()
      expect(screen.getAllByText(NO_SALE)).toHaveLength(1)
      expect(querySalesRegion()).not.toBeInTheDocument()
    })
  })

  describe('each sale shows what was paid, how and when', () => {
    it('shows a sale folded as « 15:42 », « Carte » and « 8,50 € »', async () => {
      await showTheListedSales([cardSaleWithCupsOf1542])

      const sale = saleSummary('15:42')
      expect(sale).toHaveAttribute('aria-expanded', 'false')
      expect(within(salesRegion()).getByRole('button', { name: readingAs('15:42 Carte 8,50 €') })).toBe(sale)
    })

    it('opens the sale on « 2 × Lemonade 25 cl », « 1 × Crêpe » and « 2 gobelets »', async () => {
      const { user } = await showTheListedSales([cardSaleWithCupsOf1542])

      const opened = await openSale(user, '15:42')

      expect(opened).toEqual(['2 × Lemonade 25 cl', '1 × Crêpe', '2 gobelets'])
      expect(saleSummary('15:42')).toHaveAttribute('aria-expanded', 'true')
    })

    it('reads « 1 gobelet » for one cup, and no cup line for a sale without cups', async () => {
      const oneCup = listedSale({ paidAt: onJune13At(16, 5), totalCents: 350, lines: [{ name: 'Crêpe', quantity: 1 }], cups: 1 })
      const { user } = await showTheListedSales([oneCup, cardSaleOf1550])

      expect(await openSale(user, '16:05')).toEqual(['1 × Crêpe', '1 gobelet'])
      expect(await openSale(user, '15:50')).toEqual(['1 × Crêpe'])
    })

    it('opens a sale of cups alone on « 1 gobelet »', async () => {
      const cupAlone = listedSale({ paidAt: onJune13At(16, 5), totalCents: 100, lines: [], cups: 1 })
      const { user } = await showTheListedSales([cupAlone])

      expect(await openSale(user, '16:05')).toEqual(['1 gobelet'])
    })
  })

  describe('a cancelled sale is listed too, as cancelled', () => {
    it('reads the cancelled sale of 15:42 as « Annulée à 15:44 » without opening it', async () => {
      await showTheListedSales([{ ...cashSaleOf1542, cancelledAt: onJune13At(15, 44) }])

      const sale = within(salesRegion()).getByRole('button', { name: readingAs('15:42 Espèces Annulée à 15:44 4,00 €') })
      expect(sale).toHaveAttribute('aria-expanded', 'false')
    })

    it('reads « Annulée le 14/06/2027 à 10:05 » when the sale was cancelled another day', async () => {
      const late = listedSale({ paidAt: onJune13At(23, 50), cancelledAt: onJune14At(10, 5) })
      await showTheListedSales([late])

      expect(
        within(salesRegion()).getByRole('button', { name: readingAs('23:50 Espèces Annulée le 14/06/2027 à 10:05 4,00 €') }),
      ).toBeInTheDocument()
    })
  })

  describe('the sales are listed while the stand is open and once it is closed', () => {
    it('lists the sale of 15:42 once the stand is closed, under « Bilan »', async () => {
      await showTheListedSales([cashSaleOf1542], { event: villageFairClosed, report: final(twoSales) })

      expect(await findReportTitle('Bilan')).toBeInTheDocument()
      expect(saleTimes()).toEqual(['15:42'])
    })

    it('neither asks for the sales nor shows « Ventes » for an event in preparation', async () => {
      server.use(...eventFound(villageFair), salesListed([cashSaleOf1542]))
      renderAppAt(reportPage)

      expect(await screen.findByText(NOT_YET)).toBeInTheDocument()
      expect(requestsTo('GET', salesHref)).toHaveLength(0)
      expect(querySalesRegion()).not.toBeInTheDocument()
    })

    it('says « Le bilan sera disponible une fois la buvette ouverte. » when the API refuses the sales as the stand is not open', async () => {
      server.use(...eventFound(villageFairOpen), eventReportFound(twoSales), salesListRefused('EVENT_NOT_OPEN'))
      renderAppAt(reportPage)

      expect(await screen.findByText(NOT_YET)).toBeInTheDocument()
      expect(querySalesRegion()).not.toBeInTheDocument()
    })
  })

  describe('only the organizer of the association lists its sales', () => {
    it('shows « Événement introuvable » when the API answers the sales are not found', async () => {
      server.use(...eventFound(villageFairOpen), eventReportFound(twoSales), salesListRefused('EVENT_NOT_FOUND'))
      renderAppAt(reportPage)

      expect(await screen.findByRole('heading', { level: 1, name: 'Événement introuvable' })).toBeInTheDocument()
    })

    it('sends the organizer to the login page when the session expired while reading the sales', async () => {
      server.use(
        ...eventFound(villageFairOpen),
        eventReportFound(twoSales),
        salesListUnauthorizedOnce(),
        salesListed([cashSaleOf1542]),
      )
      renderAppAt(reportPage)

      expect(await screen.findByText('Votre session a expiré, reconnectez-vous')).toBeInTheDocument()
      expect(currentPath()).toBe('/admin/login')
    })
  })

  describe('the « Ventes » section of the report', () => {
    it.each(['the event page', 'the address of the report'] as const)(
      'follows the listTheSales link of the event, from %s',
      async (from) => {
        server.use(...eventWithMenu(villageFairOpen), eventReportFound(twoSales), salesListed([cashSaleOf1542]))
        if (from === 'the event page') {
          const { user } = renderAppAt(eventPage)
          await user.click(await screen.findByRole('link', { name: 'Bilan provisoire' }))
        } else {
          renderAppAt(reportPage)
        }

        await findSalesRegion()

        expect(requestsTo('GET', salesHref)).toHaveLength(1)
      },
    )

    it('shows no « Ventes » section when the open event gives no listTheSales link', async () => {
      server.use(
        ...eventFound(villageFairOpen, { unavailable: ['listTheSales'] }),
        eventReportFound(twoSales),
        salesListed([cashSaleOf1542]),
      )
      renderAppAt(reportPage)

      await findReportTitle('Bilan provisoire')

      expect(querySalesRegion()).not.toBeInTheDocument()
      expect(requestsTo('GET', salesHref)).toHaveLength(0)
    })

    it('puts the « Ventes » section after « Détail par article »', async () => {
      await showTheListedSales([cashSaleOf1542])

      const detail = screen.getByRole('region', { name: 'Détail par article' })
      expect(detail.compareDocumentPosition(salesRegion()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(within(salesRegion()).getByRole('heading', { level: 2, name: 'Ventes' })).toBeInTheDocument()
    })

    it('heads the sales of each day with the day, « lundi 14 juin 2027 » above 00:15', async () => {
      const afterMidnight = listedSale({ paidAt: onJune14At(0, 15) })
      const beforeMidnight = listedSale({ paidAt: onJune13At(23, 50) })
      await showTheListedSales([afterMidnight, beforeMidnight])

      const days = within(salesRegion())
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent)
      expect(days).toEqual(['lundi 14 juin 2027', 'dimanche 13 juin 2027'])
      expect(salesOfDay('lundi 14 juin 2027').map((sale) => sale.textContent)).toEqual([
        expect.stringMatching(/^00:15 /),
      ])
      expect(salesOfDay('dimanche 13 juin 2027').map((sale) => sale.textContent)).toEqual([
        expect.stringMatching(/^23:50 /),
      ])
    })

    it('heads the sales of each hour of a day with the hour, « 15 h » above 15:42 and « 9 h » above 09:05', async () => {
      const at1550 = listedSale({ paidAt: onJune13At(15, 50) })
      const at1542 = listedSale({ paidAt: onJune13At(15, 42) })
      const at0905 = listedSale({ paidAt: onJune13At(9, 5) })
      await showTheListedSales([at1550, at1542, at0905])

      const hours = within(salesRegion())
        .getAllByRole('heading', { level: 4 })
        .map((heading) => heading.textContent)
      expect(hours).toEqual(['15 h', '9 h'])
      expect(salesOfHour('15 h').map((sale) => sale.textContent)).toEqual([
        expect.stringMatching(/^15:50 /),
        expect.stringMatching(/^15:42 /),
      ])
      expect(salesOfHour('9 h').map((sale) => sale.textContent)).toEqual([expect.stringMatching(/^09:05 /)])
    })

    it('keeps every sale folded at first', async () => {
      await showTheListedSales([cardSaleOf1550, cardSaleWithCupsOf1542])

      const summaries = saleSummaries()
      expect(summaries).toHaveLength(2)
      summaries.forEach((summary) => expect(summary).toHaveAttribute('aria-expanded', 'false'))
      expect(screen.queryByText(readingExactly('2 gobelets'))).not.toBeInTheDocument()
    })

    it('keeps a sale open while another one opens', async () => {
      const { user } = await showTheListedSales([cardSaleOf1550, cardSaleWithCupsOf1542])

      await openSale(user, '15:50')
      await openSale(user, '15:42')

      expect(saleSummary('15:50')).toHaveAttribute('aria-expanded', 'true')
      expect(saleSummary('15:42')).toHaveAttribute('aria-expanded', 'true')
    })
  })

  describe('« Actualiser » reads the report and the sales again, together', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2027, 5, 13, 22, 47))
    })

    afterEach(() => vi.useRealTimers())

    it('reads the sales again on « Actualiser », with the new sale of 16:05', async () => {
      const { user } = await showTheListedSales([cardSaleOf1550, cashSaleOf1542])
      const newSale = listedSale({ paidAt: onJune13At(16, 5) })
      server.use(salesListed([newSale, cardSaleOf1550, cashSaleOf1542]))

      await user.click(screen.getByRole('button', { name: 'Actualiser' }))

      await waitFor(() => expect(saleTimes()).toEqual(['16:05', '15:50', '15:42']))
      expect(requestsTo('GET', salesHref)).toHaveLength(2)
    })

    it('keeps the last report and the last sales, with « Impossible de joindre le serveur. Réessayez. » above them, when « Actualiser » cannot read the sales', async () => {
      const { user } = await showTheListedSales([cardSaleOf1550, cashSaleOf1542])
      vi.setSystemTime(new Date(2027, 5, 13, 22, 52))
      server.use(
        eventReportFound({ ...twoSales, salesCount: 3, totalPaidCents: 1050 }),
        salesListFailsOnce('networkError'),
      )

      await user.click(screen.getByRole('button', { name: 'Actualiser' }))

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(SERVER_UNREACHABLE)
      expect(alert.compareDocumentPosition(salesRegion()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(within(salesRegion()).queryByRole('alert')).not.toBeInTheDocument()
      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '6,50 €'])
      expect(saleTimes()).toEqual(['15:50', '15:42'])
      expect(screen.getByText(readingExactly('Calculé à 22:47'))).toBeInTheDocument()
    })
  })

  describe('reading the sales', () => {
    it('says « Chargement du bilan… » until the sales are read too', async () => {
      server.use(...eventFound(villageFairOpen), eventReportFound(twoSales), salesListPending())

      renderAppAt(reportPage)

      expect(await screen.findByText('Chargement du bilan…')).toHaveAttribute('role', 'status')
      await waitFor(() => expect(requestsTo('GET', salesHref)).toHaveLength(1))
      expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    })

    it.each(['networkError', 'serverError'] as const)(
      'shows the report and « Impossible de joindre le serveur. Réessayez. » in « Ventes » when the sales cannot be read (%s)',
      async (answer) => {
        server.use(...eventFound(villageFairOpen), eventReportFound(twoSales), salesListFailsOnce(answer))

        renderAppAt(reportPage)

        expect(await findReportTitle('Bilan provisoire')).toBeInTheDocument()
        expect(descriptionListPairs()).toContainEqual(['Total encaissé', '6,50 €'])
        const sales = await findSalesRegion()
        expect(within(sales).getByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
        expect(within(sales).getByRole('button', { name: 'Réessayer' })).toBeEnabled()
      },
    )

    it('lists the sales once « Réessayer » of « Ventes » gets an answer, without reading the report again', async () => {
      server.use(
        ...eventFound(villageFairOpen),
        eventReportFound(twoSales),
        salesListFailsOnce('networkError'),
        salesListed([cardSaleOf1550, cashSaleOf1542]),
      )
      const { user } = renderAppAt(reportPage)

      await user.click(within(await findSalesRegion()).getByRole('button', { name: 'Réessayer' }))

      await waitFor(() => expect(saleTimes()).toEqual(['15:50', '15:42']))
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(requestsTo('GET', salesHref)).toHaveLength(2)
      expect(requestsTo('GET', showTheEventReportHref(villageFair.id))).toHaveLength(1)
    })

    it('says « Chargement des ventes… » while « Réessayer » reads the sales again', async () => {
      server.use(
        ...eventFound(villageFairOpen),
        eventReportFound(twoSales),
        salesListFailsOnce('networkError'),
        salesListPending(),
      )
      const { user } = renderAppAt(reportPage)

      await user.click(within(await findSalesRegion()).getByRole('button', { name: 'Réessayer' }))

      expect(await within(salesRegion()).findByText('Chargement des ventes…')).toHaveAttribute('role', 'status')
      expect(within(salesRegion()).queryByRole('alert')).not.toBeInTheDocument()
    })
  })
})
