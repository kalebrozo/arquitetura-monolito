import { prisma } from '@/lib/prisma'
import { securityAudit, analyzeSecurityLogs, generateSecurityReport } from '@/lib/audit'
import { SessionSecurityManager } from '@/lib/session-security'

/**
 * Configurações do monitor de segurança
 */
export const SECURITY_MONITOR_CONFIG = {
  // Intervalos de verificação (em milissegundos)
  REAL_TIME_CHECK_INTERVAL: 2 * 60 * 1000, // 2 minutos
  PERIODIC_ANALYSIS_INTERVAL: 5 * 60 * 1000, // 5 minutos
  DAILY_REPORT_INTERVAL: 24 * 60 * 60 * 1000, // 24 horas
  
  // Limites para alertas
  FAILED_LOGIN_THRESHOLD: 5, // tentativas em 15 minutos
  SUSPICIOUS_IP_THRESHOLD: 10, // requests em 5 minutos
  HIGH_RISK_SESSION_THRESHOLD: 3, // sessões simultâneas de alto risco
  
  // Períodos de análise
  FAILED_LOGIN_WINDOW: 15 * 60 * 1000, // 15 minutos
  SUSPICIOUS_IP_WINDOW: 5 * 60 * 1000, // 5 minutos
  ANALYSIS_WINDOW: 60 * 60 * 1000, // 1 hora
}

/**
 * Interface para eventos de segurança
 */
export interface SecurityEvent {
  type: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  message: string
  userId?: string
  ipAddress?: string
  userAgent?: string
  metadata?: Record<string, any>
  timestamp: Date
}

/**
 * Interface para métricas de segurança
 */
export interface SecurityMetrics {
  failedLogins: number
  suspiciousIPs: string[]
  highRiskSessions: number
  activeAlerts: number
  resolvedAlerts: number
  totalEvents: number
  criticalEvents: number
}

/**
 * Classe principal do monitor de segurança
 */
export class SecurityMonitor {
  private static instance: SecurityMonitor
  private isRunning = false
  private intervals: NodeJS.Timeout[] = []
  private eventQueue: SecurityEvent[] = []
  private metrics: SecurityMetrics = {
    failedLogins: 0,
    suspiciousIPs: [],
    highRiskSessions: 0,
    activeAlerts: 0,
    resolvedAlerts: 0,
    totalEvents: 0,
    criticalEvents: 0
  }

  private constructor() {}

  public static getInstance(): SecurityMonitor {
    if (!SecurityMonitor.instance) {
      SecurityMonitor.instance = new SecurityMonitor()
    }
    return SecurityMonitor.instance
  }

  /**
   * Inicia o monitoramento de segurança
   */
  public async start(): Promise<void> {
    if (this.isRunning) {
      console.log('Security monitor já está em execução')
      return
    }

    console.log('Iniciando Security Monitor...')
    this.isRunning = true

    // Verificação em tempo real
    const realTimeInterval = setInterval(
      () => this.performRealTimeCheck(),
      SECURITY_MONITOR_CONFIG.REAL_TIME_CHECK_INTERVAL
    )

    // Análise periódica
    const periodicInterval = setInterval(
      () => this.performPeriodicAnalysis(),
      SECURITY_MONITOR_CONFIG.PERIODIC_ANALYSIS_INTERVAL
    )

    // Relatório diário
    const dailyInterval = setInterval(
      () => this.generateDailyReport(),
      SECURITY_MONITOR_CONFIG.DAILY_REPORT_INTERVAL
    )

    this.intervals = [realTimeInterval, periodicInterval, dailyInterval]

    // Executar verificação inicial
    await this.performRealTimeCheck()
    await this.performPeriodicAnalysis()

    console.log('Security Monitor iniciado com sucesso')
  }

  /**
   * Para o monitoramento de segurança
   */
  public stop(): void {
    if (!this.isRunning) {
      return
    }

    console.log('Parando Security Monitor...')
    this.isRunning = false

    this.intervals.forEach(interval => clearInterval(interval))
    this.intervals = []

    console.log('Security Monitor parado')
  }

  /**
   * Adiciona um evento de segurança à fila
   */
  public addEvent(event: SecurityEvent): void {
    this.eventQueue.push(event)
    this.metrics.totalEvents++
    
    if (event.severity === 'critical') {
      this.metrics.criticalEvents++
      // Processar eventos críticos imediatamente
      this.processEvent(event)
    }
  }

  /**
   * Obtém as métricas atuais de segurança
   */
  public getMetrics(): SecurityMetrics {
    return { ...this.metrics }
  }

  /**
   * Verificação em tempo real
   */
  private async performRealTimeCheck(): Promise<void> {
    try {
      // Processar eventos na fila
      while (this.eventQueue.length > 0) {
        const event = this.eventQueue.shift()
        if (event) {
          await this.processEvent(event)
        }
      }

      // Verificar tentativas de login falhadas
      await this.checkFailedLogins()

      // Verificar IPs suspeitos
      await this.checkSuspiciousIPs()

      // Verificar sessões de alto risco
      await this.checkHighRiskSessions()

      // Atualizar métricas de alertas
      await this.updateAlertMetrics()

    } catch (error) {
      console.error('Erro na verificação em tempo real:', error)
    }
  }

