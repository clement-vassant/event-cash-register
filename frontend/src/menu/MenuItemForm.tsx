import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Category, MenuItemBody } from '../api/organizerApi'
import { parseEurosToCents } from '../format/euros'
import type { MenuItemField, MenuItemFieldErrors } from './menuRefusals'

export type MenuItemValues = { name: string; category: Category; price: string; servedInCup: boolean }

// What became of a submission, as the caller tells it back to the form.
export type SubmitOutcome =
  | { kind: 'saved' }
  | { kind: 'fields'; errors: MenuItemFieldErrors }
  | { kind: 'serverUnreachable' }
  | { kind: 'handledElsewhere' }

const FIELD_ORDER: MenuItemField[] = ['name', 'price']
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

type Props = {
  idPrefix: string
  initialValues: MenuItemValues
  submitLabel: string
  pendingLabel: string
  // Adding keeps the category and cup for the next item; a revision closes instead.
  afterSave: 'clearNameAndPrice' | 'nothing'
  focusNameOnMount?: boolean
  onSubmit: (item: MenuItemBody) => Promise<SubmitOutcome>
  children?: ReactNode
} & ({ title: { id: string; text: string } } | { ariaLabel: string })

export function MenuItemForm(props: Props) {
  const { idPrefix, initialValues, submitLabel, pendingLabel, afterSave, focusNameOnMount, onSubmit, children } = props
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<MenuItemFieldErrors>({})
  const [serverError, setServerError] = useState(false)
  const [pending, setPending] = useState(false)
  const [focusRequest, setFocusRequest] = useState<{ field: MenuItemField } | null>(
    focusNameOnMount ? { field: 'name' } : null,
  )
  const fields = useRef<Partial<Record<MenuItemField, HTMLInputElement | null>>>({})

  useEffect(() => {
    if (focusRequest !== null) fields.current[focusRequest.field]?.focus()
  }, [focusRequest])

  function showErrors(next: MenuItemFieldErrors) {
    setErrors(next)
    const firstInError = FIELD_ORDER.find((field) => next[field] !== undefined)
    if (firstInError !== undefined) setFocusRequest({ field: firstInError })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setServerError(false)
    const priceCents = parseEurosToCents(values.price)
    if (priceCents === null) {
      showErrors({ price: 'Montant invalide' })
      return
    }
    setErrors({})
    setPending(true)
    const outcome = await onSubmit({
      name: values.name,
      category: values.category,
      priceCents,
      servedInCup: values.servedInCup,
    })
    setPending(false)
    switch (outcome.kind) {
      case 'saved':
        if (afterSave === 'clearNameAndPrice') {
          setValues((current) => ({ ...current, name: '', price: '' }))
          setFocusRequest({ field: 'name' })
        }
        break
      case 'fields':
        showErrors(outcome.errors)
        break
      case 'serverUnreachable':
        setServerError(true)
        break
      case 'handledElsewhere':
        break
    }
  }

  function textInputProps(field: MenuItemField) {
    const errorId = `${idPrefix}-${field}-error`
    return {
      id: `${idPrefix}-${field}`,
      ref: (element: HTMLInputElement | null) => {
        fields.current[field] = element
      },
      value: values[field],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
        setValues((current) => ({ ...current, [field]: event.target.value })),
      'aria-invalid': errors[field] !== undefined || undefined,
      'aria-describedby': errors[field] !== undefined ? errorId : undefined,
    }
  }

  function errorOf(field: MenuItemField) {
    return (
      errors[field] !== undefined && (
        <p id={`${idPrefix}-${field}-error`} className="field-error">
          {errors[field]}
        </p>
      )
    )
  }

  function categoryChoice(category: Category, label: string) {
    return (
      <label className="choice">
        <input
          type="radio"
          name={`${idPrefix}-category`}
          value={category}
          checked={values.category === category}
          onChange={() => setValues((current) => ({ ...current, category }))}
        />
        {label}
      </label>
    )
  }

  const labelling = 'title' in props ? { 'aria-labelledby': props.title.id } : { 'aria-label': props.ariaLabel }

  return (
    <form {...labelling} className="menu-item-form" onSubmit={submit} noValidate>
      {'title' in props && <h3 id={props.title.id}>{props.title.text}</h3>}
      {serverError && (
        <p role="alert" className="alert">
          {SERVER_UNREACHABLE}
        </p>
      )}
      <div className="field">
        <label htmlFor={`${idPrefix}-name`}>Nom</label>
        <input type="text" autoComplete="off" placeholder="Limonade 25 cl" {...textInputProps('name')} />
        {errorOf('name')}
      </div>
      <fieldset className="field categories">
        <legend>Catégorie</legend>
        {categoryChoice('DRINK', 'Boissons')}
        {categoryChoice('FOOD', 'Nourriture')}
      </fieldset>
      <div className="field">
        <label htmlFor={`${idPrefix}-price`}>Prix (€)</label>
        <input type="text" inputMode="decimal" autoComplete="off" placeholder="2,00" {...textInputProps('price')} />
        {errorOf('price')}
      </div>
      <div className="field cup">
        <input
          type="checkbox"
          id={`${idPrefix}-servedInCup`}
          checked={values.servedInCup}
          onChange={(event) => {
            const servedInCup = event.target.checked
            setValues((current) => ({ ...current, servedInCup }))
          }}
        />
        <label htmlFor={`${idPrefix}-servedInCup`}>Servi en gobelet</label>
      </div>
      <div className="form-actions">
        <button type="submit" className="primary" disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </button>
        {children}
      </div>
    </form>
  )
}
