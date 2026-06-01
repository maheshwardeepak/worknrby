import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { ReportSeverity, ReportType } from '@prisma/client'

export class CreateReportDto {
  @IsEnum(ReportType)
  reportedType!: ReportType

  @IsUUID()
  @IsOptional()
  reportedJobId?: string

  @IsUUID()
  @IsOptional()
  reportedSeekerId?: string

  @IsUUID()
  @IsOptional()
  reportedEmployerId?: string

  @IsString()
  @MaxLength(200)
  reason!: string

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  details?: string

  @IsEnum(ReportSeverity)
  @IsOptional()
  severity?: ReportSeverity
}
