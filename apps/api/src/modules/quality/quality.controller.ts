import { Body, Controller, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { IsNumber, IsOptional, IsString, Min } from 'class-validator'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { QualityService } from './quality.service'

class ScreenJobDto {
  @IsNumber()
  @Min(1)
  salaryMin!: number

  @IsNumber()
  @Min(1)
  salaryMax!: number

  @IsOptional()
  @IsString()
  notes?: string
}

@ApiTags('quality')
@Controller('quality')
export class QualityController {
  constructor(private readonly qualityService: QualityService) {}

  @Post('screen/job')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Screen a job payload for quality/safety checks' })
  screenJob(@Body() dto: ScreenJobDto) {
    return this.qualityService.screenJobPosting(dto)
  }
}

