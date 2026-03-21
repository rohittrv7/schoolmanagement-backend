import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiCookieAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { AuditLogService } from './audit-log.service';
import type { AuditLogQueryDto } from './audit-log.service';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import type { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { UserRole } from 'src/common/enums/user-role.enum';

@ApiTags('Audit Logs')
@ApiCookieAuth('Authentication')
@UseGuards(JwtAuthGuard)
@Controller('audit-logs')
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @ApiOperation({ summary: 'Get audit logs (Admin/SuperAdmin only)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'action', required: false })
  @ApiQuery({ name: 'entity', required: false })
  @ApiQuery({ name: 'actorRole', required: false })
  @ApiQuery({ name: 'from', required: false, description: 'ISO date string' })
  @ApiQuery({ name: 'to', required: false, description: 'ISO date string' })
  async findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: AuditLogQueryDto,
  ) {
    // Admins can only see their own school's logs
    // SuperAdmin can see all (or filter by schoolId)
    const schoolId =
      user.role === UserRole.SUPER_ADMIN
        ? query.schoolId
        : user.schoolId;

    return this.auditLogService.findAll({ ...query, schoolId });
  }

  @Get('stats')
  @ApiOperation({ summary: 'Audit log statistics' })
  async getStats(@CurrentUser() user: CurrentUserPayload) {
    const schoolId =
      user.role === UserRole.SUPER_ADMIN ? undefined : user.schoolId;
    return this.auditLogService.getStats(schoolId);
  }
}
