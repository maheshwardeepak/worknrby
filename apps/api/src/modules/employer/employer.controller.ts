import { Controller, Get, Post, Put, Body, UseGuards, Request } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { PrismaService } from '../../database/prisma.service'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { IsString, IsNumber, Min, Max, IsOptional } from 'class-validator'

class CreateLocationDto {
  @IsString()
  label!: string

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number

  @IsString()
  @IsOptional()
  areaName?: string

  @IsString()
  @IsOptional()
  address?: string
}

class UpdateEmployerProfileDto {
  @IsString()
  @IsOptional()
  companyName?: string

  @IsString()
  @IsOptional()
  companyAlias?: string

  @IsString()
  @IsOptional()
  contactName?: string

  @IsString()
  @IsOptional()
  contactEmail?: string
}

@ApiTags('employer')
@Controller('employer')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class EmployerController {
  constructor(private prisma: PrismaService) {}

  @Get('locations')
  @ApiOperation({ summary: 'Get employer work locations' })
  async getLocations(@Request() req) {
    const employer = await this.prisma.employerProfile.findUnique({
      where: { userId: req.user.userId },
      include: { locations: true },
    })

    if (!employer) return []

    return employer.locations.map((loc) => ({
      id: loc.id,
      label: `${loc.label} - ${loc.areaName || 'Unknown Area'}`,
      fullAddress: loc.address || '',
    }))
  }

  @Post('locations')
  @ApiOperation({ summary: 'Create a new work location' })
  async createLocation(@Request() req, @Body() dto: CreateLocationDto) {
    let employer = await this.prisma.employerProfile.findUnique({
      where: { userId: req.user.userId },
      include: { gstNumbers: true },
    })

    if (!employer) {
      const user = await this.prisma.user.findUnique({ where: { id: req.user.userId } })
      employer = await this.prisma.employerProfile.create({
        data: {
          userId: req.user.userId,
          companyName: `${user?.phone || 'Company'} Pvt Ltd`,
          contactName: user?.phone ? `User ${user.phone}` : 'Contact',
          freeQuotaResetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
        include: { gstNumbers: true },
      })
    }

    let gstId: string
    if (employer.gstNumbers.length === 0) {
      const gst = await this.prisma.employerGst.create({
        data: {
          employerId: employer.id,
          gstNumber: `GST${Date.now().toString().slice(-10)}`,
          legalName: employer.companyName,
          gstStatus: 'Active' as any,
          verified: true,
          isPrimary: true,
        },
      })
      gstId = gst.id
    } else {
      gstId = employer.gstNumbers[0].id
    }

    const location = await this.prisma.employerLocation.create({
      data: {
        employerId: employer.id,
        gstId,
        label: dto.label,
        latitude: dto.latitude,
        longitude: dto.longitude,
        areaName: dto.areaName || null,
        address: dto.address || null,
      },
    })

    return {
      id: location.id,
      label: `${location.label} - ${location.areaName || 'Unknown Area'}`,
    }
  }

  @Get('profile')
  @ApiOperation({ summary: 'Get employer profile' })
  async getProfile(@Request() req) {
    const employer = await this.prisma.employerProfile.findUnique({
      where: { userId: req.user.userId },
      include: {
        user: { select: { phone: true, email: true } },
        locations: true,
        gstNumbers: true,
      },
    })
    return employer
  }

  @Put('profile')
  @ApiOperation({ summary: 'Update employer profile' })
  async updateProfile(@Request() req, @Body() dto: UpdateEmployerProfileDto) {
    const employer = await this.prisma.employerProfile.upsert({
      where: { userId: req.user.userId },
      update: dto,
      create: {
        userId: req.user.userId,
        companyName: dto.companyName || 'Company',
        contactName: dto.contactName || 'Contact',
        freeQuotaResetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      include: {
        user: { select: { phone: true, email: true } },
        locations: true,
        gstNumbers: true,
      },
    })
    return employer
  }
}