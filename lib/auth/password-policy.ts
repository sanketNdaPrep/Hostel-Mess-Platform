import { createHash } from 'node:crypto'

const RANGE_API_URL = 'https://api.pwnedpasswords.com/range/'
const REQUEST_TIMEOUT_MS = 2500

/**
 * Checks a password against the Have I Been Pwned "Pwned Passwords" range API.
 *
 * Uses k-anonymity: only the first five characters of the password's SHA-1 hash
 * leave the server, never the password itself. This stands in for Supabase's
 * built-in leaked-password protection, which needs the Pro plan.
 *
 * Fails open: if the service is slow, unreachable, or returns an error, the
 * password is treated as not breached so sign-up is never blocked by an outage.
 */
export async function isPasswordBreached(password: string): Promise<boolean> {
  const hash = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase()
  const prefix = hash.slice(0, 5)
  const suffix = hash.slice(5)

  try {
    const response = await fetch(`${RANGE_API_URL}${prefix}`, {
      headers: { 'Add-Padding': 'true' },
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) return false

    const body = await response.text()
    return body.split('\n').some((line) => {
      const [candidate, count] = line.trim().split(':')
      // Padded filler entries are returned with a count of 0 and must be ignored.
      return candidate === suffix && Number(count) > 0
    })
  } catch {
    return false
  }
}
