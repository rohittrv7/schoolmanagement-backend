import { Module } from '@nestjs/common';
import { ClassesService } from './classes.service';
import { ClassesController } from './classes.controller';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';

@Module({
  controllers: [ClassesController],
  providers: [ClassesService, TenantConnectionService],
})
export class ClassesModule {}
