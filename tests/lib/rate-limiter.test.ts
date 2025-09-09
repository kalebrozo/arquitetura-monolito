import { RateLimiter, RATE_LIMIT_CONFIG } from '@/lib/rate-limit'
// import { redis } from '@/lib/redis' - removido, usando cache.ts
import { NextRequest } from 'next/server'

// Mock do Redis removido - usando cache.ts real
// jest.mock('@/lib/redis', () => ({
//   redis: {
//     get: jest.fn(),
//     set: jest.fn(),
//     incr: jest.fn(),
//     expire: jest.fn(),
//     del: jest.fn(),
//     exists: jest.fn(),
//     ttl: jest.fn()
//   }
// }))

// Mock do NextRequest
const createMockRequest = (ip: string = '192.168.1.1', userAgent: string = 'test-agent'): NextRequest => {
  const url = 'http://localhost:3000/api/test'
  const request = new NextRequest(url, {
    method: 'GET',
    headers: {
      'x-forwarded-for': ip,
      'user-agent': userAgent
    }
  })
  return request
}

describe('RateLimiter', () => {
  let rateLimiter: RateLimiter
  let mockRedis: any

  beforeEach(() => {
    rateLimiter = new RateLimiter()
    mockRedis = redis as any
    jest.clearAllMocks()
  })

  describe('IP Rate Limiting', () => {
    it('should allow requests within limit', async () => {
      const request = createMockRequest('192.168.1.1')
      
      mockRedis.get.mockResolvedValue('5') // Current count
      mockRedis.incr.mockResolvedValue(6)
      mockRedis.expire.mockResolvedValue(1)
      
      const result = await rateLimiter.checkRateLimit(request, 'ip')
      
      expect(result.allowed).toBe(true)
      expect(result.remaining).toBe(RATE_LIMIT_CONFIG.IP.limit - 6)
      expect(mockRedis.incr).toHaveBeenCalledWith('rate_limit:ip:192.168.1.1')
    })

    it('should block requests exceeding limit', async () => {
      const request = createMockRequest('192.168.1.1')
      
      mockRedis.get.mockResolvedValue(RATE_LIMIT_CONFIG.IP.limit.toString())
      mockRedis.incr.mockResolvedValue(RATE_LIMIT_CONFIG.IP.limit + 1)
      mockRedis.ttl.mockResolvedValue(300) // 5 minutes remaining
      
      const result = await rateLimiter.checkRateLimit(request, 'ip')
      
      expect(result.allowed).toBe(false)
      expect(result.remaining).toBe(0)
      expect(result.resetTime).toBeDefined()
    })

    it('should handle first request correctly', async () => {
      const request = createMockRequest('192.168.1.2')
      
      mockRedis.get.mockResolvedValue(null) // First request
      mockRedis.incr.mockResolvedValue(1)
      mockRedis.expire.mockResolvedValue(1)
      
      const result = await rateLimiter.checkRateLimit(request, 'ip')
      
      expect(result.allowed).toBe(true)
      expect(result.remaining).toBe(RATE_LIMIT_CONFIG.IP.limit - 1)
      expect(mockRedis.expire).toHaveBeenCalledWith(
        'rate_limit:ip:192.168.1.2',
        RATE_LIMIT_CONFIG.IP.window
      )
    })
  })

  describe('User Rate Limiting', () => {
    it('should allow requests within user limit', async () => {
      const request = createMockRequest()
      const userId = 'user123'
      
      mockRedis.get.mockResolvedValue('10') // Current count
      mockRedis.incr.mockResolvedValue(11)
      mockRedis.expire.mockResolvedValue(1)
      
      const result = await rateLimiter.checkRateLimit(request, 'user', userId)
      
      expect(result.allowed).toBe(true)
      expect(result.remaining).toBe(RATE_LIMIT_CONFIG.USER.limit - 11)
      expect(mockRedis.incr).toHaveBeenCalledWith('rate_limit:user:user123')
    })

    it('should block requests exceeding user limit', async () => {
      const request = createMockRequest()
      const userId = 'user123'
      
      mockRedis.get.mockResolvedValue(RATE_LIMIT_CONFIG.USER.limit.toString())
      mockRedis.incr.mockResolvedValue(RATE_LIMIT_CONFIG.USER.limit + 1)
      mockRedis.ttl.mockResolvedValue(600) // 10 minutes remaining
      
      const result = await rateLimiter.checkRateLimit(request, 'user', userId)
      
      expect(result.allowed).toBe(false)
      expect(result.remaining).toBe(0)
    })

    it('should require userId for user rate limiting', async () => {
      const request = createMockRequest()
      
      await expect(
        rateLimiter.checkRateLimit(request, 'user')
      ).rejects.toThrow('UserId é obrigatório para rate limiting de usuário')
    })
  })

  describe('API Rate Limiting', () => {
    it('should allow requests within API limit', async () => {
      const request = createMockRequest()
      
      mockRedis.get.mockResolvedValue('50') // Current count
      mockRedis.incr.mockResolvedValue(51)
      mockRedis.expire.mockResolvedValue(1)
      
      const result = await rateLimiter.checkRateLimit(request, 'api')
      
      expect(result.allowed).toBe(true)
      expect(result.remaining).toBe(RATE_LIMIT_CONFIG.API.limit - 51)
      expect(mockRedis.incr).toHaveBeenCalledWith('rate_limit:api:192.168.1.1')
    })

    it('should block requests exceeding API limit', async () => {
      const request = createMockRequest()
      
      mockRedis.get.mockResolvedValue(RATE_LIMIT_CONFIG.API.limit.toString())
      mockRedis.incr.mockResolvedValue(RATE_LIMIT_CONFIG.API.limit + 1)
      mockRedis.ttl.mockResolvedValue(3600) // 1 hour remaining
      
      const result = await rateLimiter.checkRateLimit(request, 'api')
      
      expect(result.allowed).toBe(false)
      expect(result.remaining).toBe(0)
    })
  })

  describe('Burst Protection', () => {
    it('should detect and block burst requests', async () => {
      const request = createMockRequest('192.168.1.3')
      
      // Simulate burst detection
      mockRedis.get.mockResolvedValueOnce('0') // Current count
      mockRedis.incr.mockResolvedValueOnce(1)
      mockRedis.get.mockResolvedValueOnce('1') // Burst window count
      mockRedis.incr.mockResolvedValueOnce(15) // Exceeds burst limit
      
      const result = await rateLimiter.checkBurstProtection(request)
      
      expect(result.blocked).toBe(true)
      expect(result.reason).toBe('burst_detected')
    })

    it('should allow normal request patterns', async () => {
      const request = createMockRequest('192.168.1.4')
      
      mockRedis.get.mockResolvedValue('5') // Normal count
      mockRedis.incr.mockResolvedValue(6)
      
      const result = await rateLimiter.checkBurstProtection(request)
      
      expect(result.blocked).toBe(false)
    })
  })

  describe('Whitelist/Blacklist', () => {
    it('should allow whitelisted IPs', async () => {
      const request = createMockRequest('127.0.0.1') // Localhost
      
      const result = await rateLimiter.checkRateLimit(request, 'ip')
      
      expect(result.allowed).toBe(true)
      expect(result.whitelisted).toBe(true)
      expect(mockRedis.incr).not.toHaveBeenCalled()
    })

    it('should block blacklisted IPs', async () => {
      const request = createMockRequest('10.0.0.1')
      
      // Mock blacklist check
      mockRedis.exists.mockResolvedValue(1) // IP is blacklisted
      
      const result = await rateLimiter.checkBlacklist(request)
      
      expect(result.blocked).toBe(true)
      expect(result.reason).toBe('blacklisted')
    })
  })

  describe('Rate Limit Headers', () => {
    it('should generate correct rate limit headers', () => {
      const rateLimitInfo = {
        allowed: true,
        remaining: 95,
        resetTime: new Date(Date.now() + 300000), // 5 minutes from now
        limit: 100
      }
      
      const headers = rateLimiter.getRateLimitHeaders(rateLimitInfo)
      
      expect(headers['X-RateLimit-Limit']).toBe('100')
      expect(headers['X-RateLimit-Remaining']).toBe('95')
      expect(headers['X-RateLimit-Reset']).toBeDefined()
    })

    it('should include retry-after header when blocked', () => {
      const rateLimitInfo = {
        allowed: false,
        remaining: 0,
        resetTime: new Date(Date.now() + 300000),
        limit: 100
      }
      
      const headers = rateLimiter.getRateLimitHeaders(rateLimitInfo)
      
      expect(headers['Retry-After']).toBeDefined()
      expect(parseInt(headers['Retry-After'])).toBeGreaterThan(0)
    })
  })

  describe('IP Extraction', () => {
    it('should extract IP from x-forwarded-for header', () => {
      const request = createMockRequest('203.0.113.1')
      
      const ip = rateLimiter.getClientIP(request)
      
      expect(ip).toBe('203.0.113.1')
    })

    it('should extract IP from x-real-ip header', () => {
      const url = 'http://localhost:3000/api/test'
      const request = new NextRequest(url, {
        method: 'GET',
        headers: {
          'x-real-ip': '203.0.113.2'
        }
      })
      
      const ip = rateLimiter.getClientIP(request)
      
      expect(ip).toBe('203.0.113.2')
    })

    it('should handle multiple IPs in x-forwarded-for', () => {
      const url = 'http://localhost:3000/api/test'
      const request = new NextRequest(url, {
        method: 'GET',
        headers: {
          'x-forwarded-for': '203.0.113.1, 198.51.100.1, 192.168.1.1'
        }
      })
      
      const ip = rateLimiter.getClientIP(request)
      
      expect(ip).toBe('203.0.113.1') // Should return first IP
    })
  })

  describe('Cleanup', () => {
    it('should clean up expired rate limit entries', async () => {
      mockRedis.del.mockResolvedValue(1)
      
      await rateLimiter.cleanup()
      
      expect(mockRedis.del).toHaveBeenCalled()
    })
  })

  describe('Error Handling', () => {
    it('should handle Redis connection errors gracefully', async () => {
      const request = createMockRequest()
      
      mockRedis.get.mockRejectedValue(new Error('Redis connection failed'))
      
      // Should fallback to allowing request when Redis fails
      const result = await rateLimiter.checkRateLimit(request, 'ip')
      
      expect(result.allowed).toBe(true)
      expect(result.fallback).toBe(true)
    })

    it('should log errors appropriately', async () => {
      const request = createMockRequest()
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      
      mockRedis.incr.mockRejectedValue(new Error('Redis error'))
      
      await rateLimiter.checkRateLimit(request, 'ip')
      
      expect(consoleSpy).toHaveBeenCalledWith(
        'Rate limiter error:',
        expect.any(Error)
      )
      
      consoleSpy.mockRestore()
    })
  })

  describe('Configuration', () => {
    it('should have correct default configuration', () => {
      expect(RATE_LIMIT_CONFIG.IP.limit).toBe(100)
      expect(RATE_LIMIT_CONFIG.IP.window).toBe(900) // 15 minutes
      expect(RATE_LIMIT_CONFIG.USER.limit).toBe(1000)
      expect(RATE_LIMIT_CONFIG.USER.window).toBe(3600) // 1 hour
      expect(RATE_LIMIT_CONFIG.API.limit).toBe(5000)
      expect(RATE_LIMIT_CONFIG.API.window).toBe(3600) // 1 hour
    })
  })

  describe('Advanced Features', () => {
    it('should implement sliding window rate limiting', async () => {
      const request = createMockRequest()
      
      // Mock sliding window implementation
      mockRedis.get.mockResolvedValue('50')
      mockRedis.incr.mockResolvedValue(51)
      
      const result = await rateLimiter.checkSlidingWindow(request, 'ip')
      
      expect(result.allowed).toBe(true)
      expect(result.algorithm).toBe('sliding_window')
    })

    it('should support custom rate limit rules', async () => {
      const request = createMockRequest()
      const customRule = {
        limit: 50,
        window: 300,
        key: 'custom_endpoint'
      }
      
      mockRedis.get.mockResolvedValue('10')
      mockRedis.incr.mockResolvedValue(11)
      
      const result = await rateLimiter.checkCustomRule(request, customRule)
      
      expect(result.allowed).toBe(true)
      expect(result.remaining).toBe(39)
    })
  })
})