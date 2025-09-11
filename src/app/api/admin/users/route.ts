import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth-helpers'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { cacheService as cache } from '@/lib/cache'
import { hasPermission } from '@/lib/permissions'

// Schema de validação para criação de usuário
const createUserSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
  roleIds: z.array(z.string()).optional().default([])
})

// Schema de validação para busca
const searchSchema = z.object({
  search: z.string().nullish().transform(val => val || undefined),
  status: z.enum(['all', 'active', 'inactive']).optional().default('all'),
  page: z.string().nullish().transform(val => val || '1'),
  limit: z.string().nullish().transform(val => val || '10')
})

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


// Função para criar log de auditoria
async function createAuditLog(
  userId: string,
  action: string,
  resource: string,
  resourceId: string,
  oldValues?: any,
  newValues?: any
) {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        resource,
        resourceId,
        oldValues: oldValues ? JSON.stringify(oldValues) : Prisma.DbNull,
        newValues: newValues ? JSON.stringify(newValues) : Prisma.DbNull,
        timestamp: new Date()
      }
    })
  } catch (error) {
    console.error('Erro ao criar log de auditoria:', error)
  }
}

// GET - Listar usuários
export async function GET(request: NextRequest) {
  try {
    const permissionCheck = await checkPermission('users.read')
    if (permissionCheck.error) {
      return NextResponse.json(
        { message: permissionCheck.error },
        { status: permissionCheck.status }
      )
    }
    
    const currentUser = permissionCheck.user!

    const { searchParams } = new URL(request.url)
    const params = searchSchema.parse({
      search: searchParams.get('search') ?? undefined,
      status: searchParams.get('status') ?? 'all',
      page: searchParams.get('page') ?? '1',
      limit: searchParams.get('limit') ?? '10'
    })

    const page = parseInt(params.page)
    const limit = parseInt(params.limit)
    const skip = (page - 1) * limit

    // Criar cache key baseado nos parâmetros
    const cacheKey = `admin-users-${JSON.stringify(params)}`

    // Verificar cache
    const cachedData = await cache.get(cacheKey)
    if (cachedData) {
      return NextResponse.json(cachedData)
    }

    // Construir filtros
    const where: any = {}
    
    if (params.search) {
      where.OR = [
        { name: { contains: params.search, mode: 'insensitive' } },
        { email: { contains: params.search, mode: 'insensitive' } }
      ]
    }

    if (params.status !== 'all') {
      where.isActive = params.status === 'active'
    }

    // Buscar usuários com query otimizada
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          createdAt: true,
          lastLoginAt: true,
          userRoles: {
            select: {
              role: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      prisma.user.count({ where })
    ])

    const result = {
      users, // Já seguro pois usamos select específico
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    }

    // Cachear por 10 segundos para dados mais dinâmicos
    await cache.set(cacheKey, result, { ttl: 10 })

    return NextResponse.json(result)

  } catch (error) {
    console.error('Erro ao buscar usuários:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

// POST - Criar usuário
export async function POST(request: NextRequest) {
  try {
    const permissionCheck = await checkPermission('users.create')
    if (permissionCheck.error) {
      return NextResponse.json(
        { message: permissionCheck.error },
        { status: permissionCheck.status }
      )
    }
    
    const currentUser = permissionCheck.user!

    const body = await request.json()
    const validatedData = createUserSchema.parse(body)

    // Verificar se email já existe
    const existingUser = await prisma.user.findUnique({
      where: { email: validatedData.email }
    })

    if (existingUser) {
      return NextResponse.json(
        { message: 'Email já está em uso' },
        { status: 400 }
      )
    }

    // Verificar se roles existem
    if (validatedData.roleIds.length > 0) {
      const existingRoles = await prisma.role.findMany({
        where: { id: { in: validatedData.roleIds } }
      })

      if (existingRoles.length !== validatedData.roleIds.length) {
        return NextResponse.json(
          { message: 'Uma ou mais roles não existem' },
          { status: 400 }
        )
      }
    }

    // Hash da senha
    const hashedPassword = await bcrypt.hash(validatedData.password, 12)

    // Criar usuário
    const user = await prisma.user.create({
      data: {
        name: validatedData.name,
        email: validatedData.email,
        password: hashedPassword,
        isActive: true,
        userRoles: {
          create: validatedData.roleIds.map(roleId => ({
            roleId
          }))
        }
      },
      include: {
        userRoles: {
          include: {
            role: {
              select: {
                id: true,
                name: true,
                description: true
              }
            }
          }
        }
      }
    })

    // Log de auditoria
    await createAuditLog(
      currentUser.id,
      'CREATE',
      'USER',
      user.id,
      null,
      {
        email: user.email,
        name: user.name,
        roles: validatedData.roleIds
      }
    )

    // Invalidar cache relacionado
    const invalidationPromises = [
      // Listas de usuários
      cache.del('users-*'),
      cache.del('admin-users-*'),
      // Estatísticas
      cache.del('stats-*'),
      cache.del('admin-stats-*'),
    ];

    await Promise.all(invalidationPromises);

    console.log(`[Cache INVALIDATE] Admin user created: ${user.id}, invalidated related cache`);

    // Remover senha do resultado
    const { password, ...safeUser } = user

    return NextResponse.json(safeUser, { status: 201 })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { message: 'Dados inválidos', errors: error.issues },
        { status: 400 }
      )
    }

    console.error('Erro ao criar usuário:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}