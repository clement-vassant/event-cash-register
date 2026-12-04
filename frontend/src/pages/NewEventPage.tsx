import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { followLink, type Link } from '../api/links'
import { organizerApi, type PrepareAnEventBody, type PreparedEvent } from '../api/organizerApi'
import { parseEurosToCents } from '../format/euros'
import { useDocumentTitle } from '../layout/useDocumentTitle'
import { Banner } from '../ui/Banner'

type Field = 'name' | 'date' | 'cashFloat' | 'volunteerAccessCode'
type FieldErrors = Partial<Record<Field, string>>

const FIELD_ORDER: Field[] = ['name', 'date', 'cashFloat', 'volunteerAccessCode']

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

export type NewEventPageState = { prepareAnEvent?: Link }

export function NewEventPage() {
  useDocumentTitle('Nouvel événement')
  const navigate = useNavigate()
  // Opened from "Mes événements", the form follows the list's link; opened from its address, it posts to the entry point.
  const prepareAnEvent = (useLocation().state as NewEventPageState | null)?.prepareAnEvent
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
      const event: PrepareAnEventBody = {
        name: values.name,
        date: values.date,
        cashFloatCents,
        volunteerAccessCode: values.volunteerAccessCode,
      }
      const response =
        prepareAnEvent !== undefined
          ? await followLink(prepareAnEvent, event)
          : await organizerApi.prepareAnEvent(event)
      if (response.status === 201) {
        navigate(`/admin/events/${(response.body as PreparedEvent).id}`)
        return
      }
      // The API layer has already sent the organizer to the login page.
      if (response.status === 401) return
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

  function fieldProps(field: Field, label: string) {
    return {
      id: field,
      label,
      inputRef: (element: HTMLInputElement | null) => {
        fields.current[field] = element
      },
      value: values[field],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
        setValues((current) => ({ ...current, [field]: event.target.value })),
      error: errors[field] !== undefined,
      helperText: errors[field],
    }
  }

  return (
    <Stack spacing={3} sx={{ maxWidth: 480 }}>
      <Typography variant="h1">Nouvel événement</Typography>
      {serverError && <Banner tone="error">{SERVER_UNREACHABLE}</Banner>}
      <Stack component="form" spacing={3} onSubmit={prepare} noValidate>
        <TextField autoComplete="off" {...fieldProps('name', "Nom de l'événement")} />
        <TextField type="date" slotProps={{ inputLabel: { shrink: true } }} {...fieldProps('date', 'Date')} />
        <TextField
          autoComplete="off"
          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          {...fieldProps('cashFloat', 'Fond de caisse (€)')}
        />
        <TextField
          autoComplete="off"
          slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          {...fieldProps('volunteerAccessCode', "Code d'accès bénévoles")}
          helperText={
            <>
              {errors.volunteerAccessCode !== undefined && <span>{errors.volunteerAccessCode} </span>}
              {ACCESS_CODE_HELP}
            </>
          }
        />
        <Button type="submit" variant="contained" disabled={pending} sx={{ alignSelf: 'flex-start' }}>
          {pending ? 'Création…' : "Préparer l'événement"}
        </Button>
      </Stack>
    </Stack>
  )
}
