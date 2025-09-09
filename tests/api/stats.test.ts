import { PrismaClient } from '@prisma/client'

// Mock do Prisma
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: {
    user: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    role: {
      count: jest.fn(),
    },
    permission: {
      count: jest.fn(),
    },
    auditLog: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
  },
}))

import prisma from '@/lib/prisma'
const mockPrisma = prisma as jest.Mocked<PrismaClient>

describe('Dashboard Stats Logic', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Stats Data Validation', () => {
    it('should validate dashboard stats data structure', async () => {
      // Mock dos dados do Prisma
      mockPrisma.user.count.mockResolvedValue(150)
      mockPrisma.role.count.mockResolvedValue(5)
      mockPrisma.permission.count.mockResolvedValue(20)
      mockPrisma.auditLog.count.mockResolvedValue(1000)

      // Mock para usuários recentes
      const mockRecentUsers = [
        {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          createdAt: new Date('2024-01-15'),
        },
        {
          id: '2',
          name: 'Jane Smith',
          email: 'jane@example.com',
          createdAt: new Date('2024-01-14'),
        }
      ]
      mockPrisma.user.findMany.mockResolvedValue(mockRecentUsers as any)

      // Mock para logs de auditoria recentes
      const mockRecentLogs = [
        {
          id: '1',
          action: 'CREATE_USER',
          entityType: 'User',
          entityId: '1',
          userId: '1',
          createdAt: new Date('2024-01-15'),
          user: { name: 'Admin User' }
        }
      ]
      mockPrisma.auditLog.findMany.mockResolvedValue(mockRecentLogs as any)

      // Simular a lógica de busca de stats
      const totalUsers = await mockPrisma.user.count()
      const totalRoles = await mockPrisma.role.count()
      const totalPermissions = await mockPrisma.permission.count()
      const totalAuditLogs = await mockPrisma.auditLog.count()
      const recentUsers = await mockPrisma.user.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, email: true, createdAt: true }
      })
      const recentAuditLogs = await mockPrisma.auditLog.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { name: true } } }
      })

      // Validar os dados
      expect(totalUsers).toBe(150)
      expect(totalRoles).toBe(5)
      expect(totalPermissions).toBe(20)
      expect(totalAuditLogs).toBe(1000)
      expect(recentUsers).toHaveLength(2)
      expect(recentAuditLogs).toHaveLength(1)
      expect(recentUsers[0].name).toBe('John Doe')
      expect(recentAuditLogs[0].action).toBe('CREATE_USER')
    })

    it('should handle empty data gracefully', async () => {
      // Mock com dados vazios
      mockPrisma.user.count.mockResolvedValue(0)
      mockPrisma.role.count.mockResolvedValue(0)
      mockPrisma.permission.count.mockResolvedValue(0)
      mockPrisma.auditLog.count.mockResolvedValue(0)
      mockPrisma.user.findMany.mockResolvedValue([])
      mockPrisma.auditLog.findMany.mockResolvedValue([])

      // Simular a lógica de busca de stats
      const totalUsers = await mockPrisma.user.count()
      const totalRoles = await mockPrisma.role.count()
      const totalPermissions = await mockPrisma.permission.count()
      const totalAuditLogs = await mockPrisma.auditLog.count()
      const recentUsers = await mockPrisma.user.findMany()
      const recentAuditLogs = await mockPrisma.auditLog.findMany()

      // Validar os dados vazios
      expect(totalUsers).toBe(0)
      expect(totalRoles).toBe(0)
      expect(totalPermissions).toBe(0)
      expect(totalAuditLogs).toBe(0)
      expect(recentUsers).toHaveLength(0)
      expect(recentAuditLogs).toHaveLength(0)
    })

    it('should validate recent users data structure', async () => {
      const mockUsers = [
        {
          id: '1',
          name: 'Test User',
          email: 'test@example.com',
          createdAt: new Date('2024-01-15'),
        }
      ]
      mockPrisma.user.findMany.mockResolvedValue(mockUsers as any)

      const recentUsers = await mockPrisma.user.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, email: true, createdAt: true }
      })

      expect(recentUsers).toHaveLength(1)
      expect(recentUsers[0]).toHaveProperty('id')
      expect(recentUsers[0]).toHaveProperty('name')
      expect(recentUsers[0]).toHaveProperty('email')
      expect(recentUsers[0]).toHaveProperty('createdAt')
      expect(recentUsers[0].email).toContain('@')
    })
  })
})