import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AppLoggerService } from '../../common/logger/logger.service';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

// Simple IP-based guard — only allow localhost in dev
// In production, protect this with admin JWT
@Controller('monitor')
@ApiTags('Monitor')
export class MonitorController {
  constructor(private readonly appLogger: AppLoggerService) {}

  /**
   * GET /api/monitor
   * Overall summary: total requests, error rate, avg/min/max response times
   */
  @Get()
  @ApiOperation({ summary: 'Overall performance summary' })
  getSummary() {
    return {
      success: true,
      data: this.appLogger.getSummary(),
    };
  }

  /**
   * GET /api/monitor/routes
   * Per-route breakdown with avg/min/max/p95 response times and error rates
   */
  @Get('routes')
  @ApiOperation({ summary: 'Per-route performance stats' })
  getRouteStats() {
    return {
      success: true,
      data: this.appLogger.getRouteStats(),
    };
  }

  /**
   * GET /api/monitor/logs?limit=100
   * Recent request logs
   */
  @Get('logs')
  @ApiOperation({ summary: 'Recent request logs' })
  getLogs(@Query('limit') limit?: string) {
    return {
      success: true,
      data: this.appLogger.getLogs(limit ? parseInt(limit) : 100),
    };
  }

  /**
   * GET /api/monitor/errors
   * Only error logs (4xx/5xx)
   */
  @Get('errors')
  @ApiOperation({ summary: 'Error logs only' })
  getErrors(@Query('limit') limit?: string) {
    return {
      success: true,
      data: this.appLogger.getErrorLogs(limit ? parseInt(limit) : 50),
    };
  }

  /**
   * GET /api/monitor/slow
   * Only slow requests (> 500ms)
   */
  @Get('slow')
  @ApiOperation({ summary: 'Slow request logs' })
  getSlowLogs(@Query('limit') limit?: string) {
    return {
      success: true,
      data: this.appLogger.getSlowLogs(limit ? parseInt(limit) : 50),
    };
  }

  /**
   * GET /api/monitor/health
   * Quick health check with memory + uptime
   */
  @Get('health')
  @ApiOperation({ summary: 'Health check' })
  getHealth() {
    const mem = process.memoryUsage();
    return {
      status: 'ok',
      uptime: `${process.uptime().toFixed(0)}s`,
      memory: {
        heapUsedMB: (mem.heapUsed / 1024 / 1024).toFixed(1),
        heapTotalMB: (mem.heapTotal / 1024 / 1024).toFixed(1),
        rssMB: (mem.rss / 1024 / 1024).toFixed(1),
      },
      node: process.version,
      timestamp: new Date().toISOString(),
    };
  }
}
