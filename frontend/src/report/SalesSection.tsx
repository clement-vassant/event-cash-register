import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { ListedSaleView } from '../api/organizerApi'
import { Banner } from '../ui/Banner'
import { ListedSale, type SaleCancelling } from './ListedSale'
import { salesByDay, type SalesOfADay, type SalesOfAnHour } from './salesByDay'

const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

type Props = { sales: ListedSaleView[] | 'unread'; reading: boolean; onRetry: () => void; cancelling: SaleCancelling }

// Without any sale, the report already says « Aucune vente enregistrée. »: the section adds nothing to it.
export function SalesSection({ sales, reading, onRetry, cancelling }: Props) {
  const titleId = useId()
  if (sales !== 'unread' && sales.length === 0) return null

  return (
    <Paper component="section" variant="outlined" aria-labelledby={titleId} sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Typography variant="h2" id={titleId}>
          Ventes
        </Typography>
        {sales !== 'unread' ? (
          salesByDay(sales).map((day) => <SalesOfDay key={oldestOf(day.hours.at(-1)!)} day={day} cancelling={cancelling} />)
        ) : reading ? (
          <Typography role="status">Chargement des ventes…</Typography>
        ) : (
          <Banner
            tone="error"
            action={
              <Button variant="tonal" onClick={onRetry}>
                Réessayer
              </Button>
            }
          >
            {SERVER_UNREACHABLE}
          </Banner>
        )}
      </Stack>
    </Paper>
  )
}

function SalesOfDay({ day, cancelling }: { day: SalesOfADay; cancelling: SaleCancelling }) {
  const dayId = useId()
  return (
    <Stack role="group" aria-labelledby={dayId} spacing={1.5}>
      <Typography variant="h3" id={dayId}>
        {day.day}
      </Typography>
      {day.hours.map((hour) => (
        <SalesOfHour key={oldestOf(hour)} hour={hour} cancelling={cancelling} />
      ))}
    </Stack>
  )
}

function SalesOfHour({ hour, cancelling }: { hour: SalesOfAnHour; cancelling: SaleCancelling }) {
  const hourId = useId()
  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2" component="h4" id={hourId} sx={{ color: 'text.secondary' }}>
        {hour.hour}
      </Typography>
      <Stack component="ul" aria-labelledby={hourId} spacing={1} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {hour.sales.map((sale) => (
          <li key={sale.id}>
            <ListedSale sale={sale} cancelling={cancelling} />
          </li>
        ))}
      </Stack>
    </Stack>
  )
}

// A group is keyed by its oldest sale, which a new sale never displaces: the sales open in it stay open after « Actualiser ».
function oldestOf(hour: SalesOfAnHour): string {
  return hour.sales[hour.sales.length - 1].id
}
