import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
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
  lendingPending: boolean
  onToggleLending: (link: Link) => void
  onEdit: (link: Link) => void
  onCancel: () => void
  onSave: (cupDepositCents: number) => Promise<CupDepositOutcome>
}

export function CupDepositRow({ event, editing, lendingPending, onToggleLending, onEdit, onCancel, onSave }: Props) {
  // The event offers one of the two, according to whether its stand lends cups.
  const lendingLink = event._links.startLendingCups ?? event._links.stopLendingCups

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      {editing ? (
        <CupDepositForm cupDepositCents={event.cupDepositCents} onSubmit={onSave} onCancel={onCancel} />
      ) : (
        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          {/* One text node, so that the line reads as a single sentence. */}
          <Typography tabIndex={-1} data-focus="cup-deposit-line" sx={{ flex: 1 }}>
            {`Consigne gobelet : ${event.lendsCups ? formatCents(event.cupDepositCents) : 'aucune'}`}
          </Typography>
          {/* On a phone, "Modifier" goes under the line, which keeps its switch at its right. */}
          <Box sx={{ order: { xs: 1, sm: 0 }, flexBasis: { xs: '100%', sm: 'auto' }, '&:empty': { display: 'none' } }}>
            <LinkButton
              variant="outlined"
              data-focus="edit-cup-deposit"
              disabled={lendingPending}
              link={event._links.setTheCupDeposit}
              onFollow={onEdit}
            >
              Modifier
              <Box component="span" sx={visuallyHidden}>
                {' '}
                la consigne gobelet
              </Box>
            </LinkButton>
          </Box>
          {lendingLink !== undefined && (
            <Switch
              checked={event.lendsCups}
              disabled={lendingPending}
              onChange={() => onToggleLending(lendingLink)}
              slotProps={{
                input: {
                  role: 'switch',
                  'aria-label': 'Prêter des gobelets consignés',
                  id: 'cup-lending-switch',
                },
              }}
            />
          )}
        </Stack>
      )}
    </Paper>
  )
}
