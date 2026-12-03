import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Category, MenuItemBody } from '../api/organizerApi'
import { parseEurosToCents } from '../format/euros'
import { Banner } from '../ui/Banner'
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

  function textFieldProps(field: MenuItemField, label: string) {
    return {
      id: `${idPrefix}-${field}`,
      label,
      autoComplete: 'off',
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

  const labelling = 'title' in props ? { 'aria-labelledby': props.title.id } : { 'aria-label': props.ariaLabel }

  return (
    <Stack component="form" {...labelling} spacing={2} onSubmit={submit} noValidate>
      {'title' in props && (
        <Typography variant="subtitle1" component="h3" id={props.title.id} sx={{ fontWeight: 500 }}>
          {props.title.text}
        </Typography>
      )}
      {serverError && <Banner tone="error">{SERVER_UNREACHABLE}</Banner>}
      <TextField placeholder="Limonade 25 cl" {...textFieldProps('name', 'Nom')} />
      <FormControl component="fieldset">
        <FormLabel component="legend">Catégorie</FormLabel>
        <RadioGroup
          row
          name={`${idPrefix}-category`}
          value={values.category}
          onChange={(event) => {
            const category = event.target.value as Category
            setValues((current) => ({ ...current, category }))
          }}
        >
          <FormControlLabel value="DRINK" control={<Radio />} label="Boissons" />
          <FormControlLabel value="FOOD" control={<Radio />} label="Nourriture" />
        </RadioGroup>
      </FormControl>
      <TextField
        placeholder="2,00"
        slotProps={{ htmlInput: { inputMode: 'decimal' } }}
        {...textFieldProps('price', 'Prix (€)')}
      />
      <FormControlLabel
        control={
          <Checkbox
            id={`${idPrefix}-servedInCup`}
            checked={values.servedInCup}
            onChange={(event) => {
              const servedInCup = event.target.checked
              setValues((current) => ({ ...current, servedInCup }))
            }}
          />
        }
        label="Servi en gobelet"
      />
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button type="submit" variant="contained" disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
        {children}
      </Stack>
    </Stack>
  )
}
