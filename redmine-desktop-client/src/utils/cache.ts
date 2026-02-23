/**
 * Simple in-memory cache with TTL (Time To Live)
 * Used for caching ticket data and other API responses
 */

interface CacheEntry<T> {
  value: T;
  timestamp: number;
  expiresAt: number;
}

export class DataCache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private ttl: number;

  /**
   * Create a new cache with specified TTL
   * @param ttlSeconds - Time to live in seconds (default: 300 = 5 minutes)
   */
  constructor(ttlSeconds: number = 300) {
    this.ttl = ttlSeconds * 1000; // Convert to milliseconds
  }

  /**
   * Set a value in the cache
   * @param key - Cache key
   * @param value - Value to cache
   */
  set(key: string, value: T): void {
    const now = Date.now();
    this.cache.set(key, {
      value,
      timestamp: now,
      expiresAt: now + this.ttl,
    });
  }

  /**
   * Get a value from the cache
   * Returns null if key doesn't exist or has expired
   * @param key - Cache key
   * @returns Cached value or null
   */
  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    const now = Date.now();
    if (now > entry.expiresAt) {
      // Entry has expired, remove it
      this.cache.delete(key);
      return null;
    }

    return entry.value;
  }

  /**
   * Check if a key exists and is not expired
   * @param key - Cache key
   * @returns True if key exists and is valid
   */
  has(key: string): boolean {
    return this.get(key) !== null;
  }

  /**
   * Invalidate (remove) a specific cache entry
   * @param key - Cache key to invalidate
   */
  invalidate(key: string): void {
    this.cache.delete(key);
  }

  /**
   * Invalidate all cache entries matching a pattern
   * @param pattern - RegExp pattern to match keys
   */
  invalidatePattern(pattern: RegExp): void {
    for (const key of this.cache.keys()) {
      if (pattern.test(key)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    keys: string[];
    oldestEntry: number | null;
    newestEntry: number | null;
  } {
    const entries = Array.from(this.cache.entries());
    const timestamps = entries.map(([, entry]) => entry.timestamp);

    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
      oldestEntry: timestamps.length > 0 ? Math.min(...timestamps) : null,
      newestEntry: timestamps.length > 0 ? Math.max(...timestamps) : null,
    };
  }

  /**
   * Clean up expired entries
   * This is called automatically on get(), but can be called manually for maintenance
   */
  cleanup(): number {
    const now = Date.now();
    let removed = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        removed++;
      }
    }

    return removed;
  }

  /**
   * Get or set a value using a factory function
   * If the key exists and is valid, return the cached value
   * Otherwise, call the factory function, cache the result, and return it
   * 
   * @param key - Cache key
   * @param factory - Function to generate the value if not cached
   * @returns Cached or newly generated value
   */
  async getOrSet(key: string, factory: () => Promise<T>): Promise<T> {
    const cached = this.get(key);
    if (cached !== null) {
      return cached;
    }

    const value = await factory();
    this.set(key, value);
    return value;
  }
}

/**
 * Create cache key for ticket list
 */
export function createTicketListCacheKey(
  serverId: string,
  filters?: { status?: string; priority?: string; project_id?: number }
): string {
  const filterStr = filters
    ? Object.entries(filters)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => `${key}:${value}`)
        .sort()
        .join(',')
    : '';
  return `tickets:${serverId}:${filterStr}`;
}

/**
 * Create cache key for ticket detail
 */
export function createTicketDetailCacheKey(serverId: string, ticketId: number): string {
  return `ticket:${serverId}:${ticketId}`;
}

/**
 * Create cache key for projects
 */
export function createProjectsCacheKey(serverId: string): string {
  return `projects:${serverId}`;
}

/**
 * Create cache key for users
 */
export function createUsersCacheKey(serverId: string): string {
  return `users:${serverId}`;
}
