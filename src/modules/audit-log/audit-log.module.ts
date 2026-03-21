import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLog } from './entities/audit-log.entity';
import { AuditLogService } from './audit-log.service';
import { AuditLogController } from './audit-log.controller';
import { AuditInterceptor } from './audit-log.interceptor';

@Global() // Makes AuditLogService injectable everywhere without re-importing
@Module({
  imports: [TypeOrmModule.forFeature([AuditLog])],
  providers: [AuditLogService, AuditInterceptor],
  controllers: [AuditLogController],
  exports: [AuditLogService, AuditInterceptor],
})
export class AuditLogModule {}
