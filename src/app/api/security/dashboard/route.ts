import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { SecurityMonitorUtils } from '@/lib/security-monitor'
import { analyzeSecurityLogs, generateSecurityReport } from '@/lib/audit'
import { z } from 'zod'

/**
 * Schema para validação de parâmetros
 */
const getDashboardSchema = z.object({
  period: z.enum(['1h', '24h', '7d', '30d']).optional().default('24h'),
  includeDetails: z.string().optional().transform(val => val === 'true')
})

/**
 * GET /api/security/dashboard
 * Retorna dados do dashboard de segurança
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      )
    }

    // Verificar permissão de administrador
    if (!session.user.permissions?.includes('admin.access')) {
      return NextResponse.json(
        { error: 'Permissão insuficiente' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const { period, includeDetails } = getDashboardSchema.parse(Object.fromEntries(searchParams))

    // Calcular período de análise
    const periodMs = {
      '1h': 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000
    }[period]

    const since = new Date(Date.now() - periodMs)

    // Obter métricas do monitor de segurança
    const monitorMetrics = SecurityMonitorUtils.getMetrics()

    // Estatísticas de alertas
    const [alertStats, alertsByType, alertsBySeverity] = await Promise.all([
      prisma.securityAlert.groupBy({
        by: ['resolved'],
        where: { createdAt: { gte: since } },
        _count: true
      }),
      prisma.securityAlert.groupBy({
        by: ['type'],
        where: { createdAt: { gte: since } },
        _count: true,
        orderBy: { _count: { type: 'desc' } },
        take: 10
      }),
      prisma.securityAlert.groupBy({
        by: ['severity'],
        where: { createdAt: { gte: since } },
        _count: true
      })
    ])

    // Estatísticas de auditoria
    const [auditStats, topActions, topIPs] = await Promise.all([
      prisma.auditLog.groupBy({
        by: ['action'],
        where: { timestamp: { gte: since } },
        _count: true,
        orderBy: { _count: { action: 'desc' } },
        take: 10
      }),
      prisma.auditLog.groupBy({
        by: ['action'],
        where: {
          timestamp: { gte: since },
          action: { in: ['LOGIN_FAILED', 'SECURITY_VIOLATION', 'CORS_VIOLATION'] }
        },
        _count: true,
        orderBy: { _count: { action: 'desc' } }
      }),
      prisma.auditLog.groupBy({
        by: ['ipAddress'],
        where: {
          timestamp: { gte: since },
          action: { in: ['LOGIN_FAILED', 'SECURITY_VIOLATION', 'RATE_LIMIT_EXCEEDED'] }
        },
        _count: true,
        orderBy: { _count: { ipAddress: 'desc' } },
        take: 10
      })
    ])

    // Estatísticas de sessões
    const [activeSessions, sessionsByIP, recentSessions] = await Promise.all([
      prisma.userSession.count({ where: { isActive: true } }),
      prisma.userSession.groupBy({
        by: ['ipAddress'],
        where: {
          isActive: true,
          lastActivity: { gte: since }
        },
        _count: true,
        orderBy: { _count: { ipAddress: 'desc' } },
        take: 10
      }),
      includeDetails ? prisma.userSession.findMany({
        where: {
          createdAt: { gte: since }
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 20
      }) : []
    ])

    // Análise de segurança
    const securityAnalysis = await analyzeSecurityLogs()

    // Timeline de eventos (últimas 24 horas em intervalos de 1 hora)
    const timelineData = []
    if (includeDetails) {
      const hoursBack = Math.min(24, periodMs / (60 * 60 * 1000))
      
      for (let i = hoursBack - 1; i >= 0; i--) {
        const hourStart = new Date(Date.now() - (i + 1) * 60 * 60 * 1000)
        const hourEnd = new Date(Date.now() - i * 60 * 60 * 1000)
        
        const [alerts, auditLogs] = await Promise.all([
          prisma.securityAlert.count({
            where: {
              createdAt: { gte: hourStart, lt: hourEnd }
            }
          }),
          prisma.auditLog.count({
            where: {
              timestamp: { gte: hourStart, lt: hourEnd },
              action: { in: ['LOGIN_FAILED', 'SECURITY_VIOLATION', 'CORS_VIOLATION'] }
            }
          })
        ])
        
        timelineData.push({
          hour: hourStart.getHours(),
          timestamp: hourStart.toISOString(),
          alerts,
          securityEvents: auditLogs
        })
      }
    }

    // Resumo do dashboard
    const dashboard = {
      period,
      timestamp: new Date().toISOString(),
      
      // Métricas em tempo real
      realTimeMetrics: monitorMetrics,
      
      // Resumo geral
      summary: {
        totalAlerts: alertStats.reduce((sum, stat) => sum + stat._count, 0),
        activeAlerts: alertStats.find(stat => !stat.resolved)?._count || 0,
        resolvedAlerts: alertStats.find(stat => stat.resolved)?._count || 0,
        activeSessions,
        securityScore: this.calculateSecurityScore(securityAnalysis, monitorMetrics),
        riskLevel: securityAnalysis.riskLevel
      },
      
      // Estatísticas de alertas
      alerts: {
        byType: alertsByType.map(stat => ({
          type: stat.type,
          count: stat._count
        })),
        bySeverity: alertsBySeverity.reduce((acc, stat) => {
          acc[stat.severity] = stat._count
          return acc
        }, {} as Record<string, number>)
      },
      
      // Estatísticas de auditoria
      audit: {
        topActions: topActions.map(stat => ({
          action: stat.action,
          count: stat._count
        })),
        suspiciousIPs: topIPs
          .filter(stat => stat.ipAddress)
          .map(stat => ({
            ip: stat.ipAddress!,
            count: stat._count
          }))
      },
      
      // Estatísticas de sessões
      sessions: {
        active: activeSessions,
        byIP: sessionsByIP
          .filter(stat => stat.ipAddress)
          .map(stat => ({
            ip: stat.ipAddress!,
            count: stat._count
          })),
        recent: includeDetails ? recentSessions : undefined
      },
      
      // Análise de segurança
      securityAnalysis: {
        riskLevel: securityAnalysis.riskLevel,
        suspiciousPatterns: securityAnalysis.suspiciousPatterns.length,
        recommendations: securityAnalysis.recommendations.slice(0, 5)
      },
      
      // Timeline (se solicitado)
      timeline: includeDetails ? timelineData : undefined
    }

    return NextResponse.json(dashboard)
  } catch (error) {
    console.error('Erro ao obter dashboard de segurança:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/security/dashboard/report
 * Gera relatório de segurança personalizado
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      )
    }

    // Verificar permissão de administrador
    if (!session.user.permissions?.includes('admin.access')) {
      return NextResponse.json(
        { error: 'Permissão insuficiente' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const reportConfig = z.object({
      startDate: z.string().transform(str => new Date(str)),
      endDate: z.string().transform(str => new Date(str)),
      includeAlerts: z.boolean().optional().default(true),
      includeAuditLogs: z.boolean().optional().default(true),
      includeSessions: z.boolean().optional().default(true),
      includeAnalysis: z.boolean().optional().default(true),
      format: z.enum(['json', 'summary']).optional().default('json')
    }).parse(body)

    // Gerar relatório personalizado
    const report = await generateSecurityReport()
    
    // Dados específicos do período
    const periodData = await Promise.all([
      reportConfig.includeAlerts ? prisma.securityAlert.findMany({
        where: {
          createdAt: {
            gte: reportConfig.startDate,
            lte: reportConfig.endDate
          }
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }) : [],
      
      reportConfig.includeAuditLogs ? prisma.auditLog.findMany({
        where: {
          timestamp: {
            gte: reportConfig.startDate,
            lte: reportConfig.endDate
          },
          action: {
            in: ['LOGIN_FAILED', 'SECURITY_VIOLATION', 'CORS_VIOLATION', 'RATE_LIMIT_EXCEEDED']
          }
        },
        orderBy: { timestamp: 'desc' },
        take: 1000 // Limitar para evitar sobrecarga
      }) : [],
      
      reportConfig.includeSessions ? prisma.userSession.findMany({
        where: {
          createdAt: {
            gte: reportConfig.startDate,
            lte: reportConfig.endDate
          }
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }) : []
    ])

    const [alerts, auditLogs, sessions] = periodData

    const customReport = {
      metadata: {
        generatedAt: new Date().toISOString(),
        generatedBy: session.user.id,
        period: {
          start: reportConfig.startDate.toISOString(),
          end: reportConfig.endDate.toISOString()
        },
        format: reportConfig.format
      },
      
      summary: {
        totalAlerts: alerts.length,
        criticalAlerts: alerts.filter(a => a.severity === 'critical').length,
        totalSecurityEvents: auditLogs.length,
        totalSessions: sessions.length,
        uniqueUsers: new Set(sessions.map(s => s.userId)).size,
        uniqueIPs: new Set([...auditLogs.map(l => l.ipAddress), ...sessions.map(s => s.ipAddress)].filter(Boolean)).size
      },
      
      data: reportConfig.format === 'json' ? {
        alerts: reportConfig.includeAlerts ? alerts : undefined,
        auditLogs: reportConfig.includeAuditLogs ? auditLogs : undefined,
        sessions: reportConfig.includeSessions ? sessions : undefined,
        analysis: reportConfig.includeAnalysis ? report : undefined
      } : undefined,
      
      baselineReport: reportConfig.includeAnalysis ? report : undefined
    }

    return NextResponse.json(customReport)
  } catch (error) {
    console.error('Erro ao gerar relatório personalizado:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

/**
 * Calcula score de segurança baseado nas métricas
 */
function calculateSecurityScore(analysis: any, metrics: any): number {
  let score = 100
  
  // Penalizar por alertas ativos
  score -= Math.min(metrics.activeAlerts * 5, 30)
  
  // Penalizar por eventos críticos
  score -= Math.min(metrics.criticalEvents * 10, 40)
  
  // Penalizar por sessões de alto risco
  score -= Math.min(metrics.highRiskSessions * 3, 15)
  
  // Penalizar por IPs suspeitos
  score -= Math.min(metrics.suspiciousIPs.length * 2, 10)
  
  // Penalizar por nível de risco da análise
  if (analysis.riskLevel === 'critical') score -= 20
  else if (analysis.riskLevel === 'high') score -= 15
  else if (analysis.riskLevel === 'medium') score -= 5
  
  return Math.max(score, 0)
}