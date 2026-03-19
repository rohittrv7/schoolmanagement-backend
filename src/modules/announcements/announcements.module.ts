import { Module } from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementsController } from './announcements.controller';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { PushService } from '../notifications/push.service';

@Module({
  controllers: [AnnouncementsController],
  providers: [AnnouncementsService, TenantConnectionService, NotificationsGateway, PushService],
})
export class AnnouncementsModule {}
