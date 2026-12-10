import Chip from '@mui/material/Chip'
import type { EventStatus } from '../api/organizerApi'

const CHIPS: Record<EventStatus, { label: string; color: 'preparation' | 'open' | 'default' }> = {
  IN_PREPARATION: { label: 'En préparation', color: 'preparation' },
  OPEN: { label: 'Ouverte', color: 'open' },
  CLOSED: { label: 'Clôturée', color: 'default' },
}

export function EventStatusChip({ status }: { status: EventStatus }) {
  const { label, color } = CHIPS[status]
  return <Chip label={label} color={color} />
}
