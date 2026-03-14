import { Module } from '@nestjs/common';
import { TeachersService } from './teachers.service';
import { TeachersController } from './teachers.controller';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';
import { EmailService } from '../super-admin/email.service';

@Module({
  controllers: [TeachersController],
  providers: [TeachersService, TenantConnectionService, EmailService],
})
export class TeachersModule {}
