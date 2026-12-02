import { useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { organizerApi } from '../api/organizerApi'
import { safeReturnPath, storeSessionToken, type LoginState } from '../auth/session'
import { useDocumentTitle } from '../layout/useDocumentTitle'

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
    <main className="page page--narrow">
      <p className="brand">Caisse buvette</p>
      <h1>Connexion organisateur</h1>
      {state.sessionExpired === true && (
        <p role="status" className="notice">
          Votre session a expiré, reconnectez-vous
        </p>
      )}
      {serverError && (
        <p role="alert" className="alert">
          {SERVER_UNREACHABLE}
        </p>
      )}
      <form onSubmit={logIn} noValidate>
        <div className="field">
          <label htmlFor="password">Mot de passe</label>
          <input
            id="password"
            ref={passwordRef}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={wrongPassword || undefined}
            aria-describedby={wrongPassword ? 'password-error' : undefined}
          />
          {wrongPassword && (
            <p id="password-error" className="field-error">
              Mot de passe incorrect
            </p>
          )}
        </div>
        <button type="submit" className="primary" disabled={pending}>
          {pending ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
    </main>
  )
}
