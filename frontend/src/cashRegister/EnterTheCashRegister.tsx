import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { useRef, useState, type FormEvent } from 'react'
import { volunteerApi } from '../api/volunteerApi'
import { Banner } from '../ui/Banner'
import { entryRefusalOf } from './entryRefusals'

export const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'
export const CASH_REGISTER_NOT_FOUND = "Cette caisse n'existe pas."

export type Notice = { tone: 'info' | 'error'; text: string }

const REFUSAL_BANNERS = {
  notOpen: "La buvette n'est pas encore ouverte.",
  notFound: CASH_REGISTER_NOT_FOUND,
  tooManyTries: "Trop d'essais. Réessayez dans une minute.",
  serverUnreachable: SERVER_UNREACHABLE,
} as const

function tokenOf(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined
  const { token } = body as { token?: unknown }
  return typeof token === 'string' && token !== '' ? token : undefined
}

type Props = {
  eventId: string
  notice?: Notice
  onEntered: (token: string) => void
  onClosed: () => void
}

export function EnterTheCashRegister({ eventId, notice, onEntered, onClosed }: Props) {
  const codeRef = useRef<HTMLInputElement>(null)
  const [accessCode, setAccessCode] = useState('')
  const [wrongCode, setWrongCode] = useState(false)
  const [banner, setBanner] = useState<Notice | undefined>(notice)
  const [pending, setPending] = useState(false)

  async function enter(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setWrongCode(false)
    setBanner(undefined)
    try {
      const response = await volunteerApi.enterTheCashRegister(eventId, accessCode)
      const token = response.status === 200 ? tokenOf(response.body) : undefined
      if (token !== undefined) {
        onEntered(token)
        return
      }
      const refusal = entryRefusalOf(response)
      if (refusal.kind === 'standClosed') {
        onClosed()
        return
      }
      if (refusal.kind === 'wrongCode') {
        setWrongCode(true)
        setAccessCode('')
        codeRef.current?.focus()
      } else {
        setBanner({ tone: 'error', text: REFUSAL_BANNERS[refusal.kind] })
      }
    } catch {
      setBanner({ tone: 'error', text: SERVER_UNREACHABLE })
    }
    setPending(false)
  }

  return (
    <Stack spacing={3}>
      {banner !== undefined && <Banner tone={banner.tone}>{banner.text}</Banner>}
      <Stack component="form" spacing={3} onSubmit={enter} noValidate>
        <TextField
          id="access-code"
          label="Code d'accès"
          inputRef={codeRef}
          type="text"
          autoComplete="off"
          slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          value={accessCode}
          onChange={(event) => setAccessCode(event.target.value)}
          error={wrongCode}
          helperText={wrongCode ? 'Code incorrect.' : undefined}
        />
        <Button type="submit" variant="contained" fullWidth disabled={pending}>
          {pending ? 'Vérification…' : 'Entrer'}
        </Button>
      </Stack>
    </Stack>
  )
}
