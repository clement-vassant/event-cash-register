import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useDocumentTitle } from '../layout/useDocumentTitle'
import { Banner } from '../ui/Banner'

export function VolunteerCashRegisterPage() {
  useDocumentTitle('Caisse bénévoles')
  return (
    <Stack spacing={2}>
      <Typography variant="h1">Caisse bénévoles</Typography>
      <Banner tone="info">La caisse sera bientôt disponible.</Banner>
      <Typography>Gardez cette page : c'est ici que vous entrerez dans la caisse avec le code d'accès.</Typography>
    </Stack>
  )
}
