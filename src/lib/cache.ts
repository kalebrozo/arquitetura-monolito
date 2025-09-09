import Redis from 'ioredis'

interface CacheOptions {
  ttl?: number // Time to live in seconds
  prefix?: string
  tags?: string[] // Tags for cache invalidation
}

interface CacheInvalidationOptions {
  patterns?: string[]
  tags?: string[]
  keys?: string[]
}

class CacheService {
  private redis: Redis | null = null
  private fallbackMap: Map<string, { value: any; expiry: number; tags?: string[] }> = new Map()
  private tagMap: Map<string, Set<string>> = new Map() // Tag to keys mapping

  constructor() {
    this.initialize()
  }

  private async initialize() {
    try {
      const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379'
      const redisPassword = process.env.REDIS_PASSWORD || 'redis123'
      
      this.redis = new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: redisPassword,
        retryDelayOnFailover: 100,
        maxRetriesPerRequest: 3,
        lazyConnect: false, // Conectar imediatamente
        keepAlive: 30000,
        family: 4,
        db: 0
      })
      
      this.redis.on('connect', () => {
        console.log('✅ Redis cache connected successfully')
      })
      
      this.redis.on('ready', () => {
        console.log('🚀 Redis is ready to accept commands')
      })
      
      this.redis.on('error', (error) => {
        console.warn('⚠️ Redis connection error:', error.message)
        console.log('📝 Falling back to in-memory cache')
      })
      
      this.redis.on('close', () => {
        console.log('🔌 Redis connection closed')
      })
      
