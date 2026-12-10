import LockOutlined from '@mui/icons-material/LockOutlined'
import Chip from '@mui/material/Chip'
import type { ReactElement } from 'react'
import type { EventStatus } from '../api/organizerApi'

const CHIPS: Record<EventStatus, { label: string; color: 'preparation' | 'open' | 'default'; icon?: ReactElement }> = {
  IN_PREPARATION: { label: 'En préparation', color: 'preparation' },
  OPEN: { label: 'Ouverte', color: 'open' },
  CLOSED: { label: 'Clôturée', color: 'default', icon: <LockOutlined aria-hidden /> },
}

export function EventStatusChip({ status }: { status: EventStatus }) {
  const { label, color, icon } = CHIPS[status]
  return <Chip label={label} color={color} icon={icon} />
}
