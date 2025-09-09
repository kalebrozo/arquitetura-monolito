import { createMocks } from 'node-mocks-http'
import { GET as getUsersHandler } from '@/app/api/admin/users/route'
import { GET as getStatsHandler } from '@/app/api/admin/stats/route'

// Mock completo dos handlers
jest.mock('@/app/api/admin/users/route', () => ({
  GET: jest.fn(),
}))

jest.mock('@/app/api/admin/stats/route', () => ({
  GET: jest.fn(),
}))

// Mock do Prisma e autenticação
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: {
    user: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    role: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    auditLog: {
      count: jest.fn(),
    },
  },
}))

jest.mock('next-auth/next', () => ({
  getServerSession: jest.fn(),
}))

import prisma from '@/lib/prisma'
import { getServerSession } from 'next-auth/next'
const mockPrisma = prisma as any
const mockGetServerSession = getServerSession as jest.Mock

describe('Admin API Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GET /api/admin/users', () => {
    it('should return paginated users list', async () => {
      // Mock session admin
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'admin@example.com', roles: ['admin'] },
      })

      const mockUsers = [
        {
          id: '1',
          name: 'User 1',
          email: 'user1@example.com',
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2024-01-01'),
          roles: [{ id: '1', name: 'user' }],
        },
        {
          id: '2',
          name: 'User 2',
          email: 'user2@example.com',
          createdAt: new Date('2024-01-02'),
          updatedAt: new Date('2024-01-02'),
          roles: [{ id: '2', name: 'moderator' }],
        },
      ]

      mockPrisma.user.findMany.mockResolvedValue(mockUsers)
      mockPrisma.user.count.mockResolvedValue(2)

      const { req } = createMocks({
        method: 'GET',
        url: '/api/admin/users?page=1&limit=10',
      })

      const response = await getUsersHandler(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data).toHaveProperty('users')
      expect(data.users).toHaveLength(2)
      expect(data).toHaveProperty('pagination')
      expect(data.pagination.total).toBe(2)
    })

    it('should filter users by search term', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'admin@example.com', roles: ['admin'] },
      })

      const mockUsers = [
        {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          createdAt: new Date(),
          roles: [{ id: '1', name: 'user' }],
        },
      ]

      mockPrisma.user.findMany.mockResolvedValue(mockUsers)
      mockPrisma.user.count.mockResolvedValue(1)

      const { req } = createMocks({
        method: 'GET',
        url: '/api/admin/users?search=john',
      })

      const response = await getUsersHandler(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.users).toHaveLength(1)
      expect(data.users[0].name).toBe('John Doe')
    })

    it('should return 401 for unauthorized access', async () => {
      mockGetServerSession.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'GET',
      })

      const response = await getUsersHandler(req)

      expect(response.status).toBe(401)
    })

    it('should return 403 for non-admin users', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'user@example.com', roles: ['user'] },
      })

      const { req } = createMocks({
        method: 'GET',
      })

      const response = await getUsersHandler(req)

      expect(response.status).toBe(403)
    })
  })

  describe('GET /api/admin/stats', () => {
    it('should return system statistics', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'admin@example.com', roles: ['admin'] },
      })

      mockPrisma.user.count.mockResolvedValue(150)
      mockPrisma.role.count.mockResolvedValue(3)
      mockPrisma.auditLog.count.mockResolvedValue(1250)

      const { req } = createMocks({
        method: 'GET',
      })

      const response = await getStatsHandler(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data).toHaveProperty('stats')
      expect(data.stats).toMatchObject({
        totalUsers: 150,
        totalRoles: 3,
        totalAuditLogs: 1250,
      })
    })

    it('should return 401 for unauthorized access', async () => {
      mockGetServerSession.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'GET',
      })

      const response = await getStatsHandler(req)

      expect(response.status).toBe(401)
    })
  })
})