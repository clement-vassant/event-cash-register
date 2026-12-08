import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import { formatCents } from '../format/euros'
import { Counter, LineAmount } from './Counter'

type Props = {
  cupDepositCents: number
  cups: number
  amountCents: number | undefined
  computing: boolean
  disabled: boolean
  onAdd: () => void
  onRemove: () => void
}

// Outside the « Carte » list: a cup is no item of the menu.
export function CupsRow({ cupDepositCents, cups, amountCents, computing, disabled, onAdd, onRemove }: Props) {
  const titleId = useId()
  return (
    <Stack spacing={1}>
      <Typography variant="body2" color="text.secondary">
        Consigne gobelet : {formatCents(cupDepositCents)}
      </Typography>
      <Stack direction="row" role="group" aria-labelledby={titleId} sx={{ alignItems: 'center', gap: 1 }}>
        <Typography id={titleId} sx={{ flexGrow: 1 }}>
          Gobelets
        </Typography>
        <Counter
          count={cups}
          addLabel="Ajouter un gobelet"
          removeLabel="Retirer un gobelet"
          disabled={disabled}
          onAdd={onAdd}
          onRemove={onRemove}
        />
        <LineAmount amountCents={cups > 0 ? amountCents : undefined} computing={computing} />
      </Stack>
    </Stack>
  )
}
