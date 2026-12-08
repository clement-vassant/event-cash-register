import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import type { Link } from '../api/links'
import { volunteerApi, type CashRegisterView, type Order, type OrderView } from '../api/volunteerApi'
import { formatCents } from '../format/euros'
import { CupsRow } from './CupsRow'
import { EMPTY_ORDER, forgetOrder, keepOrder, keepSale, keptOrder, keptSaleId } from './orderInProgress'
import { orderRefusalOf } from './orderRefusals'
import { OrderItemRow } from './OrderItemRow'
import {
  OrderTotalBar,
  type OrderNotice,
  type Payment,
  type PaymentRelation,
  type Pricing,
} from './OrderTotalBar'
import { randomUuid } from './volunteerSession'

export type CashRegisterExit = 'sessionExpired' | 'eventGone'

type Props = {
  view: CashRegisterView
  eventId: string
  token: string
  onExit: (exit: CashRegisterExit) => void
}

export function CashRegister({ view, eventId, token, onExit }: Props) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const menuTitleRef = useRef<HTMLHeadingElement>(null)
  const link = view._links.takeAnOrder

  useEffect(() => titleRef.current?.focus(), [])

  return (
    <Stack spacing={2}>
      <Typography variant="h1" ref={titleRef} tabIndex={-1}>
        {view.eventName}
      </Typography>
      <Typography variant="h2" id="cash-register-menu-title" ref={menuTitleRef} tabIndex={-1}>
        Carte
      </Typography>
      {link === undefined ? (
        <List aria-labelledby="cash-register-menu-title" disablePadding>
          {view.menu.map((item) => (
            <ListItem key={item.id} divider sx={{ justifyContent: 'space-between', gap: 2 }}>
              <Typography>{item.name}</Typography>
              <Typography>{formatCents(item.priceCents)}</Typography>
            </ListItem>
          ))}
        </List>
      ) : (
        <TakeAnOrder
          view={view}
          link={link}
          eventId={eventId}
          token={token}
          onExit={onExit}
          onCleared={() => menuTitleRef.current?.focus()}
        />
      )}
    </Stack>
  )
}

type TakeAnOrderProps = Props & { link: Link; onCleared: () => void }

