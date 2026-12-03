import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined'
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined'
import InfoOutlined from '@mui/icons-material/InfoOutlined'
import Alert from '@mui/material/Alert'
import type { ReactNode } from 'react'

type BannerProps = {
  tone: 'success' | 'info' | 'error'
  children: ReactNode
  id?: string
}

const icons = {
  success: <CheckCircleOutlineOutlined aria-hidden />,
  info: <InfoOutlined aria-hidden />,
  error: <ErrorOutlineOutlined aria-hidden />,
}

// Stays on screen until the page replaces it: a volunteer in a hurry must not miss it.
export function Banner({ tone, children, id }: BannerProps) {
  return (
    <Alert id={id} severity={tone} icon={icons[tone]} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </Alert>
  )
}
