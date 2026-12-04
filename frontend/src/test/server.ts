import { setupServer } from 'msw/node'

export const server = setupServer()

type RecordedRequest = { method: string; path: string; request: Request }

const recordedRequests: RecordedRequest[] = []

// Recorded before any handler reads the body, so each test can inspect what the screen sent.
server.events.on('request:start', ({ request }) => {
  recordedRequests.push({
    method: request.method,
    path: new URL(request.url).pathname,
    request: request.clone(),
  })
})

export function forgetRecordedRequests() {
  recordedRequests.length = 0
}

export function requestsTo(method: string, path: string): Request[] {
  return recordedRequests
    .filter((recorded) => recorded.method === method && recorded.path === path)
    .map((recorded) => recorded.request)
}

export function lastRequestTo(method: string, path: string): Request {
  const requests = requestsTo(method, path)
  const last = requests.at(-1)
  if (last === undefined) {
    throw new Error(`No ${method} ${path} request was sent`)
  }
  return last
}

export function requestsSent(): { method: string; path: string }[] {
  return recordedRequests.map(({ method, path }) => ({ method, path }))
}
