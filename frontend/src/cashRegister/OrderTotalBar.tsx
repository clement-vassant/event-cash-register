import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import type { OrderView } from '../api/volunteerApi'
import { formatCents } from '../format/euros'
import { Banner } from '../ui/Banner'
import { SERVER_UNREACHABLE } from './EnterTheCashRegister'

export type Pricing = { kind: 'computing' } | { kind: 'priced'; order: OrderView } | { kind: 'unreachable' }

type Props = {
  pricing: Pricing
  staleOrderEmptied: boolean
  canClear: boolean
  onRetry: () => void
  onClear: () => void
}

const STALE_ORDER = "Cette commande n'était plus valable : elle a été vidée."

export function OrderTotalBar({ pricing, staleOrderEmptied, canClear, onRetry, onClear }: Props) {
  const [confirming, setConfirming] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const clearRef = useRef<HTMLButtonElement>(null)
  const wasConfirming = useRef(false)

  useEffect(() => {
    if (confirming) cancelRef.current?.focus()
    else if (wasConfirming.current) clearRef.current?.focus()
    wasConfirming.current = confirming
  }, [confirming])

  function clear() {
    setConfirming(false)
    onClear()
  }

  const emptyOrder = pricing.kind === 'priced' && pricing.order.lines.length === 0 && pricing.order.cups === 0

  return (
    <Box
      component="section"
      aria-label="Commande"
      sx={(theme) => ({
        position: 'sticky',
        bottom: 0,
        zIndex: 1,
        p: 2,
        bgcolor: (theme.vars ?? theme).palette.m3.surfaceContainer,
      })}
    >
      <Stack spacing={2}>
        {staleOrderEmptied && <Banner tone="info">{STALE_ORDER}</Banner>}
        {pricing.kind === 'unreachable' && (
          <Stack spacing={1}>
            <Banner tone="error">{SERVER_UNREACHABLE}</Banner>
            <Button variant="tonal" onClick={onRetry} sx={{ alignSelf: 'flex-start' }}>
              Réessayer
            </Button>
          </Stack>
        )}
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <Stack>
            {emptyOrder && (
              <Typography variant="body2" color="text.secondary">
                Commande vide
              </Typography>
            )}
            <Typography
              role="status"
              aria-busy={pricing.kind === 'computing'}
              variant="h6"
              component="p"
              sx={{ color: pricing.kind === 'computing' ? 'text.disabled' : undefined }}
            >
              Total : {totalText(pricing)}
            </Typography>
          </Stack>
          {confirming ? (
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <Typography>Vider la commande ?</Typography>
              <Button variant="contained" onClick={clear}>
                Vider
              </Button>
              <Button variant="text" ref={cancelRef} onClick={() => setConfirming(false)}>
                Annuler
              </Button>
            </Stack>
          ) : (
            canClear && (
              <Button variant="outlined" ref={clearRef} onClick={() => setConfirming(true)}>
                Vider la commande
              </Button>
            )
          )}
        </Stack>
      </Stack>
    </Box>
  )
}

function totalText(pricing: Pricing): string {
  if (pricing.kind === 'computing') return 'Calcul…'
  if (pricing.kind === 'unreachable') return '—'
  return formatCents(pricing.order.totalCents)
}
