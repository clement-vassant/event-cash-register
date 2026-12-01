import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { clearXsrfCookie } from './test/cookies'
import { forgetRecordedRequests, server } from './test/server'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))

afterEach(() => {
  cleanup()
  server.resetHandlers()
  forgetRecordedRequests()
  clearXsrfCookie()
  window.history.replaceState(null, '', '/')
})

afterAll(() => server.close())
