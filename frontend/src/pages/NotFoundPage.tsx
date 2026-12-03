import Typography from '@mui/material/Typography'
import { useDocumentTitle } from '../layout/useDocumentTitle'

export function NotFoundPage() {
  useDocumentTitle('Page introuvable')
  return <Typography variant="h1">Page introuvable</Typography>
}
