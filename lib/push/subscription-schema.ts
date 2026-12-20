import { z } from 'zod'

/** Shape of a browser push subscription as sent from the client. Validated again by the database. */
export const browserPushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  expirationTime: z.number().finite().positive().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(20).max(256),
    auth: z.string().min(8).max(128),
  }),
})

export const pushEndpointSchema = z.string().url().max(2048)

export type BrowserPushSubscriptionInput = z.infer<typeof browserPushSubscriptionSchema>
