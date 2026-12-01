export function setXsrfCookie(token: string) {
  document.cookie = `XSRF-TOKEN=${token}; path=/`
}

export function clearXsrfCookie() {
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
}
