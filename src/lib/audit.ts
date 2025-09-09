import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'

/**
 * Interface para dados de log de auditoria
 */
export interface AuditLogData {
  userId: string
  action: string
  resource: string
  resourceId?: string
  oldValues?: Record<string, unknown>
  newValues?: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
}

/**
 * Cria um log de auditoria
 * @param data - Dados do log de auditoria
 */
export async function logAuditAction(data: AuditLogData): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: data.userId,
        action: data.action,
        resource: data.resource,
        resourceId: data.resourceId || null,
        oldValues: data.oldValues ? JSON.stringify(data.oldValues) : Prisma.DbNull,
        newValues: data.newValues ? JSON.stringify(data.newValues) : Prisma.DbNull,
        ipAddress: data.ipAddress || null,
        userAgent: data.userAgent || null,
        timestamp: new Date()
      }
    })
  } catch (error) {
    console.error('Erro ao criar log de auditoria:', error)
    // Não relançar o erro para não quebrar o fluxo principal
  }
}

/**
 * Cria um log de auditoria com informações da requisição
 * @param request - Objeto Request do Next.js
 * @param data - Dados do log de auditoria
 */
export async function logAuditActionWithRequest(
  request: Request,
  data: Omit<AuditLogData, 'ipAddress' | 'userAgent'>
): Promise<void> {
  const ipAddress = request.headers.get('x-forwarded-for') || 
                   request.headers.get('x-real-ip') || 
                   'unknown'
  const userAgent = request.headers.get('user-agent') || 'unknown'

  await logAuditAction({
    ...data,
    ipAddress,
    userAgent
  })
}

/**
 * Tipos de ações de auditoria
 */
export const AUDIT_ACTIONS = {
  // Ações de usuário
  USER_CREATED: 'USER_CREATED',
  USER_UPDATED: 'USER_UPDATED',
  USER_DELETED: 'USER_DELETED',
  USER_STATUS_CHANGED: 'USER_STATUS_CHANGED',
  USER_ROLE_ASSIGNED: 'USER_ROLE_ASSIGNED',
  USER_ROLE_REMOVED: 'USER_ROLE_REMOVED',
  
  // Ações de role
  ROLE_CREATED: 'ROLE_CREATED',
  ROLE_UPDATED: 'ROLE_UPDATED',
  ROLE_DELETED: 'ROLE_DELETED',
  ROLE_PERMISSION_ASSIGNED: 'ROLE_PERMISSION_ASSIGNED',
  ROLE_PERMISSION_REMOVED: 'ROLE_PERMISSION_REMOVED',
  
  // Ações de permissão
  PERMISSION_CREATED: 'PERMISSION_CREATED',
  PERMISSION_UPDATED: 'PERMISSION_UPDATED',
  PERMISSION_DELETED: 'PERMISSION_DELETED',
  
  // Ações de autenticação
  LOGIN: 'LOGIN',
  LOGOUT: 'LOGOUT',
  LOGIN_FAILED: 'LOGIN_FAILED',
  LOGIN_ATTEMPT: 'LOGIN_ATTEMPT',
  PASSWORD_CHANGED: 'PASSWORD_CHANGED',
  PASSWORD_RESET_REQUESTED: 'PASSWORD_RESET_REQUESTED',
  PASSWORD_RESET_COMPLETED: 'PASSWORD_RESET_COMPLETED',
  
  // Ações de 2FA
  '2FA_ENABLED': '2FA_ENABLED',
  '2FA_DISABLED': '2FA_DISABLED',
  '2FA_SETUP_STARTED': '2FA_SETUP_STARTED',
  '2FA_VERIFY_SUCCESS': '2FA_VERIFY_SUCCESS',
  '2FA_VERIFY_FAILED': '2FA_VERIFY_FAILED',
  '2FA_VERIFY_BLOCKED': '2FA_VERIFY_BLOCKED',
  '2FA_ENABLE_FAILED': '2FA_ENABLE_FAILED',
  '2FA_DISABLE_FAILED': '2FA_DISABLE_FAILED',
  'BACKUP_CODES_GENERATED': 'BACKUP_CODES_GENERATED',
  'BACKUP_CODES_REGENERATED': 'BACKUP_CODES_REGENERATED',
  'BACKUP_CODES_REGENERATE_FAILED': 'BACKUP_CODES_REGENERATE_FAILED',
  
  // Ações de segurança
  SECURITY_VIOLATION: 'SECURITY_VIOLATION',
  SUSPICIOUS_ACTIVITY: 'SUSPICIOUS_ACTIVITY',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  CORS_VIOLATION: 'CORS_VIOLATION',
  UNAUTHORIZED_ACCESS: 'UNAUTHORIZED_ACCESS',
  PRIVILEGE_ESCALATION_ATTEMPT: 'PRIVILEGE_ESCALATION_ATTEMPT',
  SESSION_HIJACK_ATTEMPT: 'SESSION_HIJACK_ATTEMPT',
  BRUTE_FORCE_ATTEMPT: 'BRUTE_FORCE_ATTEMPT',
  SQL_INJECTION_ATTEMPT: 'SQL_INJECTION_ATTEMPT',
  XSS_ATTEMPT: 'XSS_ATTEMPT',
  
  // Ações de sistema
  SYSTEM_CONFIG_UPDATED: 'SYSTEM_CONFIG_UPDATED',
  BACKUP_CREATED: 'BACKUP_CREATED',
  BACKUP_RESTORED: 'BACKUP_RESTORED',
  SYSTEM_MAINTENANCE_START: 'SYSTEM_MAINTENANCE_START',
  SYSTEM_MAINTENANCE_END: 'SYSTEM_MAINTENANCE_END'
} as const

