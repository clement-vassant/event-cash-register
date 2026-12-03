import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { organizerApi } from '../api/organizerApi'
import { safeReturnPath, storeSessionToken, type LoginState } from '../auth/session'
import { useDocumentTitle } from '../layout/useDocumentTitle'
import { Banner } from '../ui/Banner'

const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

function tokenOf(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined
  const { token } = body as { token?: unknown }
  return typeof token === 'string' && token !== '' ? token : undefined
}

export function LoginPage() {
  useDocumentTitle('Connexion')
  const navigate = useNavigate()
  const state = (useLocation().state ?? {}) as LoginState
  const passwordRef = useRef<HTMLInputElement>(null)
  const [password, setPassword] = useState('')
  const [wrongPassword, setWrongPassword] = useState(false)
  const [serverError, setServerError] = useState(false)
  const [pending, setPending] = useState(false)

  async function logIn(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setWrongPassword(false)
    setServerError(false)
    try {
      const response = await organizerApi.logIn(password)
      const token = response.status === 200 ? tokenOf(response.body) : undefined
      if (token !== undefined) {
        storeSessionToken(token)
        navigate(safeReturnPath(state.from), { replace: true })
        return
      }
      if (response.status === 401) {
        setWrongPassword(true)
        setPassword('')
        passwordRef.current?.focus()
      } else {
        setServerError(true)
      }
    } catch {
      setServerError(true)
    }
    setPending(false)
  }

  return (
    <Stack spacing={3} sx={{ maxWidth: 400, mx: 'auto' }}>
      <Typography variant="h1">Connexion organisateur</Typography>
      {state.sessionExpired === true && <Banner tone="info">Votre session a expiré, reconnectez-vous</Banner>}
      {serverError && <Banner tone="error">{SERVER_UNREACHABLE}</Banner>}
      <Stack component="form" spacing={3} onSubmit={logIn} noValidate>
        <TextField
          id="password"
          label="Mot de passe"
          inputRef={passwordRef}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={wrongPassword}
          helperText={wrongPassword ? 'Mot de passe incorrect' : undefined}
        />
        <Button type="submit" variant="contained" disabled={pending}>
          {pending ? 'Connexion…' : 'Se connecter'}
        </Button>
      </Stack>
    </Stack>
  )
}