  /**
   * Análise periódica mais profunda
   */
  private async performPeriodicAnalysis(): Promise<void> {
    try {
      console.log('Executando análise periódica de segurança...')

      // Analisar logs de segurança
      const analysis = await analyzeSecurityLogs()
      
      // Criar alertas baseados na análise
      if (analysis.suspiciousIps.length > 0) {
        await this.createAlert({
          type: 'suspicious_ips_detected',
          severity: 'medium',
          message: `Detectados ${analysis.suspiciousIps.length} IPs suspeitos`,
          metadata: { suspiciousIps: analysis.suspiciousIps }
        })
      }

      if (analysis.repeatedFailures.length > 0) {
        await this.createAlert({
          type: 'repeated_login_failures',
          severity: 'high',
          message: `Detectadas ${analysis.repeatedFailures.length} tentativas repetidas de login`,
          metadata: { repeatedFailures: analysis.repeatedFailures }
        })
      }

      if (analysis.securityViolations.length > 0) {
        const criticalViolations = analysis.securityViolations.filter(v => 
          v.type.includes('INJECTION') || v.type.includes('XSS') || v.type.includes('HIJACK')
        )
        
        if (criticalViolations.length > 0) {
          await this.createAlert({
            type: 'critical_security_violations',
            severity: 'critical',
            message: `Detectadas ${criticalViolations.length} violações críticas de segurança`,
            metadata: { violations: criticalViolations }
          })
        }
      }

      // Verificar integridade das sessões
      await this.validateAllSessions()

    } catch (error) {
      console.error('Erro na análise periódica:', error)
    }
  }

  /**
   * Gera relatório diário de segurança
   */
  private async generateDailyReport(): Promise<void> {
    try {
      console.log('Gerando relatório diário de segurança...')

      const report = await generateSecurityReport()
      
      // Salvar relatório como alerta informativo
      await this.createAlert({
        type: 'daily_security_report',
        severity: 'low',
        message: 'Relatório diário de segurança gerado',
        metadata: { report }
      })

      // Log de auditoria
      await securityAudit.systemActivity(
        'daily_security_report_generated',
        { reportSummary: report }
      )

    } catch (error) {
      console.error('Erro ao gerar relatório diário:', error)
    }
  }

  /**
   * Processa um evento de segurança
   */
  private async processEvent(event: SecurityEvent): Promise<void> {
    try {
      // Log do evento
      await securityAudit.suspiciousActivity(
        event.userId || 'system',
        event.type,
        event.metadata || {},
        event.ipAddress || '',
        event.userAgent || ''
      )

      // Criar alerta se necessário
      if (event.severity === 'high' || event.severity === 'critical') {
        await this.createAlert(event)
      }

    } catch (error) {
      console.error('Erro ao processar evento:', error)
    }
  }

  /**
   * Verifica tentativas de login falhadas
   */
  private async checkFailedLogins(): Promise<void> {
    const since = new Date(Date.now() - SECURITY_MONITOR_CONFIG.FAILED_LOGIN_WINDOW)
    
    const failedLogins = await prisma.auditLog.groupBy({
      by: ['ipAddress'],
      where: {
        action: 'LOGIN_FAILED',
        timestamp: { gte: since }
      },
      _count: true,
      having: {
        ipAddress: {
          _count: {
            gte: SECURITY_MONITOR_CONFIG.FAILED_LOGIN_THRESHOLD
          }
        }
      }
    })

    for (const group of failedLogins) {
      if (group.ipAddress) {
        await this.createAlert({
          type: 'multiple_failed_logins',
          severity: 'high',
          message: `${group._count} tentativas de login falhadas do IP ${group.ipAddress}`,
          ipAddress: group.ipAddress,
          metadata: { count: group._count, window: '15 minutos' }
        })
      }
    }

    this.metrics.failedLogins = failedLogins.length
  }

  /**
   * Verifica IPs suspeitos
   */
  private async checkSuspiciousIPs(): Promise<void> {
    const since = new Date(Date.now() - SECURITY_MONITOR_CONFIG.SUSPICIOUS_IP_WINDOW)
    
    const suspiciousIPs = await prisma.auditLog.groupBy({
      by: ['ipAddress'],
      where: {
        timestamp: { gte: since },
        action: { in: ['SECURITY_VIOLATION', 'CORS_VIOLATION', 'RATE_LIMIT_EXCEEDED'] }
      },
      _count: true,
      having: {
        ipAddress: {
          _count: {
            gte: SECURITY_MONITOR_CONFIG.SUSPICIOUS_IP_THRESHOLD
          }
        }
      }
    })

    this.metrics.suspiciousIPs = suspiciousIPs
      .filter(group => group.ipAddress)
      .map(group => group.ipAddress!)

    for (const group of suspiciousIPs) {
      if (group.ipAddress) {
        await this.createAlert({
          type: 'suspicious_ip_activity',
          severity: 'medium',
          message: `IP suspeito detectado: ${group.ipAddress} (${group._count} violações)`,
          ipAddress: group.ipAddress,
          metadata: { violations: group._count, window: '5 minutos' }
        })
      }
    }
  }

