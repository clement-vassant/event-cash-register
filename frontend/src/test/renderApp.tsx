import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { App } from '../App'
import { AppThemeProvider } from '../theme/AppThemeProvider'

let currentPathname = ''
let currentSearch = ''

function CurrentPathSpy() {
  const location = useLocation()
  currentPathname = location.pathname
  currentSearch = location.search
  return null
}

// main.tsx owns the BrowserRouter; tests mount the same routes in a MemoryRouter at the address the organizer opens.
// `state` mirrors the navigation state set by the sign-in redirection ({ from, sessionExpired }), for paths the UI cannot produce.
export function renderAppAt(address: string, state?: unknown) {
  const user = userEvent.setup()
  const [pathname, search = ''] = address.split('?')
  render(
    <AppThemeProvider>
      <MemoryRouter initialEntries={[{ pathname, search: search === '' ? '' : `?${search}`, state }]}>
        <App />
        <CurrentPathSpy />
      </MemoryRouter>
    </AppThemeProvider>,
  )
  return { user }
}

export function currentPath() {
  return currentPathname
}

export function currentAddress() {
  return currentPathname + currentSearch
}
