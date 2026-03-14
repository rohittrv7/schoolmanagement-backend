import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EncryptionService } from './services/encryption.service';
import { AuditLogService } from './services/audit-log.service';
import { TokenService } from './services/token.service';
import { CacheService } from './services/cache.service';
import { RedisService } from './services/redis.service';
import { AuditLog } from './entities/audit-log.entity';
import { RolesGuard } from './guards/roles.guard';
import { SchoolIsolationGuard } from './guards/school-isolation.guard';
import { RateLimitGuard } from './guards/rate-limit.guard';
import { RedisModule } from './redis.module';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([AuditLog]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: '24h',
          algorithm: 'HS256',
        },
      }),
    }),
    RedisModule,
  ],
  providers: [
    EncryptionService,
    AuditLogService,
    TokenService,
    RedisService,
    CacheService,
    RolesGuard,
    SchoolIsolationGuard,
    RateLimitGuard,
  ],
  exports: [
    EncryptionService,
    AuditLogService,
    TokenService,
    RedisService,
    CacheService,
    RolesGuard,
    SchoolIsolationGuard,
    RateLimitGuard,
    RedisModule,
  ],
})
export class SecurityModule {}
