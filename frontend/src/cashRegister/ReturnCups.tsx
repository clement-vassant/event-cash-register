import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState } from 'react'
import type { Link } from '../api/links'
import { volunteerApi, type CupReturnView } from '../api/volunteerApi'
import { formatCents } from '../format/euros'
import { Banner } from '../ui/Banner'
import { LinkButton } from '../ui/LinkButton'
import type { CashRegisterExit } from './CashRegister'
import { Counter } from './Counter'
import { cupReturnRefusalOf } from './cupReturnRefusals'
import { forgetOrder } from './orderInProgress'
import { CUP_RETURN_MAYBE_NOT_RECORDED, ReturnCupsDialog, type Refund } from './ReturnCupsDialog'
import {
  forgetReturnedCups,
  keepCupReturn,
  keepReturnedCups,
  keptCupReturnId,
  keptReturnedCups,
} from './returnedCupsInProgress'
import { randomUuid } from './volunteerSession'

export type CupReturnNotice =
  | { kind: 'refunded'; cupReturn: CupReturnView }
  | { kind: 'maybeNotRecorded' }
  | { kind: 'notRecorded' }

const CUP_RETURN_NOT_RECORDED = "Ce retour n'a pas été enregistré : recomptez les gobelets."

type Props = {
  link: Link
  cupDepositCents: number
  eventId: string
  token: string
  disabled: boolean
  // Held by the order: the next customer's first tap on the order takes the reminder away.
  notice: CupReturnNotice | undefined
  onNotice: (notice: CupReturnNotice | undefined) => void
  onExit: (exit: CashRegisterExit) => void
}

// Outside the « Commande » bar: returned cups are refunded apart from the order in progress.
export function ReturnCups({ link, cupDepositCents, eventId, token, disabled, notice, onNotice, onExit }: Props) {
  const titleId = useId()
  const titleRef = useRef<HTMLSpanElement>(null)
  const [cups, setCups] = useState(() => keptReturnedCups(eventId))
  const [refund, setRefund] = useState<Refund>('closed')
  // The question keeps the number asked about while the dialog fades out, once the count is back at 0.
  const [askedCups, setAskedCups] = useState(cups)
  const [focusTitle, setFocusTitle] = useState(0)

  // Once the dialog has let go of the focus: the button that opened it may be gone.
  useEffect(() => {
    if (focusTitle > 0) titleRef.current?.focus()
  }, [focusTitle])

  function count(next: number) {
    keepReturnedCups(eventId, next)
    setCups(next)
    onNotice(undefined)
  }

  function startAgain(next: CupReturnNotice) {
    forgetReturnedCups(eventId)
    setCups(0)
    setRefund('closed')
    onNotice(next)
    setFocusTitle((times) => times + 1)
  }

  async function refundCups(link: Link) {
    const cupReturnId = keptCupReturnId(eventId) ?? randomUuid()
    keepCupReturn(eventId, cups, cupReturnId)
    setRefund('refunding')
    try {
      const response = await volunteerApi.returnCups(link, token, { cupReturnId, cups })
      if (response.status === 201) {
        startAgain({ kind: 'refunded', cupReturn: response.body as CupReturnView })
        return
      }
      const refusal = cupReturnRefusalOf(response)
      if (refusal.kind === 'sessionExpired' || refusal.kind === 'standClosed') {
        onExit(refusal.kind)
      } else if (refusal.kind === 'eventGone') {
        forgetReturnedCups(eventId)
        forgetOrder(eventId)
        onExit('eventGone')
      } else if (refusal.kind === 'notRecorded') {
        startAgain({ kind: 'notRecorded' })
      } else {
        setRefund('unreachable')
      }
    } catch {
      setRefund('unreachable')
    }
  }

  function keepCounting() {
    if (refund === 'unreachable') onNotice({ kind: 'maybeNotRecorded' })
    setRefund('closed')
  }

  return (
    <Paper
      variant="outlined"
      role="group"
      aria-labelledby={titleId}
      sx={{ p: 2 }}
    >
      <Stack spacing={1}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <Stack sx={{ flexGrow: 1 }}>
            <Typography id={titleId} ref={titleRef} tabIndex={-1} sx={{ outline: 'none' }}>
              Gobelets rendus
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {formatCents(cupDepositCents)} par gobelet
            </Typography>
          </Stack>
          <Counter
            count={cups}
            addLabel="Ajouter un gobelet rendu"
            removeLabel="Retirer un gobelet rendu"
            disabled={disabled}
            onAdd={() => count(cups + 1)}
            onRemove={() => count(cups - 1)}
          />
        </Stack>
        {notice !== undefined && <Notice notice={notice} />}
        {cups > 0 && (
          <LinkButton
            variant="tonal"
            fullWidth
            link={link}
            disabled={disabled}
            onFollow={() => {
              setAskedCups(cups)
              setRefund('asking')
            }}
          >
            Rembourser la consigne
          </LinkButton>
        )}
      </Stack>
      <ReturnCupsDialog
        refund={refund}
        cups={askedCups}
        cupDepositCents={cupDepositCents}
        link={link}
        onConfirm={(link) => void refundCups(link)}
        onKeepCounting={keepCounting}
      />
    </Paper>
  )
}

function Notice({ notice }: { notice: CupReturnNotice }) {
  switch (notice.kind) {
    case 'refunded': {
      const { cups, refundCents } = notice.cupReturn
      return (
        <Banner tone="success">
          {cups} {cups > 1 ? 'gobelets rendus' : 'gobelet rendu'}. Rendez {formatCents(refundCents)} au client.
        </Banner>
      )
    }
    case 'maybeNotRecorded':
      return <Banner tone="error">{CUP_RETURN_MAYBE_NOT_RECORDED}</Banner>
    case 'notRecorded':
      return <Banner tone="error">{CUP_RETURN_NOT_RECORDED}</Banner>
  }
}
