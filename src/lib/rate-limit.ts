import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

class RateLimitService {
  private redis: Redis | null = null
  private publicRatelimit: Ratelimit | null = null
  private authRatelimit: Ratelimit | null = null
  private adminRatelimit: Ratelimit | null = null
  private fallbackMap: Map<string, { count: number; reset: number }> = new Map()

  constructor() {
    this.initialize()
  }

  private initialize() {
    try {
      if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
        this.redis = new Redis({
          url: process.env.UPSTASH_REDIS_REST_URL,
          token: process.env.UPSTASH_REDIS_REST_TOKEN,
        })

        this.publicRatelimit = new Ratelimit({
          redis: this.redis,
          limiter: Ratelimit.slidingWindow(100, '1 h'),
          analytics: true,
        })

        this.authRatelimit = new Ratelimit({
          redis: this.redis,
          limiter: Ratelimit.slidingWindow(200, '1 m'), // Aumentado de 10 para 200
          analytics: true,
        })

        this.adminRatelimit = new Ratelimit({
          redis: this.redis,
          limiter: Ratelimit.slidingWindow(500, '1 m'), // Aumentado de 50 para 500
          analytics: true,
        })
      }
    } catch (error) {
      console.warn('Failed to initialize Redis rate limiting:', error)
    }
  }

  async checkLimit(
    identifier: string,
    type: 'public' | 'auth' | 'admin' = 'public'
  ): Promise<{
    success: boolean
    limit: number
    reset: number
    remaining: number
  }> {
    // Use Redis se disponível
    if (this.redis && this.publicRatelimit && this.authRatelimit && this.adminRatelimit) {
      const ratelimit = type === 'auth' ? this.authRatelimit : 
                       type === 'admin' ? this.adminRatelimit : 
                       this.publicRatelimit

      return await ratelimit.limit(identifier)
    }

    // Fallback para desenvolvimento
    return this.checkFallbackLimit(identifier, type)
  }

  private checkFallbackLimit(
    identifier: string,
    type: 'public' | 'auth' | 'admin'
  ) {
    const now = Date.now()
    const key = `${identifier}:${type}`
    const current = this.fallbackMap.get(key)

    let limit: number
    let windowMs: number

    switch (type) {
      case 'auth':
        limit = 10
        windowMs = 60 * 1000 // 1 minuto
        break
      case 'admin':
        limit = 50
        windowMs = 60 * 1000 // 1 minuto
        break
      default:
        limit = 100
        windowMs = 60 * 60 * 1000 // 1 hora
    }

    if (!current || now > current.reset) {
      this.fallbackMap.set(key, {
        count: 1,
        reset: now + windowMs,
      })
      return { success: true, limit, reset: Math.floor((now + windowMs) / 1000), remaining: limit - 1 }
    }

    if (current.count >= limit) {
      return { success: false, limit, reset: Math.floor(current.reset / 1000), remaining: 0 }
    }

    current.count++
    return { success: true, limit, reset: Math.floor(current.reset / 1000), remaining: limit - current.count }
  }
}

export const rateLimitService = new RateLimitService()