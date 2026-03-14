import { Module, Global } from '@nestjs/common';
import { NotificationsGateway } from './notifications.gateway';
import { PushService } from './push.service';
import { PushController } from './push.controller';

@Global()
@Module({
  controllers: [PushController],
  providers: [NotificationsGateway, PushService],
  exports: [NotificationsGateway, PushService],
})
export class NotificationsModule {}
