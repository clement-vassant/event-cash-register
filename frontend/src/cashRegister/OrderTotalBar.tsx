import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined'
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import type { OrderView } from '../api/volunteerApi'
import { formatCents } from '../format/euros'
import { Banner } from '../ui/Banner'
import { LinkButton } from '../ui/LinkButton'
import { SERVER_UNREACHABLE } from './EnterTheCashRegister'
import { PayByCard, RECORDING } from './PayByCard'

export type Pricing = { kind: 'computing' } | { kind: 'priced'; order: OrderView } | { kind: 'unreachable' }

export type PaymentLinks = OrderView['_links']
export type PaymentRelation = keyof PaymentLinks

export type Payment =
  | { kind: 'idle' }
  | { kind: 'card' }
  | { kind: 'recording'; relation: PaymentRelation; retried: boolean }
  | { kind: 'unconfirmed'; relation: PaymentRelation }

export type OrderNotice = 'saleRecorded' | 'staleOrderEmptied' | 'saleNotRecorded'

type Props = {
  pricing: Pricing
  payments: PaymentLinks
  payment: Payment
  notice: OrderNotice | undefined
  canClear: boolean
  onRetry: () => void
  onClear: () => void
  onPay: (relation: PaymentRelation) => void
  onChooseCard: () => void
  onCancelCard: () => void
  onRetrySale: () => void
}

const NOTICES = {
  saleRecorded: <Banner tone="success">Vente enregistrée</Banner>,
  staleOrderEmptied: <Banner tone="info">Cette commande n'était plus valable : elle a été vidée.</Banner>,
  saleNotRecorded: <Banner tone="error">Cette vente n'a pas pu être enregistrée. Encaissez à nouveau.</Banner>,
}
const SALE_MAYBE_NOT_RECORDED =
  "Impossible de joindre le serveur. La vente n'est peut-être pas enregistrée : réessayez."

export function OrderTotalBar({
  pricing,
  payments,
  payment,
  notice,
  canClear,
  onRetry,
  onClear,
  onPay,
  onChooseCard,
  onCancelCard,
  onRetrySale,
}: Props) {
  const [confirming, setConfirming] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const clearRef = useRef<HTMLButtonElement>(null)
  const cashRef = useRef<HTMLButtonElement>(null)
  const cardRef = useRef<HTMLButtonElement>(null)
  const retrySaleRef = useRef<HTMLButtonElement>(null)
  const wasConfirming = useRef(false)
  const previousPayment = useRef(payment.kind)

  useEffect(() => {
    if (confirming) cancelRef.current?.focus()
    else if (wasConfirming.current) clearRef.current?.focus()
    wasConfirming.current = confirming
  }, [confirming])

  useEffect(() => {
    if (payment.kind === 'unconfirmed') retrySaleRef.current?.focus()
    else if (payment.kind === 'idle' && previousPayment.current === 'card') cardRef.current?.focus()
    previousPayment.current = payment.kind
  }, [payment.kind])

  useEffect(() => {
    if (notice === 'saleNotRecorded') cashRef.current?.focus()
  }, [notice])

  function clear() {
    setConfirming(false)
    onClear()
  }

  const emptyOrder = pricing.kind === 'priced' && pricing.order.lines.length === 0 && pricing.order.cups === 0
  const recording = payment.kind === 'recording'
  const cardStep = payment.kind === 'card' || (recording && payment.relation === 'payAnOrderByCard' && !payment.retried)
  const retryingSale = payment.kind === 'unconfirmed' || (recording && payment.retried)
  const paymentsOnHold = recording || pricing.kind === 'computing'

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
      {cardStep && pricing.kind === 'priced' ? (
        <PayByCard
          amountCents={pricing.order.totalCents}
          link={payments.payAnOrderByCard}
          recording={recording}
          onAccepted={() => onPay('payAnOrderByCard')}
          onCancel={onCancelCard}
        />
      ) : (
        <Stack spacing={2}>
          {notice !== undefined && NOTICES[notice]}
          {payment.kind === 'unconfirmed' && <Banner tone="error">{SALE_MAYBE_NOT_RECORDED}</Banner>}
          {pricing.kind === 'unreachable' && (
            <Stack spacing={1}>
              <Banner tone="error">{SERVER_UNREACHABLE}</Banner>
              <Button variant="tonal" onClick={onRetry} sx={{ alignSelf: 'flex-start' }}>
                Réessayer
              </Button>
            </Stack>
          )}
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
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography sx={{ flexGrow: 1 }}>Vider la commande ?</Typography>
              <Button variant="contained" onClick={clear}>
                Vider
              </Button>
              <Button variant="text" ref={cancelRef} onClick={() => setConfirming(false)}>
                Annuler
              </Button>
            </Stack>
          ) : (
            <Stack spacing={1}>
              {retryingSale ? (
                <Button variant="contained" ref={retrySaleRef} disabled={recording} onClick={onRetrySale}>
                  {recording ? RECORDING : 'Réessayer'}
                </Button>
              ) : (
                <Stack direction="row" spacing={1}>
                  <LinkButton
                    variant="contained"
                    ref={cashRef}
                    link={payments.payAnOrderInCash}
                    disabled={paymentsOnHold}
                    startIcon={<PaymentsOutlined aria-hidden />}
                    onFollow={() => onPay('payAnOrderInCash')}
                    sx={{ flex: 1 }}
                  >
                    {recording ? RECORDING : 'Espèces'}
                  </LinkButton>
                  <LinkButton
                    variant="contained"
                    ref={cardRef}
                    link={payments.payAnOrderByCard}
                    disabled={paymentsOnHold}
                    startIcon={<CreditCardOutlined aria-hidden />}
                    onFollow={onChooseCard}
                    sx={{ flex: 1 }}
                  >
                    Carte
                  </LinkButton>
                </Stack>
              )}
              {canClear && (
                <Button variant="text" ref={clearRef} disabled={recording} onClick={() => setConfirming(true)}>
                  Vider la commande
                </Button>
              )}
            </Stack>
          )}
        </Stack>
      )}
    </Box>
  )
}

function totalText(pricing: Pricing): string {
  if (pricing.kind === 'computing') return 'Calcul…'
  if (pricing.kind === 'unreachable') return '—'
  return formatCents(pricing.order.totalCents)
}
