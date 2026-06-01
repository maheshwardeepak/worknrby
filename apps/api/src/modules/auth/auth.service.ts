import { Injectable, UnauthorizedException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { SendOtpDto, VerifyOtpDto, SendEmailOtpDto, VerifyEmailOtpDto, AuthResponseDto } from './dto/auth.dto';
import { OtpStoreService } from './otp-store.service';

// In-memory OTP store for development (use Redis in production)
interface OtpEntry {
  otp: string;
  expiresAt: Date;
  attempts: number;
  lockedUntil?: Date;
}
const otpStore = new Map<string, OtpEntry>();

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private otpStoreService: OtpStoreService,
  ) {}

  private useRedisOtp(): boolean {
    const nodeEnv = String(this.configService.get('NODE_ENV') || 'development').toLowerCase();
    const flag = String(this.configService.get('ENABLE_REDIS_OTP') || (nodeEnv === 'production' ? 'true' : 'false')).toLowerCase();
    return flag === 'true';
  }

  private async getOtpEntry(phone: string): Promise<OtpEntry | undefined> {
    if (this.useRedisOtp()) {
      const redisEntry = await this.otpStoreService.get(phone);
      if (!redisEntry) return undefined;
      return {
        otp: redisEntry.otp,
        expiresAt: new Date(redisEntry.expiresAt),
        attempts: redisEntry.attempts,
        lockedUntil: redisEntry.lockedUntil ? new Date(redisEntry.lockedUntil) : undefined,
      };
    }
    return otpStore.get(phone);
  }

  private async setOtpEntry(phone: string, entry: OtpEntry): Promise<void> {
    if (this.useRedisOtp()) {
      await this.otpStoreService.set(phone, {
        otp: entry.otp,
        expiresAt: entry.expiresAt.toISOString(),
        attempts: entry.attempts,
        lockedUntil: entry.lockedUntil ? entry.lockedUntil.toISOString() : undefined,
      });
      return;
    }
    otpStore.set(phone, entry);
  }

  private async deleteOtpEntry(phone: string): Promise<void> {
    if (this.useRedisOtp()) {
      await this.otpStoreService.del(phone);
      return;
    }
    otpStore.delete(phone);
  }

  /**
   * Send OTP to phone number.
   * OTP debug output is disabled by default and can be enabled in development via env.
   */
  async sendOtp(dto: SendOtpDto): Promise<{ message: string; otp?: string }> {
    const { phone } = dto;
    const nodeEnv = String(this.configService.get('NODE_ENV') || 'development').toLowerCase();
    const allowInMemoryOtp =
      String(this.configService.get('ENABLE_INMEMORY_OTP') || (nodeEnv === 'production' ? 'false' : 'true')).toLowerCase() === 'true';
    const redisOtpEnabled = this.useRedisOtp();

    if (nodeEnv === 'production' && !redisOtpEnabled && !allowInMemoryOtp) {
      throw new ForbiddenException('Redis-backed OTP is required in production.');
    }

    if (!allowInMemoryOtp && !redisOtpEnabled) {
      throw new ForbiddenException('OTP delivery provider is not configured for this environment.');
    }

    // Validate phone format (10 digits for India, starts with 6-9)
    if (!/^[6-9]\d{9}$/.test(phone)) {
      throw new BadRequestException('Invalid phone number. Must be a 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
    }

    // Check rate limiting - max 5 attempts per hour
    const existingEntry = await this.getOtpEntry(phone);
    const now = new Date();
    
    if (existingEntry) {
      // Check if account is locked due to too many attempts
      if (existingEntry.lockedUntil && existingEntry.lockedUntil > now) {
        const lockExpiresIn = Math.ceil((existingEntry.lockedUntil.getTime() - now.getTime()) / 60000);
        throw new ForbiddenException(`Too many OTP attempts. Please try again in ${lockExpiresIn} minutes.`);
      }
      
      // Reset attempts if the lock period has passed
      if (existingEntry.lockedUntil && existingEntry.lockedUntil <= now) {
        existingEntry.attempts = 0;
        existingEntry.lockedUntil = undefined;
      }
      
      // Check hourly rate limit
      if (existingEntry.attempts >= 5) {
        const lockUntil = new Date(now.getTime() + 60 * 60 * 1000); // Lock for 1 hour
        existingEntry.lockedUntil = lockUntil;
        throw new ForbiddenException('Maximum OTP attempts reached. Please try again in 1 hour.');
      }
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Store/update OTP with 5-minute expiry
    await this.setOtpEntry(phone, {
      otp,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      attempts: (existingEntry?.attempts || 0) + 1,
      lockedUntil: existingEntry?.lockedUntil,
    });

    const enableOtpDebug = String(this.configService.get('ENABLE_DEV_OTP_DEBUG') || 'false').toLowerCase() === 'true';
    const allowOtpDebug = enableOtpDebug && (nodeEnv !== 'production' || allowInMemoryOtp);

    if (allowOtpDebug) {
      console.log(`📱 OTP for ${phone}: ${otp} (attempt ${existingEntry?.attempts || 1}/5)`);
    }

    return {
      message: 'OTP sent successfully',
      otp: allowOtpDebug ? otp : undefined,
    };
  }

  /**
   * Verify OTP and return JWT tokens
   */
  async verifyOtp(dto: VerifyOtpDto): Promise<AuthResponseDto> {
    const { phone, otp, accountType } = dto;

    // Validate OTP exists
    const storedOtp = await this.getOtpEntry(phone);
    if (!storedOtp) {
      throw new UnauthorizedException('OTP not found or expired. Please request a new OTP.');
    }

    // Check if OTP is expired
    if (storedOtp.expiresAt < new Date()) {
      await this.deleteOtpEntry(phone);
      throw new UnauthorizedException('OTP expired. Please request a new OTP.');
    }

    // Validate OTP value
    if (storedOtp.otp !== otp) {
      storedOtp.attempts += 1;
      if (storedOtp.attempts >= 5) {
        await this.deleteOtpEntry(phone);
        throw new ForbiddenException('Maximum OTP verification attempts reached. Please request a new OTP.');
      }
      await this.setOtpEntry(phone, storedOtp);
      throw new UnauthorizedException('Invalid OTP. Please try again.');
    }

    // Clear OTP after successful verification
    await this.deleteOtpEntry(phone);

    // Find existing user
    let user = await this.prisma.user.findUnique({
      where: { phone },
      include: {
        seekerProfile: true,
        employerProfile: true,
      },
    });

    if (user) {
      // Account type locking: existing user must match the selected account type
      if (user.accountType !== accountType) {
        const existingTypeLabel = user.accountType === 'jobseeker' ? 'Jobseeker' : 'Employer';
        const selectedTypeLabel = accountType === 'jobseeker' ? 'Jobseeker' : 'Employer';
        throw new ForbiddenException({
          message: `This phone number is already registered as an ${existingTypeLabel}.`,
          existingAccountType: user.accountType,
          hint: `Please select '${selectedTypeLabel}' on the landing page to login, or use a different phone number.`
        });
      }

      // Check if user is suspended or banned
      if (user.status === 'suspended') {
        throw new ForbiddenException('Your account has been suspended. Please contact support.');
      }
      if (user.status === 'banned') {
        throw new ForbiddenException('Your account has been banned. Please contact support.');
      }

      // Update phone verified status
      await this.prisma.user.update({
        where: { id: user.id },
        data: { phoneVerified: true, lastActiveAt: new Date() },
      });
    } else {
      // Create new user with fixed account type
      user = await this.prisma.user.create({
        data: {
          phone,
          phoneVerified: true,
          accountType,
          status: 'active',
          healthScore: 100,
          lastActiveAt: new Date(),
        },
        include: {
          seekerProfile: true,
          employerProfile: true,
        },
      });

      // Create profile based on account type
      if (accountType === 'jobseeker') {
        await this.prisma.seekerProfile.create({
          data: {
            userId: user.id,
            fullName: '',
            latitude: 26.9124, // Default Jaipur coordinates
            longitude: 75.7873,
            areaName: 'Jaipur',
            activelyLooking: true,
            profileComplete: false,
            profileStrengthScore: 0,
            profileStrengthLabel: 'Incomplete',
            availabilityStatus: 'not_sure',
          },
        });
      } else {
        await this.prisma.employerProfile.create({
          data: {
            userId: user.id,
            companyName: '',
            contactName: '',
            freeQuotaRemaining: 10,
            freeQuotaResetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
            responseTimeLabel: 'New employer',
            checklistCollapsed: false,
          },
        });
      }
    }

    // Generate tokens
    const payload = { sub: user.id, phone: user.phone, accountType: user.accountType };
    const accessToken = this.jwtService.sign(payload, {
      expiresIn: this.configService.get('JWT_ACCESS_TOKEN_EXPIRES_IN') || '15m',
    });
    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: this.configService.get('JWT_REFRESH_TOKEN_EXPIRES_IN') || '30d',
    });

    // Determine profile completion
    const profileComplete =
      (user.accountType === 'jobseeker' && !!user.seekerProfile?.fullName && user.seekerProfile.profileComplete) ||
      (user.accountType === 'employer' && !!user.employerProfile?.companyName);

    return {
      accessToken,
      refreshToken,
      userId: user.id,
      accountType: user.accountType,
      profileComplete,
    };
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string): Promise<{ accessToken: string }> {
    try {
      const payload = this.jwtService.verify(refreshToken);
      
      // Check if user still exists and is active
      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user) {
        throw new UnauthorizedException('User not found');
      }
      if (user.status === 'suspended' || user.status === 'banned') {
        throw new ForbiddenException('Account is suspended or banned');
      }
      
      const newPayload = { sub: payload.sub, phone: payload.phone, accountType: payload.accountType };
      const accessToken = this.jwtService.sign(newPayload, {
        expiresIn: this.configService.get('JWT_ACCESS_TOKEN_EXPIRES_IN') || '15m',
      });
      return { accessToken };
    } catch (err) {
      if (err instanceof ForbiddenException) {
        throw err;
      }
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private emailOtpKey(userId: string) {
    return `email:${userId}`;
  }

  /**
   * Send OTP to verify / add email on profile.
   */
  async sendEmailOtp(userId: string, dto: SendEmailOtpDto): Promise<{ message: string; otp?: string }> {
    const email = dto.email.trim().toLowerCase();
    const nodeEnv = String(this.configService.get('NODE_ENV') || 'development').toLowerCase();
    const allowInMemoryOtp =
      String(this.configService.get('ENABLE_INMEMORY_OTP') || (nodeEnv === 'production' ? 'false' : 'true')).toLowerCase() === 'true';
    const redisOtpEnabled = this.useRedisOtp();

    if (nodeEnv === 'production' && !redisOtpEnabled && !allowInMemoryOtp) {
      throw new ForbiddenException('Email OTP is not configured for this environment.');
    }

    const existingUser = await this.prisma.user.findFirst({
      where: { email, NOT: { id: userId } },
    });
    if (existingUser) {
      throw new BadRequestException('This email is already linked to another account.');
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const key = this.emailOtpKey(userId);

    await this.setOtpEntry(key, {
      otp,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      attempts: 1,
    });

    const enableOtpDebug = String(this.configService.get('ENABLE_DEV_OTP_DEBUG') || 'false').toLowerCase() === 'true';
    const allowOtpDebug = enableOtpDebug && (nodeEnv !== 'production' || allowInMemoryOtp);

    if (allowOtpDebug) {
      console.log(`📧 Email OTP for ${email} (user ${userId}): ${otp}`);
    }

    return {
      message: 'Email OTP sent successfully',
      otp: allowOtpDebug ? otp : undefined,
    };
  }

  /**
   * Verify email OTP and persist verified email on user.
   */
  async verifyEmailOtp(userId: string, dto: VerifyEmailOtpDto): Promise<{ message: string; email: string; emailVerified: boolean }> {
    const email = dto.email.trim().toLowerCase();
    const key = this.emailOtpKey(userId);
    const stored = await this.getOtpEntry(key);

    if (!stored) {
      throw new UnauthorizedException('Email OTP not found or expired. Please request a new OTP.');
    }
    if (stored.expiresAt < new Date()) {
      await this.deleteOtpEntry(key);
      throw new UnauthorizedException('Email OTP expired. Please request a new OTP.');
    }
    if (stored.otp !== dto.otp) {
      throw new UnauthorizedException('Invalid email OTP.');
    }

    const duplicate = await this.prisma.user.findFirst({
      where: { email, NOT: { id: userId } },
    });
    if (duplicate) {
      throw new BadRequestException('This email is already linked to another account.');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { email, emailVerified: true },
    });

    await this.deleteOtpEntry(key);

    return {
      message: 'Email verified successfully',
      email,
      emailVerified: true,
    };
  }

  /**
   * Get current user profile
   */
  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        seekerProfile: {
          include: {
            skills: { include: { skill: true } },
            experiences: true,
            education: true,
          },
        },
        employerProfile: {
          include: {
            gstNumbers: true,
            locations: true,
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Check if user is suspended or banned
    if (user.status === 'suspended' || user.status === 'banned') {
      throw new ForbiddenException('Account is suspended or banned');
    }

    return user;
  }
}