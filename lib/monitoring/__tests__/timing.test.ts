import { afterEach, describe, expect, it, vi } from 'vitest'
import { timed } from '../timing'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('timed', () => {
  it('returns the result and logs only the label, duration and region', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const value = await timed('auth.sign_in', async () => 42)
    expect(value).toBe(42)
    expect(info).toHaveBeenCalledTimes(1)
    expect(String(info.mock.calls[0][0])).toMatch(/^\[timing\] auth\.sign_in \d+ms region=\S+$/)
  })

  it('still logs and rethrows when the step fails', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    await expect(timed('db.profile', async () => { throw new Error('boom') })).rejects.toThrow('boom')
    expect(info).toHaveBeenCalledTimes(1)
  })
})
