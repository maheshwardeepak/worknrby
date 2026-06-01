import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator'

const INDIA_PINCODE = /^[1-9][0-9]{5}$/

export class CreateSeekerAddressDto {
  @IsString()
  @MinLength(1)
  label: string

  @IsString()
  @MinLength(1)
  addressLine1: string

  @IsString()
  @IsOptional()
  addressLine2?: string

  @IsString()
  @IsOptional()
  landmark?: string

  @IsString()
  @MinLength(1)
  area: string

  @IsString()
  @MinLength(1)
  city: string

  @IsString()
  @MinLength(1)
  state: string

  @IsString()
  @MinLength(1)
  country: string

  @IsString()
  @IsOptional()
  @ValidateIf((o) => (o.country || 'India').toLowerCase() === 'india' && o.pincode)
  pincode?: string

  @IsNumber()
  @Min(-90)
  @Max(90)
  @IsOptional()
  latitude?: number

  @IsNumber()
  @Min(-180)
  @Max(180)
  @IsOptional()
  longitude?: number

  @IsBoolean()
  @IsOptional()
  isPrimary?: boolean
}

export class UpdateSeekerAddressDto {
  @IsString()
  @IsOptional()
  @MinLength(1)
  label?: string

  @IsString()
  @IsOptional()
  @MinLength(1)
  addressLine1?: string

  @IsString()
  @IsOptional()
  addressLine2?: string

  @IsString()
  @IsOptional()
  landmark?: string

  @IsString()
  @IsOptional()
  @MinLength(1)
  area?: string

  @IsString()
  @IsOptional()
  @MinLength(1)
  city?: string

  @IsString()
  @IsOptional()
  @MinLength(1)
  state?: string

  @IsString()
  @IsOptional()
  @MinLength(1)
  country?: string

  @IsString()
  @IsOptional()
  pincode?: string

  @IsNumber()
  @Min(-90)
  @Max(90)
  @IsOptional()
  latitude?: number

  @IsNumber()
  @Min(-180)
  @Max(180)
  @IsOptional()
  longitude?: number

  @IsBoolean()
  @IsOptional()
  isPrimary?: boolean
}

export function assertValidPincode(country: string, pincode?: string | null) {
  const c = (country || 'India').trim().toLowerCase()
  if (c !== 'india') return
  if (!pincode?.trim()) {
    throw new Error('Pincode is required for addresses in India')
  }
  if (!INDIA_PINCODE.test(pincode.trim())) {
    throw new Error('Enter a valid 6-digit Indian pincode')
  }
}

export function formatAddressAreaName(parts: {
  area: string
  city: string
  state: string
}): string {
  return [parts.area, parts.city, parts.state].filter(Boolean).join(', ')
}