  /**
   * Verifica sessões de alto risco
   */
  private async checkHighRiskSessions(): Promise<void> {
    const activeSessions = await prisma.userSession.findMany({
      where: {
        isActive: true,
        lastActivity: {
          gte: new Date(Date.now() - 60 * 60 * 1000) // Última hora
        }
      }
    })

    let highRiskCount = 0
    
    for (const session of activeSessions) {
      try {
        // Simular validação de sessão
        const mockRequest = {
          headers: {
            get: (name: string) => {
              if (name === 'user-agent') return session.userAgent || ''
              if (name === 'x-forwarded-for') return session.ipAddress
              return null
            }
          }
        } as any

        const validation = await SessionSecurityManager.validateSession(mockRequest)
        
        if (validation.riskAnalysis.riskLevel === 'high' || validation.riskAnalysis.riskLevel === 'critical') {
          highRiskCount++
          
          if (validation.riskAnalysis.riskLevel === 'critical') {
            await this.createAlert({
              type: 'critical_risk_session',
              severity: 'critical',
              message: `Sessão de risco crítico detectada`,
              userId: session.userId,
              ipAddress: session.ipAddress,
              metadata: {
                sessionId: session.id,
                riskAnalysis: validation.riskAnalysis,
                violations: validation.violations
              }
            })
          }
        }
      } catch (error) {
        console.error(`Erro ao validar sessão ${session.id}:`, error)
      }
    }

    this.metrics.highRiskSessions = highRiskCount

    if (highRiskCount >= SECURITY_MONITOR_CONFIG.HIGH_RISK_SESSION_THRESHOLD) {
      await this.createAlert({
        type: 'multiple_high_risk_sessions',
        severity: 'high',
        message: `${highRiskCount} sessões de alto risco detectadas`,
        metadata: { count: highRiskCount }
      })
    }
  }

  /**
   * Valida todas as sessões ativas
   */
  private async validateAllSessions(): Promise<void> {
    const activeSessions = await prisma.userSession.findMany({
      where: { isActive: true }
    })

    for (const session of activeSessions) {
      // Verificar se a sessão ainda é válida
      const sessionAge = Date.now() - session.createdAt.getTime()
      const inactivityTime = Date.now() - session.lastActivity.getTime()

      // Sessões muito antigas ou inativas
      if (sessionAge > 7 * 24 * 60 * 60 * 1000 || inactivityTime > 24 * 60 * 60 * 1000) {
        await prisma.userSession.update({
          where: { id: session.id },
          data: { isActive: false }
        })

        await securityAudit.systemActivity(
          'session_auto_expired',
          {
            sessionId: session.id,
            userId: session.userId,
            reason: sessionAge > 7 * 24 * 60 * 60 * 1000 ? 'age_limit' : 'inactivity'
          }
        )
      }
    }
  }

  /**
   * Atualiza métricas de alertas
   */
  private async updateAlertMetrics(): Promise<void> {
    const [activeCount, resolvedCount] = await Promise.all([
      prisma.securityAlert.count({ where: { resolved: false } }),
      prisma.securityAlert.count({ where: { resolved: true } })
    ])

    this.metrics.activeAlerts = activeCount
    this.metrics.resolvedAlerts = resolvedCount
  }

  /**
   * Cria um alerta de segurança
   */
  private async createAlert(event: SecurityEvent): Promise<void> {
    try {
      await prisma.securityAlert.create({
        data: {
          type: event.type,
          severity: event.severity,
          message: event.message,
          userId: event.userId,
          metadata: event.metadata || {},
          resolved: false
        }
      })

      console.log(`Alerta criado: ${event.type} (${event.severity})`)
    } catch (error) {
      console.error('Erro ao criar alerta:', error)
    }
  }
}

// Instância singleton do monitor
export const securityMonitor = SecurityMonitor.getInstance()

/**
 * Funções utilitárias para integração
 */
export const SecurityMonitorUtils = {
  /**
   * Reporta um evento de segurança
   */
  reportEvent: (event: Omit<SecurityEvent, 'timestamp'>) => {
    securityMonitor.addEvent({
      ...event,
      timestamp: new Date()
    })
  },

  /**
   * Obtém métricas de segurança
   */
  getMetrics: () => securityMonitor.getMetrics(),

  /**
   * Inicia o monitoramento
   */
  start: () => securityMonitor.start(),

  /**
   * Para o monitoramento
   */
  stop: () => securityMonitor.stop()
}