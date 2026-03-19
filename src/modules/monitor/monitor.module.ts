import { Module } from '@nestjs/common';
import { MonitorController } from './monitor.controller';
import { AppLoggerService } from '../../common/logger/logger.service';

@Module({
  controllers: [MonitorController],
  providers: [AppLoggerService],
  exports: [AppLoggerService],
})
export class MonitorModule {}
