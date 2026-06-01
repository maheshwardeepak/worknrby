import { IsString, IsOptional, IsEnum } from 'class-validator'
import { PausedReason, ClosedReason } from '@prisma/client'

export class PauseJobDto {
  @IsString()
  jobId!: string

  @IsEnum(PausedReason)
  @IsOptional()
  reason?: PausedReason
}

export class CloseJobDto {
  @IsString()
  jobId!: string

  @IsEnum(ClosedReason)
  @IsOptional()
  reason?: ClosedReason
}

export class RepostJobDto {
  @IsString()
  oldJobId!: string
}

export class KeepActiveJobDto {
  @IsString()
  jobId!: string
}
