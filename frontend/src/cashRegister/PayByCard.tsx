import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef } from 'react'
import type { Link } from '../api/links'
import { formatCents } from '../format/euros'
import { LinkButton } from '../ui/LinkButton'

type Props = {
  amountCents: number
  link: Link | undefined
  recording: boolean
  onAccepted: () => void
  onCancel: () => void
}

export const RECORDING = 'Enregistrement…'

export function PayByCard({ amountCents, link, recording, onAccepted, onCancel }: Props) {
  const instructionId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)

  // On « Annuler » rather than « Paiement accepté »: two taps in a row on « Carte » must not record a sale.
  useEffect(() => cancelRef.current?.focus(), [])

  return (
    <Stack role="group" aria-labelledby={instructionId} spacing={1}>
      <Typography id={instructionId} variant="h6" component="p">
        Saisissez {formatCents(amountCents)} sur le terminal de paiement
      </Typography>
      <LinkButton variant="contained" fullWidth link={link} disabled={recording} onFollow={onAccepted}>
        {recording ? RECORDING : 'Paiement accepté'}
      </LinkButton>
      <Button variant="text" ref={cancelRef} disabled={recording} onClick={onCancel}>
        Annuler
      </Button>
    </Stack>
  )
}