      // Aguardar conexão
      await new Promise((resolve) => {
        if (this.redis!.status === 'ready') {
          resolve(true)
        } else {
          this.redis!.once('ready', () => resolve(true))
          // Timeout de 5 segundos
          setTimeout(() => resolve(false), 5000)
        }
      })
      
    } catch (error) {
      console.warn('❌ Failed to initialize Redis cache:', error)
      console.log('📝 Using in-memory fallback cache')
    }
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      if (this.redis && this.redis.status === 'ready') {
        const value = await this.redis.get(key)
        return value ? JSON.parse(value as string) : null
      }

      // Fallback para memória
      const item = this.fallbackMap.get(key)
      if (item && Date.now() < item.expiry) {
        return item.value
      }
      
      this.fallbackMap.delete(key)
      this.removeFromTagMap(key)
      return null
    } catch (error) {
      console.error('❌ Cache get error:', error)
      return null
    }
  }

  private removeFromTagMap(key: string): void {
    // Remove key from all tag mappings
    for (const [tag, keys] of this.tagMap.entries()) {
      keys.delete(key)
      if (keys.size === 0) {
        this.tagMap.delete(tag)
      }
    }
  }

  private addToTagMap(key: string, tags: string[]): void {
    tags.forEach(tag => {
      if (!this.tagMap.has(tag)) {
        this.tagMap.set(tag, new Set())
      }
      this.tagMap.get(tag)!.add(key)
    })
  }

  async set(key: string, value: any, options: CacheOptions = {}): Promise<boolean> {
    const { ttl = 3600, prefix = '', tags = [] } = options
    const fullKey = prefix ? `${prefix}:${key}` : key

    try {
      if (this.redis && this.redis.status === 'ready') {
        // Store the main value
        await this.redis.setex(fullKey, ttl, JSON.stringify(value))
        
        // Store tags mapping in Redis for distributed cache invalidation
        if (tags.length > 0) {
          const tagKey = `tags:${fullKey}`
          await this.redis.setex(tagKey, ttl, JSON.stringify(tags))
          
          // Add to tag-to-keys mapping
          for (const tag of tags) {
            await this.redis.sadd(`tag:${tag}`, fullKey)
            await this.redis.expire(`tag:${tag}`, ttl + 300) // Slightly longer TTL for tag mappings
          }
        }
        
        return true
      }

      // Fallback para memória
      this.fallbackMap.set(fullKey, {
        value,
        expiry: Date.now() + (ttl * 1000),
        tags
      })
      
      // Update tag mappings for in-memory cache
      if (tags.length > 0) {
        this.addToTagMap(fullKey, tags)
      }
      
      return true
    } catch (error) {
      console.error('❌ Cache set error:', error)
      return false
    }
  }

  async del(key: string, prefix: string = ''): Promise<boolean> {
    const fullKey = prefix ? `${prefix}:${key}` : key

    try {
      if (this.redis && this.redis.status === 'ready') {
        // Get tags before deletion for cleanup
        const tagKey = `tags:${fullKey}`
        const tagsData = await this.redis.get(tagKey)
        
        if (tagsData) {
          const tags = JSON.parse(tagsData)
          // Remove key from tag mappings
          for (const tag of tags) {
            await this.redis.srem(`tag:${tag}`, fullKey)
          }
          await this.redis.del(tagKey)
        }
        
        await this.redis.del(fullKey)
        return true
      }

      // Fallback para memória
      this.removeFromTagMap(fullKey)
      this.fallbackMap.delete(fullKey)
      return true
    } catch (error) {
      console.error('❌ Cache delete error:', error)
      return false
    }
  }

  async invalidatePattern(pattern: string): Promise<number> {
    try {
      if (this.redis && this.redis.status === 'ready') {
        const keys = await this.redis.keys(pattern)
        if (keys.length > 0) {
          // Clean up tag mappings for each key
          for (const key of keys) {
            const tagKey = `tags:${key}`
            const tagsData = await this.redis.get(tagKey)
            if (tagsData) {
              const tags = JSON.parse(tagsData)
              for (const tag of tags) {
                await this.redis.srem(`tag:${tag}`, key)
              }
              await this.redis.del(tagKey)
            }
          }
          
          await this.redis.del(...keys)
        }
        return keys.length
      }

      // Fallback para memória
      let count = 0
      const regex = new RegExp(pattern.replace(/\*/g, '.*'))
      
      for (const key of this.fallbackMap.keys()) {
        if (regex.test(key)) {
          this.removeFromTagMap(key)
          this.fallbackMap.delete(key)
          count++
        }
      }
      
      return count
    } catch (error) {
      console.error('❌ Cache pattern invalidation error:', error)
      return 0
    }
  }

  async invalidateByTags(tags: string[]): Promise<number> {
    try {
      let totalInvalidated = 0
      
      if (this.redis && this.redis.status === 'ready') {
        for (const tag of tags) {
          const keys = await this.redis.smembers(`tag:${tag}`)
          if (keys.length > 0) {
            // Remove keys and their tag mappings
            for (const key of keys) {
              const tagKey = `tags:${key}`
              const tagsData = await this.redis.get(tagKey)
              if (tagsData) {
                const keyTags = JSON.parse(tagsData)
                for (const keyTag of keyTags) {
                  await this.redis.srem(`tag:${keyTag}`, key)
                }
                await this.redis.del(tagKey)
              }
              await this.redis.del(key)
            }
            
            // Clean up the tag set
            await this.redis.del(`tag:${tag}`)
            totalInvalidated += keys.length
          }
        }
      } else {
        // Fallback para memória
        for (const tag of tags) {
          const keysToDelete = this.tagMap.get(tag)
          if (keysToDelete) {
            for (const key of keysToDelete) {
              this.fallbackMap.delete(key)
              this.removeFromTagMap(key)
              totalInvalidated++
            }
          }
        }
      }
      
      return totalInvalidated
    } catch (error) {
      console.error('❌ Cache tag invalidation error:', error)
      return 0
    }
  }

  async invalidate(options: CacheInvalidationOptions): Promise<number> {
    let totalInvalidated = 0
    
    try {
      // Invalidate by specific keys
      if (options.keys && options.keys.length > 0) {
        for (const key of options.keys) {
          const success = await this.del(key)
          if (success) totalInvalidated++
        }
      }
      
      // Invalidate by patterns
      if (options.patterns && options.patterns.length > 0) {
        for (const pattern of options.patterns) {
          const count = await this.invalidatePattern(pattern)
          totalInvalidated += count
        }
      }
      
      // Invalidate by tags
      if (options.tags && options.tags.length > 0) {
        const count = await this.invalidateByTags(options.tags)
        totalInvalidated += count
      }
      
      return totalInvalidated
    } catch (error) {
      console.error('❌ Cache invalidation error:', error)
      return totalInvalidated
    }
  }

  async exists(key: string, prefix: string = ''): Promise<boolean> {
    const fullKey = prefix ? `${prefix}:${key}` : key

    try {
      if (this.redis && this.redis.status === 'ready') {
        const exists = await this.redis.exists(fullKey)
        return exists === 1
      }

      // Fallback para memória
      const item = this.fallbackMap.get(fullKey)
      return !!(item && Date.now() < item.expiry)
    } catch (error) {
      console.error('❌ Cache exists error:', error)
      return false
    }
  }

  async clear(): Promise<boolean> {
    try {
      if (this.redis && this.redis.status === 'ready') {
        await this.redis.flushdb()
        return true
      }

      // Fallback para memória
      this.fallbackMap.clear()
      this.tagMap.clear()
      return true
    } catch (error) {
      console.error('❌ Cache clear error:', error)
      return false
    }
  }

  async getStats(): Promise<{ keys: number; memory?: string; tags?: number }> {
    try {
      if (this.redis && this.redis.status === 'ready') {
        const info = await this.redis.info('memory')
        const dbsize = await this.redis.dbsize()
        
        const memoryMatch = info.match(/used_memory_human:([^\r\n]+)/)
        const memory = memoryMatch ? memoryMatch[1] : 'unknown'
        
        return { keys: dbsize, memory }
      }

      // Fallback para memória
      return { 
        keys: this.fallbackMap.size,
        tags: this.tagMap.size
      }
    } catch (error) {
      console.error('❌ Cache stats error:', error)
      return { keys: 0 }
    }
  }

  // CRUD Operations with automatic cache invalidation
  async cacheWithInvalidation<T>(
    key: string,
    fetchFn: () => Promise<T>,
    options: CacheOptions & { invalidationTags?: string[] } = {}
  ): Promise<T> {
    const { invalidationTags = [], ...cacheOptions } = options
    
    // Try to get from cache first
    const cached = await this.get<T>(key)
    if (cached !== null) {
      return cached
    }
    
    // Fetch fresh data
    const data = await fetchFn()
    
    // Cache with tags for invalidation
    await this.set(key, data, {
      ...cacheOptions,
      tags: invalidationTags
    })
    
    return data
  }

  // Invalidate cache after CRUD operations
  async invalidateAfterCreate(entityType: string, entityId?: string): Promise<void> {
    const tags = [entityType, 'list', 'count']
    if (entityId) {
      tags.push(`${entityType}:${entityId}`)
    }
    
    await this.invalidateByTags(tags)
    console.log(`🔄 Cache invalidated after CREATE: ${entityType}${entityId ? `:${entityId}` : ''}`)
  }

  async invalidateAfterUpdate(entityType: string, entityId: string): Promise<void> {
    const tags = [
      entityType,
      `${entityType}:${entityId}`,
      'list',
      'count'
    ]
    
    await this.invalidateByTags(tags)
    console.log(`🔄 Cache invalidated after UPDATE: ${entityType}:${entityId}`)
  }

  async invalidateAfterDelete(entityType: string, entityId: string): Promise<void> {
    const tags = [
      entityType,
      `${entityType}:${entityId}`,
      'list',
      'count'
    ]
    
    await this.invalidateByTags(tags)
    console.log(`🔄 Cache invalidated after DELETE: ${entityType}:${entityId}`)
  }

  // Health check
  async healthCheck(): Promise<{ status: 'healthy' | 'degraded' | 'unhealthy'; details: any }> {
    try {
      if (this.redis && this.redis.status === 'ready') {
        const start = Date.now()
        await this.redis.ping()
        const latency = Date.now() - start
        
        return {
          status: latency < 100 ? 'healthy' : 'degraded',
          details: {
            redis: 'connected',
            latency: `${latency}ms`,
            fallback: false
          }
        }
      }
      
      return {
        status: 'degraded',
        details: {
          redis: 'disconnected',
          fallback: true,
          memoryKeys: this.fallbackMap.size
        }
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        details: {
          error: error.message,
          fallback: true
        }
      }
    }
  }

  // Métodos específicos para cache de usuários
  async getUsers() {
    return this.get('users:all')
  }

  async setUsers(users: any[]) {
    return this.set('users:all', users, { prefix: 'users', ttl: 300 }) // 5 minutos
  }

  async invalidateUsers() {
    return this.invalidatePattern('users:*')
  }

  // Métodos para cache de estatísticas
  async getStatsData() {
    return this.get('stats:general')
  }

  async setStatsData(stats: any) {
    return this.set('stats:general', stats, { prefix: 'stats', ttl: 60 }) // 1 minuto
  }

  async invalidateStatsData() {
    return this.invalidatePattern('stats:*')
  }
}

