import { SetMetadata } from '@nestjs/common';
import { RateLimitConfig, RATE_LIMIT_KEY } from '../guards/rate-limit.guard';

/**
 * Decorator to set custom rate limit for a specific endpoint
 * @param config Rate limit configuration
 * @example
 * @RateLimit({ windowMs: 60000, maxRequests: 10 })
 * @Post('login')
 * async login() { ... }
 */
export const RateLimit = (config: RateLimitConfig) => SetMetadata(RATE_LIMIT_KEY, config);
