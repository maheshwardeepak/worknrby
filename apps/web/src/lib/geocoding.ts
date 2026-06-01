/** Client-side geocoding via Photon (Komoot) — no API key required. */

import { apiFetchPublic } from './apiClient'

export type GeocodeResult = {
  latitude: number
  longitude: number
  areaName: string
}

export type StructuredAddress = {
  addressLine1: string
  addressLine2?: string
  landmark?: string
  area: string
  city: string
  state: string
  country: string
  pincode?: string
  latitude: number
  longitude: number
  areaName: string
}

function pickString(...values: (string | undefined)[]): string {
  for (const v of values) {
    if (v?.trim()) return v.trim()
  }
  return ''
}

/** Photon returns `postcode` in feature properties (e.g. "302029" for India). */
function normalizePincode(value: unknown): string | undefined {
  if (value == null || value === '') return undefined
  const digits = String(value).replace(/\D/g, '')
  if (digits.length === 6) return digits
  return undefined
}

function extractPostcodeFromFeatures(
  features: Array<{ properties?: Record<string, unknown> }>,
): string | undefined {
  for (const feature of features) {
    const props = feature.properties ?? {}
    const pin =
      normalizePincode(props.postcode) ??
      normalizePincode(props.postal_code) ??
      normalizePincode(props.pincode)
    if (pin) return pin
  }
  return undefined
}

function formatPhotonLabel(properties: Record<string, string | undefined>, fallback: string): string {
  const parts = [
    properties.name,
    properties.district,
    properties.city,
    properties.state,
  ].filter((part, index, arr) => part && arr.indexOf(part) === index)

  return parts.join(', ') || fallback
}

function parsePhotonToStructured(
  properties: Record<string, string | undefined>,
  lat: number,
  lng: number,
): StructuredAddress {
  const street = [properties.housenumber, properties.street].filter(Boolean).join(' ')
  const addressLine1 = pickString(street, properties.name, properties.district) || formatPhotonLabel(properties, `${lat.toFixed(4)}, ${lng.toFixed(4)}`)
  const area = pickString(properties.district, properties.suburb, properties.name, properties.city)
  const city = pickString(properties.city, properties.county, properties.district, properties.state)
  const state = pickString(properties.state, properties.county)
  const country = pickString(properties.country, 'India')
  const pincode =
    normalizePincode(properties.postcode) ??
    normalizePincode(properties.postal_code) ??
    normalizePincode(properties.pincode)

  return {
    addressLine1,
    area: area || city,
    city: city || state || 'Unknown',
    state: state || country || 'Unknown',
    country,
    pincode,
    latitude: lat,
    longitude: lng,
    areaName: formatPhotonLabel(properties, [area, city, state].filter(Boolean).join(', ')),
  }
}

export async function reverseGeocodeStructured(lat: number, lng: number): Promise<StructuredAddress | null> {
  try {
    const json = await apiFetchPublic<{ features?: Array<{ properties?: Record<string, unknown>; geometry?: { coordinates?: [number, number] } }> }>(
      `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&lang=en`,
    )
    const features = json.features ?? []
    if (features.length === 0) return null

    const feature =
      features.find(
        (f: { properties?: Record<string, unknown> }) =>
          Boolean(
            normalizePincode(f.properties?.postcode) ??
              normalizePincode(f.properties?.postal_code),
          ),
      ) ?? features[0]

    if (!feature?.geometry?.coordinates) return null

    const [featureLng, featureLat] = feature.geometry.coordinates
    const properties = { ...(feature.properties ?? {}) } as Record<string, string | undefined>
    const postcodeFromAny = extractPostcodeFromFeatures(features)
    if (postcodeFromAny && !properties.postcode) {
      properties.postcode = postcodeFromAny
    }

    return parsePhotonToStructured(properties, featureLat, featureLng)
  } catch {
    return null
  }
}

export async function reverseGeocodeArea(lat: number, lng: number): Promise<GeocodeResult | null> {
  const structured = await reverseGeocodeStructured(lat, lng)
  if (!structured) return null
  return {
    latitude: structured.latitude,
    longitude: structured.longitude,
    areaName: structured.areaName,
  }
}

export async function forwardGeocodeArea(query: string): Promise<GeocodeResult | null> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return null

  try {
    const json = await apiFetchPublic<{ features?: Array<{ properties?: Record<string, string | undefined>; geometry?: { coordinates?: [number, number] } }> }>(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=1&lang=en`,
    )
    const feature = json.features?.[0]
    if (!feature?.geometry?.coordinates) return null

    const [lng, lat] = feature.geometry.coordinates
    return {
      latitude: lat,
      longitude: lng,
      areaName: formatPhotonLabel(feature.properties ?? {}, trimmed),
    }
  } catch {
    return null
  }
}

export function isPlaceholderAreaName(areaName: string): boolean {
  const value = areaName.trim().toLowerCase()
  return (
    value === '' ||
    value === 'detecting area...' ||
    value.startsWith('lat:')
  )
}
