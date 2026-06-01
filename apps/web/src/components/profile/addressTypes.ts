export const ADDRESS_LABELS = ['Home', 'Work', 'Office', 'Village', 'Market', 'Other'] as const
export type AddressLabel = (typeof ADDRESS_LABELS)[number]

export type SeekerAddress = {
  id: string
  userId?: string
  label: string
  addressLine1: string
  addressLine2?: string | null
  landmark?: string | null
  area: string
  city: string
  state: string
  country: string
  pincode?: string | null
  latitude?: number | null
  longitude?: number | null
  isPrimary: boolean
  createdAt?: string
  updatedAt?: string
}

export type AddressFormState = {
  label: string
  addressLine1: string
  addressLine2: string
  landmark: string
  area: string
  city: string
  state: string
  country: string
  pincode: string
  latitude?: number
  longitude?: number
}

export const emptyAddressForm = (): AddressFormState => ({
  label: 'Home',
  addressLine1: '',
  addressLine2: '',
  landmark: '',
  area: '',
  city: '',
  state: '',
  country: 'India',
  pincode: '',
})
