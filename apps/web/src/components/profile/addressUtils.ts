import type { AddressFormState, SeekerAddress } from './addressTypes'

const INDIA_PINCODE = /^[1-9][0-9]{5}$/

export function formatAddressLines(addr: Pick<SeekerAddress, 'addressLine1' | 'addressLine2' | 'landmark' | 'area'>): string {
  return [addr.addressLine1, addr.addressLine2, addr.landmark, addr.area].filter(Boolean).join(', ')
}

export function formatAddressMeta(addr: Pick<SeekerAddress, 'city' | 'state' | 'pincode' | 'country'>): string {
  const pin = addr.pincode ? ` · ${addr.pincode}` : ''
  return `${addr.city}, ${addr.state}${pin} · ${addr.country}`
}

/** First line on address card: street / area */
export function formatAddressStreetLine(
  addr: Pick<SeekerAddress, 'addressLine1' | 'area' | 'city'>,
): string {
  const parts = [addr.addressLine1, addr.area].filter(Boolean)
  return parts.join(', ') || addr.city
}

/** Second line: City, State Pincode */
export function formatAddressCityLine(addr: Pick<SeekerAddress, 'city' | 'state' | 'pincode'>): string {
  const pin = addr.pincode?.trim() ? ` ${addr.pincode.trim()}` : ''
  return `${addr.city}, ${addr.state}${pin}`
}

export function sortAddressesPrimaryFirst(addresses: SeekerAddress[]): SeekerAddress[] {
  return [...addresses].sort((a, b) => {
    if (a.isPrimary === b.isPrimary) return 0
    return a.isPrimary ? -1 : 1
  })
}

export function validateAddressForm(form: AddressFormState): string | null {
  if (!form.label.trim()) return 'Choose an address label.'
  if (!form.addressLine1.trim()) return 'Address / landmark is required.'
  if (!form.area.trim()) return 'Area / locality is required.'
  if (!form.city.trim()) return 'City is required.'
  if (!form.state.trim()) return 'State is required.'
  if (!form.country.trim()) return 'Country is required.'

  if (form.country.trim().toLowerCase() === 'india') {
    if (!form.pincode.trim()) return 'Pincode is required for India.'
    if (!INDIA_PINCODE.test(form.pincode.trim())) return 'Enter a valid 6-digit Indian pincode.'
  }

  return null
}

export function addressToForm(addr: SeekerAddress): AddressFormState {
  return {
    label: addr.label,
    addressLine1: addr.addressLine1,
    addressLine2: addr.addressLine2 || '',
    landmark: addr.landmark || '',
    area: addr.area,
    city: addr.city,
    state: addr.state,
    country: addr.country,
    pincode: addr.pincode || '',
    latitude: addr.latitude ?? undefined,
    longitude: addr.longitude ?? undefined,
  }
}

export function formToPayload(form: AddressFormState, isPrimary?: boolean) {
  return {
    label: form.label.trim(),
    addressLine1: form.addressLine1.trim(),
    addressLine2: form.addressLine2.trim() || undefined,
    landmark: form.landmark.trim() || undefined,
    area: form.area.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    country: form.country.trim() || 'India',
    pincode: form.pincode.trim() || undefined,
    latitude: form.latitude,
    longitude: form.longitude,
    isPrimary,
  }
}
