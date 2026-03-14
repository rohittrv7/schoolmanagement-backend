# Security Module

This module provides security infrastructure including encryption, rate limiting, caching, and audit logging.

## Features

### 1. Redis Connection
- Configured in `redis.module.ts`
- Connection pooling and error handling
- Health checks and monitoring

### 2. Rate Limiting
- Redis-based sliding window algorithm
- Endpoint-specific limits
- Configurable via decorator or default limits

**Usage:**
```typescript
import { RateLimit } from './decorators/rate-limit.decorator';

@RateLimit({ windowMs: 60000, maxRequests: 10 })
@Post('login')
async login() { ... }
```

### 3. Caching Service
- School-namespaced cache keys
- TTL support
- Pattern-based invalidation

**Usage:**
```typescript
constructor(private cacheService: CacheService) {}

// Get or set cache
const data = await this.cacheService.getOrSet(
  schoolId,
  'dashboard',
  async () => await this.fetchDashboardData(),
  { ttl: 300 }
);

// Invalidate cache
await this.cacheService.invalidate(schoolId, 'dashboard');
```

### 4. Environment Variables
Add to `.env`:
```
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
REDIS_TTL=300
RATE_LIMIT_FAIL_CLOSED=false
```

## Services

- `RedisService`: Low-level Redis operations
- `CacheService`: High-level caching with namespacing
- `EncryptionService`: AES-256 encryption
- `AuditLogService`: Audit logging
- `TokenService`: JWT token management
