import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { Link } from '../api/links'
import type { EventView } from '../api/organizerApi'
import { formatCents } from '../format/euros'
import { LinkButton } from '../ui/LinkButton'
import { visuallyHidden } from '../ui/visuallyHidden'
import { CupDepositForm, type CupDepositOutcome } from './CupDepositForm'

type Props = {
  event: EventView
  editing: boolean
  onEdit: (link: Link) => void
  onCancel: () => void
  onSave: (cupDepositCents: number) => Promise<CupDepositOutcome>
}

export function CupDepositRow({ event, editing, onEdit, onCancel, onSave }: Props) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      {editing ? (
        <CupDepositForm cupDepositCents={event.cupDepositCents} onSubmit={onSave} onCancel={onCancel} />
      ) : (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          useFlexGap
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap' }}
        >
          {/* One text node, so that the line reads as a single sentence. */}
          <Typography>{`Consigne gobelet : ${event.lendsCups ? formatCents(event.cupDepositCents) : 'aucune'}`}</Typography>
          <LinkButton
            variant="outlined"
            data-focus="edit-cup-deposit"
            link={event._links.setTheCupDeposit}
            onFollow={onEdit}
          >
            Modifier
            <Box component="span" sx={visuallyHidden}>
              {' '}
              la consigne gobelet
            </Box>
          </LinkButton>
        </Stack>
      )}
    </Paper>
  )
}
