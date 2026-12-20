import { describe, expect, it } from 'vitest'
import { browserPushSubscriptionSchema, pushEndpointSchema } from '../subscription-schema'

const valid = {
  endpoint: 'https://push.example.invalid/abc',
  expirationTime: null,
  keys: { p256dh: 'p'.repeat(30), auth: 'a'.repeat(12) },
}

describe('browserPushSubscriptionSchema', () => {
  it('accepts a normal browser subscription', () => {
    expect(browserPushSubscriptionSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects an endpoint that is not a URL', () => {
    expect(browserPushSubscriptionSchema.safeParse({ ...valid, endpoint: 'nope' }).success).toBe(false)
  })

  it('rejects keys that are too short', () => {
    expect(browserPushSubscriptionSchema.safeParse({ ...valid, keys: { p256dh: 'short', auth: valid.keys.auth } }).success).toBe(false)
    expect(browserPushSubscriptionSchema.safeParse({ ...valid, keys: { p256dh: valid.keys.p256dh, auth: 'x' } }).success).toBe(false)
  })

  it('rejects an endpoint longer than 2048 characters', () => {
    expect(pushEndpointSchema.safeParse('https://push.example.invalid/' + 'a'.repeat(2048)).success).toBe(false)
  })
})
