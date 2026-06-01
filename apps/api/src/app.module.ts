import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './database/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { SeekerModule } from './modules/seeker/seeker.module';
import { EmployerModule } from './modules/employer/employer.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { MatchingModule } from './modules/matching/matching.module';
import { ApplicationsModule } from './modules/applications/applications.module';
import { CreditsModule } from './modules/credits/credits.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';
import { QualityModule } from './modules/quality/quality.module';
import { KycModule } from './modules/kyc/kyc.module';
import { GstModule } from './modules/gst/gst.module';
import { AdminModule } from './modules/admin/admin.module';
import { QueuesModule } from './modules/queues/queues.module';

@Module({
  imports: [
    // Global config
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // Rate limiting (env-driven for launch hardening)
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const nodeEnv = String(configService.get('NODE_ENV') || 'development').toLowerCase();
        const ttl = Number(configService.get('THROTTLE_TTL_MS') || 60_000);
        const defaultLimit = nodeEnv === 'production' ? 60 : 100;
        const limit = Number(configService.get('THROTTLE_LIMIT') || defaultLimit);
        return [{
          ttl: Number.isFinite(ttl) && ttl > 0 ? ttl : 60_000,
          limit: Number.isFinite(limit) && limit > 0 ? limit : defaultLimit,
        }];
      },
    }),

    // Database
    PrismaModule,

    // Feature modules
    AuthModule,
    UsersModule,
    SeekerModule,
    EmployerModule,
    JobsModule,
    MatchingModule,
    ApplicationsModule,
    CreditsModule,
    PaymentsModule,
    NotificationsModule,
    ReportsModule,
    AdminModule,
    QualityModule,
    KycModule,
    GstModule,
    QueuesModule,
  ],
})
export class AppModule {}
