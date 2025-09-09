import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { securityAudit } from '@/lib/audit'
import { z } from 'zod'

/**
 * Schema para validação de parâmetros
 */
const getAlertsSchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val) : 1),
  limit: z.string().optional().transform(val => val ? parseInt(val) : 10),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  type: z.string().optional(),
  resolved: z.string().optional().transform(val => val === 'true'),
  userId: z.string().optional()
})

const resolveAlertSchema = z.object({
  alertId: z.string(),
  resolution: z.string(),
  notes: z.string().optional()
})

const createAlertSchema = z.object({
  type: z.string(),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  message: z.string(),
  userId: z.string().optional(),
  metadata: z.record(z.any()).optional()
})

/**
 * GET /api/security/alerts
 * Lista alertas de segurança com filtros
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
    const params = getAlertsSchema.parse(Object.fromEntries(searchParams))

    const where: any = {}
    if (params.severity) where.severity = params.severity
    if (params.type) where.type = { contains: params.type }
    if (params.resolved !== undefined) where.resolved = params.resolved
    if (params.userId) where.userId = params.userId

    const [alerts, total] = await Promise.all([
      prisma.securityAlert.findMany({
        where,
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
        skip: (params.page - 1) * params.limit,
        take: params.limit
      }),
      prisma.securityAlert.count({ where })
    ])

    // Estatísticas dos alertas
    const stats = await prisma.securityAlert.groupBy({
      by: ['severity'],
      where: { resolved: false },
      _count: true
    })

    // Log de auditoria
    await securityAudit.suspiciousActivity(
      session.user.id,
      'security_alerts_accessed',
      { filters: params },
      request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || '',
      request.headers.get('user-agent') || ''
    )

    return NextResponse.json({
      alerts,
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        pages: Math.ceil(total / params.limit)
      },
      stats: stats.reduce((acc, stat) => {
        acc[stat.severity] = stat._count
        return acc
      }, {} as Record<string, number>)
    })
  } catch (error) {
    console.error('Erro ao listar alertas:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/security/alerts
 * Cria um novo alerta de segurança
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
    const alertData = createAlertSchema.parse(body)

    const alert = await prisma.securityAlert.create({
      data: {
        type: alertData.type,
        severity: alertData.severity,
        message: alertData.message,
        userId: alertData.userId,
        metadata: alertData.metadata || {},
        resolved: false
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })

    // Log de auditoria
    await securityAudit.suspiciousActivity(
      session.user.id,
      'security_alert_created',
      {
        alertId: alert.id,
        type: alert.type,
        severity: alert.severity,
        targetUserId: alert.userId
      },
      request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || '',
      request.headers.get('user-agent') || ''
    )

    return NextResponse.json(alert, { status: 201 })
  } catch (error) {
    console.error('Erro ao criar alerta:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

/**
 * PATCH /api/security/alerts
 * Resolve um alerta de segurança
 */
export async function PATCH(request: NextRequest) {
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
    const { alertId, resolution, notes } = resolveAlertSchema.parse(body)

    // Buscar o alerta
    const existingAlert = await prisma.securityAlert.findUnique({
      where: { id: alertId }
    })

    if (!existingAlert) {
      return NextResponse.json(
        { error: 'Alerta não encontrado' },
        { status: 404 }
      )
    }

    if (existingAlert.resolved) {
      return NextResponse.json(
        { error: 'Alerta já foi resolvido' },
        { status: 400 }
      )
    }

    // Resolver o alerta
    const alert = await prisma.securityAlert.update({
      where: { id: alertId },
      data: {
        resolved: true,
        resolvedAt: new Date(),
        resolvedBy: session.user.id,
        resolution,
        metadata: {
          ...existingAlert.metadata,
          resolution: {
            resolvedBy: session.user.id,
            resolvedAt: new Date().toISOString(),
            resolution,
            notes
          }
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
      }
    })

    // Log de auditoria
    await securityAudit.suspiciousActivity(
      session.user.id,
      'security_alert_resolved',
      {
        alertId: alert.id,
        type: alert.type,
        severity: alert.severity,
        resolution,
        notes
      },
      request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || '',
      request.headers.get('user-agent') || ''
    )

    return NextResponse.json(alert)
  } catch (error) {
    console.error('Erro ao resolver alerta:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/security/alerts
 * Remove alertas antigos (apenas para administradores)
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth()
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      )
    }

    // Verificar permissão de super administrador
    if (!session.user.permissions?.includes('super.admin')) {
      return NextResponse.json(
        { error: 'Permissão insuficiente' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const daysOld = parseInt(searchParams.get('daysOld') || '90')

    if (daysOld < 30) {
      return NextResponse.json(
        { error: 'Não é possível remover alertas com menos de 30 dias' },
        { status: 400 }
      )
    }

    const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000)

    const result = await prisma.securityAlert.deleteMany({
      where: {
        createdAt: {
          lt: cutoffDate
        },
        resolved: true
      }
    })

    // Log de auditoria
    await securityAudit.suspiciousActivity(
      session.user.id,
      'security_alerts_cleanup',
      {
        deletedCount: result.count,
        daysOld,
        cutoffDate: cutoffDate.toISOString()
      },
      request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || '',
      request.headers.get('user-agent') || ''
    )

    return NextResponse.json({
      message: `${result.count} alertas removidos com sucesso`,
      deletedCount: result.count
    })
  } catch (error) {
    console.error('Erro ao remover alertas:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}