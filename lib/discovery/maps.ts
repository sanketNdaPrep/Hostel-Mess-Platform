export interface MapTarget {
  latitude: number | null
  longitude: number | null
  /** Human-readable address parts, used only when there is no pin. */
  addressParts: readonly (string | null | undefined)[]
}

function isCoordinate(value: number | null, limit: number): value is number {
  return value !== null && Number.isFinite(value) && Math.abs(value) <= limit
}

function mapQuery({ latitude, longitude, addressParts }: MapTarget): string | null {
  if (isCoordinate(latitude, 90) && isCoordinate(longitude, 180)) return latitude + ',' + longitude
  const text = addressParts
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(', ')
  return text || null
}

/**
 * Google Maps search link for a mess: the owner's map pin when there is one, otherwise the written address.
 * Returns null when neither exists. Every part is URL-encoded, so an address can never add parameters.
 */
export function buildMapsUrl(target: MapTarget): string | null {
  const query = mapQuery(target)
  if (!query) return null
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query)
}

/** Google Maps directions link (the person's own start point is chosen in Maps). Same rules as `buildMapsUrl`. */
export function buildDirectionsUrl(target: MapTarget): string | null {
  const query = mapQuery(target)
  if (!query) return null
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(query)
}
