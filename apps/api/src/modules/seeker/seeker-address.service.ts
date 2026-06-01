import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'
import { MatchingService } from '../matching/matching.service'
import {
  assertValidPincode,
  CreateSeekerAddressDto,
  formatAddressAreaName,
  UpdateSeekerAddressDto,
} from './seeker-address.dto'

@Injectable()
export class SeekerAddressService {
  constructor(
    private prisma: PrismaService,
    private matchingService: MatchingService,
  ) {}

  async listForUser(userId: string) {
    await this.migrateLegacyProfileAddress(userId)
    return this.prisma.seekerAddress.findMany({
      where: { userId },
      orderBy: [{ isPrimary: 'desc' }, { updatedAt: 'desc' }],
    })
  }

  async create(userId: string, dto: CreateSeekerAddressDto) {
    try {
      assertValidPincode(dto.country, dto.pincode)
    } catch (e) {
      throw new BadRequestException(e instanceof Error ? e.message : 'Invalid pincode')
    }

    const count = await this.prisma.seekerAddress.count({ where: { userId } })
    const makePrimary = dto.isPrimary === true || count === 0

    if (makePrimary) {
      await this.prisma.seekerAddress.updateMany({
        where: { userId },
        data: { isPrimary: false },
      })
    }

    const coords = await this.resolveCoordinates(dto)

    const address = await this.prisma.seekerAddress.create({
      data: {
        userId,
        label: dto.label.trim(),
        addressLine1: dto.addressLine1.trim(),
        addressLine2: dto.addressLine2?.trim() || null,
        landmark: dto.landmark?.trim() || null,
        area: dto.area.trim(),
        city: dto.city.trim(),
        state: dto.state.trim(),
        country: dto.country.trim() || 'India',
        pincode: dto.pincode?.trim() || null,
        latitude: coords.latitude,
        longitude: coords.longitude,
        isPrimary: makePrimary,
      },
    })

    if (makePrimary) {
      await this.syncPrimaryToProfile(userId)
      await this.refreshMatchingIfNeeded(userId)
    }

    return address
  }

  async update(userId: string, addressId: string, dto: UpdateSeekerAddressDto) {
    const existing = await this.findOwned(userId, addressId)
    try {
      assertValidPincode(dto.country ?? existing.country, dto.pincode ?? existing.pincode)
    } catch (e) {
      throw new BadRequestException(e instanceof Error ? e.message : 'Invalid pincode')
    }

    const coords = await this.resolveCoordinates({
      ...existing,
      ...dto,
      addressLine1: dto.addressLine1 ?? existing.addressLine1,
      area: dto.area ?? existing.area,
      city: dto.city ?? existing.city,
      state: dto.state ?? existing.state,
      country: dto.country ?? existing.country,
    })

    const address = await this.prisma.seekerAddress.update({
      where: { id: addressId },
      data: {
        label: dto.label?.trim() ?? existing.label,
        addressLine1: dto.addressLine1?.trim() ?? existing.addressLine1,
        addressLine2: dto.addressLine2 !== undefined ? dto.addressLine2?.trim() || null : existing.addressLine2,
        landmark: dto.landmark !== undefined ? dto.landmark?.trim() || null : existing.landmark,
        area: dto.area?.trim() ?? existing.area,
        city: dto.city?.trim() ?? existing.city,
        state: dto.state?.trim() ?? existing.state,
        country: dto.country?.trim() ?? existing.country,
        pincode: dto.pincode !== undefined ? dto.pincode?.trim() || null : existing.pincode,
        latitude: coords.latitude,
        longitude: coords.longitude,
      },
    })

    if (existing.isPrimary) {
      await this.syncPrimaryToProfile(userId)
      await this.refreshMatchingIfNeeded(userId)
    }

    return address
  }

  async remove(userId: string, addressId: string) {
    const existing = await this.findOwned(userId, addressId)
    await this.prisma.seekerAddress.delete({ where: { id: addressId } })

    const remaining = await this.prisma.seekerAddress.count({ where: { userId } })

    if (existing.isPrimary) {
      const next = await this.prisma.seekerAddress.findFirst({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
      })
      if (next) {
        await this.prisma.seekerAddress.update({
          where: { id: next.id },
          data: { isPrimary: true },
        })
        await this.syncPrimaryToProfile(userId)
        await this.refreshMatchingIfNeeded(userId)
      } else if (remaining === 0) {
        // Prevent legacy migration from recreating a deleted address on next list fetch
        await this.prisma.seekerProfile.update({
          where: { userId },
          data: { areaName: null },
        })
      }
    }

    return { deleted: true }
  }

