import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest } from 'next/server'
import { securityAudit } from '@/lib/audit'
// Usando Web Crypto API ao invés do módulo crypto do Node.js para compatibilidade com Edge Runtime

/**
 * Configurações de segurança de sessão
 */
export const SESSION_SECURITY_CONFIG = {
  // Tempo máximo de inatividade (em milissegundos)
  MAX_IDLE_TIME: 30 * 60 * 1000, // 30 minutos
  
  // Número máximo de sessões concorrentes por usuário
  MAX_CONCURRENT_SESSIONS: 3,
  
  // Tempo para detectar mudança suspeita de localização (em milissegundos)
  LOCATION_CHANGE_THRESHOLD: 60 * 60 * 1000, // 1 hora
  
  // Distância máxima permitida entre IPs (em km) sem alerta
  MAX_IP_DISTANCE: 100,
  
  // Tempo mínimo entre logins do mesmo usuário (em milissegundos)
  MIN_LOGIN_INTERVAL: 5 * 1000, // 5 segundos
  
  // Número máximo de tentativas de login por IP por hora
  MAX_LOGIN_ATTEMPTS_PER_IP: 10,
  
  // Tempo de bloqueio após exceder tentativas (em milissegundos)
  LOCKOUT_DURATION: 60 * 60 * 1000, // 1 hora
}

/**
 * Interface para dados de sessão estendidos
 */
interface SessionData {
  userId: string
  sessionId: string
  ipAddress: string
  userAgent: string
  location?: {
    country?: string
    city?: string
    latitude?: number
    longitude?: number
  }
  createdAt: Date
  lastActivity: Date
  isActive: boolean
  deviceFingerprint: string
}

/**
 * Interface para análise de risco de sessão
 */
interface SessionRiskAnalysis {
  riskLevel: 'low' | 'medium' | 'high' | 'critical'
  score: number
  factors: string[]
  recommendations: string[]
}

/**
 * Classe para gerenciamento avançado de segurança de sessões
 */
export class SessionSecurityManager {
  /**
   * Valida uma sessão com verificações de segurança avançadas
   */
  static async validateSession(
    request: NextRequest,
    requireRevalidation: boolean = false
  ): Promise<{
    isValid: boolean
    session: any
    riskAnalysis: SessionRiskAnalysis
    actions: string[]
  }> {
    try {
      const session = await auth()
      
      if (!session?.user?.id) {
        return {
          isValid: false,
          session: null,
          riskAnalysis: {
            riskLevel: 'critical',
            score: 100,
            factors: ['No valid session'],
            recommendations: ['Redirect to login']
          },
          actions: ['redirect_login']
        }
      }

      const ipAddress = this.getClientIP(request)
      const userAgent = request.headers.get('user-agent') || ''
      const deviceFingerprint = await this.generateDeviceFingerprint(request)

      // Buscar dados da sessão atual
      const sessionData = await this.getSessionData(session.user.id, ipAddress)
      
      // Análise de risco
      const riskAnalysis = await this.analyzeSessionRisk(
        session.user.id,
        ipAddress,
        userAgent,
        deviceFingerprint,
        sessionData
      )

      // Verificações de segurança
      const securityChecks = await this.performSecurityChecks(
        session.user.id,
        ipAddress,
        userAgent,
        deviceFingerprint,
        sessionData
      )

      // Atualizar atividade da sessão
      await this.updateSessionActivity(session.user.id, ipAddress, userAgent)

      // Determinar ações baseadas no risco
      const actions = this.determineSecurityActions(riskAnalysis, securityChecks)

      return {
        isValid: securityChecks.isValid,
        session,
        riskAnalysis,
        actions
      }
    } catch (error) {
      console.error('Erro na validação de sessão:', error)
      return {
        isValid: false,
        session: null,
        riskAnalysis: {
          riskLevel: 'critical',
          score: 100,
          factors: ['Validation error'],
          recommendations: ['System check required']
        },
        actions: ['system_alert']
      }
    }
  }

