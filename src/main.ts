import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());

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
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  const allowedOrigins = configService
    .get<string>('FRONTEND_URL')
    ?.split(',')
    .map((origin) => origin.trim());

  app.enableCors({
    origin: allowedOrigins,
    methods: configService.get<string>('CORS_METHODS'),
    credentials: true,
  });

  await app.listen(process.env.PORT || 3000, '0.0.0.0');

  await app.listen(3000);
  console.log(`🚀 Application is running on: http://localhost:3000`);
  console.log(`📄 Swagger Docs: http://localhost:3000/api`);
}
bootstrap();
