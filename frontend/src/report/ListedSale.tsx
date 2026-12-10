import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined'
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined'
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { ListedSaleView } from '../api/organizerApi'
import { countOf } from '../format/counts'
import { formatDateTime, formatDay, formatTime } from '../format/dates'
import { formatCents } from '../format/euros'

const paymentMethods = {
  CASH: { label: 'Espèces', icon: <PaymentsOutlined aria-hidden fontSize="small" /> },
  CARD: { label: 'Carte', icon: <CreditCardOutlined aria-hidden fontSize="small" /> },
}

const unstyledList = { m: 0, p: 0, listStyle: 'none' }

// Folded at first, each sale opens and folds on its own: the region it opens is named after its summary.
export function ListedSale({ sale }: { sale: ListedSaleView }) {
  const summaryId = useId()
  const detailsId = useId()
  const paidAt = new Date(sale.paidAt)
  const cancelled = sale.cancelledAt !== undefined
  const paymentMethod = paymentMethods[sale.paymentMethod]

  return (
    <Accordion
      variant="outlined"
      disableGutters
      slotProps={{ heading: { component: 'h4' }, transition: { unmountOnExit: true } }}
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
        <Stack component="ul" spacing={0.5} sx={unstyledList}>
          {sale.lines.map((line) => (
            <Typography component="li" key={line.name}>
              {line.quantity} × {line.name}
            </Typography>
          ))}
          {sale.cups > 0 && <Typography component="li">{countOf(sale.cups, 'gobelet', 'gobelets')}</Typography>}
        </Stack>
      </AccordionDetails>
    </Accordion>
  )
}

// "Annulée à 15:44" on the day of the sale, "Annulée le 14/06/2027 à 10:05" on another day.
function cancellation(paidAt: string, cancelledAt: string): string {
  const cancelledInstant = new Date(cancelledAt)
  return formatDay(cancelledInstant) === formatDay(new Date(paidAt))
    ? `Annulée à ${formatTime(cancelledInstant)}`
    : `Annulée le ${formatDateTime(cancelledAt)}`
}
