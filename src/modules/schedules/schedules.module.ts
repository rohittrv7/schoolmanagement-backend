import { Module } from '@nestjs/common';
import { SchedulesService } from './schedules.service';
import { SchedulesController } from './schedules.controller';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';

@Module({
  controllers: [SchedulesController],
  providers: [SchedulesService, TenantConnectionService],
})
export class SchedulesModule {}
