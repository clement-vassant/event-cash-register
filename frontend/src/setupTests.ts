import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { forgetRecordedRequests, server } from './test/server'

// jsdom has no matchMedia, and MUI's useColorScheme reads it to know the device preference.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))

afterEach(() => {
  cleanup()
  server.resetHandlers()
  forgetRecordedRequests()
  sessionStorage.clear()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

afterAll(() => server.close())
