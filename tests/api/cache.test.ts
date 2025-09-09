import { CacheService } from '@/lib/cache'

// Mock do Redis
const mockRedis = {
  get: jest.fn(),
  set: jest.fn(),
  setex: jest.fn(),
  del: jest.fn(),
  sadd: jest.fn(),
  expire: jest.fn(),
  disconnect: jest.fn(),
  on: jest.fn(),
  once: jest.fn(),
  ping: jest.fn(),
  status: 'ready'
}

jest.mock('ioredis', () => {
  return {
    __esModule: true,
    default: jest.fn(() => mockRedis)
  }
})

describe('Cache Service', () => {
  let cacheService: CacheService

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks()
    
    // Mock the Redis connection to be ready immediately
    mockRedis.status = 'ready'
    mockRedis.once.mockImplementation((event, callback) => {
      if (event === 'ready') {
        setTimeout(callback, 0)
      }
    })
    
    cacheService = new CacheService()
  })

  afterEach(() => {
    // No cleanup needed as we're using mocks
  })

  describe('Basic Operations', () => {
    it('should set and get a value', async () => {
      const key = 'test-key'
      const value = 'test-value'

      // Mock Redis responses
      mockRedis.setex.mockResolvedValue('OK')
      mockRedis.get.mockResolvedValue(JSON.stringify(value))

      await cacheService.set(key, value)
      const result = await cacheService.get(key)

      expect(mockRedis.setex).toHaveBeenCalledWith(key, 3600, JSON.stringify(value))
      expect(mockRedis.get).toHaveBeenCalledWith(key)
      expect(result).toBe(value)
    })

    it('should return null for non-existent key', async () => {
      mockRedis.get.mockResolvedValue(null)
      
      const result = await cacheService.get('non-existent-key')
      
      expect(mockRedis.get).toHaveBeenCalledWith('non-existent-key')
      expect(result).toBeNull()
    })

    it('should delete a key', async () => {
      const key = 'test-delete-key'

      mockRedis.del.mockResolvedValue(1)

      await cacheService.del(key)

      expect(mockRedis.del).toHaveBeenCalledWith(key)
    })

    it('should handle TTL with set operation', async () => {
      const key = 'test-ttl-key'
      const value = 'test-value'
      const ttl = 60 // 60 seconds

      mockRedis.setex.mockResolvedValue('OK')

      await cacheService.set(key, value, { ttl })
      
      expect(mockRedis.setex).toHaveBeenCalledWith(key, ttl, JSON.stringify(value))
    })
  })

  describe('Health Check', () => {
    it('should return healthy status when Redis is ready', async () => {
      // Mock Redis status as ready
      Object.defineProperty(mockRedis, 'status', {
        value: 'ready',
        writable: true
      })
      mockRedis.ping.mockResolvedValue('PONG')
      
      const health = await cacheService.healthCheck()
      
      expect(health.status).toBe('healthy')
      expect(health.details.redis).toBe('connected')
      expect(health.details.fallback).toBe(false)
    })

    it('should return degraded status when Redis is disconnected', async () => {
      // Mock Redis status as disconnected
      Object.defineProperty(mockRedis, 'status', {
        value: 'disconnected',
        writable: true
      })
      
      const health = await cacheService.healthCheck()
      
      expect(health.status).toBe('degraded')
      expect(health.details.redis).toBe('disconnected')
      expect(health.details.fallback).toBe(true)
    })
  })
})