import { http, HttpResponse } from 'msw'
import { followLink } from './links'
import { NetworkError } from './http'
import { SESSION_TOKEN, storeSessionToken } from '../test/organizerApi'
import { lastRequestTo, server } from '../test/server'

describe('Following a link', () => {
  it('sends the method of the link to its href, with the session token and the body', async () => {
    storeSessionToken()
    server.use(http.patch('/api/v9/fake/anything', () => HttpResponse.json({ done: true })))

    const response = await followLink({ href: '/api/v9/fake/anything', method: 'PATCH' }, { some: 'body' })

    expect(response).toEqual({ status: 200, body: { done: true } })
    const sent = lastRequestTo('PATCH', '/api/v9/fake/anything')
    expect(sent.headers.get('Authorization')).toBe(`Bearer ${SESSION_TOKEN}`)
    expect(await sent.json()).toEqual({ some: 'body' })
  })

  it('reports a server it cannot reach as a network error', async () => {
    server.use(http.get('/api/v9/fake/anything', () => HttpResponse.error()))

    await expect(followLink({ href: '/api/v9/fake/anything', method: 'GET' })).rejects.toBeInstanceOf(NetworkError)
  })
})
