import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { AuditLogService } from './audit-log.service';
import { AuditAction } from './entities/audit-log.entity';

// Only log mutating methods (skip GET/HEAD/OPTIONS — too noisy)
const MUTATING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

// Map route patterns to entity names
function inferEntity(url: string): string {
  const clean = url.replace(/^\/api\//, '').split('?')[0];
  const segment = clean.split('/')[0];
  const entityMap: Record<string, string> = {
    'admin-auth': 'Auth',
    students: 'Student',
    teachers: 'Teacher',
    staff: 'Staff',
    classes: 'Class',
    fees: 'Fee',
    attendance: 'Attendance',
    schedules: 'Schedule',
    announcements: 'Announcement',
    library: 'Library',
    parents: 'Parent',
    notifications: 'Notification',
    'super-admin': 'SuperAdmin',
  };
  return entityMap[segment] ?? segment ?? 'Unknown';
}

// Map method + route to AuditAction
function inferAction(method: string, url: string): AuditAction | string {
  const lower = url.toLowerCase();

  if (lower.includes('login')) return AuditAction.LOGIN;
  if (lower.includes('logout')) return AuditAction.LOGOUT;
  if (lower.includes('switch-account')) return AuditAction.SWITCH_ACCOUNT;
  if (lower.includes('change-password') || lower.includes('reset-password')) return AuditAction.PASSWORD_CHANGE;
  if (lower.includes('forgot-password')) return AuditAction.PASSWORD_RESET;
  if (lower.includes('bulk')) return AuditAction.BULK_ACTION;

  switch (method) {
    case 'POST': return AuditAction.CREATE;
    case 'PUT':
    case 'PATCH': return AuditAction.UPDATE;
    case 'DELETE': return AuditAction.DELETE;
    default: return method;
  }
}

// Extract entity ID from URL (last UUID or numeric segment)
function extractEntityId(url: string): string | undefined {
  const clean = url.split('?')[0];
  const uuidMatch = clean.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (uuidMatch) return uuidMatch[0];
  const numMatch = clean.match(/\/(\d+)(?:\/|$)/);
  if (numMatch) return numMatch[1];
  return undefined;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditLogService: AuditLogService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();

    const method: string = req.method;

    // Only audit mutating requests
    if (!MUTATING_METHODS.includes(method)) {
      return next.handle();
    }

    const url: string = req.url;
    const ip: string = req.ip || req.connection?.remoteAddress || 'unknown';
    const user = req.user; // populated by JwtAuthGuard
    const body = req.body;

    const action = inferAction(method, url);
    const entity = inferEntity(url);
    const entityId = extractEntityId(url);

    return next.handle().pipe(
      tap(() => {
        const statusCode = res.statusCode;
        this.auditLogService.log({
          actorId: user?.id,
          actorEmail: user?.email,
          actorRole: user?.role,
          schoolId: user?.schoolId,
          action,
          entity,
          entityId,
          method,
          route: url,
          statusCode,
          ip,
          requestBody: body,
          description: `${method} ${url} → ${statusCode}`,
        });
      }),
      catchError((err) => {
        const statusCode = err.status || err.statusCode || 500;
        this.auditLogService.log({
          actorId: user?.id,
          actorEmail: user?.email,
          actorRole: user?.role,
          schoolId: user?.schoolId,
          action,
          entity,
          entityId,
          method,
          route: url,
          statusCode,
          ip,
          requestBody: body,
          description: `${method} ${url} → ${statusCode} [ERROR]`,
          errorMessage: err.message,
        });
        return throwError(() => err);
      }),
    );
  }
}