/**
 * Tipos de recursos de auditoria
 */
export const AUDIT_RESOURCES = {
  USER: 'USER',
  ROLE: 'ROLE',
  PERMISSION: 'PERMISSION',
  SYSTEM: 'SYSTEM',
  AUTH: 'AUTH',
  SECURITY: 'SECURITY',
  SESSION: 'SESSION',
  API: 'API'
} as const

/**
 * Helper para criar logs de auditoria específicos
 */
export const auditHelpers = {
  /**
   * Versões com Request para capturar IP e User-Agent automaticamente
   */
  withRequest: {
    /**
     * Log para criação de usuário
     */
    userCreated: (request: Request, userId: string, targetUserId: string, userData: Record<string, unknown>) => 
      logAuditActionWithRequest(request, {
        userId,
        action: AUDIT_ACTIONS.USER_CREATED,
        resource: AUDIT_RESOURCES.USER,
        resourceId: targetUserId,
        newValues: userData
      }),

    /**
     * Log para atualização de usuário
     */
    userUpdated: (request: Request, userId: string, targetUserId: string, oldData: Record<string, unknown>, newData: Record<string, unknown>) => 
      logAuditActionWithRequest(request, {
        userId,
        action: AUDIT_ACTIONS.USER_UPDATED,
        resource: AUDIT_RESOURCES.USER,
        resourceId: targetUserId,
        oldValues: oldData,
        newValues: newData
      }),

    /**
     * Log para exclusão de usuário
     */
    userDeleted: (request: Request, userId: string, targetUserId: string, userData: Record<string, unknown>) => 
      logAuditActionWithRequest(request, {
        userId,
        action: AUDIT_ACTIONS.USER_DELETED,
        resource: AUDIT_RESOURCES.USER,
        resourceId: targetUserId,
        oldValues: userData
      }),

    /**
     * Log para login
     */
    login: (request: Request, userId: string) => 
      logAuditActionWithRequest(request, {
        userId,
        action: AUDIT_ACTIONS.LOGIN,
        resource: AUDIT_RESOURCES.AUTH,
        resourceId: userId
      }),

    /**
     * Log para logout
     */
    logout: (request: Request, userId: string) => 
      logAuditActionWithRequest(request, {
        userId,
        action: AUDIT_ACTIONS.LOGOUT,
        resource: AUDIT_RESOURCES.AUTH,
        resourceId: userId
      })
  },
  /**
   * Log para criação de usuário
   */
  userCreated: (userId: string, targetUserId: string, userData: Record<string, unknown>) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.USER_CREATED,
      resource: AUDIT_RESOURCES.USER,
      resourceId: targetUserId,
      newValues: userData
    }),

  /**
   * Log para atualização de usuário
   */
  userUpdated: (userId: string, targetUserId: string, oldData: Record<string, unknown>, newData: Record<string, unknown>) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.USER_UPDATED,
      resource: AUDIT_RESOURCES.USER,
      resourceId: targetUserId,
      oldValues: oldData,
      newValues: newData
    }),

  /**
   * Log para exclusão de usuário
   */
  userDeleted: (userId: string, targetUserId: string, userData: Record<string, unknown>) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.USER_DELETED,
      resource: AUDIT_RESOURCES.USER,
      resourceId: targetUserId,
      oldValues: userData
    }),

  /**
   * Log para login
   */
  login: (userId: string, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.LOGIN,
      resource: AUDIT_RESOURCES.AUTH,
      resourceId: userId,
      ipAddress,
      userAgent
    }),

  /**
   * Log para logout
   */
  logout: (userId: string, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.LOGOUT,
      resource: AUDIT_RESOURCES.AUTH,
      resourceId: userId,
      ipAddress,
      userAgent
    })
}

/**
 * Funções específicas para monitoramento de segurança
 */
