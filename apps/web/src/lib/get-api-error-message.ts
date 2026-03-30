import { isAxiosError } from 'axios'

// Allow word chars, whitespace, common punctuation, hyphens, colons
const SAFE_MESSAGE_PATTERN = /^[\w\s.,!?'()\-:;]+$/

function extractSafeMessage(raw: unknown): string | undefined {
  // class-validator returns { message: string[] } — take the first entry
  if (Array.isArray(raw)) {
    const first = raw[0]
    if (typeof first === 'string') return first
    return undefined
  }
  if (typeof raw === 'string') return raw
  return undefined
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const message = extractSafeMessage(error.response?.data?.message)
    // Only pass through simple, human-readable messages — block stack traces, SQL, paths
    if (message && message.length <= 200 && SAFE_MESSAGE_PATTERN.test(message)) {
      return message
    }
  }
  return fallback
}
