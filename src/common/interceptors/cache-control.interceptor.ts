import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

/**
 * Sets Cache-Control headers on GET responses.
 * - Allows browser to serve from cache on slow networks without re-fetching
 * - private: only browser caches (not CDN) — safe for authenticated data
 * - max-age=30: browser can reuse for 30s without hitting server
 * - stale-while-revalidate=60: serve stale while fetching fresh in background
 *
 * POST/PATCH/DELETE always get no-store (never cache mutations).
 */
@Injectable()
export class CacheControlInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();

    return next.handle().pipe(
      tap(() => {
        if (req.method === 'GET') {
          // Authenticated data — private cache, 30s fresh, 60s stale-while-revalidate
          res.setHeader(
            'Cache-Control',
            'private, max-age=30, stale-while-revalidate=60',
          );
        } else {
          // Mutations must never be cached
          res.setHeader('Cache-Control', 'no-store');
        }
      }),
    );
  }
}