function TakeAnOrder({ view, link, eventId, token, onExit, onCleared }: TakeAnOrderProps) {
  const [order, setOrder] = useState<Order>(() => keptOrder(eventId))
  const [pricing, setPricing] = useState<Pricing>({ kind: 'computing' })
  const [lastPriced, setLastPriced] = useState<OrderView | undefined>(undefined)
  const [payment, setPayment] = useState<Payment>({ kind: 'idle' })
  const [notice, setNotice] = useState<OrderNotice | undefined>(undefined)
  // Answers may come back out of order: only the one to the last order sent is shown.
  const lastCall = useRef(0)

  async function price(next: Order) {
    const call = ++lastCall.current
    setPricing({ kind: 'computing' })
    try {
      const response = await volunteerApi.takeAnOrder(link, token, next)
      if (call !== lastCall.current) return
      if (response.status === 200) {
        const priced = response.body as OrderView
        setPricing({ kind: 'priced', order: priced })
        setLastPriced(priced)
        return
      }
      const refusal = orderRefusalOf(response)
      if (refusal.kind === 'sessionExpired') {
        onExit('sessionExpired')
      } else if (refusal.kind === 'eventGone') {
        forgetOrder(eventId)
        onExit('eventGone')
      } else if (refusal.kind === 'staleOrder') {
        startAnEmptyOrder('staleOrderEmptied')
      } else {
        setPricing({ kind: 'unreachable' })
      }
    } catch {
      if (call === lastCall.current) setPricing({ kind: 'unreachable' })
    }
  }

  function startAnEmptyOrder(reason: OrderNotice) {
    forgetOrder(eventId)
    setOrder(EMPTY_ORDER)
    setLastPriced(undefined)
    setPayment({ kind: 'idle' })
    setNotice(reason)
    void price(EMPTY_ORDER)
  }

  async function pay(relation: PaymentRelation, retried: boolean) {
    if (pricing.kind !== 'priced') return
    const link = pricing.order._links[relation]
    if (link === undefined) return
    const saleId = keptSaleId(eventId) ?? randomUuid()
    keepSale(eventId, order, saleId)
    setNotice(undefined)
    setPayment({ kind: 'recording', relation, retried })
    try {
      const response = await volunteerApi.payAnOrder(link, token, { saleId, ...order })
      if (response.status === 201) {
        startAnEmptyOrder('saleRecorded')
        onCleared()
        return
      }
      const refusal = orderRefusalOf(response)
      if (refusal.kind === 'sessionExpired') {
        onExit('sessionExpired')
      } else if (refusal.kind === 'eventGone') {
        forgetOrder(eventId)
        onExit('eventGone')
      } else if (refusal.kind === 'staleOrder') {
        startAnEmptyOrder('staleOrderEmptied')
      } else if (refusal.kind === 'saleAlreadyRecorded') {
        // The id is drawn anew at each change of the order: a sale under it means this very order was already paid.
        startAnEmptyOrder('saleAlreadyRecorded')
        onCleared()
      } else {
        setPayment({ kind: 'unconfirmed', relation })
      }
    } catch {
      setPayment({ kind: 'unconfirmed', relation })
    }
  }

  // The kept order is priced once, when the cash register opens: later changes price themselves.
  const sendKeptOrder = useRef(() => void price(order))
  useEffect(() => sendKeptOrder.current(), [])

  function change(next: Order) {
    keepOrder(eventId, next)
    setOrder(next)
    setPayment({ kind: 'idle' })
    setNotice(undefined)
    void price(next)
  }

  function withQuantity(itemId: string, quantity: number): Order {
    const quantities = { ...order.quantities, [itemId]: quantity }
    if (quantity === 0) delete quantities[itemId]
    return { ...order, quantities }
  }

  function clear() {
    forgetOrder(eventId)
    setOrder(EMPTY_ORDER)
    setPayment({ kind: 'idle' })
    setNotice(undefined)
    onCleared()
    void price(EMPTY_ORDER)
  }

  const computing = pricing.kind === 'computing'
  // Without an answer to the last change, an amount would no longer match the quantity next to it.
  const unreachable = pricing.kind === 'unreachable'
  const amountOf = (itemId: string) =>
    unreachable ? undefined : lastPriced?.lines.find((line) => line.menuItemId === itemId)?.amountCents
  const paying = payment.kind === 'card' || payment.kind === 'recording'
  const isEmpty = Object.keys(order.quantities).length === 0 && order.cups === 0

  return (
    <>
      <List aria-labelledby="cash-register-menu-title" disablePadding>
        {view.menu.map((item) => {
          const quantity = order.quantities[item.id] ?? 0
          return (
            <OrderItemRow
              key={item.id}
              item={item}
              quantity={quantity}
              amountCents={amountOf(item.id)}
              computing={computing}
              disabled={paying}
              onAdd={() => change(withQuantity(item.id, quantity + 1))}
              onRemove={() => change(withQuantity(item.id, quantity - 1))}
            />
          )
        })}
      </List>
      {view.lendsCups && (
        <CupsRow
          cupDepositCents={view.cupDepositCents}
          cups={order.cups}
          amountCents={unreachable || lastPriced?.cups === 0 ? undefined : lastPriced?.cupDepositTotalCents}
          computing={computing}
          disabled={paying}
          onAdd={() => change({ ...order, cups: order.cups + 1 })}
          onRemove={() => change({ ...order, cups: order.cups - 1 })}
        />
      )}
      <OrderTotalBar
        pricing={pricing}
        payments={unreachable ? {} : (lastPriced?._links ?? {})}
        payment={payment}
        notice={notice}
        canClear={!isEmpty}
        onRetry={() => void price(order)}
        onClear={clear}
        onPay={(relation) => void pay(relation, false)}
        onChooseCard={() => {
          setNotice(undefined)
          setPayment({ kind: 'card' })
        }}
        onCancelCard={() => setPayment({ kind: 'idle' })}
        onRetrySale={() => payment.kind === 'unconfirmed' && void pay(payment.relation, true)}
      />
    </>
  )
}
