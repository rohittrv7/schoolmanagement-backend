import { Injectable, Inject, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import type Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private redisClient: Redis;

  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}

  async onModuleInit() {
    try {
      // Get the underlying Redis client from cache manager
      const store = (this.cacheManager as any).store;
      if (store && typeof store.getClient === 'function') {
        this.redisClient = store.getClient();
      } else {
        // No Redis store (using in-memory cache) — skip connection
        this.logger.warn('Redis not available — running with in-memory cache only');
        return;
      }
      
      // Set up event listeners
      this.redisClient.on('connect', () => {
        this.logger.log('Redis client connected');
      });

      this.redisClient.on('ready', () => {
        this.logger.log('Redis client ready');
      });

      this.redisClient.on('error', (err) => {
        this.logger.error('Redis client error:', err);
      });

      this.redisClient.on('close', () => {
        this.logger.warn('Redis client connection closed');
      });

      this.redisClient.on('reconnecting', () => {
        this.logger.log('Redis client reconnecting...');
      });

      // Connect to Redis
      await this.redisClient.connect();
      this.logger.log('Redis connection established successfully');
    } catch (error) {
      // Non-fatal — app continues without Redis
      this.logger.warn('Redis connection failed — running with in-memory cache only. Error: ' + (error as Error).message);
    }
  }

  async onModuleDestroy() {
    try {
      if (this.redisClient) {
        await this.redisClient.quit();
        this.logger.log('Redis connection closed gracefully');
      }
    } catch (error) {
      this.logger.error('Error closing Redis connection:', error);
    }
  }

  /**
   * Get the underlying Redis client for advanced operations
   */
  getClient(): Redis {
    return this.redisClient;
  }

  /**
   * Check if Redis is connected and ready
   */
  async isHealthy(): Promise<boolean> {
    try {
      if (!this.redisClient) return false;
      const result = await this.redisClient.ping();
      return result === 'PONG';
    } catch (error) {
      this.logger.error('Redis health check failed:', error);
      return false;
    }
  }

  /**
   * Get Redis connection info
   */
  async getInfo(): Promise<string> {
    if (!this.redisClient) return 'Redis not available (in-memory mode)';
    try {
      return await this.redisClient.info();
    } catch (error) {
      this.logger.error('Failed to get Redis info:', error);
      throw error;
    }
  }

  /**
   * Increment a counter with expiration
   */
  async increment(key: string, ttl?: number): Promise<number> {
    if (!this.redisClient) return 0;
    try {
      const value = await this.redisClient.incr(key);
      if (ttl && value === 1) {
        await this.redisClient.expire(key, ttl);
      }
      return value;
    } catch (error) {
      this.logger.error(`Failed to increment key ${key}:`, error);
      return 0;
    }
  }

  /**
   * Get a value by key
   */
  async get(key: string): Promise<string | null> {
    if (!this.redisClient) return null;
    try {
      return await this.redisClient.get(key);
    } catch (error) {
      this.logger.error(`Failed to get key ${key}:`, error);
      return null;
    }
  }

  /**
   * Set a value with optional TTL
   */
  async set(key: string, value: string, ttl?: number): Promise<void> {
    if (!this.redisClient) return;
    try {
      if (ttl) {
        await this.redisClient.setex(key, ttl, value);
      } else {
        await this.redisClient.set(key, value);
      }
    } catch (error) {
      this.logger.error(`Failed to set key ${key}:`, error);
    }
  }

  /**
   * Delete a key
   */
  async delete(key: string): Promise<void> {
    if (!this.redisClient) return;
    try {
      await this.redisClient.del(key);
    } catch (error) {
      this.logger.error(`Failed to delete key ${key}:`, error);
    }
  }

  /**
   * Delete keys matching a pattern
   */
  async deletePattern(pattern: string): Promise<number> {
    if (!this.redisClient) return 0;
    try {
      const keys = await this.redisClient.keys(pattern);
      if (keys.length > 0) {
        return await this.redisClient.del(...keys);
      }
      return 0;
    } catch (error) {
      this.logger.error(`Failed to delete pattern ${pattern}:`, error);
      return 0;
    }
  }

  /**
   * Check if a key exists
   */
  async exists(key: string): Promise<boolean> {
    if (!this.redisClient) return false;
    try {
      const result = await this.redisClient.exists(key);
      return result === 1;
    } catch (error) {
      this.logger.error(`Failed to check existence of key ${key}:`, error);
      return false;
    }
  }

  /**
   * Get TTL of a key
   */
  async ttl(key: string): Promise<number> {
    if (!this.redisClient) return -1;
    try {
      return await this.redisClient.ttl(key);
    } catch (error) {
      this.logger.error(`Failed to get TTL of key ${key}:`, error);
      return -1;
    }
  }

  /**
   * Add to a set
   */
  async sadd(key: string, ...members: string[]): Promise<number> {
    if (!this.redisClient) return 0;
    try {
      return await this.redisClient.sadd(key, ...members);
    } catch (error) {
      this.logger.error(`Failed to add to set ${key}:`, error);
      return 0;
    }
  }

  /**
   * Check if member exists in set
   */
  async sismember(key: string, member: string): Promise<boolean> {
    if (!this.redisClient) return false;
    try {
      const result = await this.redisClient.sismember(key, member);
      return result === 1;
    } catch (error) {
      this.logger.error(`Failed to check set membership ${key}:`, error);
      return false;
    }
  }

  /**
   * Remove from set
   */
  async srem(key: string, ...members: string[]): Promise<number> {
    if (!this.redisClient) return 0;
    try {
      return await this.redisClient.srem(key, ...members);
    } catch (error) {
      this.logger.error(`Failed to remove from set ${key}:`, error);
      return 0;
    }
  }
}
