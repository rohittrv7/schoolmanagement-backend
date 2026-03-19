import { Injectable } from '@nestjs/common';

export interface RequestLog {
  id: string;
  timestamp: string;
  method: string;
  url: string;
  statusCode: number;
  responseTimeMs: number;
  userId?: string;
  userEmail?: string;
  ip: string;
  userAgent: string;
  errorMessage?: string;
  errorStack?: string;
  requestBody?: any;
  slow: boolean;
}

export interface RouteStats {
  route: string;
  method: string;
  count: number;
  avgMs: number;
  minMs: number;
  maxMs: number;
  p95Ms: number;
  errorCount: number;
  errorRate: string;
  lastCalled: string;
  benchmark: 'fast' | 'ok' | 'slow' | 'critical';
}

// Thresholds in ms
export const THRESHOLDS = {
  fast: 200,      // < 200ms — green
  ok: 500,        // < 500ms — yellow
  slow: 1000,     // < 1000ms — orange
  critical: 2000, // >= 2000ms — red
};

const MAX_LOGS = 500; // Keep last 500 requests in memory

@Injectable()
export class AppLoggerService {
  private logs: RequestLog[] = [];
  private requestCounter = 0;

  addLog(log: RequestLog) {
    this.logs.push(log);
    if (this.logs.length > MAX_LOGS) {
      this.logs.shift(); // Remove oldest
    }
  }

  getLogs(limit = 100): RequestLog[] {
    return this.logs.slice(-limit).reverse();
  }

  getErrorLogs(limit = 50): RequestLog[] {
    return this.logs
      .filter((l) => l.statusCode >= 400)
      .slice(-limit)
      .reverse();
  }

  getSlowLogs(limit = 50): RequestLog[] {
    return this.logs
      .filter((l) => l.slow)
      .slice(-limit)
      .reverse();
  }

  getRouteStats(): RouteStats[] {
    // Group by method + normalized route
    const routeMap = new Map<string, RequestLog[]>();

    for (const log of this.logs) {
      const key = `${log.method} ${this.normalizeRoute(log.url)}`;
      if (!routeMap.has(key)) routeMap.set(key, []);
      routeMap.get(key)!.push(log);
    }

    const stats: RouteStats[] = [];

    for (const [key, entries] of routeMap.entries()) {
      const [method, ...routeParts] = key.split(' ');
      const route = routeParts.join(' ');
      const times = entries.map((e) => e.responseTimeMs).sort((a, b) => a - b);
      const errors = entries.filter((e) => e.statusCode >= 400);
      const avg = Math.round(times.reduce((s, t) => s + t, 0) / times.length);
      const p95Index = Math.floor(times.length * 0.95);
      const p95 = times[p95Index] ?? times[times.length - 1] ?? 0;

      let benchmark: RouteStats['benchmark'] = 'fast';
      if (avg >= THRESHOLDS.critical) benchmark = 'critical';
      else if (avg >= THRESHOLDS.slow) benchmark = 'slow';
      else if (avg >= THRESHOLDS.ok) benchmark = 'ok';

      stats.push({
        route,
        method,
        count: entries.length,
        avgMs: avg,
        minMs: times[0] ?? 0,
        maxMs: times[times.length - 1] ?? 0,
        p95Ms: p95,
        errorCount: errors.length,
        errorRate: `${((errors.length / entries.length) * 100).toFixed(1)}%`,
        lastCalled: entries[entries.length - 1].timestamp,
        benchmark,
      });
    }

    return stats.sort((a, b) => b.avgMs - a.avgMs);
  }

  getSummary() {
    const total = this.logs.length;
    const errors = this.logs.filter((l) => l.statusCode >= 400).length;
    const slow = this.logs.filter((l) => l.slow).length;
    const times = this.logs.map((l) => l.responseTimeMs);
    const avg = total > 0 ? Math.round(times.reduce((s, t) => s + t, 0) / total) : 0;
    const sorted = [...times].sort((a, b) => a - b);
    const p95Index = Math.floor(sorted.length * 0.95);

    return {
      totalRequests: total,
      errorCount: errors,
      errorRate: total > 0 ? `${((errors / total) * 100).toFixed(1)}%` : '0%',
      slowRequests: slow,
      avgResponseMs: avg,
      minResponseMs: sorted[0] ?? 0,
      maxResponseMs: sorted[sorted.length - 1] ?? 0,
      p95ResponseMs: sorted[p95Index] ?? 0,
      thresholds: {
        fast: `< ${THRESHOLDS.fast}ms`,
        ok: `${THRESHOLDS.fast}–${THRESHOLDS.ok}ms`,
        slow: `${THRESHOLDS.ok}–${THRESHOLDS.slow}ms`,
        critical: `>= ${THRESHOLDS.critical}ms`,
      },
      uptime: process.uptime().toFixed(0) + 's',
      memoryMB: (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1),
    };
  }

  nextId(): string {
    return `req_${++this.requestCounter}_${Date.now()}`;
  }

  private normalizeRoute(url: string): string {
    // Replace UUIDs and numeric IDs with :id placeholder
    return url
      .replace(/\/api/, '')
      .replace(/\?.*$/, '') // strip query string
      .replace(
        /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
        ':id',
      )
      .replace(/\/\d+/g, '/:id');
  }
}
