import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { AuditLogService } from '../services/audit-log.service';
import { UserRole } from 'src/common/enums/user-role.enum';
import { Permission, RolePermissions, Role } from '../enums/roles.enum';
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private auditLogService: AuditLogService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions) {
      return true; // No permissions required
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      return false;
    }

    const userRole = user.role as UserRole;
    const userPermissions = RolePermissions[userRole] || [];

    // Check if user has all required permissions
    const hasPermission = requiredPermissions.every((permission) =>
      userPermissions.includes(permission),
    );

    if (!hasPermission) {
      // Log authorization failure
      await this.auditLogService.logAuthorizationFailure(
        user.userId,
        user.role,
        requiredPermissions.join(','),
        'RESOURCE',
        request.params.id || 'N/A',
        request.ip,
      );
    }

    return hasPermission;
  }
}