  /**
   * Analisa o risco de uma sessão
   */
  private static async analyzeSessionRisk(
    userId: string,
    ipAddress: string,
    userAgent: string,
    deviceFingerprint: string,
    sessionData: SessionData | null
  ): Promise<SessionRiskAnalysis> {
    let score = 0
    const factors: string[] = []
    const recommendations: string[] = []

    // Verificar IP conhecido
    const knownIPs = await this.getUserKnownIPs(userId)
    if (!knownIPs.includes(ipAddress)) {
      score += 30
      factors.push('Unknown IP address')
      recommendations.push('Verify user identity')
    }

    // Verificar dispositivo conhecido
    const knownDevices = await this.getUserKnownDevices(userId)
    if (!knownDevices.includes(deviceFingerprint)) {
      score += 25
      factors.push('Unknown device')
      recommendations.push('Device verification required')
    }

    // Verificar mudança rápida de localização
    const lastLocation = await this.getLastKnownLocation(userId)
    if (lastLocation) {
      const distance = await this.calculateIPDistance(lastLocation.ipAddress, ipAddress)
      const timeDiff = Date.now() - lastLocation.timestamp.getTime()
      
      if (distance > SESSION_SECURITY_CONFIG.MAX_IP_DISTANCE && 
          timeDiff < SESSION_SECURITY_CONFIG.LOCATION_CHANGE_THRESHOLD) {
        score += 40
        factors.push('Suspicious location change')
        recommendations.push('Verify user location')
      }
    }

    // Verificar sessões concorrentes
    const activeSessions = await this.getActiveSessionsCount(userId)
    if (activeSessions > SESSION_SECURITY_CONFIG.MAX_CONCURRENT_SESSIONS) {
      score += 20
      factors.push('Too many concurrent sessions')
      recommendations.push('Terminate old sessions')
    }

    // Verificar padrões de uso suspeitos
    const suspiciousActivity = await this.detectSuspiciousActivity(userId, ipAddress)
    if (suspiciousActivity.length > 0) {
      score += 35
      factors.push(...suspiciousActivity)
      recommendations.push('Enhanced monitoring required')
    }

    // Verificar tentativas de login recentes
    const recentFailedAttempts = await this.getRecentFailedAttempts(userId, ipAddress)
    if (recentFailedAttempts > 3) {
      score += 15
      factors.push('Recent failed login attempts')
      recommendations.push('Monitor for brute force')
    }

    // Determinar nível de risco
    let riskLevel: 'low' | 'medium' | 'high' | 'critical'
    if (score >= 80) riskLevel = 'critical'
    else if (score >= 60) riskLevel = 'high'
    else if (score >= 30) riskLevel = 'medium'
    else riskLevel = 'low'

    return {
      riskLevel,
      score,
      factors,
      recommendations
    }
  }

