import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined'
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined'
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef } from 'react'
import type { ListedSaleView } from '../api/organizerApi'
import { countOf } from '../format/counts'
import { formatDateTime, formatDay, formatTime } from '../format/dates'
import { formatCents } from '../format/euros'
import { Banner } from '../ui/Banner'
import { CancelASaleAfterwards, type CancellationAnswer } from './CancelASaleAfterwards'

const paymentMethods = {
  CASH: { label: 'Espèces', icon: <PaymentsOutlined aria-hidden fontSize="small" /> },
  CARD: { label: 'Carte', icon: <CreditCardOutlined aria-hidden fontSize="small" /> },
}

const unstyledList = { m: 0, p: 0, listStyle: 'none' }

// One message of cancellation at a time in the page, in the sale it speaks of.
export type CancellationNotice = { saleId: string; answer: CancellationAnswer }

export type SaleCancelling = {
  notice: CancellationNotice | undefined
  onAnswered: (saleId: string, answer: CancellationAnswer) => void
  onShowTheReport: () => void
}

type Props = { sale: ListedSaleView; cancelling: SaleCancelling }

// Folded at first, each sale opens and folds on its own: the region it opens is named after its summary.
export function ListedSale({ sale, cancelling }: Props) {
  const summaryId = useId()
  const detailsId = useId()
  const noticeRef = useRef<HTMLDivElement>(null)
  const notice = cancelling.notice?.saleId === sale.id ? cancelling.notice : undefined
  const paidAt = new Date(sale.paidAt)
  const cancelled = sale.cancelledAt !== undefined
  const paymentMethod = paymentMethods[sale.paymentMethod]

  // The organizer is often far down the list: the message is read where the sale is, which keeps its place.
  useEffect(() => {
    if (notice !== undefined) noticeRef.current?.focus()
  }, [notice])

  return (
    <Accordion
      variant="outlined"
      disableGutters
      slotProps={{ heading: { component: 'h5' }, transition: { unmountOnExit: true } }}
    >
      <AccordionSummary
        id={summaryId}
        aria-controls={detailsId}
        expandIcon={<ExpandMoreOutlined aria-hidden />}
        sx={{ color: cancelled ? 'text.secondary' : undefined }}
      >
        {/* The spaces between the pieces stay in the JSX: they separate the words of the button's accessible name. */}
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, flexGrow: 1 }}>
          <Box component="span" sx={{ fontWeight: 500 }}>
            {formatTime(paidAt)}
          </Box>{' '}
          <Stack component="span" direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            {paymentMethod.icon}
            <span>{paymentMethod.label}</span>
          </Stack>{' '}
          {sale.cancelledAt !== undefined && (
            <>
              <span>{cancellation(sale.paidAt, sale.cancelledAt)}</span>{' '}
            </>
          )}
          <Box component={cancelled ? 's' : 'span'} sx={{ ml: 'auto', pr: 1 }}>
            {formatCents(sale.totalCents)}
          </Box>
        </Stack>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1}>
          <Stack component="ul" spacing={0.5} sx={unstyledList}>
            {sale.lines.map((line) => (
              <Typography component="li" key={line.name}>
                {line.quantity} × {line.name}
              </Typography>
            ))}
            {sale.cups > 0 && <Typography component="li">{countOf(sale.cups, 'gobelet', 'gobelets')}</Typography>}
          </Stack>
          <CancelASaleAfterwards sale={sale} onAnswered={(answer) => cancelling.onAnswered(sale.id, answer)} />
          {notice !== undefined && (
            <Box ref={noticeRef} tabIndex={-1} sx={{ borderRadius: 1 }}>
              <CancellationMessage answer={notice.answer} onShowTheReport={cancelling.onShowTheReport} />
            </Box>
          )}
        </Stack>
      </AccordionDetails>
    </Accordion>
  )
}

function CancellationMessage({ answer, onShowTheReport }: { answer: CancellationAnswer; onShowTheReport: () => void }) {
  switch (answer) {
    case 'cancelled':
      return (
        <Banner
          tone="success"
          action={
            <Button variant="tonal" onClick={onShowTheReport}>
              Voir le bilan
            </Button>
          }
        >
          Vente annulée : elle ne compte plus dans le bilan.
        </Banner>
      )
    case 'alreadyCancelled':
      return <Banner tone="error">Cette vente est déjà annulée.</Banner>
    case 'notFound':
      return <Banner tone="error">Vente introuvable : elle n'est pas annulée.</Banner>
  }
}

// "Annulée à 15:44" on the day of the sale, "Annulée le 14/06/2027 à 10:05" on another day.
function cancellation(paidAt: string, cancelledAt: string): string {
  const cancelledInstant = new Date(cancelledAt)
  return formatDay(cancelledInstant) === formatDay(new Date(paidAt))
    ? `Annulée à ${formatTime(cancelledInstant)}`
    : `Annulée le ${formatDateTime(cancelledAt)}`
}
