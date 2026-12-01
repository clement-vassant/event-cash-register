import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { App } from '../App'

let currentPathname = ''

function CurrentPathSpy() {
  currentPathname = useLocation().pathname
  return null
}

// main.tsx owns the BrowserRouter; tests mount the same routes in a MemoryRouter at the address the organizer opens.
// `state` mirrors the navigation state set by the sign-in redirection ({ from, sessionExpired }), for paths the UI cannot produce.
export function renderAppAt(path: string, state?: unknown) {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={[{ pathname: path, state }]}>
      <App />
      <CurrentPathSpy />
    </MemoryRouter>,
  )
  return { user }
}

export function currentPath() {
  return currentPathname
}
