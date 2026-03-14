/**
 * Usage Examples for Security Module
 * 
 * This file demonstrates how to use the rate limiting and caching infrastructure
 */

import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { RateLimitGuard } from '../guards/rate-limit.guard';
import { RateLimit } from '../decorators/rate-limit.decorator';
import { CacheService } from '../services/cache.service';

// Example 1: Using Rate Limiting Guard globally or on specific endpoints
@Controller('example')
export class ExampleController {
  constructor(private cacheService: CacheService) {}

  // Apply rate limiting with custom config
  @RateLimit({ windowMs: 60000, maxRequests: 10 })
  @UseGuards(RateLimitGuard)
  @Post('login')
  async login() {
    return { message: 'Login endpoint with rate limiting' };
  }

  // Example 2: Using Cache Service
  @Get('dashboard')
  async getDashboard() {
    const schoolId = 'school-123';
    const userId = 'user-456';

    // Get or set cache with automatic data fetching
    const dashboardData = await this.cacheService.getOrSet(
      schoolId,
      `user:${userId}`,
      async () => {
        // This function only runs if cache miss
        return {
          totalStudents: 100,
          totalTeachers: 20,
          pendingFees: 50000,
        };
      },
      {
        namespace: 'dashboard:stats',
        ttl: 300, // 5 minutes
      }
    );

    return dashboardData;
  }

  // Example 3: Manual cache operations
  @Get('fees/:classId')
  async getFeeStructure(classId: string) {
    const schoolId = 'school-123';

    // Try to get from cache
    let feeStructure = await this.cacheService.getFeeStructure(
      schoolId,
      classId
    );

    if (!feeStructure) {
      // Fetch from database
      feeStructure = { /* ... fee data ... */ };

      // Store in cache
      await this.cacheService.cacheFeeStructure(
        schoolId,
        classId,
        feeStructure
      );
    }

    return feeStructure;
  }

  // Example 4: Cache invalidation after updates
  @Post('fees/:classId')
  async updateFeeStructure(classId: string) {
    const schoolId = 'school-123';

    // Update database
    // ... update logic ...

    // Invalidate specific cache
    await this.cacheService.invalidate(
      schoolId,
      classId,
      { namespace: 'fees:structure' }
    );

    // Or invalidate all fee-related cache
    await this.cacheService.invalidateFeeCache(schoolId);

    return { message: 'Fee structure updated' };
  }

  // Example 5: Using cache decorators (future enhancement)
  // @Cacheable('book-catalog', 1800) // 30 minutes
  @Get('books')
  async getBooks() {
    // This would be automatically cached
    return { books: [] };
  }
}

// Example 6: Rate limiting configuration in app module
/*
In your controller or globally:

import { APP_GUARD } from '@nestjs/core';
import { RateLimitGuard } from './modules/security/guards/rate-limit.guard';

@Module({
  providers: [
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
  ],
})
export class AppModule {}
*/

// Example 7: Environment configuration
/*
Add to .env:

REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
REDIS_TTL=300
RATE_LIMIT_FAIL_CLOSED=false
*/
