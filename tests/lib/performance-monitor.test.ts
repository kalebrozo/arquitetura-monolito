import { NextRequest, NextResponse } from 'next/server'
import { 
  performanceMonitor, 
  createPerformanceMiddleware, 
  measurePerformance, 
  Performance 
} from '../../src/lib/performance-monitor'
import cache from '../../src/lib/cache'

// Mock do cache
jest.mock('../../src/lib/cache', () => ({
  set: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
  clear: jest.fn()
}))

// Mock do console.error para evitar logs durante os testes
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

describe('Performance Monitor', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    // Limpar métricas internas
    ;(performanceMonitor as any).metrics = []
  })

  afterAll(() => {
    mockConsoleError.mockRestore()
  })

  describe('PerformanceMonitor Class', () => {
    describe('recordMetric', () => {
      it('should record a performance metric', async () => {
        const metric = {
          timestamp: Date.now(),
          method: 'GET',
          path: '/api/test',
          statusCode: 200,
          responseTime: 150,
          userAgent: 'test-agent',
          ip: '127.0.0.1'
        }

        await performanceMonitor.recordMetric(metric)

        const metrics = (performanceMonitor as any).metrics
        expect(metrics).toHaveLength(1)
        expect(metrics[0]).toEqual(metric)
      })

      it('should save metric to cache', async () => {
        const metric = {
          timestamp: Date.now(),
          method: 'POST',
          path: '/api/users',
          statusCode: 201,
          responseTime: 200
        }

        await performanceMonitor.recordMetric(metric)

        expect(cache.set).toHaveBeenCalledWith(
          expect.stringMatching(/^perf:metrics:/),
          JSON.stringify(metric),
          { ttl: 3600 }
        )
      })

      it('should handle cache errors gracefully', async () => {
        ;(cache.set as jest.Mock).mockRejectedValue(new Error('Cache error'))

        const metric = {
          timestamp: Date.now(),
          method: 'GET',
          path: '/api/test',
          statusCode: 200,
          responseTime: 100
        }

        await expect(performanceMonitor.recordMetric(metric)).resolves.not.toThrow()
      })

      it('should limit metrics array size', async () => {
        const maxMetrics = (performanceMonitor as any).maxMetrics
        
        // Adicionar mais métricas que o limite
        for (let i = 0; i < maxMetrics + 100; i++) {
          await performanceMonitor.recordMetric({
            timestamp: Date.now(),
            method: 'GET',
            path: `/api/test${i}`,
            statusCode: 200,
            responseTime: 100
          })
        }

        const metrics = (performanceMonitor as any).metrics
        expect(metrics.length).toBeLessThanOrEqual(maxMetrics)
      })
    })

    describe('getStats', () => {
      beforeEach(async () => {
        // Adicionar métricas de teste
        const baseTime = Date.now()
        const testMetrics = [
          {
            timestamp: baseTime - 30 * 60 * 1000, // 30 min atrás
            method: 'GET',
            path: '/api/users',
            statusCode: 200,
            responseTime: 100
          },
          {
            timestamp: baseTime - 20 * 60 * 1000, // 20 min atrás
            method: 'POST',
            path: '/api/users',
            statusCode: 201,
            responseTime: 200
          },
          {
            timestamp: baseTime - 10 * 60 * 1000, // 10 min atrás
            method: 'GET',
            path: '/api/posts',
            statusCode: 500,
            responseTime: 300
          },
          {
            timestamp: baseTime - 5 * 60 * 1000, // 5 min atrás
            method: 'GET',
            path: '/api/users',
            statusCode: 200,
            responseTime: 150
          }
        ]

        for (const metric of testMetrics) {
          await performanceMonitor.recordMetric(metric)
        }
      })

      it('should calculate correct statistics for 1h range', async () => {
        const stats = await performanceMonitor.getStats('1h')

        expect(stats.totalRequests).toBe(4)
        expect(stats.averageResponseTime).toBe(188) // (100+200+300+150)/4 = 187.5 -> 188
        expect(stats.errorRate).toBe(25) // 1 error out of 4 requests
        expect(stats.requestsPerSecond).toBeCloseTo(0.0011, 3) // 4 requests / 3600 seconds
        expect(stats.slowestEndpoints).toHaveLength(2)
      })

      it('should return empty stats when no metrics', async () => {
        ;(performanceMonitor as any).metrics = []
        
        const stats = await performanceMonitor.getStats('1h')

        expect(stats.totalRequests).toBe(0)
        expect(stats.averageResponseTime).toBe(0)
        expect(stats.p95ResponseTime).toBe(0)
        expect(stats.p99ResponseTime).toBe(0)
        expect(stats.errorRate).toBe(0)
        expect(stats.requestsPerSecond).toBe(0)
        expect(stats.slowestEndpoints).toHaveLength(0)
      })

      it('should filter metrics by time range', async () => {
        // Adicionar métrica muito antiga (fora do range de 1h)
        await performanceMonitor.recordMetric({
          timestamp: Date.now() - 2 * 60 * 60 * 1000, // 2 horas atrás
          method: 'GET',
          path: '/api/old',
          statusCode: 200,
          responseTime: 50
        })

        const stats = await performanceMonitor.getStats('1h')
        
        // Deve incluir apenas as 4 métricas dentro do range de 1h
        expect(stats.totalRequests).toBe(4)
      })

      it('should calculate percentiles correctly', async () => {
        // Limpar métricas e adicionar dados conhecidos
        ;(performanceMonitor as any).metrics = []
        
        const responseTimes = [100, 200, 300, 400, 500]
        for (let i = 0; i < responseTimes.length; i++) {
          await performanceMonitor.recordMetric({
            timestamp: Date.now(),
            method: 'GET',
            path: `/api/test${i}`,
            statusCode: 200,
            responseTime: responseTimes[i]
          })
        }

        const stats = await performanceMonitor.getStats('1h')
        
        expect(stats.p95ResponseTime).toBe(500) // 95th percentile
        expect(stats.p99ResponseTime).toBe(500) // 99th percentile
      })

      it('should handle errors in getStats gracefully', async () => {
        // Simular erro interno modificando o array de métricas
        const originalMetrics = (performanceMonitor as any).metrics
        ;(performanceMonitor as any).metrics = null

        const stats = await performanceMonitor.getStats('1h')
        
        expect(stats.totalRequests).toBe(0)
        expect(mockConsoleError).toHaveBeenCalledWith('Erro ao obter estatísticas:', expect.any(Error))
        
        // Restaurar métricas originais
        ;(performanceMonitor as any).metrics = originalMetrics
      })
    })

    describe('getHistoricalMetrics', () => {
      it('should return metrics within time range', async () => {
        const baseTime = Date.now()
        
        await performanceMonitor.recordMetric({
          timestamp: baseTime - 30 * 60 * 1000, // 30 min atrás
          method: 'GET',
          path: '/api/test1',
          statusCode: 200,
          responseTime: 100
        })
        
        await performanceMonitor.recordMetric({
          timestamp: baseTime - 2 * 60 * 60 * 1000, // 2 horas atrás
          method: 'GET',
          path: '/api/test2',
          statusCode: 200,
          responseTime: 200
        })

        const metrics = await performanceMonitor.getHistoricalMetrics('1h')
        
        expect(metrics).toHaveLength(1)
        expect(metrics[0].path).toBe('/api/test1')
      })
    })
  })

  describe('createPerformanceMiddleware', () => {
    it('should create middleware that records performance metrics', async () => {
      const middleware = createPerformanceMiddleware()
      
      const mockRequest = {
        method: 'GET',
        url: 'http://localhost:3000/api/test',
        headers: {
          get: jest.fn((header: string) => {
            if (header === 'user-agent') return 'test-agent'
            if (header === 'x-forwarded-for') return '127.0.0.1'
            return null
          })
        }
      } as unknown as NextRequest

      const mockResponse = {
        status: 200
      } as NextResponse

      const result = await middleware(mockRequest, mockResponse)
      
      expect(result).toBe(mockResponse)
      
      // Verificar se métrica foi registrada
      const metrics = (performanceMonitor as any).metrics
      expect(metrics).toHaveLength(1)
      expect(metrics[0].method).toBe('GET')
      expect(metrics[0].path).toBe('/api/test')
      expect(metrics[0].statusCode).toBe(200)
      expect(metrics[0].userAgent).toBe('test-agent')
      expect(metrics[0].ip).toBe('127.0.0.1')
    })

    it('should handle missing headers gracefully', async () => {
      const middleware = createPerformanceMiddleware()
      
      const mockRequest = {
        method: 'POST',
        url: 'http://localhost:3000/api/users',
        headers: {
          get: jest.fn(() => null)
        }
      } as unknown as NextRequest

      const mockResponse = {
        status: 201
      } as NextResponse

      await middleware(mockRequest, mockResponse)
      
      const metrics = (performanceMonitor as any).metrics
      expect(metrics[0].userAgent).toBeUndefined()
      expect(metrics[0].ip).toBe('unknown')
    })
  })

  describe('measurePerformance', () => {
    it('should measure performance of successful function', async () => {
      const testFunction = jest.fn().mockResolvedValue('success')
      
      const result = await measurePerformance(testFunction, {
        path: '/api/test',
        method: 'GET'
      })
      
      expect(result).toBe('success')
      expect(testFunction).toHaveBeenCalled()
      
      const metrics = (performanceMonitor as any).metrics
      expect(metrics).toHaveLength(1)
      expect(metrics[0].statusCode).toBe(200)
      expect(metrics[0].path).toBe('/api/test')
      expect(metrics[0].method).toBe('GET')
    })

    it('should measure performance of failed function', async () => {
      const testError = new Error('Test error')
      const testFunction = jest.fn().mockRejectedValue(testError)
      
      await expect(measurePerformance(testFunction, {
        path: '/api/error',
        method: 'POST'
      })).rejects.toThrow('Test error')
      
      const metrics = (performanceMonitor as any).metrics
      expect(metrics).toHaveLength(1)
      expect(metrics[0].statusCode).toBe(500)
      expect(metrics[0].path).toBe('/api/error')
      expect(metrics[0].method).toBe('POST')
    })

    it('should measure actual execution time', async () => {
      const delay = 100
      const testFunction = () => new Promise(resolve => setTimeout(resolve, delay))
      
      const startTime = Date.now()
      await measurePerformance(testFunction, {
        path: '/api/slow',
        method: 'GET'
      })
      const endTime = Date.now()
      
      const metrics = (performanceMonitor as any).metrics
      expect(metrics[0].responseTime).toBeGreaterThanOrEqual(delay - 10) // Allow some tolerance
      expect(metrics[0].responseTime).toBeLessThan(endTime - startTime + 50)
    })
  })

  describe('Performance Decorator', () => {
    it('should be available as export', () => {
      expect(Performance).toBeDefined()
      expect(typeof Performance).toBe('function')
    })
  })

  describe('Private Methods', () => {
    describe('calculateSlowestEndpoints', () => {
      it('should calculate slowest endpoints correctly', async () => {
        // Limpar métricas
        ;(performanceMonitor as any).metrics = []
        
        // Adicionar métricas para diferentes endpoints
        const testMetrics = [
          { path: '/api/fast', responseTime: 50 },
          { path: '/api/fast', responseTime: 60 },
          { path: '/api/slow', responseTime: 200 },
          { path: '/api/slow', responseTime: 300 },
          { path: '/api/medium', responseTime: 100 }
        ]

        for (const metric of testMetrics) {
          await performanceMonitor.recordMetric({
            timestamp: Date.now(),
            method: 'GET',
            statusCode: 200,
            ...metric
          })
        }

        const stats = await performanceMonitor.getStats('1h')
        
        expect(stats.slowestEndpoints).toHaveLength(3)
        expect(stats.slowestEndpoints[0].path).toBe('/api/slow')
        expect(stats.slowestEndpoints[0].averageTime).toBe(250) // (200+300)/2
        expect(stats.slowestEndpoints[0].count).toBe(2)
        
        expect(stats.slowestEndpoints[1].path).toBe('/api/medium')
        expect(stats.slowestEndpoints[1].averageTime).toBe(100)
        
        expect(stats.slowestEndpoints[2].path).toBe('/api/fast')
        expect(stats.slowestEndpoints[2].averageTime).toBe(55) // (50+60)/2
      })
    })

    describe('Time Range Conversion', () => {
      it('should convert time ranges correctly', () => {
        const getTimeRangeMs = (performanceMonitor as any).getTimeRangeMs.bind(performanceMonitor)
        
        expect(getTimeRangeMs('1h')).toBe(60 * 60 * 1000)
        expect(getTimeRangeMs('6h')).toBe(6 * 60 * 60 * 1000)
        expect(getTimeRangeMs('24h')).toBe(24 * 60 * 60 * 1000)
        expect(getTimeRangeMs('invalid')).toBe(60 * 60 * 1000) // default to 1h
      })
    })

    describe('Statistical Calculations', () => {
      it('should calculate average correctly', () => {
        const calculateAverage = (performanceMonitor as any).calculateAverage.bind(performanceMonitor)
        
        expect(calculateAverage([100, 200, 300])).toBe(200)
        expect(calculateAverage([150, 250])).toBe(200)
        expect(calculateAverage([])).toBe(0)
        expect(calculateAverage([100])).toBe(100)
      })

      it('should calculate percentiles correctly', () => {
        const calculatePercentile = (performanceMonitor as any).calculatePercentile.bind(performanceMonitor)
        
        const sortedNumbers = [100, 200, 300, 400, 500]
        
        expect(calculatePercentile(sortedNumbers, 50)).toBe(300) // median
        expect(calculatePercentile(sortedNumbers, 95)).toBe(500)
        expect(calculatePercentile(sortedNumbers, 99)).toBe(500)
        expect(calculatePercentile([], 95)).toBe(0)
      })
    })
  })

  describe('Cleanup and Memory Management', () => {
    it('should cleanup old metrics automatically', () => {
      const cleanupOldMetrics = (performanceMonitor as any).cleanupOldMetrics.bind(performanceMonitor)
      
      // Adicionar métricas antigas e recentes
      const oldTime = Date.now() - 25 * 60 * 60 * 1000 // 25 horas atrás
      const recentTime = Date.now() - 1 * 60 * 60 * 1000 // 1 hora atrás
      
      ;(performanceMonitor as any).metrics = [
        { timestamp: oldTime, path: '/old' },
        { timestamp: recentTime, path: '/recent' }
      ]
      
      cleanupOldMetrics()
      
      const metrics = (performanceMonitor as any).metrics
      expect(metrics).toHaveLength(1)
      expect(metrics[0].path).toBe('/recent')
    })
  })
})