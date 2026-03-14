import { Module } from '@nestjs/common';
import { ParentsService } from './parents.service';
import { ParentsController } from './parents.controller';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';

@Module({
  controllers: [ParentsController],
  providers: [ParentsService, TenantConnectionService],
  exports: [ParentsService],
})
export class ParentsModule {}
