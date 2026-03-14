import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../services/redis.service';

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export const RATE_LIMIT_KEY = 'rateLimit';

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);
  private readonly defaultConfig: RateLimitConfig = {
    windowMs: 60000, // 1 minute
    maxRequests: 100,
  };

  // Endpoint-specific rate limits
  private readonly endpointLimits: Map<string, RateLimitConfig> = new Map([
    // Authentication endpoints - stricter limits
    ['/auth/login', { windowMs: 900000, maxRequests: 5 }], // 5 per 15 minutes
    ['/auth/parent/login', { windowMs: 900000, maxRequests: 5 }], // 5 per 15 minutes
    ['/auth/refresh', { windowMs: 60000, maxRequests: 10 }], // 10 per minute
    
    // Payment submission - moderate limits
    ['/fees/payments/submit', { windowMs: 60000, maxRequests: 5 }], // 5 per minute
    
    // File uploads - moderate limits
    ['/library/books/import', { windowMs: 300000, maxRequests: 3 }], // 3 per 5 minutes
    
    // Reports - moderate limits
    ['/fees/reports', { windowMs: 60000, maxRequests: 20 }], // 20 per minute
    ['/library/reports', { windowMs: 60000, maxRequests: 20 }], // 20 per minute
    
    // General API - default limits
    ['*', { windowMs: 60000, maxRequests: 100 }], // 100 per minute
  ]);

  constructor(
    private reflector: Reflector,
    private configService: ConfigService,
    private redisService: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const endpoint = request.route?.path || request.url;
    
    // Get rate limit config from decorator, endpoint-specific, or use default
    const decoratorConfig = this.reflector.get<RateLimitConfig>(
      RATE_LIMIT_KEY,
      context.getHandler(),
    );
    
    const config = decoratorConfig || this.getEndpointConfig(endpoint);

    // Create key based on user ID or IP address
    const identifier = user?.userId || request.ip || 'anonymous';
    const key = `ratelimit:${identifier}:${endpoint}`;
    
    try {
      const now = Date.now();
      const windowSeconds = Math.ceil(config.windowMs / 1000);

      // Use Redis sliding window algorithm
      const count = await this.redisService.increment(key, windowSeconds);

      // Check if limit exceeded
      if (count > config.maxRequests) {
        const ttl = await this.redisService.ttl(key);
        const retryAfter = ttl > 0 ? ttl : windowSeconds;
        
        this.logger.warn(
          `Rate limit exceeded for ${identifier} on ${endpoint}. ` +
          `Count: ${count}, Limit: ${config.maxRequests}`
        );
        
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            message: 'Too many requests, please try again later',
            retryAfter,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      // Add rate limit headers to response
      const response = context.switchToHttp().getResponse();
      response.setHeader('X-RateLimit-Limit', config.maxRequests);
      response.setHeader('X-RateLimit-Remaining', Math.max(0, config.maxRequests - count));
      response.setHeader('X-RateLimit-Reset', now + config.windowMs);

      return true;
    } catch (error) {
      // If it's already a rate limit error, rethrow it
      if (error instanceof HttpException && error.getStatus() === HttpStatus.TOO_MANY_REQUESTS) {
        throw error;
      }

      // If Redis is down, log error but allow request (fail open)
      this.logger.error(`Rate limiting error for ${identifier} on ${endpoint}:`, error);
      
      // In production, you might want to fail closed instead
      const failClosed = this.configService.get<boolean>('RATE_LIMIT_FAIL_CLOSED', false);
      if (failClosed) {
        throw new HttpException(
          'Service temporarily unavailable',
          HttpStatus.SERVICE_UNAVAILABLE,
        );
      }
      
      return true;
    }
  }

  /**
   * Get rate limit configuration for a specific endpoint
   */
  private getEndpointConfig(endpoint: string): RateLimitConfig {
    // Check for exact match
    if (this.endpointLimits.has(endpoint)) {
      return this.endpointLimits.get(endpoint)!;
    }

    // Check for pattern match
    for (const [pattern, config] of this.endpointLimits.entries()) {
      if (pattern !== '*' && endpoint.includes(pattern)) {
        return config;
      }
    }

    // Return default config
    return this.endpointLimits.get('*') || this.defaultConfig;
  }
}

