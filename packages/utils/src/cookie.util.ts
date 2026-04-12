const SESSION_ID_PATTERN = /^[a-f0-9]{64}$/

export function parseCookie(headerValue: string | undefined, cookieName: string): string | null {
  if (!headerValue) return null
  const match = headerValue
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${cookieName}=`))
  if (!match) return null
  return decodeURIComponent(match.slice(cookieName.length + 1))
}

export function isValidSessionId(value: string): boolean {
  return SESSION_ID_PATTERN.test(value)
}
