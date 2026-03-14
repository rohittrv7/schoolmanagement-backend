import { Module } from '@nestjs/common';
import { StudentsService } from './students.service';
import { StudentsController } from './students.controller';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';
import { EmailService } from '../super-admin/email.service';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NotificationsGateway } from '../notifications/notifications.gateway';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: { expiresIn: (configService.get<string>('JWT_EXPIRATION') ?? '7d') as any },
      }),
    }),
  ],
  controllers: [StudentsController],
  providers: [StudentsService, TenantConnectionService, EmailService, NotificationsGateway],
})
export class StudentsModule {}
