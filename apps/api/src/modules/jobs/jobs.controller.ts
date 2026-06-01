import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { JobsService } from './jobs.service'
import { CreateJobDto } from './dto/create-job.dto'
import { QueryJobDto } from './dto/query-job.dto'
import { PauseJobDto, CloseJobDto, KeepActiveJobDto } from './dto/job-actions.dto'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'

@ApiTags('jobs')
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new job (Employer only)' })
  create(@Request() req, @Body() dto: CreateJobDto) {
    return this.jobsService.create(req.user.userId, dto)
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all active jobs with filters (authenticated for match score)' })
  findAll(@Request() req, @Query() query: QueryJobDto) {
    return this.jobsService.findAll(query, req.user?.userId)
  }

  @Get('my-jobs')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get employer own jobs' })
  findByEmployer(@Request() req) {
    return this.jobsService.findByEmployer(req.user.userId)
  }

  @Get('saved')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get saved jobs (Job Seeker only)' })
  getSavedJobs(@Request() req) {
    return this.jobsService.getSavedJobs(req.user.userId)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single job details' })
  findOne(@Param('id') id: string) {
    return this.jobsService.findOne(id)
  }

  @Get(':jobId/matched-candidates')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get matched candidates for a job (Employer only)' })
  getMatchedCandidates(@Request() req, @Param('jobId') jobId: string) {
    return this.jobsService.getMatchedCandidates(req.user.userId, jobId)
  }

  @Post(':jobId/matched-candidates/:candidateId/unlock')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Unlock a matched candidate (Employer only, costs 1 credit)' })
  unlockMatchedCandidate(@Request() req, @Param('jobId') jobId: string, @Param('candidateId') candidateId: string) {
    return this.jobsService.unlockMatchedCandidate(req.user.userId, jobId, candidateId)
  }

  @Post(':jobId/matched-candidates/:candidateId/contact')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Log employer contact action for a matched candidate' })
  logMatchedCandidateContact(
    @Request() req,
    @Param('jobId') jobId: string,
    @Param('candidateId') candidateId: string,
    @Body() body: { method: 'call' | 'whatsapp' },
  ) {
    return this.jobsService.logMatchedCandidateContact(req.user.userId, jobId, candidateId, body.method)
  }

  @Post(':jobId/matched-candidates/:candidateId/action')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mark a matched candidate as hired or rejected' })
  markMatchedCandidateAction(
    @Request() req,
    @Param('jobId') jobId: string,
    @Param('candidateId') candidateId: string,
    @Body() body: { action: 'hired' | 'rejected' },
  ) {
    return this.jobsService.markMatchedCandidateAction(req.user.userId, jobId, candidateId, body.action)
  }

  @Patch('pause')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Pause a job (Employer only)' })
  pauseJob(@Request() req, @Body() dto: PauseJobDto) {
    return this.jobsService.pauseJob(req.user.userId, dto)
  }

  @Patch('activate/:jobId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Activate a paused job (Employer only)' })
  activateJob(@Request() req, @Param('jobId') jobId: string) {
    return this.jobsService.activateJob(req.user.userId, jobId)
  }

  @Patch('keep-active')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reset active timer for an active job (Employer only)' })
  keepActive(@Request() req, @Body() dto: KeepActiveJobDto) {
    return this.jobsService.keepActive(req.user.userId, dto.jobId)
  }

  @Patch('close')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Close a job (Employer only)' })
  closeJob(@Request() req, @Body() dto: CloseJobDto) {
    return this.jobsService.closeJob(req.user.userId, dto)
  }

  @Post('repost/:oldJobId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Repost a closed job (Employer only)' })
  repostJob(@Request() req, @Param('oldJobId') oldJobId: string) {
    return this.jobsService.repostJob(req.user.userId, oldJobId)
  }

  @Post(':jobId/save')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Save a job (Job Seeker only)' })
  saveJob(@Request() req, @Param('jobId') jobId: string) {
    return this.jobsService.saveJob(req.user.userId, jobId)
  }

  @Delete(':jobId/save')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Unsave a job (Job Seeker only)' })
  unsaveJob(@Request() req, @Param('jobId') jobId: string) {
    return this.jobsService.unsaveJob(req.user.userId, jobId)
  }

}
