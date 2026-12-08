import ListItem from '@mui/material/ListItem'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { CashRegisterItemView } from '../api/volunteerApi'
import { formatCents } from '../format/euros'
import { Counter, LineAmount } from './Counter'

type Props = {
  item: CashRegisterItemView
  quantity: number
  amountCents: number | undefined
  computing: boolean
  disabled: boolean
  onAdd: () => void
  onRemove: () => void
}

export function OrderItemRow({ item, quantity, amountCents, computing, disabled, onAdd, onRemove }: Props) {
  return (
    <ListItem divider disableGutters sx={{ gap: 1 }}>
      <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography>{item.name}</Typography>
        <Typography variant="body2" color="text.secondary">
          {formatCents(item.priceCents)}
        </Typography>
      </Stack>
      <Counter
        count={quantity}
        addLabel={`Ajouter ${item.name}`}
        removeLabel={`Retirer ${item.name}`}
        disabled={disabled}
        onAdd={onAdd}
        onRemove={onRemove}
      />
      <LineAmount amountCents={quantity > 0 ? amountCents : undefined} computing={computing} />
    </ListItem>
  )
}