export const securityAudit = {
  /**
   * Log de violação de segurança
   */
  securityViolation: (userId: string, violationType: string, details: Record<string, unknown>, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.SECURITY_VIOLATION,
      resource: AUDIT_RESOURCES.SECURITY,
      newValues: { violationType, ...details },
      ipAddress,
      userAgent
    }),

  /**
   * Log de atividade suspeita
   */
  suspiciousActivity: (userId: string, activityType: string, details: Record<string, unknown>, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.SUSPICIOUS_ACTIVITY,
      resource: AUDIT_RESOURCES.SECURITY,
      newValues: { activityType, ...details },
      ipAddress,
      userAgent
    }),

  /**
   * Log de rate limit excedido
   */
  rateLimitExceeded: (userId: string, endpoint: string, limit: number, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.RATE_LIMIT_EXCEEDED,
      resource: AUDIT_RESOURCES.API,
      newValues: { endpoint, limit, timestamp: new Date().toISOString() },
      ipAddress,
      userAgent
    }),

  /**
   * Log de violação CORS
   */
  corsViolation: (userId: string, origin: string, endpoint: string, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.CORS_VIOLATION,
      resource: AUDIT_RESOURCES.SECURITY,
      newValues: { origin, endpoint, timestamp: new Date().toISOString() },
      ipAddress,
      userAgent
    }),

  /**
   * Log de acesso não autorizado
   */
  unauthorizedAccess: (userId: string, resource: string, action: string, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.UNAUTHORIZED_ACCESS,
      resource: AUDIT_RESOURCES.SECURITY,
      newValues: { attemptedResource: resource, attemptedAction: action },
      ipAddress,
      userAgent
    }),

  /**
   * Log de tentativa de escalação de privilégios
   */
  privilegeEscalationAttempt: (userId: string, targetRole: string, currentRole: string, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.PRIVILEGE_ESCALATION_ATTEMPT,
      resource: AUDIT_RESOURCES.SECURITY,
      newValues: { targetRole, currentRole },
      ipAddress,
      userAgent
    }),

  /**
   * Log de tentativa de sequestro de sessão
   */
  sessionHijackAttempt: (userId: string, sessionId: string, suspiciousIp: string, originalIp: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.SESSION_HIJACK_ATTEMPT,
      resource: AUDIT_RESOURCES.SESSION,
      resourceId: sessionId,
      newValues: { suspiciousIp, originalIp },
      ipAddress: suspiciousIp,
      userAgent
    }),

  /**
   * Log de tentativa de força bruta
   */
  bruteForceAttempt: (userId: string, targetResource: string, attemptCount: number, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.BRUTE_FORCE_ATTEMPT,
      resource: AUDIT_RESOURCES.SECURITY,
      newValues: { targetResource, attemptCount, timestamp: new Date().toISOString() },
      ipAddress,
      userAgent
    }),

  /**
   * Log de tentativa de SQL injection
   */
  sqlInjectionAttempt: (userId: string, query: string, endpoint: string, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.SQL_INJECTION_ATTEMPT,
      resource: AUDIT_RESOURCES.SECURITY,
      newValues: { suspiciousQuery: query, endpoint },
      ipAddress,
      userAgent
    }),

  /**
   * Log de tentativa de XSS
   */
  xssAttempt: (userId: string, payload: string, endpoint: string, ipAddress?: string, userAgent?: string) => 
    logAuditAction({
      userId,
      action: AUDIT_ACTIONS.XSS_ATTEMPT,
      resource: AUDIT_RESOURCES.SECURITY,
      newValues: { suspiciousPayload: payload, endpoint },
      ipAddress,
      userAgent
    })
}

/**
 * Função para analisar logs de segurança e detectar padrões suspeitos
 */
