import { Injectable, Inject, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { RedisService } from './redis.service';

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  namespace?: string; // Cache key namespace
}

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);
  private readonly defaultTTL = 300; // 5 minutes

  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private redisService: RedisService,
  ) {}

  /**
   * Build a namespaced cache key
   * @param schoolId School identifier for multi-tenancy
   * @param key Cache key
   * @param namespace Optional namespace
   */
  private buildKey(schoolId: string, key: string, namespace?: string): string {
    const parts = ['school', schoolId];
    if (namespace) {
      parts.push(namespace);
    }
    parts.push(key);
    return parts.join(':');
  }

  /**
   * Get a value from cache
   * @param schoolId School identifier
   * @param key Cache key
   * @param options Cache options
   */
  async get<T>(schoolId: string, key: string, options?: CacheOptions): Promise<T | null> {
    try {
      const cacheKey = this.buildKey(schoolId, key, options?.namespace);
      const value = await this.cacheManager.get<T>(cacheKey);
      
      if (value !== undefined && value !== null) {
        this.logger.debug(`Cache hit: ${cacheKey}`);
        return value;
      }
      
      this.logger.debug(`Cache miss: ${cacheKey}`);
      return null;
    } catch (error) {
      this.logger.error(`Cache get error for key ${key}:`, error);
      return null;
    }
  }

  /**
   * Set a value in cache
   * @param schoolId School identifier
   * @param key Cache key
   * @param value Value to cache
   * @param options Cache options
   */
  async set<T>(
    schoolId: string,
    key: string,
    value: T,
    options?: CacheOptions,
  ): Promise<void> {
    try {
      const cacheKey = this.buildKey(schoolId, key, options?.namespace);
      const ttl = options?.ttl || this.defaultTTL;
      
      await this.cacheManager.set(cacheKey, value, ttl * 1000); // Convert to milliseconds
      this.logger.debug(`Cache set: ${cacheKey} (TTL: ${ttl}s)`);
    } catch (error) {
      this.logger.error(`Cache set error for key ${key}:`, error);
      throw error;
    }
  }

  /**
   * Delete a specific cache entry
   * @param schoolId School identifier
   * @param key Cache key
   * @param options Cache options
   */
  async invalidate(schoolId: string, key: string, options?: CacheOptions): Promise<void> {
    try {
      const cacheKey = this.buildKey(schoolId, key, options?.namespace);
      await this.cacheManager.del(cacheKey);
      this.logger.debug(`Cache invalidated: ${cacheKey}`);
    } catch (error) {
      this.logger.error(`Cache invalidate error for key ${key}:`, error);
      throw error;
    }
  }

  /**
   * Delete all cache entries matching a pattern
   * @param schoolId School identifier
   * @param pattern Pattern to match (e.g., 'dashboard:*')
   * @param namespace Optional namespace
   */
  async invalidatePattern(
    schoolId: string,
    pattern: string,
    namespace?: string,
  ): Promise<number> {
    try {
      const cachePattern = this.buildKey(schoolId, pattern, namespace);
      const deletedCount = await this.redisService.deletePattern(cachePattern);
      this.logger.debug(`Cache pattern invalidated: ${cachePattern} (${deletedCount} keys)`);
      return deletedCount;
    } catch (error) {
      this.logger.error(`Cache invalidate pattern error for ${pattern}:`, error);
      throw error;
    }
  }

  /**
   * Clear all cache entries for a school
   * @param schoolId School identifier
   */
  async clearSchoolCache(schoolId: string): Promise<number> {
    try {
      const pattern = `school:${schoolId}:*`;
      const deletedCount = await this.redisService.deletePattern(pattern);
      this.logger.log(`Cleared all cache for school ${schoolId} (${deletedCount} keys)`);
      return deletedCount;
    } catch (error) {
      this.logger.error(`Clear school cache error for ${schoolId}:`, error);
      throw error;
    }
  }

  /**
   * Get or set a value in cache (cache-aside pattern)
   * @param schoolId School identifier
   * @param key Cache key
   * @param factory Function to generate value if not in cache
   * @param options Cache options
   */
  async getOrSet<T>(
    schoolId: string,
    key: string,
    factory: () => Promise<T>,
    options?: CacheOptions,
  ): Promise<T> {
    try {
      // Try to get from cache
      const cached = await this.get<T>(schoolId, key, options);
      if (cached !== null) {
        return cached;
      }

      // Generate value
      const value = await factory();

      // Store in cache
      await this.set(schoolId, key, value, options);

      return value;
    } catch (error) {
      this.logger.error(`Cache getOrSet error for key ${key}:`, error);
      throw error;
    }
  }

  /**
   * Check if a key exists in cache
   * @param schoolId School identifier
   * @param key Cache key
   * @param options Cache options
   */
  async exists(schoolId: string, key: string, options?: CacheOptions): Promise<boolean> {
    try {
      const cacheKey = this.buildKey(schoolId, key, options?.namespace);
      return await this.redisService.exists(cacheKey);
    } catch (error) {
      this.logger.error(`Cache exists error for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Get TTL of a cached key
   * @param schoolId School identifier
   * @param key Cache key
   * @param options Cache options
   */
  async getTTL(schoolId: string, key: string, options?: CacheOptions): Promise<number> {
    try {
      const cacheKey = this.buildKey(schoolId, key, options?.namespace);
      return await this.redisService.ttl(cacheKey);
    } catch (error) {
      this.logger.error(`Cache getTTL error for key ${key}:`, error);
      return -1;
    }
  }

  /**
   * Invalidate multiple related cache entries
   * Useful for invalidating related data after updates
   * @param schoolId School identifier
   * @param keys Array of cache keys to invalidate
   * @param namespace Optional namespace
   */
  async invalidateMultiple(
    schoolId: string,
    keys: string[],
    namespace?: string,
  ): Promise<void> {
    try {
      await Promise.all(
        keys.map(key => this.invalidate(schoolId, key, { namespace }))
      );
      this.logger.debug(`Invalidated ${keys.length} cache entries`);
    } catch (error) {
      this.logger.error('Cache invalidate multiple error:', error);
      throw error;
    }
  }

  /**
   * Cache dashboard statistics with 5-minute TTL
   */
  async cacheDashboardStats<T>(
    schoolId: string,
    userId: string,
    data: T,
  ): Promise<void> {
    await this.set(schoolId, `user:${userId}`, data, {
      namespace: 'dashboard:stats',
      ttl: 300, // 5 minutes
    });
  }

  /**
   * Get cached dashboard statistics
   */
  async getDashboardStats<T>(schoolId: string, userId: string): Promise<T | null> {
    return await this.get<T>(schoolId, `user:${userId}`, {
      namespace: 'dashboard:stats',
    });
  }

  /**
   * Cache fee structure with 1-hour TTL
   */
  async cacheFeeStructure<T>(
    schoolId: string,
    classId: string,
    data: T,
  ): Promise<void> {
    await this.set(schoolId, classId, data, {
      namespace: 'fees:structure',
      ttl: 3600, // 1 hour
    });
  }

  /**
   * Get cached fee structure
   */
  async getFeeStructure<T>(schoolId: string, classId: string): Promise<T | null> {
    return await this.get<T>(schoolId, classId, {
      namespace: 'fees:structure',
    });
  }

  /**
   * Cache book catalog with 30-minute TTL
   */
  async cacheBook<T>(schoolId: string, bookId: string, data: T): Promise<void> {
    await this.set(schoolId, bookId, data, {
      namespace: 'library:book',
      ttl: 1800, // 30 minutes
    });
  }

  /**
   * Get cached book
   */
  async getBook<T>(schoolId: string, bookId: string): Promise<T | null> {
    return await this.get<T>(schoolId, bookId, {
      namespace: 'library:book',
    });
  }

  /**
   * Invalidate all fee-related cache for a school
   */
  async invalidateFeeCache(schoolId: string): Promise<number> {
    return await this.invalidatePattern(schoolId, '*', 'fees');
  }

  /**
   * Invalidate all library-related cache for a school
   */
  async invalidateLibraryCache(schoolId: string): Promise<number> {
    return await this.invalidatePattern(schoolId, '*', 'library');
  }
}
