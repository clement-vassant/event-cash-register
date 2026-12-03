import { fireEvent, render, screen } from '@testing-library/react'
import { AppShell } from '../layout/AppShell'
import { AppThemeProvider } from './AppThemeProvider'

const COLOR_MODE_STORAGE_KEY = 'cash-register-color-mode'

function renderApp() {
  return render(
    <AppThemeProvider>
      <AppShell>
        <h1>Événement</h1>
      </AppShell>
    </AppThemeProvider>,
  )
}

function displayedColorScheme() {
  return document.documentElement.getAttribute('data-color-scheme')
}

function mediaQueryList(query: string, matches: boolean): MediaQueryList {
  return {
    matches,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

test('starts in light mode with a button to switch to dark mode', async () => {
  renderApp()

  expect(await screen.findByRole('button', { name: 'Activer le thème sombre' })).toBeInTheDocument()
  expect(displayedColorScheme()).toBe('light')
})

test('switches to dark mode and offers to switch back to light', async () => {
  renderApp()

  fireEvent.click(await screen.findByRole('button', { name: 'Activer le thème sombre' }))

  expect(await screen.findByRole('button', { name: 'Activer le thème clair' })).toBeInTheDocument()
  expect(displayedColorScheme()).toBe('dark')
})

test('switches back to light mode', async () => {
  renderApp()
  fireEvent.click(await screen.findByRole('button', { name: 'Activer le thème sombre' }))

  fireEvent.click(await screen.findByRole('button', { name: 'Activer le thème clair' }))

  expect(await screen.findByRole('button', { name: 'Activer le thème sombre' })).toBeInTheDocument()
  expect(displayedColorScheme()).toBe('light')
})

test('remembers the dark mode after the app is reloaded', async () => {
  const firstVisit = renderApp()
  fireEvent.click(await screen.findByRole('button', { name: 'Activer le thème sombre' }))
  await screen.findByRole('button', { name: 'Activer le thème clair' })
  firstVisit.unmount()

  renderApp()

  expect(await screen.findByRole('button', { name: 'Activer le thème clair' })).toBeInTheDocument()
  expect(displayedColorScheme()).toBe('dark')
})

test('starts in light mode even when the device prefers dark', async () => {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    mediaQueryList(query, query === '(prefers-color-scheme: dark)'),
  )

  renderApp()

  expect(await screen.findByRole('button', { name: 'Activer le thème sombre' })).toBeInTheDocument()
  expect(displayedColorScheme()).toBe('light')
})

test('starts in light mode when the stored choice is unreadable', async () => {
  localStorage.setItem(COLOR_MODE_STORAGE_KEY, 'purple')

  renderApp()

  expect(await screen.findByRole('button', { name: 'Activer le thème sombre' })).toBeInTheDocument()
  expect(displayedColorScheme()).toBe('light')
})

function refuseStorageAccess() {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('SecurityError')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('SecurityError')
  })
}

test('starts in light mode when the browser refuses access to storage', async () => {
  refuseStorageAccess()

  renderApp()

  expect(await screen.findByRole('button', { name: 'Activer le thème sombre' })).toBeInTheDocument()
  expect(displayedColorScheme()).toBe('light')
})

test('still switches to dark mode when the browser refuses access to storage', async () => {
  refuseStorageAccess()
  renderApp()

  fireEvent.click(await screen.findByRole('button', { name: 'Activer le thème sombre' }))

  expect(await screen.findByRole('button', { name: 'Activer le thème clair' })).toBeInTheDocument()
  expect(displayedColorScheme()).toBe('dark')
})

test('starts in light mode when the stored choice is to follow the device', async () => {
  localStorage.setItem(COLOR_MODE_STORAGE_KEY, 'system')
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    mediaQueryList(query, query === '(prefers-color-scheme: dark)'),
  )

  renderApp()

  expect(await screen.findByRole('button', { name: 'Activer le thème sombre' })).toBeInTheDocument()
  expect(displayedColorScheme()).toBe('light')
})
