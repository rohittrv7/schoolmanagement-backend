import { Module, Global, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';

@Global()
@Module({
  imports: [
    CacheModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const redisHost = configService.get<string>('REDIS_HOST');
        const logger = new Logger('RedisModule');

        // If no Redis host configured or it's localhost in production, use in-memory cache
        const isProduction = process.env.NODE_ENV === 'production';
        const useRedis = redisHost && !(isProduction && redisHost === 'localhost');

        if (!useRedis) {
          logger.warn('Redis not configured — using in-memory cache (no persistence)');
          return {
            ttl: configService.get<number>('REDIS_TTL', 300),
            max: 100,
          };
        }

        try {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const redisStore = require('cache-manager-ioredis');
          logger.log(`Connecting to Redis at ${redisHost}:${configService.get('REDIS_PORT', 6379)}`);
          return {
            store: redisStore,
            host: redisHost,
            port: configService.get<number>('REDIS_PORT', 6379),
            password: configService.get<string>('REDIS_PASSWORD') || undefined,
            db: configService.get<number>('REDIS_DB', 0),
            ttl: configService.get<number>('REDIS_TTL', 300),
            max: 100,
            lazyConnect: true,
            enableOfflineQueue: false,
            maxRetriesPerRequest: 1,
            retryStrategy: () => null, // Don't retry — fail fast and fall through
          };
        } catch {
          logger.warn('cache-manager-ioredis not available — using in-memory cache');
          return {
            ttl: configService.get<number>('REDIS_TTL', 300),
            max: 100,
          };
        }
      },
      isGlobal: true,
    }),
  ],
  providers: [],
  exports: [CacheModule],
})
export class RedisModule {}
