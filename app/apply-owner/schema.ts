import { z } from 'zod'

export const ownerApplicationSchema = z.object({
  mess_name: z.string().trim().min(2, 'Enter at least 2 characters.').max(120, 'Mess name is too long.'),
  phone_number: z.string().trim().min(7, 'Enter a valid phone number.').max(20, 'Phone number is too long.')
    .regex(/^\+?[0-9\s()-]+$/, 'Use digits and standard phone symbols only.'),
  upi_id: z.string().trim().min(3, 'Enter your UPI ID.').max(255, 'UPI ID is too long.')
    .regex(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/, 'Enter a valid UPI ID, such as name@bank.'),
})

export type OwnerApplicationInput = z.infer<typeof ownerApplicationSchema>
