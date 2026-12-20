export interface MapTarget {
  latitude: number | null
  longitude: number | null
  /** Human-readable address parts, used only when there is no pin. */
  addressParts: readonly (string | null | undefined)[]
}

function isCoordinate(value: number | null, limit: number): value is number {
  return value !== null && Number.isFinite(value) && Math.abs(value) <= limit
}

/**
 * Google Maps search link for a mess: the owner's map pin when there is one, otherwise the written address.
 * Returns null when neither exists. Every part is URL-encoded, so an address can never add parameters.
 */
export function buildMapsUrl({ latitude, longitude, addressParts }: MapTarget): string | null {
  let query: string | null = null
  if (isCoordinate(latitude, 90) && isCoordinate(longitude, 180)) {
    query = latitude + ',' + longitude
  } else {
    const text = addressParts
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part))
      .join(', ')
    if (text) query = text
  }
  if (!query) return null
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query)
}
