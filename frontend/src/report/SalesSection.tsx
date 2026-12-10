import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { ListedSaleView } from '../api/organizerApi'
import { Banner } from '../ui/Banner'
import { ListedSale } from './ListedSale'
import { salesByDay, type SalesOfADay } from './salesByDay'

const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

type Props = { sales: ListedSaleView[] | 'unread'; reading: boolean; onRetry: () => void }

// Without any sale, the report already says « Aucune vente enregistrée. »: the section adds nothing to it.
export function SalesSection({ sales, reading, onRetry }: Props) {
  const titleId = useId()
  if (sales !== 'unread' && sales.length === 0) return null

  return (
    <Paper component="section" variant="outlined" aria-labelledby={titleId} sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Typography variant="h2" id={titleId}>
          Ventes
        </Typography>
        {sales !== 'unread' ? (
          // Keyed by its oldest sale, which a new sale never displaces: the sales open in it stay open after « Actualiser ».
          salesByDay(sales).map((day) => <SalesOfDay key={day.sales[day.sales.length - 1].id} day={day} />)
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

function SalesOfDay({ day }: { day: SalesOfADay }) {
  const dayId = useId()
  return (
    <Stack spacing={1}>
      <Typography variant="h3" id={dayId}>
        {day.day}
      </Typography>
      <Stack component="ul" aria-labelledby={dayId} spacing={1} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {day.sales.map((sale) => (
          <li key={sale.id}>
            <ListedSale sale={sale} />
          </li>
        ))}
      </Stack>
    </Stack>
  )
}
