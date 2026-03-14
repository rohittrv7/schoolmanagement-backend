import { Module } from '@nestjs/common';
import { StaffService } from './staff.service';
import { StaffController } from './staff.controller';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';
import { EmailService } from '../super-admin/email.service';

@Module({
  controllers: [StaffController],
  providers: [StaffService, TenantConnectionService, EmailService],
})
export class StaffModule {}
