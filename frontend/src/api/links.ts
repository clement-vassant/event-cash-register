import { request, type ApiResponse } from './http'

export type Link = { href: string; method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' }

export function followLink(link: Link, body?: unknown): Promise<ApiResponse> {
  return request(link.method, link.href, body)
}
