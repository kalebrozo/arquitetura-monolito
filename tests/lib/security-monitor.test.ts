import { SecurityMonitor, SecurityEvent, SECURITY_MONITOR_CONFIG } from '@/lib/security-monitor'
import { prisma } from '@/lib/prisma'
import { securityAudit, analyzeSecurityLogs, generateSecurityReport } from '@/lib/audit'
import { SessionSecurityManager } from '@/lib/session-security'

// Mock das dependências
jest.mock('@/lib/prisma', () => ({
  prisma: {
    securityEvent: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn()
    },
    securityAlert: {
      create: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      count: jest.fn()
    },
    auditLog: {
      findMany: jest.fn(),
      groupBy: jest.fn(),
      count: jest.fn()
    },
    userSession: {
      findMany: jest.fn(),
      update: jest.fn()
    },
    session: {
      findMany: jest.fn(),
      update: jest.fn()
    },
    user: {
      findMany: jest.fn()
    }
  }
}))

jest.mock('@/lib/audit', () => ({
  securityAudit: jest.fn(),
  analyzeSecurityLogs: jest.fn().mockResolvedValue({
    suspiciousIps: [],
    repeatedFailures: [],
    securityViolations: []
  }),
  generateSecurityReport: jest.fn().mockResolvedValue({
    summary: 'Test report',
    totalEvents: 0,
    criticalEvents: 0
  })
}))

jest.mock('@/lib/session-security', () => ({
  SessionSecurityManager: {
    getInstance: jest.fn(() => ({
      validateSession: jest.fn(),
      invalidateSession: jest.fn(),
      checkSessionSecurity: jest.fn()
    }))
  }
}))

// Mock dos timers
jest.useFakeTimers()