  async setPrimary(userId: string, addressId: string) {
    await this.findOwned(userId, addressId)
    await this.prisma.seekerAddress.updateMany({
      where: { userId },
      data: { isPrimary: false },
    })
    const address = await this.prisma.seekerAddress.update({
      where: { id: addressId },
      data: { isPrimary: true },
    })
    await this.syncPrimaryToProfile(userId)
    await this.refreshMatchingIfNeeded(userId)
    return address
  }

  private async findOwned(userId: string, addressId: string) {
    const address = await this.prisma.seekerAddress.findFirst({
      where: { id: addressId, userId },
    })
    if (!address) {
      throw new NotFoundException('Address not found')
    }
    return address
  }

  private async migrateLegacyProfileAddress(userId: string) {
    const count = await this.prisma.seekerAddress.count({ where: { userId } })
    if (count > 0) return

    const profile = await this.prisma.seekerProfile.findUnique({ where: { userId } })
    if (!profile?.areaName?.trim()) return

    const parts = profile.areaName.split(',').map((p) => p.trim())
    const area = parts[0] || profile.areaName
    const city = parts[1] || parts[0] || 'Unknown'
    const state = parts[2] || parts[1] || 'Unknown'

    await this.prisma.seekerAddress.create({
      data: {
        userId,
        label: 'Home',
        addressLine1: profile.areaName,
        area,
        city,
        state,
        country: 'India',
        latitude: profile.latitude,
        longitude: profile.longitude,
        isPrimary: true,
      },
    })
  }

  async syncPrimaryToProfile(userId: string) {
    const primary = await this.prisma.seekerAddress.findFirst({
      where: { userId, isPrimary: true },
    })
    const profile = await this.prisma.seekerProfile.findUnique({ where: { userId } })
    if (!profile) return

    if (!primary) return

    const areaName = formatAddressAreaName(primary)
    await this.prisma.seekerProfile.update({
      where: { userId },
      data: {
        areaName,
        latitude: primary.latitude ?? profile.latitude,
        longitude: primary.longitude ?? profile.longitude,
        locationSetAt: new Date(),
      },
    })
  }

  private async resolveCoordinates(dto: {
    addressLine1: string
    area: string
    city: string
    state: string
    country: string
    pincode?: string | null
    latitude?: number | null
    longitude?: number | null
  }) {
    if (dto.latitude != null && dto.longitude != null) {
      return { latitude: dto.latitude, longitude: dto.longitude }
    }

    const query = [dto.addressLine1, dto.area, dto.city, dto.state, dto.pincode, dto.country]
      .filter(Boolean)
      .join(', ')

    const geocoded = await this.forwardGeocode(query)
    if (geocoded) {
      return geocoded
    }

    return { latitude: null as number | null, longitude: null as number | null }
  }

  private async forwardGeocode(query: string): Promise<{ latitude: number; longitude: number } | null> {
    const trimmed = query.trim()
    if (trimmed.length < 3) return null
    try {
      const res = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=1&lang=en`,
      )
      if (!res.ok) return null
      const json = await res.json()
      const feature = json.features?.[0]
      if (!feature?.geometry?.coordinates) return null
      const [lng, lat] = feature.geometry.coordinates
      return { latitude: lat, longitude: lng }
    } catch {
      return null
    }
  }

  private async refreshMatchingIfNeeded(userId: string) {
    const profile = await this.prisma.seekerProfile.findUnique({ where: { userId } })
    if (profile) {
      try {
        await this.matchingService.runForSeeker(profile.id)
      } catch {
        /* non-fatal */
      }
    }
  }

  async hasPrimaryAddress(userId: string): Promise<boolean> {
    await this.migrateLegacyProfileAddress(userId)
    const primary = await this.prisma.seekerAddress.findFirst({
      where: { userId, isPrimary: true },
    })
    return Boolean(primary)
  }
}
