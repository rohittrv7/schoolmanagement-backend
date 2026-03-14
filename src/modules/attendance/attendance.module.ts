import { Module } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { AttendanceController } from './attendance.controller';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';

@Module({
  controllers: [AttendanceController],
  providers: [AttendanceService, TenantConnectionService],
})
export class AttendanceModule {}