  /**
   * Realiza verificações de segurança da sessão
   */
  private static async performSecurityChecks(
    userId: string,
    ipAddress: string,
    userAgent: string,
    deviceFingerprint: string,
    sessionData: SessionData | null
  ): Promise<{ isValid: boolean; violations: string[] }> {
    const violations: string[] = []

    // Verificar se o usuário está ativo
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isActive: true, lockedUntil: true }
    })

    if (!user?.isActive) {
      violations.push('User account is inactive')
    }

    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      violations.push('User account is locked')
    }

    // Verificar tempo de inatividade
    if (sessionData) {
      const inactiveTime = Date.now() - sessionData.lastActivity.getTime()
      if (inactiveTime > SESSION_SECURITY_CONFIG.MAX_IDLE_TIME) {
        violations.push('Session expired due to inactivity')
      }
    }

    // Verificar se o IP está na lista negra
    const isBlacklisted = await this.isIPBlacklisted(ipAddress)
    if (isBlacklisted) {
      violations.push('IP address is blacklisted')
    }

    // Verificar rate limiting
    const isRateLimited = await this.checkRateLimit(userId, ipAddress)
    if (isRateLimited) {
      violations.push('Rate limit exceeded')
    }

    return {
      isValid: violations.length === 0,
      violations
    }
  }

  /**
   * Determina ações de segurança baseadas na análise de risco
   */
  private static determineSecurityActions(
    riskAnalysis: SessionRiskAnalysis,
    securityChecks: { isValid: boolean; violations: string[] }
  ): string[] {
    const actions: string[] = []

    if (!securityChecks.isValid) {
      actions.push('terminate_session')
      actions.push('redirect_login')
    }

    switch (riskAnalysis.riskLevel) {
      case 'critical':
        actions.push('terminate_all_sessions')
        actions.push('require_2fa')
        actions.push('notify_admin')
        actions.push('log_security_event')
        break
      
      case 'high':
        actions.push('require_2fa')
        actions.push('enhanced_monitoring')
        actions.push('log_security_event')
        break
      
      case 'medium':
        actions.push('enhanced_monitoring')
        actions.push('log_activity')
        break
      
      case 'low':
        actions.push('log_activity')
        break
    }

    return actions
  }

  /**
   * Executa ações de segurança
   */
  static async executeSecurityActions(
    userId: string,
    actions: string[],
    context: {
      ipAddress: string
      userAgent: string
      riskAnalysis: SessionRiskAnalysis
    }
  ): Promise<void> {
    for (const action of actions) {
      try {
        switch (action) {
          case 'terminate_session':
            await this.terminateUserSession(userId, context.ipAddress)
            break
          
          case 'terminate_all_sessions':
            await this.terminateAllUserSessions(userId)
            break
          
          case 'require_2fa':
            await this.flagFor2FAVerification(userId)
            break
          
          case 'enhanced_monitoring':
            await this.enableEnhancedMonitoring(userId)
            break
          
          case 'log_security_event':
            await securityAudit.securityViolation(
              userId,
              'session_risk_detected',
              {
                riskLevel: context.riskAnalysis.riskLevel,
                score: context.riskAnalysis.score,
                factors: context.riskAnalysis.factors
              },
              context.ipAddress,
              context.userAgent
            )
            break
          
          case 'notify_admin':
            await this.notifyAdministrators(userId, context.riskAnalysis)
            break
          
          case 'log_activity':
            await this.logSessionActivity(userId, context)
            break
        }
      } catch (error) {
        console.error(`Erro ao executar ação de segurança ${action}:`, error)
      }
    }
  }

  /**
   * Obtém o IP do cliente
   */
  private static getClientIP(request: NextRequest): string {
    const forwarded = request.headers.get('x-forwarded-for')
    const realIP = request.headers.get('x-real-ip')
    const remoteAddr = request.headers.get('remote-addr')
    
    if (forwarded) {
      return forwarded.split(',')[0].trim()
    }
    
    return realIP || remoteAddr || 'unknown'
  }

  /**
   * Gera fingerprint do dispositivo
   */
  private static async generateDeviceFingerprint(request: NextRequest): Promise<string> {
    const userAgent = request.headers.get('user-agent') || ''
    const acceptLanguage = request.headers.get('accept-language') || ''
    const acceptEncoding = request.headers.get('accept-encoding') || ''
    
    const fingerprint = `${userAgent}|${acceptLanguage}|${acceptEncoding}`
    
    // Usando Web Crypto API para compatibilidade com Edge Runtime
    const encoder = new TextEncoder()
    const data = encoder.encode(fingerprint)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  }

  /**
   * Obtém dados da sessão
   */
  private static async getSessionData(userId: string, ipAddress: string): Promise<SessionData | null> {
    try {
      const session = await prisma.userSession.findFirst({
        where: {
          userId,
          ipAddress,
          isActive: true
        },
        orderBy: { lastActivity: 'desc' }
      })

      if (!session) return null

      return {
        userId: session.userId,
        sessionId: session.id,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent || '',
        createdAt: session.createdAt,
        lastActivity: session.lastActivity,
        isActive: session.isActive,
        deviceFingerprint: session.deviceFingerprint || ''
      }
    } catch (error) {
      console.error('Erro ao obter dados da sessão:', error)
      return null
    }
  }

  /**
   * Atualiza atividade da sessão
   */
  private static async updateSessionActivity(
    userId: string,
    ipAddress: string,
    userAgent: string
  ): Promise<void> {
    try {
      await prisma.userSession.upsert({
        where: {
          userId_ipAddress: {
            userId,
            ipAddress
          }
        },
        update: {
          lastActivity: new Date(),
          userAgent
        },
        create: {
          userId,
          ipAddress,
          userAgent,
          deviceFingerprint: Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join(''),
          createdAt: new Date(),
          lastActivity: new Date(),
          isActive: true
        }
      })
    } catch (error) {
      console.error('Erro ao atualizar atividade da sessão:', error)
    }
  }

  /**
   * Obtém IPs conhecidos do usuário
   */
  private static async getUserKnownIPs(userId: string): Promise<string[]> {
    try {
      const sessions = await prisma.userSession.findMany({
        where: { userId },
        select: { ipAddress: true },
        distinct: ['ipAddress']
      })
      
      return sessions.map(s => s.ipAddress)
    } catch (error) {
      console.error('Erro ao obter IPs conhecidos:', error)
      return []
    }
  }

  /**
   * Obtém dispositivos conhecidos do usuário
   */
  private static async getUserKnownDevices(userId: string): Promise<string[]> {
    try {
      const sessions = await prisma.userSession.findMany({
        where: { userId },
        select: { deviceFingerprint: true },
        distinct: ['deviceFingerprint']
      })
      
      return sessions.map(s => s.deviceFingerprint).filter(Boolean)
    } catch (error) {
      console.error('Erro ao obter dispositivos conhecidos:', error)
      return []
    }
  }

  /**
   * Obtém última localização conhecida
   */
  private static async getLastKnownLocation(userId: string): Promise<{
    ipAddress: string
    timestamp: Date
  } | null> {
    try {
      const session = await prisma.userSession.findFirst({
        where: { userId },
        orderBy: { lastActivity: 'desc' },
        select: { ipAddress: true, lastActivity: true }
      })
      
      return session ? {
        ipAddress: session.ipAddress,
        timestamp: session.lastActivity
      } : null
    } catch (error) {
      console.error('Erro ao obter última localização:', error)
      return null
    }
  }

  /**
   * Calcula distância entre IPs (simulado)
   */
  private static async calculateIPDistance(ip1: string, ip2: string): Promise<number> {
    // Em uma implementação real, você usaria um serviço de geolocalização
    // Por agora, retornamos uma distância simulada
    if (ip1 === ip2) return 0
    return Math.random() * 1000 // Distância aleatória para simulação
  }

  /**
   * Obtém contagem de sessões ativas
   */
  private static async getActiveSessionsCount(userId: string): Promise<number> {
    try {
      return await prisma.userSession.count({
        where: {
          userId,
          isActive: true,
          lastActivity: {
            gte: new Date(Date.now() - SESSION_SECURITY_CONFIG.MAX_IDLE_TIME)
          }
        }
      })
    } catch (error) {
      console.error('Erro ao contar sessões ativas:', error)
      return 0
    }
  }

  /**
   * Detecta atividade suspeita
   */
  private static async detectSuspiciousActivity(userId: string, ipAddress: string): Promise<string[]> {
    const suspicious: string[] = []
    
    try {
      // Verificar múltiplos logins em pouco tempo
      const recentLogins = await prisma.auditLog.count({
        where: {
          userId,
          action: 'LOGIN',
          timestamp: {
            gte: new Date(Date.now() - 60 * 60 * 1000) // Última hora
          }
        }
      })
      
      if (recentLogins > 5) {
        suspicious.push('Multiple logins in short time')
      }
      
      // Verificar atividade fora do horário normal
      const currentHour = new Date().getHours()
      if (currentHour < 6 || currentHour > 23) {
        suspicious.push('Activity outside normal hours')
      }
      
      return suspicious
    } catch (error) {
      console.error('Erro ao detectar atividade suspeita:', error)
      return []
    }
  }

  /**
   * Obtém tentativas de login falhadas recentes
   */
  private static async getRecentFailedAttempts(userId: string, ipAddress: string): Promise<number> {
    try {
      return await prisma.auditLog.count({
        where: {
          userId,
          action: 'LOGIN_FAILED',
          ipAddress,
          timestamp: {
            gte: new Date(Date.now() - 60 * 60 * 1000) // Última hora
          }
        }
      })
    } catch (error) {
      console.error('Erro ao obter tentativas falhadas:', error)
      return 0
    }
  }

  /**
   * Verifica se IP está na lista negra
   */
  private static async isIPBlacklisted(ipAddress: string): Promise<boolean> {
    try {
      const blacklisted = await prisma.ipBlacklist.findUnique({
        where: { ipAddress }
      })
      
      return !!blacklisted
    } catch (error) {
      // Se a tabela não existir, assumimos que não está na lista negra
      return false
    }
  }

  /**
   * Verifica rate limiting
   */
  private static async checkRateLimit(userId: string, ipAddress: string): Promise<boolean> {
    try {
      const attempts = await prisma.auditLog.count({
        where: {
          OR: [
            { userId },
            { ipAddress }
          ],
          timestamp: {
            gte: new Date(Date.now() - 60 * 60 * 1000) // Última hora
          }
        }
      })
      
      return attempts > SESSION_SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS_PER_IP
    } catch (error) {
      console.error('Erro ao verificar rate limit:', error)
      return false
    }
  }

  /**
   * Termina sessão do usuário
   */
  private static async terminateUserSession(userId: string, ipAddress: string): Promise<void> {
    try {
      await prisma.userSession.updateMany({
        where: {
          userId,
          ipAddress
        },
        data: {
          isActive: false
        }
      })
    } catch (error) {
      console.error('Erro ao terminar sessão:', error)
    }
  }

  /**
   * Termina todas as sessões do usuário
   */
  private static async terminateAllUserSessions(userId: string): Promise<void> {
    try {
      await prisma.userSession.updateMany({
        where: { userId },
        data: { isActive: false }
      })
    } catch (error) {
      console.error('Erro ao terminar todas as sessões:', error)
    }
  }

  /**
   * Marca usuário para verificação 2FA
   */
  private static async flagFor2FAVerification(userId: string): Promise<void> {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: {
          // Adicionar campo para forçar 2FA na próxima implementação
          // force2FA: true
        }
      })
    } catch (error) {
      console.error('Erro ao marcar para 2FA:', error)
    }
  }

  /**
   * Habilita monitoramento aprimorado
   */
  private static async enableEnhancedMonitoring(userId: string): Promise<void> {
    try {
      // Implementar lógica de monitoramento aprimorado
      console.log(`Monitoramento aprimorado habilitado para usuário ${userId}`)
    } catch (error) {
      console.error('Erro ao habilitar monitoramento:', error)
    }
  }

  /**
   * Notifica administradores
   */
  private static async notifyAdministrators(
    userId: string,
    riskAnalysis: SessionRiskAnalysis
  ): Promise<void> {
    try {
      // Implementar notificação para administradores
      console.log(`Alerta de segurança para usuário ${userId}:`, riskAnalysis)
    } catch (error) {
      console.error('Erro ao notificar administradores:', error)
    }
  }

  /**
   * Registra atividade da sessão
   */
  private static async logSessionActivity(
    userId: string,
    context: {
      ipAddress: string
      userAgent: string
      riskAnalysis: SessionRiskAnalysis
    }
  ): Promise<void> {
    try {
      await securityAudit.suspiciousActivity(
        userId,
        'session_validation',
        {
          riskLevel: context.riskAnalysis.riskLevel,
          score: context.riskAnalysis.score
        },
        context.ipAddress,
        context.userAgent
      )
    } catch (error) {
      console.error('Erro ao registrar atividade:', error)
    }
  }
}

