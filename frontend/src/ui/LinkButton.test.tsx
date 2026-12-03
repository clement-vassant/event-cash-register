import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LinkButton } from './LinkButton'

describe('Link button', () => {
  it('renders nothing when its link is missing', () => {
    render(<LinkButton link={undefined} onFollow={() => {}}>Modifier</LinkButton>)

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('hands its link over when clicked', async () => {
    const link = { href: '/api/v9/fake/anything', method: 'PUT' } as const
    const followed: unknown[] = []
    render(<LinkButton link={link} onFollow={(clicked) => followed.push(clicked)}>Modifier</LinkButton>)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Modifier' }))

    expect(followed).toEqual([link])
  })
})
