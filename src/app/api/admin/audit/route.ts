import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth, hasPermission } from '@/lib/auth-helpers'

// GET /api/admin/audit - Listar logs de auditoria
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth()

    // Verificar permissão
    if (!(await hasPermission(user, 'audit.read'))) {
      return NextResponse.json(
        { message: 'Sem permissão para visualizar logs de auditoria' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search') || ''
    const action = searchParams.get('action') || ''
    const resource = searchParams.get('resource') || ''
    const userId = searchParams.get('userId') || ''
    const startDate = searchParams.get('startDate') || ''
    const endDate = searchParams.get('endDate') || ''

    const skip = (page - 1) * limit

    // Construir filtros
    const where: any = {}
    
    if (search) {
      where.OR = [
        { action: { contains: search, mode: 'insensitive' } },
        { resource: { contains: search, mode: 'insensitive' } },
        { resourceId: { contains: search, mode: 'insensitive' } },
        { ipAddress: { contains: search, mode: 'insensitive' } },
        {
          user: {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } }
            ]
          }
        }
      ]
    }

    if (action) {
      where.action = action
    }

    if (resource) {
      where.resource = resource
    }

    if (userId) {
      where.userId = userId
    }

    if (startDate || endDate) {
      where.timestamp = {}
      if (startDate) {
        where.timestamp.gte = new Date(startDate + 'T00:00:00.000Z')
      }
      if (endDate) {
        where.timestamp.lte = new Date(endDate + 'T23:59:59.999Z')
      }
    }

    // Buscar logs
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: {
          timestamp: 'desc'
        },
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      }),
      prisma.auditLog.count({ where })
    ])

    return NextResponse.json({
      logs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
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

// POST /api/admin/audit - Criar log de auditoria (para uso interno)
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()

    // Verificar permissão
    if (!(await hasPermission(user, 'audit.create'))) {
      return NextResponse.json(
        { message: 'Sem permissão para criar logs de auditoria' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { action, resource, resourceId, details, ipAddress, userAgent } = body

    // Validar dados obrigatórios
    if (!action || !resource) {
      return NextResponse.json(
        { message: 'Ação e recurso são obrigatórios' },
        { status: 400 }
      )
    }

    // Criar log de auditoria
    const auditLog = await prisma.auditLog.create({
      data: {
        userId: user.id,
        action,
        resource,
        resourceId,
        newValues: details || {},
        ipAddress,
        userAgent,
        timestamp: new Date()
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

    return NextResponse.json({
      message: 'Log de auditoria criado com sucesso',
      log: auditLog
    }, { status: 201 })
  } catch (error) {
    console.error('Erro ao criar log de auditoria:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}