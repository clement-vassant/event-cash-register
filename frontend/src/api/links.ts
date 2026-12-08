import { request, type ApiResponse } from './http'
import type { Link } from './schema'

export type { Link }

export function followLink(link: Link, body?: unknown): Promise<ApiResponse> {
  return request(link.method, link.href, body)
}
