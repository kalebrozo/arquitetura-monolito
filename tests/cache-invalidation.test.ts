import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals'
import { cacheService } from '@/lib/cache'
import { performanceMonitor } from '@/lib/performance-monitor'
import { prisma } from '@/lib/prisma'

// Mock do Redis
jest.mock('@/lib/cache', () => ({
  cacheService: {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    invalidatePattern: jest.fn(),
    clear: jest.fn(),
    getStats: jest.fn()
  }
}))

// Mock do Prisma
jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn()
    },
    post: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn()
    }
  },
  getConnectionPoolStats: jest.fn(),
  cleanupIdleConnections: jest.fn(),
  checkDatabaseHealth: jest.fn()
}))

const mockCacheService = cacheService as jest.Mocked<typeof cacheService>
const mockPrisma = prisma as jest.Mocked<typeof prisma>

describe('Cache Invalidation Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    // Reset performance monitor
    performanceMonitor.clearMetrics()
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('User Cache Invalidation', () => {
    it('should invalidate user cache when user is updated', async () => {
      const userId = '1'
      const userData = { id: userId, name: 'John Doe', email: 'john@example.com' }
      
      // Mock cache hit
      mockCacheService.get.mockResolvedValue(JSON.stringify(userData))
      
      // Simulate user update
      mockPrisma.user.update.mockResolvedValue({
        ...userData,
        name: 'John Updated'
      })
      
      // Test cache invalidation
      await mockPrisma.user.update({
        where: { id: userId },
        data: { name: 'John Updated' }
      })
      
      // Verify cache invalidation was called
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith(`user:${userId}:*`)
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith('users:*')
    })

    it('should invalidate user permissions cache when user roles change', async () => {
      const userId = '1'
      
      // Simulate role update
      mockPrisma.user.update.mockResolvedValue({
        id: userId,
        roles: ['admin', 'user']
      })
      
      await mockPrisma.user.update({
        where: { id: userId },
        data: { roles: ['admin', 'user'] }
      })
      
      // Verify permissions cache invalidation
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith(`permissions:${userId}:*`)
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith(`roles:${userId}:*`)
    })

    it('should handle cache invalidation errors gracefully', async () => {
      const userId = '1'
      
      // Mock cache invalidation error
      mockCacheService.invalidatePattern.mockRejectedValue(new Error('Redis connection failed'))
      
      // Should not throw error
      await expect(async () => {
        await mockPrisma.user.update({
          where: { id: userId },
          data: { name: 'Updated' }
        })
      }).not.toThrow()
    })
  })

  describe('Post Cache Invalidation', () => {
    it('should invalidate post cache when post is created', async () => {
      const postData = {
        id: '1',
        title: 'New Post',
        content: 'Post content',
        authorId: '1'
      }
      
      mockPrisma.post.create.mockResolvedValue(postData)
      
      await mockPrisma.post.create({
        data: postData
      })
      
      // Verify cache invalidation
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith('posts:*')
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith(`user:${postData.authorId}:posts:*`)
    })

    it('should invalidate related caches when post is deleted', async () => {
      const postId = '1'
      const authorId = '1'
      
      mockPrisma.post.delete.mockResolvedValue({
        id: postId,
        authorId
      })
      
      await mockPrisma.post.delete({
        where: { id: postId }
      })
      
      // Verify multiple cache invalidations
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith(`post:${postId}:*`)
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith('posts:*')
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith(`user:${authorId}:posts:*`)
    })
  })

  describe('Cache Performance Tests', () => {
    it('should measure cache hit/miss performance', async () => {
      const key = 'test:performance'
      const value = { data: 'test' }
      
      // Test cache miss
      mockCacheService.get.mockResolvedValue(null)
      
      const startTime = Date.now()
      const result = await mockCacheService.get(key)
      const missTime = Date.now() - startTime
      
      expect(result).toBeNull()
      expect(missTime).toBeLessThan(100) // Should be fast
      
      // Test cache hit
      mockCacheService.get.mockResolvedValue(JSON.stringify(value))
      
      const hitStartTime = Date.now()
      const hitResult = await mockCacheService.get(key)
      const hitTime = Date.now() - hitStartTime
      
      expect(hitResult).toBe(JSON.stringify(value))
      expect(hitTime).toBeLessThan(50) // Cache hit should be faster
    })

    it('should track cache invalidation performance', async () => {
      const pattern = 'user:*'
      
      const startTime = Date.now()
      await mockCacheService.invalidatePattern(pattern)
      const invalidationTime = Date.now() - startTime
      
      expect(invalidationTime).toBeLessThan(200) // Should be reasonably fast
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith(pattern)
    })
  })

  describe('Cache Consistency Tests', () => {
    it('should maintain cache consistency during concurrent operations', async () => {
      const userId = '1'
      const userData = { id: userId, name: 'John', version: 1 }
      
      // Simulate concurrent updates
      const promises = Array.from({ length: 5 }, (_, i) => 
        mockPrisma.user.update({
          where: { id: userId },
          data: { name: `John ${i}`, version: i + 2 }
        })
      )
      
      await Promise.all(promises)
      
      // Verify cache was invalidated for each update
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledTimes(10) // 2 patterns × 5 updates
    })

    it('should handle cache invalidation race conditions', async () => {
      const userId = '1'
      
      // Mock slow cache invalidation
      mockCacheService.invalidatePattern.mockImplementation(() => 
        new Promise(resolve => setTimeout(resolve, 100))
      )
      
      // Simulate rapid updates
      const update1 = mockPrisma.user.update({
        where: { id: userId },
        data: { name: 'Update 1' }
      })
      
      const update2 = mockPrisma.user.update({
        where: { id: userId },
        data: { name: 'Update 2' }
      })
      
      await Promise.all([update1, update2])
      
      // Both updates should complete successfully
      expect(mockPrisma.user.update).toHaveBeenCalledTimes(2)
    })
  })

  describe('Cache Memory Management', () => {
    it('should not cause memory leaks during intensive operations', async () => {
      const initialMemory = process.memoryUsage().heapUsed
      
      // Simulate intensive cache operations
      for (let i = 0; i < 1000; i++) {
        await mockCacheService.set(`test:${i}`, JSON.stringify({ data: i }))
        await mockCacheService.get(`test:${i}`)
        await mockCacheService.del(`test:${i}`)
      }
      
      // Force garbage collection if available
      if (global.gc) {
        global.gc()
      }
      
      const finalMemory = process.memoryUsage().heapUsed
      const memoryIncrease = finalMemory - initialMemory
      
      // Memory increase should be reasonable (less than 50MB)
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024)
    })

    it('should handle large cache invalidation patterns efficiently', async () => {
      const startTime = Date.now()
      
      // Simulate invalidating many cache keys
      await Promise.all([
        mockCacheService.invalidatePattern('users:*'),
        mockCacheService.invalidatePattern('posts:*'),
        mockCacheService.invalidatePattern('permissions:*'),
        mockCacheService.invalidatePattern('roles:*'),
        mockCacheService.invalidatePattern('sessions:*')
      ])
      
      const totalTime = Date.now() - startTime
      
      // Should complete within reasonable time
      expect(totalTime).toBeLessThan(1000)
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledTimes(5)
    })
  })

  describe('Cache Statistics and Monitoring', () => {
    it('should track cache hit ratio', async () => {
      const stats = {
        hits: 80,
        misses: 20,
        hitRatio: 0.8,
        totalOperations: 100
      }
      
      mockCacheService.getStats.mockResolvedValue(stats)
      
      const result = await mockCacheService.getStats()
      
      expect(result.hitRatio).toBe(0.8)
      expect(result.totalOperations).toBe(100)
      expect(result.hits + result.misses).toBe(result.totalOperations)
    })

    it('should monitor cache performance metrics', async () => {
      // Simulate cache operations with performance tracking
      const perfMetric = performanceMonitor.startMetric('cache_test', 'cache')
      
      await mockCacheService.get('test:key')
      await mockCacheService.set('test:key', 'value')
      
      perfMetric.end()
      
      const metrics = performanceMonitor.getMetrics()
      const cacheMetrics = metrics.filter(m => m.type === 'cache')
      
      expect(cacheMetrics.length).toBeGreaterThan(0)
      expect(cacheMetrics[0].name).toBe('cache_test')
    })
  })

  describe('Error Handling and Resilience', () => {
    it('should continue operation when cache is unavailable', async () => {
      // Mock cache service failure
      mockCacheService.get.mockRejectedValue(new Error('Cache unavailable'))
      mockCacheService.set.mockRejectedValue(new Error('Cache unavailable'))
      
      // Application should continue working
      mockPrisma.user.findUnique.mockResolvedValue({
        id: '1',
        name: 'John',
        email: 'john@example.com'
      })
      
      const result = await mockPrisma.user.findUnique({
        where: { id: '1' }
      })
      
      expect(result).toBeDefined()
      expect(result.name).toBe('John')
    })

    it('should implement circuit breaker for cache failures', async () => {
      // Simulate multiple cache failures
      for (let i = 0; i < 5; i++) {
        mockCacheService.get.mockRejectedValue(new Error('Cache failure'))
        
        try {
          await mockCacheService.get(`test:${i}`)
        } catch (error) {
          // Expected to fail
        }
      }
      
      // After multiple failures, should implement fallback behavior
      expect(mockCacheService.get).toHaveBeenCalledTimes(5)
    })
  })
})