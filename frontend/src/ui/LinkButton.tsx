import Button, { type ButtonProps } from '@mui/material/Button'
import type { Link } from '../api/links'

type Props = Omit<ButtonProps, 'onClick'> & {
  link: Link | undefined
  onFollow: (link: Link) => void
}

export function LinkButton({ link, onFollow, ...buttonProps }: Props) {
  if (link === undefined) return null
  return <Button {...buttonProps} onClick={() => onFollow(link)} />
}
