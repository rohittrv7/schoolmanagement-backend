import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AppLoggerService } from './common/logger/logger.service';
// import { AuditInterceptor } from './modules/audit-log/audit-log.interceptor';
// import { AuditLogService } from './modules/audit-log/audit-log.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());

  // ─── Global Logging Interceptor ─────────────────────────────────────────
  // Logs every request: method, route, status, response time, slow warnings
  const appLogger = app.get(AppLoggerService);
  app.useGlobalInterceptors(new LoggingInterceptor(appLogger));

  // ─── Global Audit Interceptor (disabled — uncomment to enable) ───────────
  // const auditLogService = app.get(AuditLogService);
  // app.useGlobalInterceptors(new AuditInterceptor(auditLogService));

  // ─── Global Exception Filter ─────────────────────────────────────────────
  // Catches all errors with full context (route, body, user, stack trace)
  app.useGlobalFilters(new AllExceptionsFilter());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global prefix - sab routes /api se start honge
  app.setGlobalPrefix('api');

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('School Management System API')
      .setDescription(
        'Complete API documentation for School Management System with Multi-Account, Fee Management, and Library features',
      )
      .setVersion('2.0')
      .addBearerAuth()
      .addTag('Authentication', 'User authentication and authorization')
      .addTag('Students', 'Student management and multi-account system')
      .addTag('Fees', 'Fee management, payment submission, and approval')
      .addTag('Library', 'Library management, book issue/return, and fines')
      .addTag('Classes', 'Class and section management')
      .addTag('Teachers', 'Teacher management')
      .addTag('Staff', 'Staff management')
      .addTag('Attendance', 'Attendance tracking')
      .addTag('Announcements', 'School announcements')
      .addTag('Schedules', 'Class schedules and timetables')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document);
  }

  const configService = app.get<ConfigService>(ConfigService);

  const rawOrigins = configService.get<string>('FRONTEND_URL') || '';
  const allowedOrigins = rawOrigins
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, '')); // strip trailing slash

  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // Allow requests with no origin (mobile apps, curl, Postman)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS: Origin ${origin} not allowed`), false);
    },
    methods: configService.get<string>('CORS_METHODS') || 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
    exposedHeaders: ['Set-Cookie'],
  });

  const port = process.env.PORT || 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`🚀 Application is running on port ${port}`);
  console.log(`📄 Swagger Docs: http://localhost:${port}/docs`);
}
bootstrap();
