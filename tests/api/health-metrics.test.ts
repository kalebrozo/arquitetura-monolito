/**
 * @jest-environment node
 */

import { createMocks } from 'node-mocks-http'
import { GET as healthHandler } from '@/app/api/health/route'

// Mock do Prisma
jest.mock('@/lib/prisma', () => ({
  $queryRaw: jest.fn(),
}))

const mockPrisma = require('@/lib/prisma')

describe('Health Check API', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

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