import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef } from 'react'
import type { CashRegisterView } from '../api/volunteerApi'
import { formatCents } from '../format/euros'

export function CashRegister({ view }: { view: CashRegisterView }) {
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => titleRef.current?.focus(), [])

  return (
    <Stack spacing={2}>
      <Typography variant="h1" ref={titleRef} tabIndex={-1}>
        {view.eventName}
      </Typography>
      <Typography variant="h2" id="cash-register-menu-title">
        Carte
      </Typography>
      <List aria-labelledby="cash-register-menu-title" disablePadding>
        {view.menu.map((item) => (
          <ListItem key={item.id} divider sx={{ minHeight: 56, justifyContent: 'space-between', gap: 2 }}>
            <Typography>{item.name}</Typography>
            <Typography>{formatCents(item.priceCents)}</Typography>
          </ListItem>
        ))}
      </List>
    </Stack>
  )
}
