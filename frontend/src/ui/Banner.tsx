import CheckCircleOutline from '@mui/icons-material/CheckCircleOutlineOutlined'
import ErrorOutline from '@mui/icons-material/ErrorOutlineOutlined'
import InfoOutlined from '@mui/icons-material/InfoOutlined'
import Alert from '@mui/material/Alert'
import type { ReactNode } from 'react'

type BannerProps = {
  tone: 'success' | 'info' | 'error'
  children: ReactNode
  id?: string
}

const icons = {
  success: <CheckCircleOutline aria-hidden />,
  info: <InfoOutlined aria-hidden />,
  error: <ErrorOutline aria-hidden />,
}

// Stays on screen until the page replaces it: a volunteer in a hurry must not miss it.
export function Banner({ tone, children, id }: BannerProps) {
  return (
    <Alert id={id} severity={tone} icon={icons[tone]} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </Alert>
  )
}
