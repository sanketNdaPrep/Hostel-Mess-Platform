/**
 * Helpers for the manual UPI payment flow. The platform never moves money: it only shows the mess's
 * own UPI details and can open the student's UPI app pre-filled. The owner confirms payment by hand.
 */

// Same shape the database accepts when an owner saves a UPI id (save_mess_payment_details).
const UPI_ID_PATTERN = /^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/

export function isValidUpiId(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.length >= 3 && value.length <= 255 && UPI_ID_PATTERN.test(value)
}

function clip(value: string, max: number): string {
  return value.trim().slice(0, max)
}

/**
 * Builds a standard `upi://pay` link (opens GPay, PhonePe, Paytm and similar on a phone).
 * Returns null when the link would be unsafe or wrong: invalid UPI id, non-INR plan, or a bad amount.
 */
export function buildUpiPaymentUrl(input: {
  upiId: string | null | undefined
  payeeName: string
  amountMinor: number
  currencyCode: string | null | undefined
  note: string
}): string | null {
  if (!isValidUpiId(input.upiId)) return null
  if (input.currencyCode && input.currencyCode !== 'INR') return null
  if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) return null

  const params: Array<[string, string]> = [
    ['pa', input.upiId],
    ['pn', clip(input.payeeName, 50)],
    ['am', (input.amountMinor / 100).toFixed(2)],
    ['cu', 'INR'],
    ['tn', clip(input.note, 50)],
  ]
  // encodeURIComponent (not URLSearchParams) so spaces become %20, which UPI apps expect.
  return 'upi://pay?' + params.filter(([, value]) => value.length > 0)
    .map(([key, value]) => key + '=' + encodeURIComponent(value)).join('&')
}
