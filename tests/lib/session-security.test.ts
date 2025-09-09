import { SessionSecurityManager, SESSION_SECURITY_CONFIG } from '@/lib/session-security'
import { prisma } from '@/lib/prisma'
import { redis } from '@/lib/redis'
import { SecurityMonitor } from '@/lib/security-monitor'
import { NextRequest } from 'next/server'

// Mock das dependências
jest.mock('@/lib/prisma', () => ({
  prisma: {
    session: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn()
    },
    user: {
      findUnique: jest.fn(),
      update: jest.fn()
    },
    auditLog: {
      create: jest.fn(),
      findMany: jest.fn()
    }
  }
}))

// Mock do Redis removido - usando implementação real do cache.ts

jest.mock('@/lib/security-monitor', () => ({
  SecurityMonitor: {
    getInstance: jest.fn(() => ({
      addEvent: jest.fn()
    }))
  }
}))

// Mock do NextRequest
const createMockRequest = (ip: string = '192.168.1.1', userAgent: string = 'test-agent'): NextRequest => {
  const url = 'http://localhost:3000/api/test'
  const request = new NextRequest(url, {
    method: 'GET',
    headers: {
      'x-forwarded-for': ip,
      'user-agent': userAgent,
      'cookie': 'session=test-session-id'
    }
  })
  return request
}

