import { screen, waitFor, within } from '@testing-library/react'
import {
  eventFound,
  eventNotFound,
  eventReportFailsOnce,
  eventReportFound,
  eventReportPending,
  eventReportRefused,
  eventReportUnauthorizedOnce,
  eventWithMenu,
  listTheSalesHref,
  organizerSession,
  salesListed,
  showTheEventReportHref,
  villageFair,
  villageFairClosed,
  villageFairOpen,
  type EventReport,
} from '../test/organizerApi'
import {
  descriptionListPairs,
  eventReportPage,
  findMenuRegion,
  findReportTitle,
  itemsSoldRows,
  itemsSoldTable,
  queryReportLink,
  readingExactly,
  signIn,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { requestsSent, requestsTo, server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`
const reportPage = eventReportPage(villageFair.id)
const reportHref = showTheEventReportHref(villageFair.id)

const NO_SALE = 'Aucune vente enregistrée.'
const NOT_YET = 'Le bilan sera disponible une fois la buvette ouverte.'
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

// A sale of 2 « Lemonade 25 cl » paid in cash, 4,00 €, at the village fair whose cash float is 50,00 €.
const oneSaleOfFourEuros: EventReport = {
  provisional: true,
  salesCount: 1,
  totalPaidCents: 400,
  paidInCashCents: 400,
  paidByCardCents: 0,
  expectedCashCents: 5400,
  lines: [
    { name: 'Lemonade 25 cl', quantitySold: 2, amountCents: 400 },
    { name: 'Crêpe', quantitySold: 0, amountCents: 0 },
  ],
  itemsTotalCents: 400,
  lendsCups: true,
  cupsLent: 0,
  cupDepositsPaidCents: 0,
  cupsReturned: 0,
  cupDepositsRefundedCents: 0,
  cupsNotReturned: 0,
  cancelledSalesCount: 0,
  cancelledSalesTotalCents: 0,
}

const reportOf = (overrides: Partial<EventReport>): EventReport => ({ ...oneSaleOfFourEuros, ...overrides })

// The report of the mock-ups: 3 sales and a cancelled one; nothing in it adds up on the screen, the back computed it all.
const evening = reportOf({
  salesCount: 3,
  totalPaidCents: 1400,
  paidInCashCents: 1150,
  paidByCardCents: 250,
  expectedCashCents: 6150,
  lines: [
    { name: 'Lemonade 25 cl', quantitySold: 3, amountCents: 600 },
    { name: 'Crêpe', quantitySold: 2, amountCents: 500 },
  ],
  itemsTotalCents: 1100,
  cupsLent: 3,
  cupDepositsPaidCents: 300,
  cupsReturned: 2,
  cupDepositsRefundedCents: 200,
  cupsNotReturned: 1,
  cancelledSalesCount: 1,
  cancelledSalesTotalCents: 400,
})

const noSale = reportOf({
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
})

const final = (report: EventReport): EventReport => ({ ...report, provisional: false })

function showTheReport(event = villageFairOpen, report: EventReport = oneSaleOfFourEuros) {
  server.use(...eventFound(event), eventReportFound(report))
  return renderAppAt(reportPage)
}

async function showTheProvisionalReport(report: EventReport) {
  const rendered = showTheReport(villageFairOpen, report)
  await findReportTitle('Bilan provisoire')
  return rendered
}

function findText(expected: string) {
  return screen.findByText(readingExactly(expected))
}

function queryText(expected: string) {
  return screen.queryByText(readingExactly(expected))
}

function actualiseButton() {
  return screen.getByRole('button', { name: 'Actualiser' })
}

function queryActualiseButton() {
  return screen.queryByRole('button', { name: 'Actualiser' })
}

function findComputedAt(time: string) {
  return findText(`Calculé à ${time}`)
}

describe('Event report', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true }), salesListed([])))

  describe('the event page leads to its report', () => {
    it('offers the link « Bilan provisoire » to the report page of an open event', async () => {
      server.use(...eventFound(villageFairOpen))
      renderAppAt(eventPage)

      expect(await screen.findByRole('link', { name: 'Bilan provisoire' })).toHaveAttribute('href', reportPage)
      expect(queryReportLink('Bilan')).not.toBeInTheDocument()
    })

    it('offers the link « Bilan » to the report page of a closed event', async () => {
      server.use(...eventFound(villageFairClosed))
      renderAppAt(eventPage)

      expect(await screen.findByRole('link', { name: 'Bilan' })).toHaveAttribute('href', reportPage)
      expect(queryReportLink('Bilan provisoire')).not.toBeInTheDocument()
    })

    it('offers no report on an event in preparation', async () => {
      server.use(...eventFound(villageFair))
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(queryReportLink('Bilan provisoire')).not.toBeInTheDocument()
      expect(queryReportLink('Bilan')).not.toBeInTheDocument()
    })

    it('offers no report when the open event gives no showTheEventReport link', async () => {
      server.use(...eventFound(villageFairOpen, { unavailable: ['showTheEventReport'] }))
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(queryReportLink('Bilan provisoire')).not.toBeInTheDocument()
    })

    it('opens the report from « Bilan provisoire », following the showTheEventReport link of the event', async () => {
      server.use(...eventWithMenu(villageFairOpen), eventReportFound(oneSaleOfFourEuros))
      const { user } = renderAppAt(eventPage)

      await user.click(await screen.findByRole('link', { name: 'Bilan provisoire' }))

      expect(await findReportTitle('Bilan provisoire')).toBeInTheDocument()
      expect(currentPath()).toBe(reportPage)
      expect(requestsTo('GET', reportHref)).toHaveLength(1)
    })

    it('reads the event, then its report and its sales, when the report page is opened from its address', async () => {
      showTheReport()

      await findReportTitle('Bilan provisoire')

      const [first, ...then] = requestsSent().filter(({ method }) => method === 'GET')
      expect(first).toEqual({ method: 'GET', path: `/api/events/${villageFair.id}` })
      expect(then).toHaveLength(2)
      expect(then).toEqual(
        expect.arrayContaining([
          { method: 'GET', path: reportHref },
          { method: 'GET', path: listTheSalesHref(villageFair.id) },
        ]),
      )
    })
  })

  describe('during the service, the report is provisional', () => {
    it('is titled « Bilan provisoire » and reads « Total encaissé » 4,00 €', async () => {
      await showTheProvisionalReport(oneSaleOfFourEuros)

      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '4,00 €'])
    })

    it('shows the name of the event and its status « Ouverte »', async () => {
      await showTheProvisionalReport(oneSaleOfFourEuros)

      expect(screen.getByText('Village fair')).toBeInTheDocument()
      expect(screen.getByText('Ouverte')).toBeInTheDocument()
    })
  })

  describe('once the stand is closed, the report is final', () => {
    it('is titled « Bilan », no longer « Bilan provisoire », and reads « Total encaissé » 4,00 €', async () => {
      showTheReport(villageFairClosed, final(oneSaleOfFourEuros))

      expect(await findReportTitle('Bilan')).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Bilan provisoire' })).not.toBeInTheDocument()
      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '4,00 €'])
    })

    it('reads « Clôturée le 13/06/2027 à 23:10 »', async () => {
      showTheReport(villageFairClosed, final(oneSaleOfFourEuros))

      await findReportTitle('Bilan')

      expect(screen.getByText('Clôturée le 13/06/2027 à 23:10')).toBeInTheDocument()
    })

    it('offers neither « Actualiser » nor « Calculé à »', async () => {
      showTheReport(villageFairClosed, final(oneSaleOfFourEuros))

      await findReportTitle('Bilan')

      expect(queryActualiseButton()).not.toBeInTheDocument()
      expect(screen.queryByText(/^Calculé à/)).not.toBeInTheDocument()
    })
  })

  describe('the figures come from the report, as the back computed them', () => {
    it('lists the expected cash, the total paid, cash, card, then the cups, in this order', async () => {
      await showTheProvisionalReport(evening)

      expect(descriptionListPairs()).toEqual([
        ['Espèces attendues dans la caisse', '61,50 €'],
        ['Total encaissé', '14,00 €'],
        ['Espèces', '11,50 €'],
        ['Carte', '2,50 €'],
        ['Gobelets prêtés', '3'],
        ['Consignes encaissées', '3,00 €'],
        ['Gobelets rendus', '2'],
        ['Consignes rendues', '2,00 €'],
        ['Gobelets non rendus', '1'],
      ])
    })

    it('splits « Total encaissé » 11,00 € into « Espèces » 8,50 € and « Carte » 2,50 €', async () => {
      await showTheProvisionalReport(
        reportOf({ salesCount: 2, totalPaidCents: 1100, paidInCashCents: 850, paidByCardCents: 250 }),
      )

      const pairs = descriptionListPairs()
      expect(pairs).toContainEqual(['Total encaissé', '11,00 €'])
      expect(pairs).toContainEqual(['Espèces', '8,50 €'])
      expect(pairs).toContainEqual(['Carte', '2,50 €'])
    })

    it('reads « Espèces attendues dans la caisse » 58,50 € with « Fond de caisse : 50,00 € », the cash float of the event', async () => {
      await showTheProvisionalReport(reportOf({ expectedCashCents: 5850 }))

      expect(descriptionListPairs()).toContainEqual(['Espèces attendues dans la caisse', '58,50 €'])
      expect(await findText('Fond de caisse : 50,00 €')).toBeInTheDocument()
    })

    it('reads « 1 vente » for a single sale', async () => {
      await showTheProvisionalReport(oneSaleOfFourEuros)

      expect(await findText('1 vente')).toBeInTheDocument()
    })

    it('reads « 3 ventes » for three sales', async () => {
      await showTheProvisionalReport(evening)

      expect(await findText('3 ventes')).toBeInTheDocument()
    })
  })

  describe('with no sale', () => {
    it('announces « Aucune vente enregistrée. » and reads « Total encaissé » 0,00 €', async () => {
      await showTheProvisionalReport(noSale)

      const message = await screen.findByText(NO_SALE)
      expect(message.closest('[role="status"]')).not.toBeNull()
      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '0,00 €'])
    })

    it('expects the cash float in the cash box, 50,00 €', async () => {
      await showTheProvisionalReport(noSale)

      expect(descriptionListPairs()).toContainEqual(['Espèces attendues dans la caisse', '50,00 €'])
    })

    it('shows neither the detail by item nor the cups', async () => {
      await showTheProvisionalReport(noSale)

      await screen.findByText(NO_SALE)
      expect(screen.queryByRole('region', { name: 'Détail par article' })).not.toBeInTheDocument()
      expect(screen.queryByRole('table')).not.toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Gobelets' })).not.toBeInTheDocument()
    })

    it('still reads the cancelled sale apart: « 1 vente annulée : 4,00 € »', async () => {
      await showTheProvisionalReport(reportOf({ ...noSale, cancelledSalesCount: 1, cancelledSalesTotalCents: 400 }))

      expect(await screen.findByText(NO_SALE)).toBeInTheDocument()
      expect(await findText('1 vente annulée : 4,00 €')).toBeInTheDocument()
    })
  })

  describe('the detail lists every item, in the order the API gives it', () => {
    it('heads the table « Détail par article » with « Article », « Quantité » and « Montant »', async () => {
      await showTheProvisionalReport(evening)

      const headers = within(itemsSoldTable())
        .getAllByRole('columnheader')
        .map((header) => header.textContent)
      expect(headers).toEqual(['Article', 'Quantité', 'Montant'])
    })

    it('lists « Lemonade 25 cl » sold 2 times for 4,00 €, « Crêpe » 2 times for 5,00 €, and « Articles » 9,00 €', async () => {
      await showTheProvisionalReport(
        reportOf({
          lines: [
            { name: 'Lemonade 25 cl', quantitySold: 2, amountCents: 400 },
            { name: 'Crêpe', quantitySold: 2, amountCents: 500 },
          ],
          itemsTotalCents: 900,
        }),
      )

      expect(itemsSoldRows()).toEqual([
        ['Lemonade 25 cl', '2', '4,00 €'],
        ['Crêpe', '2', '5,00 €'],
        ['Articles', '9,00 €'],
      ])
    })

    it('keeps the order of the menu, « Lemonade 25 cl » then « Crêpe », whatever the order of the sales', async () => {
      await showTheProvisionalReport(
        reportOf({
          lines: [
            { name: 'Lemonade 25 cl', quantitySold: 1, amountCents: 200 },
            { name: 'Crêpe', quantitySold: 1, amountCents: 250 },
          ],
          itemsTotalCents: 450,
        }),
      )

      expect(itemsSoldRows().map(([name]) => name)).toEqual(['Lemonade 25 cl', 'Crêpe', 'Articles'])
    })

    it('shows an item nobody bought at 0 for 0,00 €', async () => {
      await showTheProvisionalReport(oneSaleOfFourEuros)

      expect(itemsSoldRows()).toContainEqual(['Crêpe', '0', '0,00 €'])
    })
  })

  describe('cancelled sales are counted apart', () => {
    it('reads « 1 vente annulée : 6,00 € » and « Elle ne compte dans aucun total. »', async () => {
      await showTheProvisionalReport(reportOf({ cancelledSalesCount: 1, cancelledSalesTotalCents: 600 }))

      expect(await findText('1 vente annulée : 6,00 €')).toBeInTheDocument()
      expect(screen.getByText('Elle ne compte dans aucun total.')).toBeInTheDocument()
    })

    it('reads « 2 ventes annulées : 8,00 € » and « Elles ne comptent dans aucun total. »', async () => {
      await showTheProvisionalReport(reportOf({ cancelledSalesCount: 2, cancelledSalesTotalCents: 800 }))

      expect(await findText('2 ventes annulées : 8,00 €')).toBeInTheDocument()
      expect(screen.getByText('Elles ne comptent dans aucun total.')).toBeInTheDocument()
    })

    it('says nothing of cancelled sales when there is none', async () => {
      await showTheProvisionalReport(oneSaleOfFourEuros)

      expect(screen.queryByText(/annulée/)).not.toBeInTheDocument()
    })
  })

  describe('cup deposits are counted apart from the items', () => {
    it('reads « Gobelets prêtés » 3 and « Consignes encaissées » 3,00 € under « Gobelets », with « Articles » 6,00 €', async () => {
      await showTheProvisionalReport(
        reportOf({
          salesCount: 2,
          totalPaidCents: 900,
          lines: [
            { name: 'Lemonade 25 cl', quantitySold: 3, amountCents: 600 },
            { name: 'Crêpe', quantitySold: 0, amountCents: 0 },
          ],
          itemsTotalCents: 600,
          cupsLent: 3,
          cupDepositsPaidCents: 300,
        }),
      )

      const cups = screen.getByRole('region', { name: 'Gobelets' })
      expect(within(cups).getByText('Gobelets prêtés')).toBeInTheDocument()
      expect(descriptionListPairs()).toContainEqual(['Gobelets prêtés', '3'])
      expect(descriptionListPairs()).toContainEqual(['Consignes encaissées', '3,00 €'])
      expect(itemsSoldRows()).toContainEqual(['Articles', '6,00 €'])
    })

    it('counts a sale of cups alone in the cup deposits, not in the items', async () => {
      await showTheProvisionalReport(
        reportOf({
          totalPaidCents: 200,
          paidInCashCents: 200,
          lines: [
            { name: 'Lemonade 25 cl', quantitySold: 0, amountCents: 0 },
            { name: 'Crêpe', quantitySold: 0, amountCents: 0 },
          ],
          itemsTotalCents: 0,
          cupsLent: 2,
          cupDepositsPaidCents: 200,
        }),
      )

      expect(itemsSoldRows()).toContainEqual(['Articles', '0,00 €'])
      expect(descriptionListPairs()).toContainEqual(['Consignes encaissées', '2,00 €'])
      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '2,00 €'])
    })

    it('shows no cups for a stand that lends none', async () => {
      await showTheProvisionalReport(reportOf({ lendsCups: false }))

      expect(screen.queryByRole('region', { name: 'Gobelets' })).not.toBeInTheDocument()
      expect(screen.queryByText('Gobelets prêtés')).not.toBeInTheDocument()
      expect(screen.queryByText('Consignes encaissées')).not.toBeInTheDocument()
      expect(screen.queryByText('Gobelets rendus')).not.toBeInTheDocument()
      expect(screen.queryByText('Consignes rendues')).not.toBeInTheDocument()
      expect(screen.queryByText('Gobelets non rendus')).not.toBeInTheDocument()
    })
  })

  describe('the cups not returned are the cups lent less the cups returned', () => {
    it('reads « Gobelets rendus » 2, « Consignes rendues » 2,00 € and « Gobelets non rendus » 1 under « Gobelets »', async () => {
      await showTheProvisionalReport(
        reportOf({ cupsLent: 3, cupDepositsPaidCents: 300, cupsReturned: 2, cupDepositsRefundedCents: 200, cupsNotReturned: 1 }),
      )

      const cups = screen.getByRole('region', { name: 'Gobelets' })
      expect(within(cups).getByText('Gobelets rendus')).toBeInTheDocument()
      expect(within(cups).getByText('Consignes rendues')).toBeInTheDocument()
      expect(within(cups).getByText('Gobelets non rendus')).toBeInTheDocument()
      expect(descriptionListPairs()).toContainEqual(['Gobelets rendus', '2'])
      expect(descriptionListPairs()).toContainEqual(['Consignes rendues', '2,00 €'])
      expect(descriptionListPairs()).toContainEqual(['Gobelets non rendus', '1'])
    })

    it('reads « Gobelets non rendus » -2 when more cups came back than the sales hold', async () => {
      await showTheProvisionalReport(
        reportOf({ cupsLent: 1, cupDepositsPaidCents: 100, cupsReturned: 3, cupDepositsRefundedCents: 300, cupsNotReturned: -2 }),
      )

      expect(descriptionListPairs()).toContainEqual(['Gobelets non rendus', '-2'])
    })

    it('shows the cups returned though nothing was sold, as they come out of the expected cash', async () => {
      await showTheProvisionalReport(
        reportOf({
          salesCount: 0,
          totalPaidCents: 0,
          paidInCashCents: 0,
          expectedCashCents: 4800,
          lines: [
            { name: 'Lemonade 25 cl', quantitySold: 0, amountCents: 0 },
            { name: 'Crêpe', quantitySold: 0, amountCents: 0 },
          ],
          itemsTotalCents: 0,
          cupsReturned: 2,
          cupDepositsRefundedCents: 200,
          cupsNotReturned: -2,
        }),
      )

      expect(screen.getByRole('region', { name: 'Gobelets' })).toBeInTheDocument()
      expect(descriptionListPairs()).toContainEqual(['Consignes rendues', '2,00 €'])
      expect(descriptionListPairs()).toContainEqual(['Espèces attendues dans la caisse', '48,00 €'])
    })
  })

  describe('« Actualiser » reads the provisional report again', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2027, 5, 13, 22, 47))
    })

    afterEach(() => vi.useRealTimers())

    it('reads « Calculé à 22:47 », the time the report was received', async () => {
      await showTheProvisionalReport(oneSaleOfFourEuros)

      const computedAt = await findComputedAt('22:47')
      expect(computedAt.closest('[role="status"]')).not.toBeNull()
    })

    it('shows the new figures and « Calculé à 22:52 » once read again', async () => {
      const { user } = await showTheProvisionalReport(oneSaleOfFourEuros)
      await findComputedAt('22:47')
      vi.setSystemTime(new Date(2027, 5, 13, 22, 52))
      server.use(eventReportFound(evening))

      await user.click(actualiseButton())

      expect(await findComputedAt('22:52')).toBeInTheDocument()
      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '14,00 €'])
    })

    it('reads the event and its report again', async () => {
      const { user } = await showTheProvisionalReport(oneSaleOfFourEuros)
      await findComputedAt('22:47')
      vi.setSystemTime(new Date(2027, 5, 13, 22, 52))

      await user.click(actualiseButton())

      await findComputedAt('22:52')
      expect(requestsTo('GET', reportHref)).toHaveLength(2)
    })

    it('reads « Actualisation… », inactive, and keeps the figures while the report is read again', async () => {
      const { user } = await showTheProvisionalReport(oneSaleOfFourEuros)
      await findComputedAt('22:47')
      server.use(eventReportPending())

      await user.click(actualiseButton())

      expect(await screen.findByRole('button', { name: 'Actualisation…' })).toBeDisabled()
      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '4,00 €'])
    })

    it('becomes the final report « Bilan », without « Actualiser », when the stand was closed meanwhile', async () => {
      const { user } = await showTheProvisionalReport(oneSaleOfFourEuros)
      await findComputedAt('22:47')
      server.use(...eventFound(villageFairClosed), eventReportFound(final(oneSaleOfFourEuros)))

      await user.click(actualiseButton())

      expect(await findReportTitle('Bilan')).toBeInTheDocument()
      expect(queryActualiseButton()).not.toBeInTheDocument()
    })

    it('says « Impossible de joindre le serveur. Réessayez. » above the last figures, still « Calculé à 22:47 », when it fails', async () => {
      const { user } = await showTheProvisionalReport(oneSaleOfFourEuros)
      await findComputedAt('22:47')
      vi.setSystemTime(new Date(2027, 5, 13, 22, 52))
      server.use(eventReportFailsOnce('networkError'))

      await user.click(actualiseButton())

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(SERVER_UNREACHABLE)
      const [firstTerm] = screen.getAllByRole('term')
      expect(alert.compareDocumentPosition(firstTerm) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '4,00 €'])
      expect(queryText('Calculé à 22:47')).toBeInTheDocument()
    })

    it('offers « Actualiser » again once it failed', async () => {
      const { user } = await showTheProvisionalReport(oneSaleOfFourEuros)
      await findComputedAt('22:47')
      server.use(eventReportFailsOnce('networkError'))

      await user.click(actualiseButton())

      await screen.findByRole('alert')
      await waitFor(() => expect(actualiseButton()).toBeEnabled())
    })
  })

  describe('reading the report', () => {
    it('says « Chargement du bilan… » while the report is read', async () => {
      server.use(...eventFound(villageFairOpen), eventReportPending())

      renderAppAt(reportPage)

      const loading = await screen.findByText('Chargement du bilan…')
      expect(loading).toHaveAttribute('role', 'status')
    })

    it.each(['networkError', 'serverError'] as const)(
      'says « Impossible de joindre le serveur. Réessayez. » with « Réessayer » on a %s',
      async (answer) => {
        server.use(...eventFound(villageFairOpen), eventReportFailsOnce(answer), eventReportFound(oneSaleOfFourEuros))

        renderAppAt(reportPage)

        expect(await screen.findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
        expect(screen.getByRole('button', { name: 'Réessayer' })).toBeEnabled()
      },
    )

    it('shows the report once « Réessayer » gets an answer', async () => {
      server.use(...eventFound(villageFairOpen), eventReportFailsOnce('networkError'), eventReportFound(oneSaleOfFourEuros))
      const { user } = renderAppAt(reportPage)

      await user.click(await screen.findByRole('button', { name: 'Réessayer' }))

      expect(await findReportTitle('Bilan provisoire')).toBeInTheDocument()
      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '4,00 €'])
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('says « Le bilan sera disponible une fois la buvette ouverte. » for an event in preparation, without asking for a report', async () => {
      server.use(...eventFound(villageFair))

      renderAppAt(reportPage)

      expect(await screen.findByText(NOT_YET)).toBeInTheDocument()
      expect(requestsSent().filter(({ path }) => path.endsWith('/report'))).toEqual([])
    })

    it('says « Le bilan sera disponible une fois la buvette ouverte. » when the API answers that the stand is not open', async () => {
      server.use(...eventFound(villageFairOpen), eventReportRefused('EVENT_NOT_OPEN'))

      renderAppAt(reportPage)

      expect(await screen.findByText(NOT_YET)).toBeInTheDocument()
    })

    it('shows that the event does not exist', async () => {
      server.use(...eventNotFound(villageFair.id))

      renderAppAt(reportPage)

      expect(await screen.findByRole('heading', { level: 1, name: 'Événement introuvable' })).toBeInTheDocument()
    })

    it('sends the organizer to the login page when the session expired', async () => {
      server.use(...eventFound(villageFairOpen), eventReportUnauthorizedOnce(), eventReportFound(oneSaleOfFourEuros))

      renderAppAt(reportPage)

      expect(await screen.findByText('Votre session a expiré, reconnectez-vous')).toBeInTheDocument()
      expect(currentPath()).toBe('/admin/login')
    })

    it('comes back to the report after logging in again', async () => {
      server.use(...eventFound(villageFairOpen), eventReportUnauthorizedOnce(), eventReportFound(oneSaleOfFourEuros))
      const { user } = renderAppAt(reportPage)
      await screen.findByText('Votre session a expiré, reconnectez-vous')

      await signIn(user)

      expect(await findReportTitle('Bilan provisoire')).toBeInTheDocument()
      expect(currentPath()).toBe(reportPage)
    })
  })

  describe('the report page', () => {
    it('goes back to the event page from « Retour à l\'événement »', async () => {
      const { user } = await showTheProvisionalReport(oneSaleOfFourEuros)

      expect(screen.queryByRole('link', { name: 'Retour à mes événements' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('link', { name: "Retour à l'événement" }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Village fair' })).toBeInTheDocument()
      expect(currentPath()).toBe(eventPage)
    })

    it('names the browser tab « Bilan provisoire – Village fair – Caisse buvette »', async () => {
      await showTheProvisionalReport(oneSaleOfFourEuros)

      await waitFor(() => expect(document.title).toBe('Bilan provisoire – Village fair – Caisse buvette'))
    })

    it('names the browser tab « Bilan – Village fair – Caisse buvette » once the stand is closed', async () => {
      showTheReport(villageFairClosed, final(oneSaleOfFourEuros))

      await findReportTitle('Bilan')

      await waitFor(() => expect(document.title).toBe('Bilan – Village fair – Caisse buvette'))
    })

    it('puts the focus on its title to announce the page', async () => {
      await showTheProvisionalReport(oneSaleOfFourEuros)

      await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Bilan provisoire' })).toHaveFocus())
    })

    it('opens the link « Bilan » of the event page on the report page', async () => {
      server.use(...eventFound(villageFairClosed), eventReportFound(final(oneSaleOfFourEuros)))
      const { user } = renderAppAt(eventPage)

      await user.click(await screen.findByRole('link', { name: 'Bilan' }))

      expect(await findReportTitle('Bilan')).toBeInTheDocument()
      expect(currentPath()).toBe(reportPage)
    })
  })
})
