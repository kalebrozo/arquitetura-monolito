import { 
  logAuditAction,
  logAuditActionWithRequest,
  AUDIT_ACTIONS
} from '@/lib/audit'
import { prisma } from '@/lib/prisma'
// import { redis } from '@/lib/redis' - removido, usando cache.ts
import { SecurityMonitor } from '@/lib/security-monitor'

// Mock das dependências
jest.mock('@/lib/prisma', () => ({
  prisma: {
    auditLog: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      deleteMany: jest.fn()
    },
    securityAlert: {
      create: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn()
    },
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn()
    },
    session: {
      findMany: jest.fn()
    }
  }
}))

// Mock do Redis removido - usando cache.ts real
// jest.mock('@/lib/redis', () => ({
//   redis: {
//     get: jest.fn(),
//     set: jest.fn(),
//     incr: jest.fn(),
//     expire: jest.fn(),
//     lpush: jest.fn(),
//     lrange: jest.fn(),
//     ltrim: jest.fn()
//   }
// }))

jest.mock('@/lib/security-monitor', () => ({
  SecurityMonitor: {
    getInstance: jest.fn(() => ({
      addEvent: jest.fn(),
      getMetrics: jest.fn()
    }))
  }
}))

describe('Audit System', () => {
  let mockPrisma: any

  beforeEach(() => {
    mockPrisma = prisma as any
    jest.clearAllMocks()
  })

  describe('Basic Logging', () => {
    it('should log user action', async () => {
      const logData = {
        action: AUDIT_ACTIONS.LOGIN,
        userId: 'user123',
        resource: 'auth',
        ipAddress: '192.168.1.1',
        userAgent: 'test-agent'
      }
      
      mockPrisma.auditLog.create.mockResolvedValue({ id: 1 })
      
      await logAuditAction(logData)
      
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          action: AUDIT_ACTIONS.LOGIN,
          userId: 'user123',
          resource: 'auth',
          resourceId: null,
          oldValues: expect.anything(),
          newValues: expect.anything(),
          ipAddress: '192.168.1.1',
          userAgent: 'test-agent',
          timestamp: expect.any(Date)
        }
      })
    })

    it('should log failed login attempt', async () => {
      const logData = {
        action: AUDIT_ACTIONS.LOGIN_FAILED,
        userId: 'user123',
        resource: 'auth',
        ipAddress: '192.168.1.1',
        oldValues: { attempts: 4 },
        newValues: { attempts: 5 }
      }
      
      mockPrisma.auditLog.create.mockResolvedValue({ id: 1 })
      
      await logAuditAction(logData)
      
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: AUDIT_ACTIONS.LOGIN_FAILED,
          userId: 'user123',
          resource: 'auth'
        })
      })
    })

    it('should log with request data', async () => {
      const mockRequest = {
        headers: {
          get: jest.fn((header: string) => {
            if (header === 'x-forwarded-for') return '192.168.1.1'
            if (header === 'user-agent') return 'test-agent'
            return null
          })
        }
      } as any
      
      const logData = {
        action: AUDIT_ACTIONS.USER_CREATED,
        userId: 'user123',
        resource: 'users'
      }
      
      mockPrisma.auditLog.create.mockResolvedValue({ id: 1 })
      
      await logAuditActionWithRequest(mockRequest, logData)
      
      expect(mockPrisma.auditLog.create).toHaveBeenCalled()
    })
  })

  describe('Error Handling', () => {
    it('should handle database errors gracefully', async () => {
      const logData = {
        action: AUDIT_ACTIONS.LOGIN,
        userId: 'user123',
        resource: 'auth'
      }
      
      mockPrisma.auditLog.create.mockRejectedValue(new Error('Database error'))
      
      // Should not throw error
      await expect(logAuditAction(logData)).resolves.not.toThrow()
    })

    it('should handle missing optional fields', async () => {
      const logData = {
        action: AUDIT_ACTIONS.USER_UPDATED,
        userId: 'user123',
        resource: 'users'
        // Missing optional fields like ipAddress, userAgent, etc.
      }
      
      mockPrisma.auditLog.create.mockResolvedValue({ id: 1 })
      
      await logAuditAction(logData)
      
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: AUDIT_ACTIONS.USER_UPDATED,
          userId: 'user123',
          resource: 'users',
          ipAddress: null,
          userAgent: null
        })
      })
    })

  })

  describe('AUDIT_ACTIONS Constants', () => {
    it('should have all required action constants', () => {
      expect(AUDIT_ACTIONS.LOGIN).toBe('LOGIN')
      expect(AUDIT_ACTIONS.LOGOUT).toBe('LOGOUT')
      expect(AUDIT_ACTIONS.LOGIN_FAILED).toBe('LOGIN_FAILED')
      expect(AUDIT_ACTIONS.USER_CREATED).toBe('USER_CREATED')
      expect(AUDIT_ACTIONS.USER_UPDATED).toBe('USER_UPDATED')
      expect(AUDIT_ACTIONS.USER_DELETED).toBe('USER_DELETED')
    })
  })
  })
})