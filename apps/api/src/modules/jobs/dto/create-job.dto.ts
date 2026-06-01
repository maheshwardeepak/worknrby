import { IsString, IsNumber, IsArray, IsOptional, IsEnum, Min, Max } from 'class-validator'
import { ExperienceRequired, GenderPreference } from '@prisma/client'

export class CreateJobDto {
  @IsString()
  title: string

  @IsString()
  categoryId: string

  @IsNumber()
  @Min(0)
  salaryMin: number

  @IsNumber()
  @Min(0)
  salaryMax: number

  @IsEnum(ExperienceRequired)
  experienceRequired: ExperienceRequired

  @IsString()
  workingHoursStart: string

  @IsString()
  workingHoursEnd: string

  @IsArray()
  workingDays: number[]

  @IsEnum(GenderPreference)
  @IsOptional()
  genderPreference?: GenderPreference = GenderPreference.any

  @IsString()
  @IsOptional()
  notes?: string

  @IsString()
  locationId: string

  @IsArray()
  skillIds: string[]

  @IsOptional()
  closeDuplicateJobId?: string

  @IsOptional()
  ignoreDuplicateWarning?: boolean

  @IsOptional()
  repostOfJobId?: string
}
