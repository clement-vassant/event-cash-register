import { screen, waitFor, within } from '@testing-library/react'
import {
  cancelASaleAfterwardsHref,
  eventFound,
  eventReportFound,
  eventSelfHref,
  listedSale,
  listTheSalesHref,
  organizerSession,
  saleCancellationFailsOnce,
  saleCancellationPending,
  saleCancellationRefused,
  saleCancellationUnauthorizedOnce,
  salesCancelledAfterwards,
  salesListFailsOnce,
  showTheEventReportHref,
  villageFair,
  villageFairClosed,
  villageFairOpen,
  type EventReport,
  type ListedSale,
} from '../test/organizerApi'
import {
  cancelTheSale,
  cancelTheSaleButton,
  confirmSaleCancellationButton,
  descriptionListPairs,
  eventReportPage,
  findReportTitle,
  findSaleCancellationDialog,
  findSaleMessage,
  findSalesRegion,
  keepTheSaleButton,
  openedSale,
  openSale,
  queryCancelTheSaleButton,
  querySaleCancellationDialog,
  readingAs,
  readingExactly,
  saleSummary,
  saleTimes,
  salesRegion,
  startCancellingTheSale,
  waitForSaleCancellationDialogToClose,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { requestsSent, requestsTo, server } from '../test/server'

const reportPage = eventReportPage(villageFair.id)

const CANCEL_THE_SALE_OF_1542 = 'Annuler la vente de 4,00 € en espèces de 15:42 ?'
const CANCEL_THE_SALE_OF_1550 = 'Annuler la vente de 2,50 € par carte de 15:50 ?'
const SALE_CANCELLED = 'Vente annulée : elle ne compte plus dans le bilan.'
const SALE_ALREADY_CANCELLED = 'Cette vente est déjà annulée.'
const SALE_NOT_FOUND = "Vente introuvable : elle n'est pas annulée."
const SALE_MAYBE_NOT_CANCELLED = "Impossible de joindre le serveur. La vente n'est peut-être pas annulée : réessayez."
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

// Built from local time, so that every time zone reads the same hours.
const onJune13At = (hours: number, minutes: number) => new Date(2027, 5, 13, hours, minutes).toISOString()

// « Fête du village » serves « Lemonade 25 cl » at 2,00 € and « Crêpe » at 2,50 €.
const newSales = () => ({
  cashSaleOf1542: listedSale({ paidAt: onJune13At(15, 42), paymentMethod: 'CASH', totalCents: 400 }),
  cardSaleOf1550: listedSale({
    paidAt: onJune13At(15, 50),
    paymentMethod: 'CARD',
    totalCents: 250,
    lines: [{ name: 'Crêpe', quantity: 1 }],
  }),
})

// The report of the sales of 15:42 and 15:50, as the back computes it.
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

// The same report once the sale of 15:42 is cancelled: the back no longer counts it.
const saleOf1542Cancelled: EventReport = {
  ...twoSales,
  salesCount: 1,
  totalPaidCents: 250,
  paidInCashCents: 0,
  expectedCashCents: 5000,
  lines: [
    { name: 'Lemonade 25 cl', quantitySold: 0, amountCents: 0 },
    { name: 'Crêpe', quantitySold: 1, amountCents: 250 },
  ],
  itemsTotalCents: 250,
  cancelledSalesCount: 1,
  cancelledSalesTotalCents: 400,
}

const final = (report: EventReport): EventReport => ({ ...report, provisional: false })

type Options = { event?: typeof villageFairOpen; report?: EventReport }

// The report of « Fête du village », with its sales listed under it, as the organizer opens it. The back's clock reads
// 22:30 when a sale is cancelled.
async function showTheSales(sales: ListedSale[], { event = villageFairOpen, report = twoSales }: Options = {}) {
  const back = salesCancelledAfterwards(sales, { cancelsAt: onJune13At(22, 30) })
  server.use(...eventFound(event), eventReportFound(report), ...back.handlers)
  const rendered = renderAppAt(reportPage)
  await findSalesRegion()
  return { ...rendered, back }
}

// The report the back computes once the sale is cancelled, read when the page reads everything again.
function reportOnceCancelled(report: EventReport = saleOf1542Cancelled) {
  server.use(eventReportFound(report))
}

function cancellationsSent() {
  return requestsSent().filter(({ method }) => method === 'DELETE')
}

function statusesOf(element: HTMLElement) {
  return within(element).queryAllByRole('status')
}

describe('Cancel a sale afterwards', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  describe('only a paid sale is offered to cancel', () => {
    it('offers « Annuler la vente » under the lines of the paid sale of 15:42, once it is open', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user } = await showTheSales([cashSaleOf1542])
      expect(within(salesRegion()).queryByRole('button', { name: 'Annuler la vente' })).not.toBeInTheDocument()

      await openSale(user, '15:42')

      const button = cancelTheSaleButton('15:42')
      expect(button).toBeEnabled()
      const line = within(openedSale('15:42')).getByText('2 × Lemonade 25 cl')
      expect(line.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('offers no « Annuler la vente » for the cancelled sale of 15:42, even open', async () => {
      const cancelled = listedSale({ paidAt: onJune13At(15, 42), cancelledAt: onJune13At(15, 44) })
      const { user } = await showTheSales([cancelled])

      await openSale(user, '15:42')

      expect(queryCancelTheSaleButton('15:42')).not.toBeInTheDocument()
    })

    it('offers no « Annuler la vente » for a paid sale that gives no cancelASaleAfterwards link', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user } = await showTheSales([{ ...cashSaleOf1542, _links: {} }])

      await openSale(user, '15:42')

      expect(queryCancelTheSaleButton('15:42')).not.toBeInTheDocument()
    })
  })

  describe('the sale is cancelled only once the organizer confirms', () => {
    it('asks « Annuler la vente de 4,00 € en espèces de 15:42 ? » with « Annuler la vente » and « Garder la vente », and sends nothing', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user, back } = await showTheSales([cashSaleOf1542])

      expect(await startCancellingTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)).toBeInTheDocument()

      expect(confirmSaleCancellationButton()).toBeEnabled()
      expect(keepTheSaleButton()).toBeEnabled()
      expect(cancellationsSent()).toEqual([])
      expect(back.cancelled()).toEqual([])
    })

    it('asks « Annuler la vente de 2,50 € par carte de 15:50 ? » for the sale of 15:50 paid by card', async () => {
      const { cashSaleOf1542, cardSaleOf1550 } = newSales()
      const { user } = await showTheSales([cardSaleOf1550, cashSaleOf1542])

      expect(await startCancellingTheSale(user, '15:50', CANCEL_THE_SALE_OF_1550)).toBeInTheDocument()
    })

    it('puts the focus on « Garder la vente »', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user } = await showTheSales([cashSaleOf1542])

      await startCancellingTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      await waitFor(() => expect(keepTheSaleButton()).toHaveFocus())
    })

    it('closes the dialog, sends nothing and still offers « Annuler la vente » when the organizer keeps the sale', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user, back } = await showTheSales([cashSaleOf1542])
      await startCancellingTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      await user.click(keepTheSaleButton())

      await waitForSaleCancellationDialogToClose()
      expect(cancelTheSaleButton('15:42')).toBeEnabled()
      expect(cancellationsSent()).toEqual([])
      expect(back.cancelled()).toEqual([])
    })

    it('keeps the sale when « Escape » is pressed', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user, back } = await showTheSales([cashSaleOf1542])
      await startCancellingTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      await user.keyboard('{Escape}')

      await waitForSaleCancellationDialogToClose()
      expect(cancellationsSent()).toEqual([])
      expect(back.cancelled()).toEqual([])
    })
  })

  describe('a cancelled sale stays listed, as cancelled', () => {
    it('follows the cancelASaleAfterwards link of the sale, with its method and without body', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user, back } = await showTheSales([cashSaleOf1542])

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      await waitFor(() => expect(back.cancelled()).toEqual([cashSaleOf1542.id]))
      const sent = requestsTo('DELETE', cancelASaleAfterwardsHref(villageFair.id, cashSaleOf1542.id))
      expect(sent).toHaveLength(1)
      expect(await sent[0].clone().text()).toBe('')
    })

    it('reads « Vente annulée : elle ne compte plus dans le bilan. » in the sale, which stays open in its place', async () => {
      const { cashSaleOf1542, cardSaleOf1550 } = newSales()
      const { user } = await showTheSales([cardSaleOf1550, cashSaleOf1542])
      reportOnceCancelled()

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      expect(await findSaleMessage('15:42', 'status')).toHaveTextContent(SALE_CANCELLED)
      await waitForSaleCancellationDialogToClose()
      expect(saleSummary('15:42')).toHaveAttribute('aria-expanded', 'true')
      expect(saleTimes()).toEqual(['15:50', '15:42'])
    })

    it('reads the sale as « Annulée à 22:30 », its total struck, without « Annuler la vente », once read again', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user } = await showTheSales([cashSaleOf1542])
      reportOnceCancelled()

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      const summary = await waitFor(() =>
        within(salesRegion()).getByRole('button', { name: readingAs('15:42 Espèces Annulée à 22:30 4,00 €') }),
      )
      expect(within(summary).getByText(readingExactly('4,00 €')).tagName).toBe('S')
      expect(queryCancelTheSaleButton('15:42')).not.toBeInTheDocument()
    })

    it('reads the event, the report and the sales again together, and the report no longer counts the sale', async () => {
      const { cashSaleOf1542, cardSaleOf1550 } = newSales()
      const { user } = await showTheSales([cardSaleOf1550, cashSaleOf1542])
      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '6,50 €'])
      reportOnceCancelled()

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      await waitFor(() => expect(descriptionListPairs()).toContainEqual(['Total encaissé', '2,50 €']))
      expect(screen.getByText(readingAs('1 vente annulée : 4,00 €'))).toBeInTheDocument()
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
      expect(requestsTo('GET', showTheEventReportHref(villageFair.id))).toHaveLength(2)
      expect(requestsTo('GET', listTheSalesHref(villageFair.id))).toHaveLength(2)
    })

    it('puts the focus on the message once the sale is cancelled', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user } = await showTheSales([cashSaleOf1542])
      reportOnceCancelled()

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      const message = await findSaleMessage('15:42', 'status')
      await waitForSaleCancellationDialogToClose()
      await waitFor(() => expect(document.activeElement).toContainElement(message))
    })

    it('puts the focus on the heading « Bilan provisoire » on « Voir le bilan »', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user } = await showTheSales([cashSaleOf1542])
      reportOnceCancelled()
      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)
      await findSaleMessage('15:42', 'status')
      await waitForSaleCancellationDialogToClose()

      await user.click(within(openedSale('15:42')).getByRole('button', { name: 'Voir le bilan' }))

      expect(screen.getByRole('heading', { level: 1, name: 'Bilan provisoire' })).toHaveFocus()
    })

    describe('« Calculé à »', () => {
      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date(2027, 5, 13, 22, 20))
      })

      afterEach(() => vi.useRealTimers())

      it('reads « Calculé à 22:30 » once the sale is cancelled at 22:30', async () => {
        const { cashSaleOf1542 } = newSales()
        const { user } = await showTheSales([cashSaleOf1542])
        expect(screen.getByText(readingExactly('Calculé à 22:20'))).toBeInTheDocument()
        reportOnceCancelled()
        vi.setSystemTime(new Date(2027, 5, 13, 22, 30))

        await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

        expect(await screen.findByText(readingExactly('Calculé à 22:30'))).toBeInTheDocument()
      })
    })
  })

  describe('the organizer cancels a sale while the stand is open and once it is closed', () => {
    it('cancels the sale of 15:42 once the stand is closed, and « Voir le bilan » leads to « Bilan »', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user, back } = await showTheSales([cashSaleOf1542], {
        event: villageFairClosed,
        report: final(twoSales),
      })
      expect(await findReportTitle('Bilan')).toBeInTheDocument()
      reportOnceCancelled(final(saleOf1542Cancelled))

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      expect(await findSaleMessage('15:42', 'status')).toHaveTextContent(SALE_CANCELLED)
      expect(back.cancelled()).toEqual([cashSaleOf1542.id])
      await waitFor(() => expect(descriptionListPairs()).toContainEqual(['Total encaissé', '2,50 €']))
      await waitForSaleCancellationDialogToClose()
      await user.click(within(openedSale('15:42')).getByRole('button', { name: 'Voir le bilan' }))
      expect(screen.getByRole('heading', { level: 1, name: 'Bilan' })).toHaveFocus()
    })
  })

  describe('a sale already cancelled is not cancelled again', () => {
    it('reads « Cette vente est déjà annulée. » in the sale, then the sale read again as « Annulée à 15:44 »', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user, back } = await showTheSales([cashSaleOf1542])
      back.cancelledMeanwhile(cashSaleOf1542.id, onJune13At(15, 44))

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      expect(await findSaleMessage('15:42', 'alert')).toHaveTextContent(SALE_ALREADY_CANCELLED)
      expect(
        await waitFor(() =>
          within(salesRegion()).getByRole('button', { name: readingAs('15:42 Espèces Annulée à 15:44 4,00 €') }),
        ),
      ).toHaveAttribute('aria-expanded', 'true')
      expect(queryCancelTheSaleButton('15:42')).not.toBeInTheDocument()
      expect(back.cancelled()).toEqual([])
    })

    it('shows one cancellation message at a time in the page', async () => {
      const { cashSaleOf1542, cardSaleOf1550 } = newSales()
      const { user, back } = await showTheSales([cardSaleOf1550, cashSaleOf1542])
      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)
      await findSaleMessage('15:42', 'status')
      await waitForSaleCancellationDialogToClose()
      back.cancelledMeanwhile(cardSaleOf1550.id, onJune13At(15, 51))

      await cancelTheSale(user, '15:50', CANCEL_THE_SALE_OF_1550)

      expect(await findSaleMessage('15:50', 'alert')).toHaveTextContent(SALE_ALREADY_CANCELLED)
      expect(statusesOf(openedSale('15:42')).map((status) => status.textContent)).not.toContain(SALE_CANCELLED)
      expect(screen.queryByText(SALE_CANCELLED)).not.toBeInTheDocument()
    })
  })

  describe('only the sales of the event are cancelled', () => {
    it('closes the dialog and reads « Vente introuvable : elle n\'est pas annulée. » in the sale when the API does not find it', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user } = await showTheSales([cashSaleOf1542])
      server.use(saleCancellationRefused('SALE_NOT_FOUND'))

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      expect(await findSaleMessage('15:42', 'alert')).toHaveTextContent(SALE_NOT_FOUND)
      await waitForSaleCancellationDialogToClose()
    })
  })

  describe('while the sale is being cancelled', () => {
    it('reads « Annulation… » instead of « Annuler la vente », with « Garder la vente » inactive', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user } = await showTheSales([cashSaleOf1542])
      server.use(saleCancellationPending())

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      const dialog = await findSaleCancellationDialog(CANCEL_THE_SALE_OF_1542)
      expect(await within(dialog).findByRole('button', { name: 'Annulation…' })).toBeDisabled()
      expect(within(dialog).queryByRole('button', { name: 'Annuler la vente' })).not.toBeInTheDocument()
      expect(keepTheSaleButton()).toBeDisabled()
    })

    it('sends one cancellation when « Annuler la vente » is pressed twice in a row', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user } = await showTheSales([cashSaleOf1542])
      server.use(saleCancellationPending())
      await startCancellingTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      await user.dblClick(confirmSaleCancellationButton())

      await within(screen.getByRole('dialog')).findByRole('button', { name: 'Annulation…' })
      expect(cancellationsSent()).toHaveLength(1)
    })
  })

  describe('when the server cannot be reached', () => {
    it.each([
      ['the server fails', () => saleCancellationFailsOnce('serverError')],
      ['the server cannot be reached', () => saleCancellationFailsOnce('networkError')],
    ])(
      'reads « Impossible de joindre le serveur. La vente n\'est peut-être pas annulée : réessayez. » in the dialog, which still asks, with both buttons active, when %s',
      async (_, failure) => {
        const { cashSaleOf1542 } = newSales()
        const { user, back } = await showTheSales([cashSaleOf1542])
        server.use(failure())

        await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

        const dialog = await findSaleCancellationDialog(CANCEL_THE_SALE_OF_1542)
        expect(await within(dialog).findByRole('alert')).toHaveTextContent(SALE_MAYBE_NOT_CANCELLED)
        expect(confirmSaleCancellationButton()).toBeEnabled()
        expect(keepTheSaleButton()).toBeEnabled()
        expect(back.cancelled()).toEqual([])
      },
    )

    it('keeps the message, the figures and the sales on screen, with « Impossible de joindre le serveur. Réessayez. » above them, when the page cannot read them again', async () => {
      const { cashSaleOf1542, cardSaleOf1550 } = newSales()
      const { user, back } = await showTheSales([cardSaleOf1550, cashSaleOf1542])
      reportOnceCancelled()
      server.use(salesListFailsOnce('networkError'))

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      expect(await findSaleMessage('15:42', 'status')).toHaveTextContent(SALE_CANCELLED)
      const alert = await screen.findByText(SERVER_UNREACHABLE)
      expect(alert.closest('[role="alert"]')).not.toBeNull()
      expect(alert.compareDocumentPosition(salesRegion()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(descriptionListPairs()).toContainEqual(['Total encaissé', '6,50 €'])
      expect(saleTimes()).toEqual(['15:50', '15:42'])
      expect(back.cancelled()).toEqual([cashSaleOf1542.id])
    })
  })

  describe('when the organizer session has expired', () => {
    it('sends the organizer to the login page', async () => {
      const { cashSaleOf1542 } = newSales()
      const { user } = await showTheSales([cashSaleOf1542])
      server.use(saleCancellationUnauthorizedOnce())

      await cancelTheSale(user, '15:42', CANCEL_THE_SALE_OF_1542)

      expect(await screen.findByText('Votre session a expiré, reconnectez-vous')).toBeInTheDocument()
      expect(currentPath()).toBe('/admin/login')
      expect(querySaleCancellationDialog()).not.toBeInTheDocument()
    })
  })
})
