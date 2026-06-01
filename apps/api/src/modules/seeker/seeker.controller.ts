import { BadRequestException, Controller, Get, Put, Body, UseGuards, Request, Logger } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { PrismaService } from '../../database/prisma.service'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { IsString, IsNumber, IsOptional, IsArray, Min, Max } from 'class-validator'
import { AvailabilityStatus } from '@prisma/client'
import { MatchingService } from '../matching/matching.service'
import { SeekerAddressService } from './seeker-address.service'

class UpdateSeekerProfileDto {
  @IsString()
  @IsOptional()
  fullName?: string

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

  @IsString()
  @IsOptional()
  areaName?: string

  @IsNumber()
  @IsOptional()
  expectedSalaryMin?: number

  @IsNumber()
  @IsOptional()
  expectedSalaryMax?: number

  @IsNumber()
  @IsOptional()
  totalExperienceMonths?: number

  @IsString()
  @IsOptional()
  availabilityStatus?: AvailabilityStatus

  @IsArray()
  @IsOptional()
  skills?: string[]

  @IsArray()
  @IsOptional()
  experiences?: Array<{ designation: string; companyName: string; durationMonths: number; isCurrent: boolean }>

  @IsArray()
  @IsOptional()
  education?: Array<{ degree: string; institution?: string; year?: number }>

  @IsOptional()
  activelyLooking?: boolean
}