describe('SessionSecurityManager', () => {
  let sessionSecurity: SessionSecurityManager
  let mockPrisma: any
  let mockRedis: any
  let mockSecurityMonitor: any

  beforeEach(() => {
    // Reset singleton
    ;(SessionSecurityManager as any).instance = undefined
    sessionSecurity = SessionSecurityManager.getInstance()
    
    mockPrisma = prisma as any
    mockRedis = redis as any
    mockSecurityMonitor = SecurityMonitor.getInstance() as any
    
    jest.clearAllMocks()
  })

  describe('Singleton Pattern', () => {
    it('should return the same instance', () => {
      const instance1 = SessionSecurityManager.getInstance()
      const instance2 = SessionSecurityManager.getInstance()
      
      expect(instance1).toBe(instance2)
    })
  })

  describe('Session Validation', () => {
    it('should validate active session', async () => {
      const sessionId = 'test-session-id'
      const userId = 'user123'
      const request = createMockRequest()
      
      const mockSession = {
        id: sessionId,
        userId,
        active: true,
        expiresAt: new Date(Date.now() + 3600000), // 1 hour from now
        ipAddress: '192.168.1.1',
        userAgent: 'test-agent',
        lastActivity: new Date()
      }
      
      mockPrisma.session.findUnique.mockResolvedValue(mockSession)
      mockRedis.get.mockResolvedValue(JSON.stringify(mockSession))
      
      const result = await sessionSecurity.validateSession(sessionId, request)
      
      expect(result.valid).toBe(true)
      expect(result.session).toEqual(mockSession)
    })

    it('should reject expired session', async () => {
      const sessionId = 'expired-session'
      const request = createMockRequest()
      
      const mockSession = {
        id: sessionId,
        userId: 'user123',
        active: true,
        expiresAt: new Date(Date.now() - 3600000), // 1 hour ago
        ipAddress: '192.168.1.1',
        userAgent: 'test-agent'
      }
      
      mockPrisma.session.findUnique.mockResolvedValue(mockSession)
      
      const result = await sessionSecurity.validateSession(sessionId, request)
      
      expect(result.valid).toBe(false)
      expect(result.reason).toBe('expired')
    })

    it('should reject inactive session', async () => {
      const sessionId = 'inactive-session'
      const request = createMockRequest()
      
      const mockSession = {
        id: sessionId,
        userId: 'user123',
        active: false,
        expiresAt: new Date(Date.now() + 3600000),
        ipAddress: '192.168.1.1',
        userAgent: 'test-agent'
      }
      
      mockPrisma.session.findUnique.mockResolvedValue(mockSession)
      
      const result = await sessionSecurity.validateSession(sessionId, request)
      
      expect(result.valid).toBe(false)
      expect(result.reason).toBe('inactive')
    })

    it('should reject session with mismatched IP', async () => {
      const sessionId = 'test-session'
      const request = createMockRequest('192.168.1.100') // Different IP
      
      const mockSession = {
        id: sessionId,
        userId: 'user123',
        active: true,
        expiresAt: new Date(Date.now() + 3600000),
        ipAddress: '192.168.1.1', // Original IP
        userAgent: 'test-agent'
      }
      
      mockPrisma.session.findUnique.mockResolvedValue(mockSession)
      
      const result = await sessionSecurity.validateSession(sessionId, request)
      
      expect(result.valid).toBe(false)
      expect(result.reason).toBe('ip_mismatch')
      expect(mockSecurityMonitor.addEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'session_ip_mismatch',
          severity: 'high'
        })
      )
    })
  })

  describe('Session Security Checks', () => {
    it('should detect suspicious session activity', async () => {
      const sessionId = 'test-session'
      const userId = 'user123'
      
      // Mock multiple sessions from different locations
      mockPrisma.session.findMany.mockResolvedValue([
        {
          id: 'session1',
          userId,
          ipAddress: '192.168.1.1',
          location: 'São Paulo, BR',
          active: true
        },
        {
          id: 'session2',
          userId,
          ipAddress: '203.0.113.1',
          location: 'New York, US',
          active: true
        }
      ])
      
      const result = await sessionSecurity.checkSessionSecurity(userId)
      
      expect(result.suspicious).toBe(true)
      expect(result.reasons).toContain('multiple_locations')
    })

    it('should detect concurrent sessions limit exceeded', async () => {
      const userId = 'user123'
      
      // Mock too many active sessions
      const sessions = Array.from({ length: 6 }, (_, i) => ({
        id: `session${i}`,
        userId,
        active: true,
        ipAddress: `192.168.1.${i + 1}`
      }))
      
      mockPrisma.session.findMany.mockResolvedValue(sessions)
      
      const result = await sessionSecurity.checkSessionSecurity(userId)
      
      expect(result.suspicious).toBe(true)
      expect(result.reasons).toContain('too_many_sessions')
    })

    it('should detect rapid session creation', async () => {
      const userId = 'user123'
      const now = new Date()
      
      // Mock sessions created rapidly
      const sessions = Array.from({ length: 4 }, (_, i) => ({
        id: `session${i}`,
        userId,
        createdAt: new Date(now.getTime() - i * 60000), // 1 minute apart
        active: true
      }))
      
      mockPrisma.session.findMany.mockResolvedValue(sessions)
      
      const result = await sessionSecurity.checkSessionSecurity(userId)
      
      expect(result.suspicious).toBe(true)
      expect(result.reasons).toContain('rapid_creation')
    })
  })

  describe('Session Invalidation', () => {
    it('should invalidate single session', async () => {
      const sessionId = 'test-session'
      
      mockPrisma.session.update.mockResolvedValue({ id: sessionId })
      mockRedis.del.mockResolvedValue(1)
      
      const result = await sessionSecurity.invalidateSession(sessionId)
      
      expect(result.invalidated).toBe(true)
      expect(mockPrisma.session.update).toHaveBeenCalledWith({
        where: { id: sessionId },
        data: {
          active: false,
          invalidatedAt: expect.any(Date)
        }
      })
      expect(mockRedis.del).toHaveBeenCalledWith(`session:${sessionId}`)
    })

    it('should invalidate all user sessions', async () => {
      const userId = 'user123'
      
      mockPrisma.session.updateMany.mockResolvedValue({ count: 3 })
      mockPrisma.session.findMany.mockResolvedValue([
        { id: 'session1' },
        { id: 'session2' },
        { id: 'session3' }
      ])
      mockRedis.del.mockResolvedValue(3)
      
      const result = await sessionSecurity.invalidateAllUserSessions(userId)
      
      expect(result.invalidated).toBe(3)
      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith({
        where: {
          userId,
          active: true
        },
        data: {
          active: false,
          invalidatedAt: expect.any(Date)
        }
      })
    })

    it('should invalidate sessions except current', async () => {
      const userId = 'user123'
      const currentSessionId = 'current-session'
      
      mockPrisma.session.updateMany.mockResolvedValue({ count: 2 })
      mockPrisma.session.findMany.mockResolvedValue([
        { id: 'session1' },
        { id: 'session2' }
      ])
      
      const result = await sessionSecurity.invalidateOtherSessions(userId, currentSessionId)
      
      expect(result.invalidated).toBe(2)
      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith({
        where: {
          userId,
          active: true,
          id: { not: currentSessionId }
        },
        data: {
          active: false,
          invalidatedAt: expect.any(Date)
        }
      })
    })
  })

  describe('Session Monitoring', () => {
    it('should update session activity', async () => {
      const sessionId = 'test-session'
      const request = createMockRequest()
      
      mockPrisma.session.update.mockResolvedValue({ id: sessionId })
      mockRedis.hset.mockResolvedValue(1)
      
      await sessionSecurity.updateSessionActivity(sessionId, request)
      
      expect(mockPrisma.session.update).toHaveBeenCalledWith({
        where: { id: sessionId },
        data: {
          lastActivity: expect.any(Date),
          ipAddress: '192.168.1.1',
          userAgent: 'test-agent'
        }
      })
    })

    it('should track session metrics', async () => {
      const sessionId = 'test-session'
      
      mockRedis.hget.mockResolvedValue('5') // Current request count
      mockRedis.hset.mockResolvedValue(1)
      mockRedis.expire.mockResolvedValue(1)
      
      await sessionSecurity.trackSessionMetrics(sessionId, 'api_request')
      
      expect(mockRedis.hset).toHaveBeenCalledWith(
        `session_metrics:${sessionId}`,
        'api_request',
        '6'
      )
    })
  })

  describe('Session Cleanup', () => {
    it('should cleanup expired sessions', async () => {
      mockPrisma.session.deleteMany.mockResolvedValue({ count: 10 })
      
      const result = await sessionSecurity.cleanupExpiredSessions()
      
      expect(result.cleaned).toBe(10)
      expect(mockPrisma.session.deleteMany).toHaveBeenCalledWith({
        where: {
          OR: [
            { expiresAt: { lt: expect.any(Date) } },
            {
              active: false,
              invalidatedAt: {
                lt: expect.any(Date)
              }
            }
          ]
        }
      })
    })

    it('should cleanup inactive sessions', async () => {
      const inactivityThreshold = new Date(Date.now() - SESSION_SECURITY_CONFIG.INACTIVITY_TIMEOUT)
      
      mockPrisma.session.updateMany.mockResolvedValue({ count: 5 })
      
      const result = await sessionSecurity.cleanupInactiveSessions()
      
      expect(result.deactivated).toBe(5)
      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith({
        where: {
          active: true,
          lastActivity: {
            lt: expect.any(Date)
          }
        },
        data: {
          active: false,
          invalidatedAt: expect.any(Date)
        }
      })
    })
  })

  describe('Device Fingerprinting', () => {
    it('should generate device fingerprint', () => {
      const request = createMockRequest('192.168.1.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
      
      const fingerprint = sessionSecurity.generateDeviceFingerprint(request)
      
      expect(fingerprint).toBeDefined()
      expect(typeof fingerprint).toBe('string')
      expect(fingerprint.length).toBeGreaterThan(0)
    })

    it('should detect device changes', async () => {
      const sessionId = 'test-session'
      const request = createMockRequest('192.168.1.1', 'Different User Agent')
      
      const mockSession = {
        id: sessionId,
        deviceFingerprint: 'original-fingerprint',
        userId: 'user123'
      }
      
      mockPrisma.session.findUnique.mockResolvedValue(mockSession)
      
      const result = await sessionSecurity.checkDeviceChange(sessionId, request)
      
      expect(result.changed).toBe(true)
      expect(mockSecurityMonitor.addEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'device_change_detected',
          severity: 'medium'
        })
      )
    })
  })

  describe('Geolocation Security', () => {
    it('should detect unusual location access', async () => {
      const userId = 'user123'
      const currentLocation = { country: 'US', city: 'New York' }
      
      // Mock previous sessions from different location
      mockPrisma.session.findMany.mockResolvedValue([
        {
          id: 'session1',
          location: JSON.stringify({ country: 'BR', city: 'São Paulo' }),
          createdAt: new Date(Date.now() - 3600000) // 1 hour ago
        }
      ])
      
      const result = await sessionSecurity.checkLocationSecurity(userId, currentLocation)
      
      expect(result.suspicious).toBe(true)
      expect(result.reason).toBe('unusual_location')
    })

    it('should allow access from known locations', async () => {
      const userId = 'user123'
      const currentLocation = { country: 'BR', city: 'São Paulo' }
      
      mockPrisma.session.findMany.mockResolvedValue([
        {
          id: 'session1',
          location: JSON.stringify({ country: 'BR', city: 'São Paulo' }),
          createdAt: new Date(Date.now() - 86400000) // 1 day ago
        }
      ])
      
      const result = await sessionSecurity.checkLocationSecurity(userId, currentLocation)
      
      expect(result.suspicious).toBe(false)
    })
  })

  describe('Session Hijacking Protection', () => {
    it('should detect potential session hijacking', async () => {
      const sessionId = 'test-session'
      const request = createMockRequest('203.0.113.1', 'Different-Agent')
      
      const mockSession = {
        id: sessionId,
        userId: 'user123',
        ipAddress: '192.168.1.1',
        userAgent: 'Original-Agent',
        active: true
      }
      
      mockPrisma.session.findUnique.mockResolvedValue(mockSession)
      
      const result = await sessionSecurity.detectHijacking(sessionId, request)
      
      expect(result.suspicious).toBe(true)
      expect(result.indicators).toContain('ip_change')
      expect(result.indicators).toContain('user_agent_change')
    })
  })

  describe('Error Handling', () => {
    it('should handle database errors gracefully', async () => {
      const sessionId = 'test-session'
      const request = createMockRequest()
      
      mockPrisma.session.findUnique.mockRejectedValue(new Error('Database error'))
      
      const result = await sessionSecurity.validateSession(sessionId, request)
      
      expect(result.valid).toBe(false)
      expect(result.error).toBe('Internal server error')
    })

    it('should handle Redis errors gracefully', async () => {
      const sessionId = 'test-session'
      
      mockRedis.del.mockRejectedValue(new Error('Redis error'))
      mockPrisma.session.update.mockResolvedValue({ id: sessionId })
      
      const result = await sessionSecurity.invalidateSession(sessionId)
      
      expect(result.invalidated).toBe(true) // Should still work without Redis
    })
  })

  describe('Configuration', () => {
    it('should have correct configuration values', () => {
      expect(SESSION_SECURITY_CONFIG.MAX_CONCURRENT_SESSIONS).toBe(5)
      expect(SESSION_SECURITY_CONFIG.INACTIVITY_TIMEOUT).toBe(30 * 60 * 1000) // 30 minutes
      expect(SESSION_SECURITY_CONFIG.ABSOLUTE_TIMEOUT).toBe(24 * 60 * 60 * 1000) // 24 hours
      expect(SESSION_SECURITY_CONFIG.IP_CHANGE_TOLERANCE).toBe(false)
      expect(SESSION_SECURITY_CONFIG.DEVICE_CHANGE_TOLERANCE).toBe(false)
    })
  })
})