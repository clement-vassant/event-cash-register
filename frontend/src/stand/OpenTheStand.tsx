import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import type { Link } from '../api/links'
import type { EventView } from '../api/organizerApi'
import { Banner } from '../ui/Banner'
import { LinkButton } from '../ui/LinkButton'

export const ADD_AN_ITEM_FIRST = 'Ajoutez au moins un article pour ouvrir la buvette.'

export type StandOpeningOutcome = 'settled' | 'serverUnreachable'

type Props = {
  event: EventView
  onStart: () => void
  onConfirm: (link: Link) => Promise<StandOpeningOutcome>
}

// The confirmation keeps the link it was opened with, the one its submission follows.
export function OpenTheStand({ event, onStart, onConfirm }: Props) {
  const [confirming, setConfirming] = useState<Link | null>(null)
  const [focusButton, setFocusButton] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (focusButton) buttonRef.current?.focus()
  }, [focusButton])

  function ask(link: Link) {
    onStart()
    setFocusButton(false)
    setConfirming(link)
  }

  function cancel() {
    setConfirming(null)
    setFocusButton(true)
  }

  async function confirm(link: Link): Promise<StandOpeningOutcome> {
    const outcome = await onConfirm(link)
    if (outcome === 'settled') setConfirming(null)
    return outcome
  }

  if (confirming !== null) {
    return <Confirmation onCancel={cancel} onConfirm={() => confirm(confirming)} />
  }
  const link = event._links.openTheStand
  if (link === undefined && event.status === 'IN_PREPARATION') {
    return <Typography color="text.secondary">{ADD_AN_ITEM_FIRST}</Typography>
  }
  return (
    <LinkButton
      ref={buttonRef}
      variant="contained"
      startIcon={<StorefrontOutlined aria-hidden />}
      link={link}
      onFollow={ask}
    >
      Ouvrir la buvette
    </LinkButton>
  )
}

function Confirmation({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void
  onConfirm: () => Promise<StandOpeningOutcome>
}) {
  const [pending, setPending] = useState(false)
  const [serverUnreachable, setServerUnreachable] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => cancelRef.current?.focus(), [])

  async function confirm() {
    setServerUnreachable(false)
    setPending(true)
    const outcome = await onConfirm()
    if (outcome === 'serverUnreachable') {
      setPending(false)
      setServerUnreachable(true)
    }
  }

  return (
    <Paper
      role="group"
      aria-labelledby="open-the-stand-question"
      sx={(theme) => ({ p: 2, alignSelf: 'stretch', bgcolor: (theme.vars ?? theme).palette.m3.surfaceContainerHigh })}
    >
      <Stack spacing={1}>
        <Typography variant="h3" component="p" id="open-the-stand-question">
          Ouvrir la buvette ?
        </Typography>
        <Typography>Les prix, la consigne et le paiement par carte bancaire ne pourront plus être modifiés.</Typography>
        {serverUnreachable && <Banner tone="error">Impossible de joindre le serveur. Réessayez.</Banner>}
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button variant="contained" disabled={pending} onClick={confirm}>
            {pending ? 'Ouverture…' : 'Ouvrir'}
          </Button>
          <Button variant="outlined" ref={cancelRef} onClick={onCancel}>
            Annuler
          </Button>
        </Stack>
      </Stack>
    </Paper>
  )
}
