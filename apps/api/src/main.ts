import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';

const enableRuntimeDiagnostics =
  String(process.env.ENABLE_RUNTIME_DIAGNOSTICS || 'true').toLowerCase() === 'true';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const nodeEnv = (configService.get<string>('NODE_ENV') || 'development').toLowerCase();
  const expressApp = app.getHttpAdapter().getInstance();

  const requireInProduction = (key: string) => {
    const value = configService.get<string>(key);
    if (nodeEnv === 'production' && !value) {
      throw new Error(`${key} is required in production`);
    }
    if (nodeEnv !== 'production' && !value) {
      console.warn(`[startup] ${key} is not set (allowed in ${nodeEnv})`);
    }
  };

  // Production safety: critical secrets/config must be explicitly configured.
  requireInProduction('JWT_SECRET');
  requireInProduction('JWT_REFRESH_SECRET');
  requireInProduction('REDIS_URL');
  requireInProduction('CORS_ALLOWED_ORIGINS');
  requireInProduction('RAZORPAY_WEBHOOK_SECRET');

  // Global prefix
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  // Hide framework fingerprinting header.
  expressApp.disable('x-powered-by');

  // Trust proxy settings (needed behind ingress/load balancer for accurate client IP).
  const trustProxyRaw = String(
    configService.get<string>('TRUST_PROXY') || (nodeEnv === 'production' ? 'true' : 'false'),
  ).toLowerCase();
  if (trustProxyRaw === 'true') {
    expressApp.set('trust proxy', true);
  } else if (trustProxyRaw === 'false') {
    expressApp.set('trust proxy', false);
  } else {
    const parsed = Number(trustProxyRaw);
    expressApp.set('trust proxy', Number.isFinite(parsed) && parsed >= 0 ? parsed : false);
  }

  // Global validation pipe
  const enableDetailedValidationErrors =
    (configService.get<string>('ENABLE_DETAILED_VALIDATION_ERRORS') ||
      (nodeEnv !== 'production' ? 'true' : 'false')).toLowerCase() === 'true';
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      stopAtFirstError: true,
      disableErrorMessages: !enableDetailedValidationErrors,
    }),
  );

  // Request body size limits (protect against oversized payload abuse)
  const bodyLimit =
    configService.get<string>('BODY_SIZE_LIMIT') ||
    (nodeEnv === 'production' ? '1mb' : '2mb');
  app.use(
    json({
      limit: bodyLimit,
      verify: (req: any, _res, buf) => {
        req.rawBody = Buffer.from(buf);
      },
    }),
  );
  app.use(urlencoded({ extended: true, limit: bodyLimit }));

  const enableSecurityHeaders =
    (configService.get<string>('ENABLE_SECURITY_HEADERS') || 'true').toLowerCase() === 'true';
  if (enableSecurityHeaders) {
    app.use((req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
      if (nodeEnv === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      }
      next();
    });
  }

  // CORS
  const allowedOriginsRaw = configService.get<string>('CORS_ALLOWED_ORIGINS') || '';
  const allowedOrigins = allowedOriginsRaw
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  const allowAllInDev = nodeEnv !== 'production' && allowedOrigins.length === 0;
  if (nodeEnv === 'production' && allowedOrigins.length === 0) {
    throw new Error('CORS_ALLOWED_ORIGINS must contain at least one origin in production');
  }

  app.enableCors({
    origin: (origin, callback) => {
      if (allowAllInDev || !origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('CORS origin not allowed'));
    },
    credentials: true,
  });

  // Swagger documentation
  const enableSwagger = (configService.get<string>('ENABLE_SWAGGER') || (nodeEnv !== 'production' ? 'true' : 'false')).toLowerCase() === 'true';
  if (enableSwagger) {
    const config = new DocumentBuilder()
      .setTitle('Worknrby API')
      .setDescription('Hyperlocal back-office job marketplace API for Jaipur')
      .setVersion('0.1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'JWT',
          description: 'Enter JWT token',
          in: 'header',
        },
        'JWT-auth',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = configService.get('PORT') || 3000;
  await app.listen(port);

  console.log(`\n🚀 Worknrby API running on http://localhost:${port}`);
  if (enableSwagger) {
    console.log(`📚 Swagger docs: http://localhost:${port}/api/docs\n`);
  } else {
    console.log('📚 Swagger docs: disabled\n');
  }
}

if (enableRuntimeDiagnostics) {
  process.on('unhandledRejection', (reason) => {
    const message = reason instanceof Error ? reason.message : 'unknown';
    console.error(`[runtime] unhandledRejection: ${message}`);
  });

  process.on('uncaughtException', (error) => {
    console.error(`[runtime] uncaughtException: ${error?.message || 'unknown'}`);
  });
}

bootstrap();