@ApiTags('seeker')
@Controller('seeker')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SeekerController {
  private readonly logger = new Logger(SeekerController.name)

  constructor(
    private prisma: PrismaService,
    private matchingService: MatchingService,
    private addressService: SeekerAddressService,
  ) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get seeker profile' })
  async getProfile(@Request() req) {
    const profile = await this.prisma.seekerProfile.findUnique({
      where: { userId: req.user.userId },
      include: {
        user: { select: { phone: true, email: true, emailVerified: true, accountType: true } },
        skills: { include: { skill: { select: { id: true, name: true } } } },
        experiences: true,
        education: true,
      },
    })

    if (!profile) {
      return null
    }

    const addresses = await this.addressService.listForUser(req.user.userId)

    return {
      ...profile,
      skills: profile.skills.map((s) => s.skill),
      phone: profile.user.phone,
      email: profile.user.email,
      emailVerified: profile.user.emailVerified,
      phoneVerified: Boolean(profile.user.phone && profile.user.phone.length >= 10),
      addresses,
    }
  }

  @Put('profile')
  @ApiOperation({ summary: 'Update seeker profile' })
  async updateProfile(@Request() req, @Body() dto: UpdateSeekerProfileDto) {
    if (dto.fullName !== undefined) {
      this.assertValidSeekerName(dto.fullName)
    }

    const existing = await this.prisma.seekerProfile.findUnique({
      where: { userId: req.user.userId },
      include: { skills: true },
    })
    const { skills, experiences, education, ...profileData } = dto

    // Upsert seeker profile
    const profile = await this.prisma.seekerProfile.upsert({
      where: { userId: req.user.userId },
      update: {
        ...profileData,
        availabilityStatus: profileData.availabilityStatus 
          ? (profileData.availabilityStatus as AvailabilityStatus)
          : undefined,
        activelyLooking: profileData.activelyLooking,
      },
      create: {
        userId: req.user.userId,
        fullName: profileData.fullName || 'User',
        latitude: profileData.latitude || 26.9124,
        longitude: profileData.longitude || 75.7873,
        areaName: profileData.areaName,
        expectedSalaryMin: profileData.expectedSalaryMin,
        expectedSalaryMax: profileData.expectedSalaryMax,
        totalExperienceMonths: profileData.totalExperienceMonths || 0,
        availabilityStatus: (profileData.availabilityStatus as AvailabilityStatus) || AvailabilityStatus.not_sure,
        activelyLooking: profileData.activelyLooking ?? true,
      },
    })

    // Update skills if provided (accept skill UUID or skill name)
    if (skills && skills.length > 0) {
      await this.prisma.seekerSkill.deleteMany({ where: { seekerId: profile.id } })
      const linkedSkillIds = new Set<string>()
      for (const skillRef of skills) {
        const skill = await this.prisma.skill.findFirst({
          where: {
            OR: [{ id: skillRef }, { name: { equals: skillRef, mode: 'insensitive' } }],
          },
          select: { id: true },
        })
        if (skill && !linkedSkillIds.has(skill.id)) {
          linkedSkillIds.add(skill.id)
          await this.prisma.seekerSkill.create({
            data: { seekerId: profile.id, skillId: skill.id },
          })
        }
      }
    }

    // Update experiences if provided
    if (experiences && experiences.length > 0) {
      await this.prisma.seekerExperience.deleteMany({ where: { seekerId: profile.id } })
      for (const exp of experiences) {
        const companyName =
          exp.companyName ?? (exp as { company?: string }).company ?? ''
        await this.prisma.seekerExperience.create({
          data: {
            seekerId: profile.id,
            designation: exp.designation,
            companyName,
            durationMonths: exp.durationMonths ?? 0,
            isCurrent: exp.isCurrent ?? false,
          },
        })
      }
    }

    // Update education if provided
    if (education && education.length > 0) {
      await this.prisma.seekerEducation.deleteMany({ where: { seekerId: profile.id } })
      for (const edu of education) {
        await this.prisma.seekerEducation.create({
          data: { ...edu, seekerId: profile.id },
        })
      }
    }

    // Recalculate profile strength
    const updatedProfile = await this.calculateProfileStrength(profile.id)

    const profileCompletedNow = Boolean(updatedProfile?.profileComplete)
    const profileWasComplete = Boolean(existing?.profileComplete)
    const locationChanged = dto.latitude !== undefined || dto.longitude !== undefined || dto.areaName !== undefined
    const skillsChanged = Array.isArray(skills)
    const completionChanged = !profileWasComplete && profileCompletedNow
    const activelyLookingChanged = dto.activelyLooking !== undefined && dto.activelyLooking !== existing?.activelyLooking

    if (skillsChanged || locationChanged || completionChanged || activelyLookingChanged) {
      try {
        await this.matchingService.runForSeeker(profile.id)
      } catch (error) {
        this.logger.warn(
          `Matching refresh failed for seeker ${profile.id}: ${error instanceof Error ? error.message : error}`,
        )
      }
    }

    return updatedProfile
  }

  private assertValidSeekerName(fullName: string) {
    const normalized = fullName.trim().toLowerCase()
    const blocked = new Set(['test', 'asdf', 'xxx', 'aaa'])
    if (normalized.length < 2) {
      throw new BadRequestException('Name must be at least 2 characters')
    }
    if (blocked.has(normalized)) {
      throw new BadRequestException('Please enter a valid name')
    }
    if (!/^[A-Za-z ]+$/.test(fullName.trim())) {
      throw new BadRequestException('Name can only contain letters and spaces')
    }
  }

  private async calculateProfileStrength(seekerId: string) {
    const profile = await this.prisma.seekerProfile.findUnique({
      where: { id: seekerId },
      include: {
        skills: true,
        experiences: true,
        education: true,
      },
    })

    if (!profile) return null

    let score = 0
    let label = 'Incomplete'

    if (profile.fullName) score += 10
    const hasPrimary = await this.addressService.hasPrimaryAddress(profile.userId)
    if (hasPrimary || profile.areaName) score += 10
    if (profile.skills.length >= 2) score += 30
    else if (profile.skills.length === 1) score += 15
    if (profile.experiences.length > 0) score += 20
    if (profile.education.length > 0) score += 15
    if (profile.expectedSalaryMin && profile.expectedSalaryMax) score += 15

    const profileComplete = Boolean(
      profile.fullName &&
      (hasPrimary || profile.areaName) &&
      profile.skills.length >= 2 &&
      profile.expectedSalaryMin &&
      profile.expectedSalaryMax,
    )

    if (score >= 80) label = 'Complete'
    else if (score >= 50) label = 'Almost There'
    else if (score >= 25) label = 'Getting There'

    await this.prisma.seekerProfile.update({
      where: { id: seekerId },
      data: {
        profileStrengthScore: score,
        profileStrengthLabel: label,
        profileStrengthCalculatedAt: new Date(),
        profileComplete,
      },
    })

    return { ...profile, profileStrengthScore: score, profileStrengthLabel: label, profileComplete }
  }
}
