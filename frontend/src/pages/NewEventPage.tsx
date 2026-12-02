import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { organizerApi } from '../api/organizerApi'
import { useSessionExpired } from '../auth/session'
import { parseEurosToCents } from '../format/euros'
import { useDocumentTitle } from '../layout/useDocumentTitle'

type Field = 'name' | 'date' | 'cashFloat' | 'volunteerAccessCode'
type FieldErrors = Partial<Record<Field, string>>

const FIELD_ORDER: Field[] = ['name', 'date', 'cashFloat', 'volunteerAccessCode']

// The API decides; the front only says, in French, which field each refusal is about.
const REFUSALS: Record<string, { field: Field; message: string }> = {
  EMPTY_EVENT_NAME: { field: 'name', message: "Le nom de l'événement est obligatoire." },
  EVENT_NAME_TOO_LONG: { field: 'name', message: 'Le nom ne doit pas dépasser 80 caractères.' },
  NEGATIVE_CASH_FLOAT: { field: 'cashFloat', message: 'Le fond de caisse ne peut pas être négatif.' },
  INVALID_VOLUNTEER_ACCESS_CODE: {
    field: 'volunteerAccessCode',
    message: "Le code d'accès doit contenir 4 à 6 chiffres.",
  },
}

const ACCESS_CODE_HELP = "4 à 6 chiffres, à donner aux bénévoles. Vous le retrouverez sur la page de l'événement."
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

// A refusal is a problem detail listing its error codes; Spring's own 400, when it cannot read the request, has none:
// in this form, only the date can cause it.
function refusalsOf(body: unknown): FieldErrors | null {
  const codes = (body as { errors?: unknown } | null)?.errors
  if (!Array.isArray(codes)) return { date: 'Date invalide' }
  const errors: FieldErrors = {}
  for (const code of codes) {
    const refusal = typeof code === 'string' ? REFUSALS[code] : undefined
    if (refusal === undefined) return null
    errors[refusal.field] ??= refusal.message
  }
  return errors
}

export function NewEventPage() {
  useDocumentTitle('Nouvel événement')
  const navigate = useNavigate()
  const sessionExpired = useSessionExpired()
  const [values, setValues] = useState<Record<Field, string>>({
    name: '',
    date: '',
    cashFloat: '',
    volunteerAccessCode: '',
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState(false)
  const [pending, setPending] = useState(false)
  const [focusRequest, setFocusRequest] = useState(0)
  const fields = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})

  useEffect(() => {
    const firstInError = FIELD_ORDER.find((field) => errors[field] !== undefined)
    if (firstInError !== undefined) fields.current[firstInError]?.focus()
  }, [errors, focusRequest])

  function showErrors(next: FieldErrors) {
    setErrors(next)
    setFocusRequest((count) => count + 1)
  }

  async function prepare(event: FormEvent) {
    event.preventDefault()
    setServerError(false)
    const cashFloatCents = parseEurosToCents(values.cashFloat)
    if (cashFloatCents === null) {
      showErrors({ cashFloat: 'Montant invalide' })
      return
    }
    setErrors({})
    setPending(true)
    try {
      const response = await organizerApi.prepareAnEvent({
        name: values.name,
        date: values.date,
        cashFloatCents,
        volunteerAccessCode: values.volunteerAccessCode,
      })
      if (response.status === 201) {
        navigate(`/admin/events/${(response.body as { id: string }).id}`)
        return
      }
      if (response.status === 401) {
        sessionExpired()
        return
      }
      if (response.status === 400) {
        const refusals = refusalsOf(response.body)
        if (refusals !== null) showErrors(refusals)
        else setServerError(true)
      } else {
        setServerError(true)
      }
    } catch {
      setServerError(true)
    }
    setPending(false)
  }

  function inputProps(field: Field, extraDescription?: string) {
    const errorId = `${field}-error`
    const describedBy = [errors[field] !== undefined ? errorId : undefined, extraDescription]
      .filter((id) => id !== undefined)
      .join(' ')
    return {
      id: field,
      ref: (element: HTMLInputElement | null) => {
        fields.current[field] = element
      },
      value: values[field],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
        setValues((current) => ({ ...current, [field]: event.target.value })),
      'aria-invalid': errors[field] !== undefined || undefined,
      'aria-describedby': describedBy === '' ? undefined : describedBy,
    }
  }

  function errorOf(field: Field) {
    return (
      errors[field] !== undefined && (
        <p id={`${field}-error`} className="field-error">
          {errors[field]}
        </p>
      )
    )
  }

  return (
    <>
      <h1>Nouvel événement</h1>
      {serverError && (
        <p role="alert" className="alert">
          {SERVER_UNREACHABLE}
        </p>
      )}
      <form onSubmit={prepare} noValidate>
        <div className="field">
          <label htmlFor="name">Nom de l'événement</label>
          <input type="text" autoComplete="off" {...inputProps('name')} />
          {errorOf('name')}
        </div>
        <div className="field">
          <label htmlFor="date">Date</label>
          <input type="date" {...inputProps('date')} />
          {errorOf('date')}
        </div>
        <div className="field">
          <label htmlFor="cashFloat">Fond de caisse (€)</label>
          <input type="text" inputMode="decimal" autoComplete="off" {...inputProps('cashFloat')} />
          {errorOf('cashFloat')}
        </div>
        <div className="field">
          <label htmlFor="volunteerAccessCode">Code d'accès bénévoles</label>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            {...inputProps('volunteerAccessCode', 'volunteerAccessCode-help')}
          />
          {errorOf('volunteerAccessCode')}
          <p id="volunteerAccessCode-help" className="field-help">
            {ACCESS_CODE_HELP}
          </p>
        </div>
        <button type="submit" className="primary" disabled={pending}>
          {pending ? 'Création…' : "Préparer l'événement"}
        </button>
      </form>
    </>
  )
}
