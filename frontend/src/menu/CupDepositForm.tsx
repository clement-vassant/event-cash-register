import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { formatCentsForInput, parseEurosToCents } from '../format/euros'
import { Banner } from '../ui/Banner'

// What became of a submission, as the caller tells it back to the form.
export type CupDepositOutcome =
  | { kind: 'saved' }
  | { kind: 'amount'; message: string }
  | { kind: 'serverUnreachable' }
  | { kind: 'handledElsewhere' }

const HELP = 'Mettez 0 si la buvette ne prête pas de gobelets.'
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

type Props = {
  cupDepositCents: number
  onSubmit: (cupDepositCents: number) => Promise<CupDepositOutcome>
  onCancel: () => void
}

export function CupDepositForm({ cupDepositCents, onSubmit, onCancel }: Props) {
  const [amount, setAmount] = useState(() => formatCentsForInput(cupDepositCents))
  const [error, setError] = useState<string | null>(null)
  const [serverError, setServerError] = useState(false)
  const [pending, setPending] = useState(false)
  const [focusRequest, setFocusRequest] = useState<{ select: boolean }>({ select: true })
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    field.current?.focus()
    if (focusRequest.select) field.current?.select()
  }, [focusRequest])

  function showError(message: string) {
    setError(message)
    setFocusRequest({ select: false })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setServerError(false)
    const cents = parseEurosToCents(amount)
    if (cents === null) {
      showError('Montant invalide')
      return
    }
    setError(null)
    setPending(true)
    const outcome = await onSubmit(cents)
    setPending(false)
    switch (outcome.kind) {
      case 'amount':
        showError(outcome.message)
        break
      case 'serverUnreachable':
        setServerError(true)
        break
      case 'saved':
      case 'handledElsewhere':
        break
    }
  }

  return (
    <Stack component="form" aria-label="Modifier la consigne gobelet" spacing={2} onSubmit={submit} noValidate>
      {serverError && <Banner tone="error">{SERVER_UNREACHABLE}</Banner>}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} useFlexGap sx={{ alignItems: { sm: 'flex-start' } }}>
        <TextField
          id="cup-deposit-amount"
          label="Consigne gobelet (€)"
          autoComplete="off"
          inputRef={field}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          error={error !== null}
          helperText={error ?? HELP}
          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          sx={{ width: { xs: '100%', sm: 260 } }}
        />
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', pt: { sm: 1 } }}>
          <Button type="submit" variant="contained" disabled={pending}>
            {pending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
          <Button variant="outlined" onClick={onCancel}>
            Annuler
          </Button>
        </Stack>
      </Stack>
    </Stack>
  )
}
