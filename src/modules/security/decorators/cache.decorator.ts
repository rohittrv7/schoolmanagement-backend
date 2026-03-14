import { SetMetadata } from '@nestjs/common';

export const CACHE_KEY_METADATA = 'cache:key';
export const CACHE_TTL_METADATA = 'cache:ttl';

/**
 * Decorator to enable caching for a method
 * @param key Cache key or function to generate key from arguments
 * @param ttl Time to live in seconds
 * @example
 * @Cacheable('dashboard', 300)
 * async getDashboard() { ... }
 */
export const Cacheable = (key: string | ((args: any[]) => string), ttl?: number) => {
  return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {
    SetMetadata(CACHE_KEY_METADATA, key)(target, propertyKey, descriptor);
    if (ttl) {
      SetMetadata(CACHE_TTL_METADATA, ttl)(target, propertyKey, descriptor);
    }
    return descriptor;
  };
};

/**
 * Decorator to invalidate cache after method execution
 * @param patterns Cache key patterns to invalidate
 * @example
 * @CacheInvalidate(['dashboard:*', 'fees:*'])
 * async updateFee() { ... }
 */
export const CacheInvalidate = (patterns: string[]) => {
  return SetMetadata('cache:invalidate', patterns);
};