/**
 * Middleware para validação de sessão
 */
export async function sessionSecurityMiddleware(request: NextRequest) {
  try {
    const validation = await SessionSecurityManager.validateSession(request)
    
    if (!validation.isValid) {
      return {
        redirect: '/auth/signin',
        reason: 'Session validation failed'
      }
    }
    
    // Executar ações de segurança se necessário
    if (validation.actions.length > 0) {
      const ipAddress = SessionSecurityManager['getClientIP'](request)
      const userAgent = request.headers.get('user-agent') || ''
      
      await SessionSecurityManager.executeSecurityActions(
        validation.session.user.id,
        validation.actions,
        {
          ipAddress,
          userAgent,
          riskAnalysis: validation.riskAnalysis
        }
      )
    }
    
    return {
      session: validation.session,
      riskAnalysis: validation.riskAnalysis
    }
  } catch (error) {
    console.error('Erro no middleware de segurança de sessão:', error)
    return {
      redirect: '/auth/signin',
      reason: 'Security middleware error'
    }
  }
}

/**
 * Hook para usar validação de sessão em componentes
 */
export function useSessionSecurity() {
  // Este hook seria implementado no lado do cliente
  // para fornecer informações de segurança da sessão
  return {
    validateSession: async () => {
      // Implementar validação do lado do cliente
    },
    getRiskLevel: () => {
      // Retornar nível de risco atual
    }
  }
}