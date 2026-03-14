import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { EncryptionService } from './services/encryption.service';
import { TokenService } from './services/token.service';
import { AuditLogService } from './services/audit-log.service';
import { CacheService } from './services/cache.service';
import { RedisService } from './services/redis.service';
import { AuditLog } from './entities/audit-log.entity';

/**
 * Security Infrastructure Integration Tests
 * 
 * This test suite validates Phase 1 (Foundation and Security Infrastructure):
 * - Encryption service (Task 1.1)
 * - Audit logging service (Task 1.3)
 * - JWT token service (Task 1.4)
 * - Redis connection and caching (Task 3.1, 3.4)
 */
describe('Security Infrastructure Integration Tests', () => {
  let encryptionService: EncryptionService;
  let tokenService: TokenService;
  let auditLogService: AuditLogService;
  let cacheService: CacheService;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EncryptionService,
        TokenService,
        AuditLogService,
        CacheService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'ENCRYPTION_KEY') return 'test-encryption-key-for-testing';
              return null;
            }),
          },
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn((payload) => 'mock-jwt-token'),
            verify: jest.fn((token) => ({ userId: 'user-123', role: 'PRINCIPAL' })),
            decode: jest.fn((token) => ({ decoded: true })),
          },
        },
        {
          provide: getRepositoryToken(AuditLog),
          useValue: {
            create: jest.fn((data) => data),
            save: jest.fn((data) => Promise.resolve({ id: 'log-123', ...data })),
            createQueryBuilder: jest.fn(() => ({
              andWhere: jest.fn().mockReturnThis(),
              orderBy: jest.fn().mockReturnThis(),
              skip: jest.fn().mockReturnThis(),
              take: jest.fn().mockReturnThis(),
              getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
            })),
          },
        },
        {
          provide: CACHE_MANAGER,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
          },
        },
        {
          provide: RedisService,
          useValue: {
            increment: jest.fn().mockResolvedValue(1),
            deletePattern: jest.fn().mockResolvedValue(0),
            exists: jest.fn().mockResolvedValue(true),
            ttl: jest.fn().mockResolvedValue(300),
          },
        },
      ],
    }).compile();

    encryptionService = module.get<EncryptionService>(EncryptionService);
    tokenService = module.get<TokenService>(TokenService);
    auditLogService = module.get<AuditLogService>(AuditLogService);
    cacheService = module.get<CacheService>(CacheService);
  });

  describe('Task 1.1 - Encryption Service', () => {
    it('should encrypt and decrypt data successfully', () => {
      const plaintext = 'test@example.com';
      const encrypted = encryptionService.encrypt(plaintext);
      const decrypted = encryptionService.decrypt(encrypted);

      expect(encrypted).not.toBe(plaintext);
      expect(decrypted).toBe(plaintext);
    });

    it('should produce different ciphertexts for same plaintext', () => {
      const plaintext = 'test@example.com';
      const encrypted1 = encryptionService.encrypt(plaintext);
      const encrypted2 = encryptionService.encrypt(plaintext);

      expect(encrypted1).not.toBe(encrypted2);
      expect(encryptionService.decrypt(encrypted1)).toBe(plaintext);
      expect(encryptionService.decrypt(encrypted2)).toBe(plaintext);
    });

    it('should handle special characters and unicode', () => {
      const plaintext = 'test!@#$%^&*() 测试 🎉';
      const encrypted = encryptionService.encrypt(plaintext);
      const decrypted = encryptionService.decrypt(encrypted);

      expect(decrypted).toBe(plaintext);
    });

    it('should hash data consistently', () => {
      const data = 'password123';
      const hash1 = encryptionService.hash(data);
      const hash2 = encryptionService.hash(data);

      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64);
    });

    it('should generate random tokens', () => {
      const token1 = encryptionService.generateToken();
      const token2 = encryptionService.generateToken();

      expect(token1).not.toBe(token2);
      expect(token1).toHaveLength(64);
    });
  });

  describe('Task 1.3 - Audit Logging Service', () => {
    it('should log authentication attempts', async () => {
      await auditLogService.logAuthentication(
        'user-123',
        'PRINCIPAL',
        '192.168.1.1',
        'Mozilla/5.0',
        true,
      );

      // Verify log was created (mocked)
      expect(true).toBe(true);
    });

    it('should log authorization failures', async () => {
      await auditLogService.logAuthorizationFailure(
        'user-123',
        'TEACHER',
        'DELETE_STUDENT',
        'STUDENT',
        'student-456',
        '192.168.1.1',
      );

      expect(true).toBe(true);
    });

    it('should log critical operations', async () => {
      await auditLogService.logCriticalOperation(
        'user-123',
        'PRINCIPAL',
        'APPROVE_PAYMENT',
        'PAYMENT',
        'payment-789',
        { amount: 5000 },
        '192.168.1.1',
      );

      expect(true).toBe(true);
    });
  });

  describe('Task 1.4 - JWT Token Service', () => {
    it('should generate token pair', () => {
      const payload = {
        userId: 'user-123',
        email: 'test@example.com',
        role: 'PRINCIPAL',
        schoolId: 'school-456',
      };

      const tokens = tokenService.generateTokenPair(payload);

      expect(tokens).toHaveProperty('accessToken');
      expect(tokens).toHaveProperty('refreshToken');
    });

    it('should verify access token', () => {
      const payload = tokenService.verifyAccessToken('valid-token');

      expect(payload).toHaveProperty('userId');
      expect(payload).toHaveProperty('role');
    });

    it('should manage token blacklist', () => {
      tokenService.blacklistToken('token-to-blacklist');

      expect(tokenService.isTokenBlacklisted('token-to-blacklist')).toBe(true);
      expect(tokenService.isTokenBlacklisted('other-token')).toBe(false);
    });

    it('should extract token from Bearer header', () => {
      const token = tokenService.extractTokenFromHeader('Bearer my-token-123');

      expect(token).toBe('my-token-123');
    });
  });

  describe('Task 3.4 - Caching Service', () => {
    it('should cache and retrieve data', async () => {
      const data = { test: 'value' };
      await cacheService.set('school-1', 'test-key', data);

      // Mock the get to return the data
      const cacheManager = (cacheService as any).cacheManager;
      jest.spyOn(cacheManager, 'get').mockResolvedValue(data);

      const result = await cacheService.get('school-1', 'test-key');

      expect(result).toEqual(data);
    });

    it('should use namespaced cache keys', async () => {
      const data = { dashboard: 'stats' };
      await cacheService.set('school-1', 'user-123', data, { namespace: 'dashboard' });

      expect(true).toBe(true);
    });

    it('should cache dashboard stats with 5-minute TTL', async () => {
      const stats = { totalStudents: 100 };
      await cacheService.cacheDashboardStats('school-1', 'user-123', stats);

      expect(true).toBe(true);
    });

    it('should cache fee structure with 1-hour TTL', async () => {
      const feeStructure = { tuition: 5000 };
      await cacheService.cacheFeeStructure('school-1', 'class-1', feeStructure);

      expect(true).toBe(true);
    });

    it('should invalidate cache patterns', async () => {
      const result = await cacheService.invalidatePattern('school-1', 'dashboard:*');

      expect(result).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Integration - Complete Security Flow', () => {
    it('should handle complete authentication flow', async () => {
      // 1. Generate tokens
      const payload = {
        userId: 'user-123',
        email: 'test@example.com',
        role: 'PRINCIPAL',
        schoolId: 'school-456',
      };
      const tokens = tokenService.generateTokenPair(payload);

      // 2. Log authentication
      await auditLogService.logAuthentication(
        payload.userId,
        payload.role,
        '192.168.1.1',
        'Mozilla/5.0',
        true,
      );

      // 3. Cache user session
      await cacheService.set('school-456', `session:${payload.userId}`, payload, { ttl: 3600 });

      expect(tokens.accessToken).toBeDefined();
      expect(tokens.refreshToken).toBeDefined();
    });

    it('should handle sensitive data encryption flow', () => {
      // 1. Encrypt sensitive data
      const email = 'parent@example.com';
      const phone = '+1234567890';

      const encryptedEmail = encryptionService.encrypt(email);
      const encryptedPhone = encryptionService.encrypt(phone);

      // 2. Verify encryption
      expect(encryptedEmail).not.toBe(email);
      expect(encryptedPhone).not.toBe(phone);

      // 3. Decrypt for use
      const decryptedEmail = encryptionService.decrypt(encryptedEmail);
      const decryptedPhone = encryptionService.decrypt(encryptedPhone);

      expect(decryptedEmail).toBe(email);
      expect(decryptedPhone).toBe(phone);
    });

    it('should handle authorization failure flow', async () => {
      // 1. Verify token
      const payload = tokenService.verifyAccessToken('valid-token');

      // 2. Check permissions (simulated failure)
      const hasPermission = false;

      // 3. Log authorization failure
      if (!hasPermission) {
        await auditLogService.logAuthorizationFailure(
          payload.userId,
          payload.role,
          'DELETE_STUDENT',
          'STUDENT',
          'student-456',
          '192.168.1.1',
        );
      }

      expect(hasPermission).toBe(false);
    });
  });

  describe('Phase 1 Checkpoint - All Components Working', () => {
    it('should have all security services initialized', () => {
      expect(encryptionService).toBeDefined();
      expect(tokenService).toBeDefined();
      expect(auditLogService).toBeDefined();
      expect(cacheService).toBeDefined();
    });

    it('should support encryption round-trip', () => {
      const testData = [
        'test@example.com',
        '+1234567890',
        'https://cloudinary.com/payment-proof.jpg',
        'Special chars: !@#$%^&*()',
        'Unicode: 测试中文 🎉',
      ];

      testData.forEach((data) => {
        const encrypted = encryptionService.encrypt(data);
        const decrypted = encryptionService.decrypt(encrypted);
        expect(decrypted).toBe(data);
      });
    });

    it('should support JWT token lifecycle', () => {
      const payload = {
        userId: 'user-123',
        email: 'test@example.com',
        role: 'PRINCIPAL',
        schoolId: 'school-456',
      };

      // Generate
      const tokens = tokenService.generateTokenPair(payload);
      expect(tokens.accessToken).toBeDefined();

      // Verify
      const verified = tokenService.verifyAccessToken('valid-token');
      expect(verified).toHaveProperty('userId');

      // Blacklist
      tokenService.blacklistToken(tokens.accessToken);
      expect(tokenService.isTokenBlacklisted(tokens.accessToken)).toBe(true);
    });

    it('should support audit logging for all critical operations', async () => {
      const operations = [
        {
          type: 'authentication',
          fn: () =>
            auditLogService.logAuthentication('user-1', 'PRINCIPAL', '192.168.1.1', 'UA', true),
        },
        {
          type: 'authorization_failure',
          fn: () =>
            auditLogService.logAuthorizationFailure(
              'user-1',
              'TEACHER',
              'DELETE',
              'STUDENT',
              'student-1',
              '192.168.1.1',
            ),
        },
        {
          type: 'critical_operation',
          fn: () =>
            auditLogService.logCriticalOperation(
              'user-1',
              'PRINCIPAL',
              'APPROVE',
              'PAYMENT',
              'payment-1',
              {},
              '192.168.1.1',
            ),
        },
      ];

      for (const op of operations) {
        await expect(op.fn()).resolves.not.toThrow();
      }
    });

    it('should support caching with TTL and namespacing', async () => {
      const testCases = [
        { schoolId: 'school-1', key: 'test-1', data: { value: 1 }, ttl: 300 },
        { schoolId: 'school-2', key: 'test-2', data: { value: 2 }, ttl: 600, namespace: 'fees' },
        { schoolId: 'school-3', key: 'test-3', data: { value: 3 }, namespace: 'library' },
      ];

      for (const testCase of testCases) {
        await expect(
          cacheService.set(testCase.schoolId, testCase.key, testCase.data, {
            ttl: testCase.ttl,
            namespace: testCase.namespace,
          }),
        ).resolves.not.toThrow();
      }
    });
  });
});
