import Button, { type ButtonProps } from '@mui/material/Button'
import { forwardRef } from 'react'
import type { Link } from '../api/links'

type Props = Omit<ButtonProps, 'onClick'> & {
  link: Link | undefined
  onFollow: (link: Link) => void
}

export const LinkButton = forwardRef<HTMLButtonElement, Props>(function LinkButton(
  { link, onFollow, ...buttonProps },
  ref,
) {
  if (link === undefined) return null
  return <Button {...buttonProps} ref={ref} onClick={() => onFollow(link)} />
})
