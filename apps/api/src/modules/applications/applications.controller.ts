import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { ApplicationsService } from './applications.service'
import { CreateApplicationDto } from './dto/create-application.dto'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'

@ApiTags('applications')
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Apply to a job (Job Seeker only)' })
  create(@Request() req, @Body() dto: CreateApplicationDto) {
    return this.applicationsService.create(req.user.userId, dto)
  }

  @Get('my-applications')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get my applications (Job Seeker only)' })
  findMyApplications(@Request() req) {
    return this.applicationsService.findBySeeker(req.user.userId)
  }

  @Get('job/:jobId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get applicants for a job (Employer only)' })
  findByJob(@Request() req, @Param('jobId') jobId: string) {
    return this.applicationsService.findByJob(req.user.userId, jobId)
  }

  @Get('job/:jobId/status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current seeker application status for a job' })
  getJobApplicationStatus(@Request() req, @Param('jobId') jobId: string) {
    return this.applicationsService.getJobApplicationStatus(req.user.userId, jobId)
  }

  @Post(':id/unlock')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Unlock applicant details (Employer only, costs 1 credit)' })
  unlock(@Request() req, @Param('id') id: string) {
    return this.applicationsService.unlock(req.user.userId, id)
  }

  @Post(':id/action')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Hire or reject applicant (Employer only)' })
  takeAction(@Request() req, @Param('id') id: string, @Body() body: { action: 'hired' | 'rejected' }) {
    return this.applicationsService.takeAction(req.user.userId, id, body.action)
  }

  @Post(':id/contact')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Log employer contact action for an unlocked application' })
  logContact(@Request() req, @Param('id') id: string, @Body() body: { method: 'call' | 'whatsapp' }) {
    return this.applicationsService.logContact(req.user.userId, id, body.method)
  }
}