export async function analyzeSecurityLogs(timeWindow: number = 3600000): Promise<{
  suspiciousIps: string[],
  repeatedFailures: Array<{ userId: string, count: number }>,
  securityViolations: Array<{ type: string, count: number }>
}> {
  try {
    const since = new Date(Date.now() - timeWindow)
    
    // Buscar logs de segurança recentes
    const securityLogs = await prisma.auditLog.findMany({
      where: {
        timestamp: { gte: since },
        action: {
          in: [
            AUDIT_ACTIONS.LOGIN_FAILED,
            AUDIT_ACTIONS.SECURITY_VIOLATION,
            AUDIT_ACTIONS.SUSPICIOUS_ACTIVITY,
            AUDIT_ACTIONS.RATE_LIMIT_EXCEEDED,
            AUDIT_ACTIONS.CORS_VIOLATION,
            AUDIT_ACTIONS.UNAUTHORIZED_ACCESS,
            AUDIT_ACTIONS.BRUTE_FORCE_ATTEMPT,
            AUDIT_ACTIONS.SQL_INJECTION_ATTEMPT,
            AUDIT_ACTIONS.XSS_ATTEMPT
          ]
        }
      },
      select: {
        userId: true,
        action: true,
        ipAddress: true,
        newValues: true
      }
    })

    // Analisar IPs suspeitos (múltiplas tentativas de diferentes usuários)
    const ipCounts = new Map<string, Set<string>>()
    const userFailures = new Map<string, number>()
    const violationTypes = new Map<string, number>()

    securityLogs.forEach(log => {
      if (log.ipAddress) {
        if (!ipCounts.has(log.ipAddress)) {
          ipCounts.set(log.ipAddress, new Set())
        }
        ipCounts.get(log.ipAddress)!.add(log.userId)
      }

      // Contar falhas por usuário
      if (log.action === AUDIT_ACTIONS.LOGIN_FAILED) {
        userFailures.set(log.userId, (userFailures.get(log.userId) || 0) + 1)
      }

      // Contar tipos de violação
      violationTypes.set(log.action, (violationTypes.get(log.action) || 0) + 1)
    })

    // IPs com tentativas em múltiplos usuários (possível ataque)
    const suspiciousIps = Array.from(ipCounts.entries())
      .filter(([_, userSet]) => userSet.size >= 3)
      .map(([ip]) => ip)

    // Usuários com muitas falhas
    const repeatedFailures = Array.from(userFailures.entries())
      .filter(([_, count]) => count >= 5)
      .map(([userId, count]) => ({ userId, count }))

    // Tipos de violação mais comuns
    const securityViolations = Array.from(violationTypes.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)

    return {
      suspiciousIps,
      repeatedFailures,
      securityViolations
    }
  } catch (error) {
    console.error('Erro ao analisar logs de segurança:', error)
    return {
      suspiciousIps: [],
      repeatedFailures: [],
      securityViolations: []
    }
  }
}

/**
 * Função para gerar relatório de segurança
 */
export async function generateSecurityReport(days: number = 7): Promise<{
  totalEvents: number,
  criticalEvents: number,
  topThreats: Array<{ type: string, count: number }>,
  affectedUsers: number,
  suspiciousIps: string[],
  recommendations: string[]
}> {
  try {
    const since = new Date(Date.now() - (days * 24 * 60 * 60 * 1000))
    
    const securityEvents = await prisma.auditLog.findMany({
      where: {
        timestamp: { gte: since },
        resource: AUDIT_RESOURCES.SECURITY
      },
      select: {
        action: true,
        userId: true,
        ipAddress: true
      }
    })

    const totalEvents = securityEvents.length
    const criticalActions = [
      AUDIT_ACTIONS.SQL_INJECTION_ATTEMPT,
      AUDIT_ACTIONS.XSS_ATTEMPT,
      AUDIT_ACTIONS.PRIVILEGE_ESCALATION_ATTEMPT,
      AUDIT_ACTIONS.SESSION_HIJACK_ATTEMPT
    ]
    
    const criticalEvents = securityEvents.filter(event => 
      criticalActions.includes(event.action as any)
    ).length

    // Contar tipos de ameaças
    const threatCounts = new Map<string, number>()
    const uniqueUsers = new Set<string>()
    const uniqueIps = new Set<string>()

    securityEvents.forEach(event => {
      threatCounts.set(event.action, (threatCounts.get(event.action) || 0) + 1)
      uniqueUsers.add(event.userId)
      if (event.ipAddress) uniqueIps.add(event.ipAddress)
    })

    const topThreats = Array.from(threatCounts.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)

    // Gerar recomendações baseadas nos dados
    const recommendations: string[] = []
    
    if (criticalEvents > 0) {
      recommendations.push('Investigar imediatamente eventos críticos de segurança')
    }
    
    if (uniqueIps.size > totalEvents * 0.8) {
      recommendations.push('Alto número de IPs únicos - considerar implementar geoblocking')
    }
    
    if (threatCounts.get(AUDIT_ACTIONS.BRUTE_FORCE_ATTEMPT) || 0 > 10) {
      recommendations.push('Múltiplas tentativas de força bruta - revisar políticas de bloqueio')
    }
    
    if (threatCounts.get(AUDIT_ACTIONS.RATE_LIMIT_EXCEEDED) || 0 > 50) {
      recommendations.push('Rate limiting frequentemente excedido - considerar ajustar limites')
    }

    return {
      totalEvents,
      criticalEvents,
      topThreats,
      affectedUsers: uniqueUsers.size,
      suspiciousIps: Array.from(uniqueIps),
      recommendations
    }
  } catch (error) {
    console.error('Erro ao gerar relatório de segurança:', error)
    return {
      totalEvents: 0,
      criticalEvents: 0,
      topThreats: [],
      affectedUsers: 0,
      suspiciousIps: [],
      recommendations: ['Erro ao gerar relatório - verificar logs do sistema']
    }
  }
}