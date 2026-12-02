import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { forgetRecordedRequests, server } from './test/server'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))

afterEach(() => {
  cleanup()
  server.resetHandlers()
  forgetRecordedRequests()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/')
})

afterAll(() => server.close())
