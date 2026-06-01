import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../../database/prisma.service'
import { ConfigService } from '@nestjs/config'

const MATCH_RADIUS_METERS = 4000
const MATCH_THRESHOLD = 50
const SKILL_GRAPH_REFRESH_MS = 60 * 60 * 1000

type SkillGraph = Map<string, Set<string>>

@Injectable()
export class MatchingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MatchingService.name)
  private skillGraph: SkillGraph = new Map()
  private refreshTimer: NodeJS.Timeout | null = null

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {}

  async onModuleInit() {
    await this.refreshSkillGraph()
    const useBullmq = String(this.configService.get('ENABLE_BULLMQ_WORKERS') || 'false').toLowerCase() === 'true'
    if (useBullmq) return
    this.refreshTimer = setInterval(() => {
      void this.refreshSkillGraph()
    }, SKILL_GRAPH_REFRESH_MS)
  }

  onModuleDestroy() {
    if (this.refreshTimer) clearInterval(this.refreshTimer)
  }

  getMatchRadiusMeters() {
    return MATCH_RADIUS_METERS
  }

  getMatchThreshold() {
    return MATCH_THRESHOLD
  }

  /** Haversine distance in meters (works without PostGIS). */
  private haversineDistanceMeters(jobAlias: string, seekerAlias: string) {
    return `
      6371000 * acos(
        LEAST(1.0::double precision, GREATEST(-1.0::double precision,
          cos(radians(${seekerAlias}.latitude)) * cos(radians(${jobAlias}.latitude)) *
          cos(radians(${jobAlias}.longitude) - radians(${seekerAlias}.longitude)) +
          sin(radians(${seekerAlias}.latitude)) * sin(radians(${jobAlias}.latitude))
        ))
      )
    `
  }

  getJobScopedDistanceQuery() {
    const distance = this.haversineDistanceMeters('j', 's')
    return `
      SELECT
        s.id AS "seekerId",
        CAST(${distance} AS INTEGER) AS "distanceMeters"
      FROM "Job" j
      JOIN "SeekerProfile" s ON s."activelyLooking" = true AND s."profileComplete" = true
      WHERE j.id = $1
        AND j.status = 'active'
        AND ${distance} <= $2
    `
  }

  getSeekerScopedDistanceQuery() {
    const distance = this.haversineDistanceMeters('j', 's')
    return `
      SELECT
        j.id AS "jobId",
        CAST(${distance} AS INTEGER) AS "distanceMeters"
      FROM "SeekerProfile" s
      JOIN "Job" j ON j.status = 'active' AND j."isPublished" = true
      WHERE s.id = $1
        AND s."activelyLooking" = true
        AND s."profileComplete" = true
        AND ${distance} <= $2
    `
  }

  async refreshSkillGraph() {
    const edges = await this.prisma.skillEquivalence.findMany({
      select: { skillId: true, equivalentSkillId: true },
    })

    const graph: SkillGraph = new Map()
    for (const edge of edges) {
      if (!graph.has(edge.skillId)) graph.set(edge.skillId, new Set([edge.skillId]))
      if (!graph.has(edge.equivalentSkillId)) graph.set(edge.equivalentSkillId, new Set([edge.equivalentSkillId]))
      graph.get(edge.skillId)!.add(edge.equivalentSkillId)
      graph.get(edge.equivalentSkillId)!.add(edge.skillId)
    }

    for (const node of [...graph.keys()]) {
      const visited = new Set<string>()
      const queue = [node]
      while (queue.length > 0) {
        const current = queue.shift()!
        if (visited.has(current)) continue
        visited.add(current)
        for (const next of graph.get(current) || []) {
          if (!visited.has(next)) queue.push(next)
        }
      }
      graph.set(node, visited)
    }

    this.skillGraph = graph
    this.logger.debug(`Skill graph refreshed with ${graph.size} nodes`)
  }

  async runForJob(jobId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: {
        skills: { include: { skill: true } },
      },
    })
    if (!job) return { upserts: 0, removed: 0 }
    if (job.status !== 'active' || !job.isPublished) {
      await this.clearMatchesForJob(jobId)
      return { upserts: 0, removed: 0 }
    }

    const pairs = await this.prisma.$queryRawUnsafe<Array<{ seekerId: string; distanceMeters: number }>>(
      this.getJobScopedDistanceQuery(),
      jobId,
      MATCH_RADIUS_METERS,
    )

    const seekerIds = pairs.map((pair) => pair.seekerId)
    const seekers = seekerIds.length === 0
      ? []
      : await this.prisma.seekerProfile.findMany({
          where: { id: { in: seekerIds } },
          include: {
            user: { select: { lastActiveAt: true } },
            skills: { include: { skill: true } },
          },
        })

    const seekerMap = new Map(seekers.map((seeker) => [seeker.id, seeker]))
    const upsertIds: string[] = []

    for (const pair of pairs) {
      const seeker = seekerMap.get(pair.seekerId)
      if (!seeker) continue
      const result = this.buildMatchResult(job, seeker, pair.distanceMeters)
      if (!result) continue
      upsertIds.push(seeker.id)
      await this.prisma.matchedCandidate.upsert({
        where: { jobId_seekerId: { jobId, seekerId: seeker.id } },
        update: result,
        create: { jobId, seekerId: seeker.id, ...result },
      })
    }

    const removed = await this.prisma.matchedCandidate.deleteMany({
      where: {
        jobId,
        seekerId: upsertIds.length > 0 ? { notIn: upsertIds } : undefined,
      },
    })

    return { upserts: upsertIds.length, removed: removed.count }
  }

  async runForSeeker(seekerId: string) {
    const seeker = await this.prisma.seekerProfile.findUnique({
      where: { id: seekerId },
      include: {
        user: { select: { lastActiveAt: true } },
        skills: { include: { skill: true } },
      },
    })
    if (!seeker) return { upserts: 0, removed: 0 }
    if (!seeker.activelyLooking || !seeker.profileComplete) {
      const removed = await this.prisma.matchedCandidate.deleteMany({ where: { seekerId } })
      return { upserts: 0, removed: removed.count }
    }

    const pairs = await this.prisma.$queryRawUnsafe<Array<{ jobId: string; distanceMeters: number }>>(
      this.getSeekerScopedDistanceQuery(),
      seekerId,
      MATCH_RADIUS_METERS,
    )
    const jobIds = pairs.map((pair) => pair.jobId)
    const jobs = jobIds.length === 0
      ? []
      : await this.prisma.job.findMany({
          where: { id: { in: jobIds } },
          include: {
            skills: { include: { skill: true } },
          },
        })
    const jobMap = new Map(jobs.map((job) => [job.id, job]))
    const upsertIds: string[] = []

    for (const pair of pairs) {
      const job = jobMap.get(pair.jobId)
      if (!job) continue
      const result = this.buildMatchResult(job, seeker, pair.distanceMeters)
      if (!result) continue
      upsertIds.push(job.id)
      await this.prisma.matchedCandidate.upsert({
        where: { jobId_seekerId: { jobId: job.id, seekerId } },
        update: result,
        create: { jobId: job.id, seekerId, ...result },
      })
    }

    const removed = await this.prisma.matchedCandidate.deleteMany({
      where: {
        seekerId,
        jobId: upsertIds.length > 0 ? { notIn: upsertIds } : undefined,
      },
    })

    return { upserts: upsertIds.length, removed: removed.count }
  }

  async clearMatchesForJob(jobId: string) {
    return this.prisma.matchedCandidate.deleteMany({ where: { jobId } })
  }

  async getMatchedJobsForSeeker(userId: string, query: any) {
    const seeker = await this.prisma.seekerProfile.findUnique({
      where: { userId },
    })
    if (!seeker) return null

    await this.runForSeeker(seeker.id)

    const jobWhere: any = {
      status: 'active',
      isPublished: true,
      applications: { none: { seekerId: seeker.id } },
    }
    const where: Prisma.MatchedCandidateWhereInput = {
      seekerId: seeker.id,
      job: jobWhere,
    }

    if (query.categoryId) jobWhere.categoryId = query.categoryId
    if (query.experienceRequired) jobWhere.experienceRequired = query.experienceRequired
    if (query.minSalary !== undefined || query.maxSalary !== undefined) {
      jobWhere.AND = [
        ...(query.minSalary !== undefined ? [{ salaryMax: { gte: query.minSalary } }] : []),
        ...(query.maxSalary !== undefined ? [{ salaryMin: { lte: query.maxSalary } }] : []),
      ]
    }

    const matches = await this.prisma.matchedCandidate.findMany({
      where,
      include: {
        job: {
          include: {
            skills: { include: { skill: true } },
            category: true,
            employer: {
              include: {
                user: { select: { phone: true } },
                gstNumbers: true,
              },
            },
            location: true,
          },
        },
      },
    })

    const ranked = matches
      .map((match) => {
        const employerVerified = match.job.employer.gstNumbers.some((gst) => gst.verified)
        return {
          ...match.job,
          matchScore: match.matchScore,
          distanceMeters: match.distanceMeters,
          salaryRemark: this.getSalaryRemark(match.salaryMatch),
          freshnessBadge: this.getJobFreshnessBadge(match.job.publishedAt),
          employerVerified,
          employerResponseBadge: match.job.employer.responseTimeMinutes
            ? `${match.job.employer.responseTimeLabel || 'Quick'} response`
            : null,
        }
      })
      .sort((a, b) => {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore
        if (Number(b.employerVerified) !== Number(a.employerVerified)) return Number(b.employerVerified) - Number(a.employerVerified)
        if (a.distanceMeters !== b.distanceMeters) return a.distanceMeters - b.distanceMeters
        return new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
      })

    return {
      data: ranked,
      meta: {
        page: query.page || 1,
        limit: query.limit || 20,
        total: ranked.length,
        totalPages: Math.ceil(ranked.length / (query.limit || 20)),
      },
    }
  }

  evaluateSkillScore(requiredSkillIds: string[], seekerSkillIds: string[]) {
    if (requiredSkillIds.length === 0) {
      return { score: 0, matchedSkillIds: [] as string[], missingSkillIds: [] as string[] }
    }

    const seekerSet = new Set(seekerSkillIds)
    const matchedSkillIds: string[] = []
    const missingSkillIds: string[] = []

    for (const requiredSkillId of requiredSkillIds) {
      const equivalents = this.skillGraph.get(requiredSkillId) || new Set([requiredSkillId])
      const matched = [...equivalents].some((skillId) => seekerSet.has(skillId))
      if (matched) matchedSkillIds.push(requiredSkillId)
      else missingSkillIds.push(requiredSkillId)
    }

    const score = (matchedSkillIds.length / requiredSkillIds.length) * 100
    return { score, matchedSkillIds, missingSkillIds }
  }

  getSalaryComparison(jobSalaryMin: number, jobSalaryMax: number, seekerExpectedMin?: number | null, seekerExpectedMax?: number | null) {
    if (seekerExpectedMin && seekerExpectedMin > jobSalaryMax) return 'seeker_high' as const
    if (seekerExpectedMax && seekerExpectedMax < jobSalaryMin) return 'seeker_low' as const
    return 'match' as const
  }

  private buildMatchResult(job: any, seeker: any, distanceMeters: number) {
    if (distanceMeters > MATCH_RADIUS_METERS) return null
    const requiredSkillIds = job.skills.map((skill: any) => skill.skillId ?? skill.skill.id)
    const seekerSkillIds = seeker.skills.map((skill: any) => skill.skillId ?? skill.skill.id)
    const { score, matchedSkillIds, missingSkillIds } = this.evaluateSkillScore(requiredSkillIds, seekerSkillIds)
    if (score < MATCH_THRESHOLD) return null

    return {
      matchScore: score,
      distanceMeters,
      salaryMatch: this.getSalaryComparison(job.salaryMin, job.salaryMax, seeker.expectedSalaryMin, seeker.expectedSalaryMax),
      matchedSkills: matchedSkillIds,
      missingSkills: missingSkillIds,
      matchedAt: new Date(),
    }
  }

  private getSalaryRemark(salaryMatch: string) {
    switch (salaryMatch) {
      case 'seeker_high':
        return 'Below your expected salary'
      case 'seeker_low':
        return 'Above your expected salary'
      default:
        return null
    }
  }

  private getJobFreshnessBadge(publishedAt: Date | null) {
    if (!publishedAt) return 'New'
    const daysSincePublished = (Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60 * 24)
    if (daysSincePublished < 1) return 'Posted today'
    if (daysSincePublished < 2) return 'Posted yesterday'
    return `Posted ${Math.floor(daysSincePublished)} days ago`
  }
}
