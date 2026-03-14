import { Module } from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementsController } from './announcements.controller';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';

@Module({
  controllers: [AnnouncementsController],
  providers: [AnnouncementsService, TenantConnectionService],
})
export class AnnouncementsModule {}
