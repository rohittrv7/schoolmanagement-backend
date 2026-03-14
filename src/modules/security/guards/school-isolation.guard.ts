import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { AuditLogService } from '../services/audit-log.service';
import { UserRole } from 'src/common/enums/user-role.enum';

@Injectable()
export class SchoolIsolationGuard implements CanActivate {
  constructor(private auditLogService: AuditLogService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      return false;
    }

    // Super Admin can access all schools
    if (user.role === UserRole.SUPER_ADMIN) {
      return true;
    }

    // Extract school ID from request (could be in params, query, or body)
    const requestedSchoolId =
      request.params.schoolId ||
      request.query.schoolId ||
      request.body?.schoolId;

    // If no school ID in request, use user's school ID
    if (!requestedSchoolId) {
      return true;
    }

    // Verify user's school matches requested school
    if (user.schoolId !== requestedSchoolId) {
      // Log cross-school access attempt
      await this.auditLogService.logAuthorizationFailure(
        user.userId,
        user.role,
        'CROSS_SCHOOL_ACCESS',
        'SCHOOL',
        requestedSchoolId,
        request.ip,
      );

      throw new ForbiddenException('Access denied: Cross-school access not allowed');
    }

    return true;
  }
}
