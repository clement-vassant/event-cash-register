import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined'
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined'
import InfoOutlined from '@mui/icons-material/InfoOutlined'
import Alert from '@mui/material/Alert'
import type { ReactNode } from 'react'

type BannerProps = {
  tone: 'success' | 'info' | 'error'
  children: ReactNode
  id?: string
  action?: ReactNode
}

const icons = {
  success: <CheckCircleOutlineOutlined aria-hidden />,
  info: <InfoOutlined aria-hidden />,
  error: <ErrorOutlineOutlined aria-hidden />,
}

// Stays on screen until the page replaces it: a volunteer in a hurry must not miss it.
export function Banner({ tone, children, id, action }: BannerProps) {
  const role = tone === 'error' ? 'alert' : 'status'
  if (action === undefined) {
    return (
      <Alert id={id} severity={tone} icon={icons[tone]} role={role}>
        {children}
      </Alert>
    )
  }
  // The role moves to the message: a screen reader announces the message, not the label of the action after it.
  return (
    <Alert
      severity={tone}
      icon={icons[tone]}
      role="none"
      action={action}
      slotProps={{ message: { id, role }, action: { sx: { alignItems: 'center', p: 0, mr: 0 } } }}
      sx={{ flexWrap: 'wrap', alignItems: 'center' }}
    >
      {children}
    </Alert>
  )
}
