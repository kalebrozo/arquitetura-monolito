/**
 * @jest-environment node
 */

import { createMocks } from 'node-mocks-http'
import { GET as healthHandler } from '@/app/api/health/route'
import { GET as metricsHandler } from '@/app/api/metrics/route'

// Mock do Prisma e auth
jest.mock('@/lib/prisma', () => ({
  $queryRaw: jest.fn(),
  user: { count: jest.fn() },
  session: { count: jest.fn() },
  auditLog: { count: jest.fn() },
}))

jest.mock('@/auth', () => ({
  auth: jest.fn().mockResolvedValue({ user: { role: 'ADMIN' } }),
}))

const mockPrisma = require('@/lib/prisma')
const mockAuth = require('@/auth')

describe('Health and Metrics API', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GET /api/health', () => {
    it('should return healthy status when database is connected', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([{ result: 1 }])

      const { req } = createMocks({
        method: 'GET',
        url: '/api/health',
      })

      const response = await healthHandler(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.status).toBe('healthy')
      expect(data.database).toBe('connected')
    })

    it('should return unhealthy status when database is disconnected', async () => {
      mockPrisma.$queryRaw.mockRejectedValueOnce(new Error('Database connection failed'))

      const { req } = createMocks({
        method: 'GET',
        url: '/api/health',
      })

      const response = await healthHandler(req)
      const data = await response.json()

      expect(response.status).toBe(503)
      expect(data.status).toBe('unhealthy')
      expect(data.database).toBe('disconnected')
    })
  })

  describe('GET /api/metrics', () => {
    it('should return metrics for admin user', async () => {
      mockAuth.auth.mockResolvedValueOnce({
        user: { role: 'ADMIN' }
      })

      mockPrisma.$queryRaw.mockResolvedValueOnce([{ result: 1 }])
      mockPrisma.$queryRaw.mockResolvedValueOnce([{ active_connections: 5 }])
      mockPrisma.user.count.mockResolvedValueOnce(100)
      mockPrisma.user.count.mockResolvedValueOnce(10)
      mockPrisma.user.count.mockResolvedValueOnce(50)
      mockPrisma.user.count.mockResolvedValueOnce(5)
      mockPrisma.session.count.mockResolvedValueOnce(200)
      mockPrisma.session.count.mockResolvedValueOnce(150)
      mockPrisma.session.count.mockResolvedValueOnce(50)
      mockPrisma.auditLog.count.mockResolvedValueOnce(1000)
      mockPrisma.auditLog.count.mockResolvedValueOnce(50)
      mockPrisma.auditLog.count.mockResolvedValueOnce(300)
      mockPrisma.auditLog.groupBy.mockResolvedValueOnce([
        { action: 'CREATE_USER', _count: { action: 50 } },
        { action: 'UPDATE_USER', _count: { action: 30 } }
      ])

      const { req } = createMocks({
        method: 'GET',
        url: '/api/metrics',
      })

      const response = await metricsHandler(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data).toHaveProperty('users')
      expect(data).toHaveProperty('sessions')
      expect(data).toHaveProperty('audit')
    })

    it('should return 401 for non-admin user', async () => {
      mockAuth.auth.mockResolvedValueOnce({
        user: { role: 'USER' }
      })

      const { req } = createMocks({
        method: 'GET',
        url: '/api/metrics',
      })

      const response = await metricsHandler(req)

      expect(response.status).toBe(401)
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.auth.mockResolvedValueOnce(null)

      const { req } = createMocks({
        method: 'GET',
        url: '/api/metrics',
      })

      const response = await metricsHandler(req)

      expect(response.status).toBe(401)
    })
  })
})