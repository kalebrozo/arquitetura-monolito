import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth, hasPermission } from '@/lib/auth-helpers'
import cache from '@/lib/cache';

// GET /api/admin/stats - Buscar estatísticas do sistema
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth()

    // Verificar permissão
    if (!await hasPermission(user, 'dashboard.read')) {
      return NextResponse.json(
        { message: 'Sem permissão para visualizar estatísticas' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const period = searchParams.get('period') || '30' // dias

    const periodDays = parseInt(period)
    const cacheKey = `admin-stats-${periodDays}`

    // Verificar cache
    const cachedStats = await cache.get(cacheKey)
    if (cachedStats) {
      return NextResponse.json(cachedStats)
    }

    const startDate = new Date()
    startDate.setDate(startDate.getDate() - periodDays)

    // Buscar estatísticas gerais
    const [totalUsers, totalRoles, totalPermissions, totalAuditLogs] = await Promise.all([
      prisma.user.count(),
      prisma.role.count(),
      prisma.permission.count(),
      prisma.auditLog.count()
    ])

    // Usuários por status
    const usersByStatus = await prisma.user.groupBy({
      by: ['isActive'],
      _count: {
        id: true
      }
    })

    // Usuários criados no período
    const newUsersInPeriod = await prisma.user.count({
      where: {
        createdAt: {
          gte: startDate
        }
      }
    })

    // Atividades por dia (últimos 7 dias)
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date()
      date.setDate(date.getDate() - i)
      return date.toISOString().split('T')[0]
    }).reverse()

    const activityByDay = await Promise.all(
      last7Days.map(async (date) => {
        const startOfDay = new Date(date + 'T00:00:00.000Z')
        const endOfDay = new Date(date + 'T23:59:59.999Z')
        
        const count = await prisma.auditLog.count({
          where: {
            timestamp: {
              gte: startOfDay,
              lte: endOfDay
            }
          }
        })
        
        return {
          date,
          count
        }
      })
    )

    // Ações mais comuns
    const topActions = await prisma.auditLog.groupBy({
      by: ['action'],
      _count: {
        id: true
      },
      orderBy: {
        _count: {
          id: 'desc'
        }
      },
      take: 5,
      where: {
        timestamp: {
          gte: startDate
        }
      }
    })

    // Recursos mais acessados
    const topResources = await prisma.auditLog.groupBy({
      by: ['resource'],
      _count: {
        id: true
      },
      orderBy: {
        _count: {
          id: 'desc'
        }
      },
      take: 5,
      where: {
        timestamp: {
          gte: startDate
        }
      }
    })

    // Usuários mais ativos
    const topUsers = await prisma.auditLog.groupBy({
      by: ['userId'],
      _count: {
        id: true
      },
      orderBy: {
        _count: {
          id: 'desc'
        }
      },
      take: 5,
      where: {
        timestamp: {
          gte: startDate
        }
      }
    })

    // Buscar informações dos usuários mais ativos
    const topUsersWithInfo = await Promise.all(
      topUsers
        .filter(userStat => userStat.userId !== null)
        .map(async (userStat) => {
          const user = await prisma.user.findUnique({
            where: { id: userStat.userId! },
            select: {
              id: true,
              name: true,
              email: true
            }
          })
          return {
            user,
            activityCount: userStat._count.id
          }
        })
    )

    // Logs de auditoria recentes
    const recentAuditLogs = await prisma.auditLog.findMany({
      take: 10,
      orderBy: {
        timestamp: 'desc'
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

    // Crescimento de usuários (últimos 12 meses)
    const userGrowth = await Promise.all(
      Array.from({ length: 12 }, (_, i) => {
        const date = new Date()
        date.setMonth(date.getMonth() - i)
        const year = date.getFullYear()
        const month = date.getMonth() + 1
        
        return prisma.user.count({
          where: {
            createdAt: {
              gte: new Date(year, month - 1, 1),
              lt: new Date(year, month, 1)
            }
          }
        }).then(count => ({
          month: `${year}-${month.toString().padStart(2, '0')}`,
          count
        }))
      })
    ).then(results => results.reverse())

    const stats = {
      overview: {
        totalUsers,
        totalRoles,
        totalPermissions,
        totalAuditLogs,
        newUsersInPeriod
      },
      usersByStatus: usersByStatus.map(stat => ({
        status: stat.isActive ? 'Ativo' : 'Inativo',
        count: stat._count.id
      })),
      activityByDay,
      topActions: topActions.map(action => ({
        action: action.action,
        count: action._count.id
      })),
      topResources: topResources.map(resource => ({
        resource: resource.resource,
        count: resource._count.id
      })),
      topUsers: topUsersWithInfo,
      recentAuditLogs,
      userGrowth,
      period: periodDays
    }

    // Cachear por 5 minutos
    await cache.set(cacheKey, stats, { ttl: 300 })

    return NextResponse.json(stats)
  } catch (error) {
    console.error('Erro ao buscar estatísticas:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}