import Add from '@mui/icons-material/Add'
import Remove from '@mui/icons-material/Remove'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { formatCents } from '../format/euros'

type Props = {
  count: number
  addLabel: string
  removeLabel: string
  disabled: boolean
  onAdd: () => void
  onRemove: () => void
}

// « − » disappears at 0 but keeps its place, so that « + » never moves under the volunteer's thumb.
export function Counter({ count, addLabel, removeLabel, disabled, onAdd, onRemove }: Props) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', flexShrink: 0 }}>
      {count > 0 ? (
        <IconButton aria-label={removeLabel} disabled={disabled} onClick={onRemove}>
          <Remove aria-hidden />
        </IconButton>
      ) : (
        <IconButton aria-hidden tabIndex={-1} disabled sx={{ visibility: 'hidden' }}>
          <Remove />
        </IconButton>
      )}
      <Typography sx={{ minWidth: '2ch', textAlign: 'center', fontWeight: 500 }}>{count}</Typography>
      <IconButton aria-label={addLabel} disabled={disabled} onClick={onAdd}>
        <Add aria-hidden />
      </IconButton>
    </Stack>
  )
}

// The amount the API gave for a line, greyed while a newer order is being priced.
export function LineAmount({ amountCents, computing }: { amountCents: number | undefined; computing: boolean }) {
  return (
    <Typography sx={{ minWidth: '7ch', textAlign: 'end', color: computing ? 'text.disabled' : undefined }}>
      {amountCents === undefined ? null : formatCents(amountCents)}
    </Typography>
  )
}
