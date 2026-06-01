import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import { compare } from 'bcrypt'
import { PrismaService } from '../../database/prisma.service'

type AdminUserConfig = {
  id: string
  username: string
  role: string
  password?: string
  passwordHash?: string
}

@Injectable()
export class AdminAuthService {
  private static loginAttempts = new Map<string, { count: number; windowStart: number; lockedUntil?: number }>()

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  private getAdminJwtSecret() {
    const secret = this.configService.get<string>('ADMIN_JWT_SECRET') || this.configService.get<string>('JWT_SECRET')
    if (!secret) {
      throw new ForbiddenException('Admin JWT secret is not configured')
    }
    return secret
  }

  async login(username: string, password: string, ipAddress?: string) {
    this.enforceRateLimit(username, ipAddress)

    const adminUsers = await this.getAdminUsersConfig()
    if (adminUsers.length === 0) {
      await this.createLoginHistory({ username, success: false, reason: 'no_admin_credentials_configured', ipAddress })
      throw new ForbiddenException('Admin credentials are not configured')
    }

    const adminUser = adminUsers.find((u) => u.username === username)
    if (!adminUser) {
      this.recordFailedAttempt(username, ipAddress)
      await this.createLoginHistory({ username, success: false, reason: 'username_not_found', ipAddress })
      throw new UnauthorizedException('Invalid admin credentials')
    }

    let validPassword = false
    if (adminUser.passwordHash) {
      validPassword = await compare(password, adminUser.passwordHash)
    } else if (adminUser.password) {
      validPassword = password === adminUser.password
    }

    if (!validPassword) {
      this.recordFailedAttempt(username, ipAddress)
      await this.createLoginHistory({ username, success: false, reason: 'invalid_password', ipAddress, adminUserId: adminUser.id })
      throw new UnauthorizedException('Invalid admin credentials')
    }
    this.clearAttempts(username, ipAddress)
    await this.createLoginHistory({ username, success: true, ipAddress, adminUserId: adminUser.id })
    await this.updateLastLogin(adminUser.id)

    const payload = {
      sub: adminUser.id,
      role: adminUser.role,
      username: adminUser.username,
      tokenType: 'admin',
    }

    const accessToken = this.jwtService.sign(payload, {
      secret: this.getAdminJwtSecret(),
      expiresIn: this.configService.get<string>('ADMIN_SESSION_TTL') || '8h',
    })

    return {
      accessToken,
      admin: {
        username: adminUser.username,
        role: adminUser.role,
      },
    }
  }

  verifyAdminToken(token: string) {
    const payload = this.jwtService.verify(token, {
      secret: this.getAdminJwtSecret(),
    })
    if (payload?.tokenType !== 'admin') {
      throw new UnauthorizedException('Invalid admin token')
    }
    return payload
  }

  private async getAdminUsersConfig(): Promise<AdminUserConfig[]> {
    // Primary source: persisted admin users table.
    // If table/migrations are not available yet, fallback to env-based admin.
    try {
      const dbAdmins = await this.prisma.adminUser.findMany({
        where: { active: true },
        orderBy: { createdAt: 'asc' },
      })
      if (dbAdmins.length > 0) {
        return dbAdmins.map((x) => ({
          id: x.id,
          username: x.username,
          role: x.role,
          passwordHash: x.passwordHash,
        }))
      }
    } catch {
      // Ignore and fallback to env-based config.
    }

    const json = this.configService.get<string>('ADMIN_USERS_JSON')
    if (json) {
      try {
        const parsed = JSON.parse(json)
        if (Array.isArray(parsed)) {
          return parsed
            .filter((x) => x?.username && x?.role)
            .map((x) => ({
              id: `env-${String(x.username)}`,
              username: String(x.username),
              role: String(x.role),
              password: x.password ? String(x.password) : undefined,
              passwordHash: x.passwordHash ? String(x.passwordHash) : undefined,
            }))
        }
      } catch {
        // Fallback to single-admin env values.
      }
    }

    const adminUsername = this.configService.get<string>('ADMIN_USERNAME') || 'admin'
    const adminPassword = this.configService.get<string>('ADMIN_PASSWORD')
    const adminPasswordHash = this.configService.get<string>('ADMIN_PASSWORD_HASH')
    const adminRole = this.configService.get<string>('ADMIN_ROLE') || 'super_admin'
    if (!adminPassword && !adminPasswordHash) return []
    return [{ id: `env-${adminUsername}`, username: adminUsername, role: adminRole, password: adminPassword, passwordHash: adminPasswordHash }]
  }

  private key(username: string, ipAddress?: string) {
    return `${username}::${ipAddress || 'unknown'}`
  }

  private enforceRateLimit(username: string, ipAddress?: string) {
    const k = this.key(username, ipAddress)
    const now = Date.now()
    const existing = AdminAuthService.loginAttempts.get(k)
    if (!existing) return
    if (existing.lockedUntil && existing.lockedUntil > now) {
      throw new ForbiddenException('Too many admin login attempts. Please try again later.')
    }
  }

  private recordFailedAttempt(username: string, ipAddress?: string) {
    const k = this.key(username, ipAddress)
    const now = Date.now()
    const existing = AdminAuthService.loginAttempts.get(k)
    const windowMs = 15 * 60 * 1000
    if (!existing || now - existing.windowStart > windowMs) {
      AdminAuthService.loginAttempts.set(k, { count: 1, windowStart: now })
      return
    }
    const count = existing.count + 1
    const updated = { ...existing, count }
    if (count >= 5) {
      updated.lockedUntil = now + 15 * 60 * 1000
    }
    AdminAuthService.loginAttempts.set(k, updated)
  }

  private clearAttempts(username: string, ipAddress?: string) {
    AdminAuthService.loginAttempts.delete(this.key(username, ipAddress))
  }

  private async createLoginHistory(params: {
    username: string
    success: boolean
    reason?: string
    ipAddress?: string
    adminUserId?: string
  }) {
    try {
      await this.prisma.adminLoginHistory.create({
        data: {
          adminUserId: params.adminUserId,
          username: params.username,
          success: params.success,
          reason: params.reason,
          ipAddress: params.ipAddress,
        },
      })
    } catch {
      // Keep login flow resilient when migration/table is unavailable.
    }
  }

  private async updateLastLogin(adminUserId: string) {
    if (!adminUserId || adminUserId.startsWith('env-')) return
    try {
      await this.prisma.adminUser.update({
        where: { id: adminUserId },
        data: { lastLoginAt: new Date() },
      })
    } catch {
      // Ignore in env fallback mode.
    }
  }
}

