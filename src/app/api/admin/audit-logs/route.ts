import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth-helpers'
import { hasPermission } from '@/lib/permissions'

// Função para verificar permissões
async function checkPermission(permission: string) {
  try {
    const user = await requireAuth()
    
    if (!hasPermission(user, permission)) {
      return { error: 'Sem permissão', status: 403 }
    }
    
    return { user }
  } catch (error: any) {
    return { error: 'Não autenticado', status: 401 }
  }
}

export async function GET(request: NextRequest) {
  try {
    // Verificar permissões
    const permissionCheck = await checkPermission('audit.read')
    if (permissionCheck.error) {
      return NextResponse.json(
        { message: permissionCheck.error },
        { status: permissionCheck.status }
      )
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const action = searchParams.get('action')
    const resource = searchParams.get('resource')
    const userId = searchParams.get('userId')
    
    const skip = (page - 1) * limit

    // Construir filtros
    const where: any = {}
    if (action) where.action = action
    if (resource) where.resource = resource
    if (userId) where.userId = userId

    // Buscar logs com informações do usuário
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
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
        orderBy: {
          timestamp: 'desc'
        },
        skip,
        take: limit
      }),
      prisma.auditLog.count({ where })
    ])

    // Formatar dados para o frontend
    const formattedLogs = logs.map(log => ({
      id: log.id,
      userId: log.userId,
      userName: log.user?.name || 'Usuário removido',
      userEmail: log.user?.email || '',
      action: log.action,
      resource: log.resource,
      resourceId: log.resourceId,
      oldValues: log.oldValues,
      newValues: log.newValues,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      timestamp: log.timestamp,
      createdAt: log.timestamp.toISOString()
    }))

    return NextResponse.json({
      logs: formattedLogs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })

  } catch (error) {
    console.error('Erro ao buscar logs de auditoria:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}