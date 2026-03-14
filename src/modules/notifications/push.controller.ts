import { Controller, Post, Body, Get, UseGuards } from '@nestjs/common';
import { PushService } from './push.service';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';

@Controller('push')
@UseGuards(JwtAuthGuard)
export class PushController {
  constructor(private readonly pushService: PushService) {}

  @Get('vapid-public-key')
  getVapidKey() {
    return { publicKey: this.pushService.getVapidPublicKey() };
  }

  @Post('subscribe')
  subscribe(
    @CurrentUser() user: CurrentUserPayload,
    @Body() subscription: any,
  ) {
    this.pushService.saveSubscription(user.id, subscription);
    return { success: true, message: 'Push subscription saved' };
  }

  @Post('unsubscribe')
  unsubscribe(
    @CurrentUser() user: CurrentUserPayload,
    @Body() body: { endpoint: string },
  ) {
    this.pushService.removeSubscription(user.id, body.endpoint);
    return { success: true };
  }
}