// Instância singleton do cache
const cache = new CacheService()

// Helper functions for common cache patterns
export const withCache = async <T>(
  key: string,
  fetchFn: () => Promise<T>,
  options: CacheOptions = {}
): Promise<T> => {
  return cache.cacheWithInvalidation(key, fetchFn, options)
}

// CRUD cache helpers
export const cacheHelpers = {
  afterCreate: (entityType: string, entityId?: string) => 
    cache.invalidateAfterCreate(entityType, entityId),
  
  afterUpdate: (entityType: string, entityId: string) => 
    cache.invalidateAfterUpdate(entityType, entityId),
  
  afterDelete: (entityType: string, entityId: string) => 
    cache.invalidateAfterDelete(entityType, entityId),
  
  invalidateEntity: (entityType: string, entityId?: string) => {
    const tags = [entityType]
    if (entityId) tags.push(`${entityType}:${entityId}`)
    return cache.invalidateByTags(tags)
  }
}

// Cache decorators for common patterns
export const cacheDecorators = {
  // Cache a function result with automatic invalidation
  cached: <T extends (...args: any[]) => Promise<any>>(
    fn: T,
    keyGenerator: (...args: Parameters<T>) => string,
    options: CacheOptions = {}
  ) => {
    return async (...args: Parameters<T>): Promise<Awaited<ReturnType<T>>> => {
      const key = keyGenerator(...args)
      return cache.cacheWithInvalidation(key, () => fn(...args), options)
    }
  }
}

export default cache
export { CacheService }
export const cacheService = cache
export type { CacheOptions, CacheInvalidationOptions }