import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { SessionSecurityManager } from '@/lib/session-security'
import { securityAudit } from '@/lib/audit'
import { z } from 'zod'

/**
 * Schema para validação de parâmetros
 */
const getSessionsSchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val) : 1),
  limit: z.string().optional().transform(val => val ? parseInt(val) : 10),
  userId: z.string().optional(),
  ipAddress: z.string().optional(),
  isActive: z.string().optional().transform(val => val === 'true')
})

const terminateSessionSchema = z.object({
  sessionId: z.string(),
  reason: z.string().optional()
})

/**
 * GET /api/security/sessions
 * Lista sessões ativas com filtros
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
    const params = getSessionsSchema.parse(Object.fromEntries(searchParams))

    const where: any = {}
    if (params.userId) where.userId = params.userId
    if (params.ipAddress) where.ipAddress = { contains: params.ipAddress }
    if (params.isActive !== undefined) where.isActive = params.isActive

    const [sessions, total] = await Promise.all([
      prisma.userSession.findMany({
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
        orderBy: { lastActivity: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit
      }),
      prisma.userSession.count({ where })
    ])

    // Log de auditoria
    await securityAudit.suspiciousActivity(
      session.user.id,
      'session_list_access',
      { filters: params },
      SessionSecurityManager['getClientIP'](request),
      request.headers.get('user-agent') || ''
    )

    return NextResponse.json({
      sessions,
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        pages: Math.ceil(total / params.limit)
      }
    })
  } catch (error) {
    console.error('Erro ao listar sessões:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/security/sessions
 * Termina uma sessão específica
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

    // Verificar permissão de administrador
    if (!session.user.permissions?.includes('admin.access')) {
      return NextResponse.json(
        { error: 'Permissão insuficiente' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { sessionId, reason } = terminateSessionSchema.parse(body)

    // Buscar a sessão
    const userSession = await prisma.userSession.findUnique({
      where: { id: sessionId },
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

    if (!userSession) {
      return NextResponse.json(
        { error: 'Sessão não encontrada' },
        { status: 404 }
      )
    }

    // Terminar a sessão
    await prisma.userSession.update({
      where: { id: sessionId },
      data: { isActive: false }
    })

    // Log de auditoria
    await securityAudit.suspiciousActivity(
      session.user.id,
      'session_terminated',
      {
        terminatedSessionId: sessionId,
        terminatedUserId: userSession.userId,
        terminatedUserEmail: userSession.user.email,
        reason: reason || 'Administrative action'
      },
      SessionSecurityManager['getClientIP'](request),
      request.headers.get('user-agent') || ''
    )

    return NextResponse.json({
      message: 'Sessão terminada com sucesso',
      sessionId
    })
  } catch (error) {
    console.error('Erro ao terminar sessão:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/security/sessions/analyze
 * Analisa riscos de segurança das sessões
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

    // Validar sessão atual com análise de risco
    const validation = await SessionSecurityManager.validateSession(request)

    // Buscar sessões ativas para análise
    const activeSessions = await prisma.userSession.findMany({
      where: {
        isActive: true,
        lastActivity: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Últimas 24 horas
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

    // Analisar cada sessão
    const sessionAnalysis = []
    for (const userSession of activeSessions) {
      try {
        // Simular análise de risco para cada sessão
        const mockRequest = {
          headers: {
            get: (name: string) => {
              if (name === 'user-agent') return userSession.userAgent || ''
              if (name === 'x-forwarded-for') return userSession.ipAddress
              return null
            }
          }
        } as any

        const analysis = await SessionSecurityManager.validateSession(mockRequest)
        
        sessionAnalysis.push({
          sessionId: userSession.id,
          userId: userSession.userId,
          userEmail: userSession.user.email,
          ipAddress: userSession.ipAddress,
          lastActivity: userSession.lastActivity,
          riskAnalysis: analysis.riskAnalysis,
          recommendedActions: analysis.actions
        })
      } catch (error) {
        console.error(`Erro ao analisar sessão ${userSession.id}:`, error)
      }
    }

    // Estatísticas gerais
    const stats = {
      totalActiveSessions: activeSessions.length,
      highRiskSessions: sessionAnalysis.filter(s => s.riskAnalysis.riskLevel === 'high' || s.riskAnalysis.riskLevel === 'critical').length,
      uniqueUsers: new Set(activeSessions.map(s => s.userId)).size,
      uniqueIPs: new Set(activeSessions.map(s => s.ipAddress)).size
    }

    // Log de auditoria
    await securityAudit.suspiciousActivity(
      session.user.id,
      'session_analysis_performed',
      { stats },
      SessionSecurityManager['getClientIP'](request),
      request.headers.get('user-agent') || ''
    )

    return NextResponse.json({
      currentSessionValidation: validation,
      sessionAnalysis,
      stats
    })
  } catch (error) {
    console.error('Erro ao analisar sessões:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}