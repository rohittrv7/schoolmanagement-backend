import { Module, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const redisStore = require('cache-manager-ioredis');

@Global()
@Module({
  imports: [
    CacheModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        store: redisStore,
        host: configService.get<string>('REDIS_HOST', 'localhost'),
        port: configService.get<number>('REDIS_PORT', 6379),
        password: configService.get<string>('REDIS_PASSWORD'),
        db: configService.get<number>('REDIS_DB', 0),
        ttl: configService.get<number>('REDIS_TTL', 300), // 5 minutes default
        max: 100, // Maximum number of items in cache
        retryStrategy: (times: number) => {
          // Exponential backoff with max 3 seconds
          const delay = Math.min(times * 50, 3000);
          return delay;
        },
        enableOfflineQueue: false,
        lazyConnect: true,
        // Connection pool settings
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        // Error handling
        reconnectOnError: (err: Error) => {
          const targetError = 'READONLY';
          if (err.message.includes(targetError)) {
            // Reconnect on READONLY errors
            return true;
          }
          return false;
        },
      }),
      isGlobal: true,
    }),
  ],
  providers: [],
  exports: [CacheModule],
})
export class RedisModule {}