describe('SecurityMonitor', () => {
  let securityMonitor: SecurityMonitor
  let mockPrisma: any
  let mockAnalyzeSecurityLogs: jest.Mock
  let mockGenerateSecurityReport: jest.Mock

  beforeEach(() => {
    // Reset singleton
    ;(SecurityMonitor as any).instance = undefined
    securityMonitor = SecurityMonitor.getInstance()
    
    // Setup mocks
    mockPrisma = prisma as any
    mockAnalyzeSecurityLogs = analyzeSecurityLogs as jest.Mock
    mockGenerateSecurityReport = generateSecurityReport as jest.Mock
    
    // Reset all mocks
    jest.clearAllMocks()
    jest.clearAllTimers()
  })

  afterEach(() => {
    securityMonitor.stop()
    jest.clearAllTimers()
  })

  describe('Singleton Pattern', () => {
    it('should return the same instance', () => {
      const instance1 = SecurityMonitor.getInstance()
      const instance2 = SecurityMonitor.getInstance()
      
      expect(instance1).toBe(instance2)
    })
  })

  describe('Event Management', () => {
    it('should add security event to queue', () => {
      const event: SecurityEvent = {
        type: 'failed_login',
        severity: 'medium',
        message: 'Login failed for user',
        userId: 'user123',
        ipAddress: '192.168.1.1',
        timestamp: new Date()
      }

      securityMonitor.addEvent(event)
      const metrics = securityMonitor.getMetrics()
      
      expect(metrics.totalEvents).toBe(1)
    })

    it('should process critical events immediately', () => {
      const criticalEvent: SecurityEvent = {
        type: 'security_breach',
        severity: 'critical',
        message: 'Critical security breach detected',
        timestamp: new Date()
      }

      mockPrisma.securityEvent.create.mockResolvedValue({ id: 1 })
      mockPrisma.securityAlert.create.mockResolvedValue({ id: 1 })

      securityMonitor.addEvent(criticalEvent)
      const metrics = securityMonitor.getMetrics()
      
      expect(metrics.criticalEvents).toBe(1)
      expect(metrics.totalEvents).toBe(1)
    })
  })

  describe('Metrics', () => {
    it('should return current metrics', () => {
      const metrics = securityMonitor.getMetrics()
      
      expect(metrics).toHaveProperty('failedLogins')
      expect(metrics).toHaveProperty('suspiciousIPs')
      expect(metrics).toHaveProperty('highRiskSessions')
      expect(metrics).toHaveProperty('activeAlerts')
      expect(metrics).toHaveProperty('resolvedAlerts')
      expect(metrics).toHaveProperty('totalEvents')
      expect(metrics).toHaveProperty('criticalEvents')
    })

    it('should update metrics when events are added', () => {
      const event1: SecurityEvent = {
        type: 'failed_login',
        severity: 'medium',
        message: 'Login failed',
        timestamp: new Date()
      }

      const event2: SecurityEvent = {
        type: 'security_breach',
        severity: 'critical',
        message: 'Critical breach',
        timestamp: new Date()
      }

      mockPrisma.securityEvent.create.mockResolvedValue({ id: 1 })
      mockPrisma.securityAlert.create.mockResolvedValue({ id: 1 })

      securityMonitor.addEvent(event1)
      securityMonitor.addEvent(event2)
      
      const metrics = securityMonitor.getMetrics()
      expect(metrics.totalEvents).toBe(2)
      expect(metrics.criticalEvents).toBe(1)
    })
  })

  describe('Monitor Lifecycle', () => {
    it('should start monitoring successfully', async () => {
      // Setup all required mocks
      mockPrisma.auditLog.findMany.mockResolvedValue([])
      mockPrisma.auditLog.groupBy.mockResolvedValue([])
      mockPrisma.auditLog.count.mockResolvedValue(0)
      mockPrisma.securityAlert.count.mockResolvedValue(0)
      mockPrisma.securityAlert.findMany.mockResolvedValue([])
      mockPrisma.userSession.findMany.mockResolvedValue([])
      mockPrisma.session.findMany.mockResolvedValue([])
      mockPrisma.securityEvent.create.mockResolvedValue({ id: 1 })
      mockPrisma.securityAlert.create.mockResolvedValue({ id: 1 })
      
      const setIntervalSpy = jest.spyOn(global, 'setInterval').mockImplementation(() => 1 as any)
      
      await securityMonitor.start()
      
      expect(setIntervalSpy).toHaveBeenCalledTimes(3)
      expect(setIntervalSpy).toHaveBeenCalledWith(
        expect.any(Function),
        SECURITY_MONITOR_CONFIG.REAL_TIME_CHECK_INTERVAL
      )
      expect(setIntervalSpy).toHaveBeenCalledWith(
        expect.any(Function),
        SECURITY_MONITOR_CONFIG.PERIODIC_ANALYSIS_INTERVAL
      )
      expect(setIntervalSpy).toHaveBeenCalledWith(
        expect.any(Function),
        SECURITY_MONITOR_CONFIG.DAILY_REPORT_INTERVAL
      )
      
      setIntervalSpy.mockRestore()
    })

    it('should not start if already running', async () => {
      // Setup all required mocks
      mockPrisma.auditLog.findMany.mockResolvedValue([])
      mockPrisma.auditLog.groupBy.mockResolvedValue([])
      mockPrisma.auditLog.count.mockResolvedValue(0)
      mockPrisma.securityAlert.count.mockResolvedValue(0)
      mockPrisma.securityAlert.findMany.mockResolvedValue([])
      mockPrisma.userSession.findMany.mockResolvedValue([])
      mockPrisma.session.findMany.mockResolvedValue([])
      mockPrisma.securityEvent.create.mockResolvedValue({ id: 1 })
      mockPrisma.securityAlert.create.mockResolvedValue({ id: 1 })

      await securityMonitor.start()
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation()
      
      await securityMonitor.start()
      
      expect(consoleSpy).toHaveBeenCalledWith('Security monitor já está em execução')
      consoleSpy.mockRestore()
    })

    it('should stop monitoring successfully', async () => {
      // Setup all required mocks
      mockPrisma.auditLog.groupBy.mockResolvedValue([])
      mockPrisma.auditLog.findMany.mockResolvedValue([])
      mockPrisma.auditLog.count.mockResolvedValue(0)
      mockPrisma.securityAlert.count.mockResolvedValue(0)
      mockPrisma.securityAlert.findMany.mockResolvedValue([])
      mockPrisma.userSession.findMany.mockResolvedValue([])
      mockPrisma.session.findMany.mockResolvedValue([])
      mockPrisma.securityEvent.create.mockResolvedValue({ id: 1 })
      mockPrisma.securityAlert.create.mockResolvedValue({ id: 1 })
      
      await securityMonitor.start()
      
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation()
      securityMonitor.stop()
      
      expect(consoleSpy).toHaveBeenCalledWith('Parando Security Monitor...')
      consoleSpy.mockRestore()
    })
  })

  describe('Real-time Checks', () => {
    beforeEach(() => {
      mockPrisma.auditLog.findMany.mockResolvedValue([])
      mockPrisma.auditLog.groupBy.mockResolvedValue([])
      mockPrisma.auditLog.count.mockResolvedValue(0)
      mockPrisma.securityAlert.count.mockResolvedValue(0)
      mockPrisma.userSession.findMany.mockResolvedValue([])
      mockPrisma.session.findMany.mockResolvedValue([])
    })

    it('should process events in queue during real-time check', async () => {
      const testEvent: SecurityEvent = {
        type: 'suspicious_login',
        severity: 'high',
        message: 'Suspicious login detected',
        userId: 'user123',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        timestamp: new Date(),
        metadata: { reason: 'unusual_location' }
      }
      
      securityMonitor.addEvent(testEvent)
      
      const metrics = securityMonitor.getMetrics()
      expect(metrics.totalEvents).toBe(1)
      expect(metrics.criticalEvents).toBe(0) // high severity, not critical
    })

    it('should check failed logins', async () => {
      const failedLogins = [
        { ipAddress: '192.168.1.1', _count: 5 },
        { ipAddress: '192.168.1.2', _count: 3 }
      ]

      // Setup all required mocks
      mockPrisma.auditLog.groupBy.mockResolvedValue(failedLogins)
      mockPrisma.auditLog.findMany.mockResolvedValue([])
      mockPrisma.auditLog.count.mockResolvedValue(0)
      mockPrisma.securityAlert.count.mockResolvedValue(0)
      mockPrisma.securityAlert.findMany.mockResolvedValue([])
      mockPrisma.userSession.findMany.mockResolvedValue([])
      mockPrisma.session.findMany.mockResolvedValue([])
      mockPrisma.securityEvent.create.mockResolvedValue({ id: 1 })
      mockPrisma.securityAlert.create.mockResolvedValue({ id: 1 })
      
      await securityMonitor.start()
      
      jest.advanceTimersByTime(SECURITY_MONITOR_CONFIG.REAL_TIME_CHECK_INTERVAL)
      await Promise.resolve()
      
      expect(mockPrisma.auditLog.groupBy).toHaveBeenCalled()
    })
  })

  describe('Periodic Analysis', () => {
    it('should perform periodic security analysis', async () => {
      mockAnalyzeSecurityLogs.mockResolvedValue({
        suspiciousIps: ['192.168.1.100'],
        repeatedFailures: [{ userId: 'user1', count: 10 }],
        securityViolations: []
      })
      mockPrisma.securityAlert.create.mockResolvedValue({ id: 1 })
      mockPrisma.userSession.findMany.mockResolvedValue([])
      mockPrisma.session.findMany.mockResolvedValue([])
      
      await securityMonitor.start()
      
      jest.advanceTimersByTime(SECURITY_MONITOR_CONFIG.PERIODIC_ANALYSIS_INTERVAL)
      await Promise.resolve()
      
      expect(mockAnalyzeSecurityLogs).toHaveBeenCalled()
      expect(mockPrisma.securityAlert.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'suspicious_ips_detected',
            severity: 'medium'
          })
        })
      )
    })

    it('should create alerts for critical security violations', async () => {
      mockAnalyzeSecurityLogs.mockResolvedValue({
        suspiciousIps: [],
        repeatedFailures: [],
        securityViolations: [
          { type: 'SQL_INJECTION', severity: 'critical' },
          { type: 'XSS_ATTACK', severity: 'critical' }
        ]
      })
      mockPrisma.securityAlert.create.mockResolvedValue({ id: 1 })
      mockPrisma.session.findMany.mockResolvedValue([])
      
      await securityMonitor.start()
      
      jest.advanceTimersByTime(SECURITY_MONITOR_CONFIG.PERIODIC_ANALYSIS_INTERVAL)
      await Promise.resolve()
      
      expect(mockPrisma.securityAlert.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'critical_security_violations',
            severity: 'critical'
          })
        })
      )
    })
  })

  describe('Daily Reports', () => {
    it('should generate daily security report', async () => {
      const mockReport = {
        totalEvents: 100,
        criticalEvents: 5,
        resolvedAlerts: 10,
        summary: 'Daily security summary'
      }
      
      mockGenerateSecurityReport.mockResolvedValue(mockReport)
      mockPrisma.securityAlert.create.mockResolvedValue({ id: 1 })
      
      await securityMonitor.start()
      
      jest.advanceTimersByTime(SECURITY_MONITOR_CONFIG.DAILY_REPORT_INTERVAL)
      await Promise.resolve()
      
      expect(mockGenerateSecurityReport).toHaveBeenCalled()
      expect(mockPrisma.securityAlert.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'daily_security_report',
            severity: 'low'
          })
        })
      )
    })
  })

  describe('Error Handling', () => {
    it('should handle errors in real-time check gracefully', async () => {
      mockPrisma.auditLog.groupBy.mockRejectedValue(new Error('Database error'))
      
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      
      // Setup other mocks to avoid cascading errors
      mockPrisma.auditLog.findMany.mockResolvedValue([])
      mockPrisma.auditLog.count.mockResolvedValue(0)
      mockPrisma.securityAlert.count.mockResolvedValue(0)
      mockPrisma.securityAlert.findMany.mockResolvedValue([])
      mockPrisma.userSession.findMany.mockResolvedValue([])
      mockPrisma.session.findMany.mockResolvedValue([])
      mockPrisma.securityEvent.create.mockResolvedValue({ id: 1 })
      mockPrisma.securityAlert.create.mockResolvedValue({ id: 1 })
      
      await securityMonitor.start()
      
      jest.advanceTimersByTime(SECURITY_MONITOR_CONFIG.REAL_TIME_CHECK_INTERVAL)
      await Promise.resolve()
      
      expect(consoleSpy).toHaveBeenCalledWith(
        'Erro na verificação em tempo real:',
        expect.any(Error)
      )
      
      consoleSpy.mockRestore()
    })

    it('should handle errors in periodic analysis gracefully', async () => {
      mockAnalyzeSecurityLogs.mockRejectedValue(new Error('Analysis error'))
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      
      await securityMonitor.start()
      
      jest.advanceTimersByTime(SECURITY_MONITOR_CONFIG.PERIODIC_ANALYSIS_INTERVAL)
      await Promise.resolve()
      
      expect(consoleSpy).toHaveBeenCalledWith(
        'Erro na análise periódica:',
        expect.any(Error)
      )
      
      consoleSpy.mockRestore()
    })
  })

  describe('Configuration', () => {
    it('should have correct configuration values', () => {
      expect(SECURITY_MONITOR_CONFIG.REAL_TIME_CHECK_INTERVAL).toBe(30 * 1000)
      expect(SECURITY_MONITOR_CONFIG.PERIODIC_ANALYSIS_INTERVAL).toBe(5 * 60 * 1000)
      expect(SECURITY_MONITOR_CONFIG.DAILY_REPORT_INTERVAL).toBe(24 * 60 * 60 * 1000)
      expect(SECURITY_MONITOR_CONFIG.FAILED_LOGIN_THRESHOLD).toBe(5)
      expect(SECURITY_MONITOR_CONFIG.SUSPICIOUS_IP_THRESHOLD).toBe(10)
      expect(SECURITY_MONITOR_CONFIG.HIGH_RISK_SESSION_THRESHOLD).toBe(3)
    })
  })
})