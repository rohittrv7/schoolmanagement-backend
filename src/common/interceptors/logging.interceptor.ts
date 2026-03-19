import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { AppLoggerService, THRESHOLDS } from '../logger/logger.service';

// ANSI color codes for terminal
const C = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  gray: '\x1b[90m',
  bold: '\x1b[1m',
  bgRed: '\x1b[41m',
  bgYellow: '\x1b[43m',
};

function colorTime(ms: number): string {
  if (ms < THRESHOLDS.fast) return `${C.green}${ms}ms${C.reset}`;
  if (ms < THRESHOLDS.ok) return `${C.yellow}${ms}ms${C.reset}`;
  if (ms < THRESHOLDS.slow) return `${C.magenta}${ms}ms${C.reset}`;
  return `${C.bgRed}${C.bold} ${ms}ms ${C.reset}`;
}

function colorStatus(status: number): string {
  if (status < 300) return `${C.green}${status}${C.reset}`;
  if (status < 400) return `${C.cyan}${status}${C.reset}`;
  if (status < 500) return `${C.yellow}${status}${C.reset}`;
  return `${C.red}${C.bold}${status}${C.reset}`;
}

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  constructor(private readonly appLogger: AppLoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const start = Date.now();

    const method = req.method;
    const url = req.url;
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const userAgent = req.headers['user-agent'] || '';
    const user = req.user;
    const logId = this.appLogger.nextId();

    return next.handle().pipe(
      tap(() => {
        const ms = Date.now() - start;
        const status = res.statusCode;
        const slow = ms >= THRESHOLDS.ok;

        // Console output
        const slowTag = slow
          ? ms >= THRESHOLDS.critical
            ? ` ${C.bgRed}${C.bold} CRITICAL ${C.reset}`
            : ms >= THRESHOLDS.slow
              ? ` ${C.bgYellow} SLOW ${C.reset}`
              : ` ${C.yellow}[slow]${C.reset}`
          : '';

        this.logger.log(
          `${C.bold}${method}${C.reset} ${C.cyan}${url}${C.reset} → ${colorStatus(status)} ${colorTime(ms)}${slowTag}` +
            (user ? ` ${C.gray}[${user.email}]${C.reset}` : ''),
        );

        if (slow) {
          this.logger.warn(
            `⚠️  Slow response: ${method} ${url} took ${ms}ms` +
              ` (threshold: ${THRESHOLDS.ok}ms)`,
          );
        }

        this.appLogger.addLog({
          id: logId,
          timestamp: new Date().toISOString(),
          method,
          url,
          statusCode: status,
          responseTimeMs: ms,
          userId: user?.id,
          userEmail: user?.email,
          ip,
          userAgent,
          slow,
        });
      }),
      catchError((err) => {
        const ms = Date.now() - start;
        const status = err.status || err.statusCode || 500;

        this.logger.error(
          `${C.bold}${method}${C.reset} ${C.cyan}${url}${C.reset} → ${colorStatus(status)} ${colorTime(ms)} ${C.red}${err.message}${C.reset}`,
          err.stack,
        );

        this.appLogger.addLog({
          id: logId,
          timestamp: new Date().toISOString(),
          method,
          url,
          statusCode: status,
          responseTimeMs: ms,
          userId: user?.id,
          userEmail: user?.email,
          ip,
          userAgent,
          errorMessage: err.message,
          errorStack: err.stack,
          slow: ms >= THRESHOLDS.ok,
        });

        return throwError(() => err);
      }),
    );
  }
}
