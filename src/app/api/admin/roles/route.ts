import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { requireAuth, hasPermission } from '@/lib/auth-helpers'
import { logAuditActionWithRequest } from '@/lib/audit'

// Schema de validação para criação de role
const createRoleSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  description: z.string().min(5, 'Descrição deve ter pelo menos 5 caracteres'),
  permissionIds: z.array(z.string()).optional().default([])
})

// Schema de validação para busca
const searchSchema = z.object({
  search: z.string().nullable().optional(),
  page: z.string().nullable().optional().default('1'),
  limit: z.string().nullable().optional().default('10')
})

// Função para verificar permissões
async function checkPermission(permission: string) {
  const user = await requireAuth()
  
  if (!(await hasPermission(user, permission))) {
    return { error: 'Sem permissão', status: 403 }
  }

  return { user }
}



// GET - Listar roles
export async function GET(request: NextRequest) {
  try {
    const permissionCheck = await checkPermission('roles.read')
    if (permissionCheck.error) {
      return NextResponse.json(
        { message: permissionCheck.error },
        { status: permissionCheck.status }
      )
    }

    const { searchParams } = new URL(request.url)
    const params = searchSchema.parse({
      search: searchParams.get('search'),
      page: searchParams.get('page'),
      limit: searchParams.get('limit')
    })

    const page = parseInt(params.page || '1')
    const limit = parseInt(params.limit || '10')
    const skip = (page - 1) * limit

    // Construir filtros
    const where: any = {}
    
    if (params.search) {
      where.OR = [
        { name: { contains: params.search, mode: 'insensitive' } },
        { description: { contains: params.search, mode: 'insensitive' } }
      ]
    }

    // Buscar roles
    const [roles, total] = await Promise.all([
      prisma.role.findMany({
        where,
        include: {
          rolePermissions: {
            include: {
              permission: {
                select: {
                  id: true,
                  name: true,
                  description: true
                }
              }
            }
          },
          _count: {
            select: {
              userRoles: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      prisma.role.count({ where })
    ])

    return NextResponse.json({
      roles,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })

  } catch (error) {
    console.error('Erro ao buscar roles:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

// POST - Criar role
export async function POST(request: NextRequest) {
  try {
    const permissionCheck = await checkPermission('roles.create')
    if (permissionCheck.error) {
      return NextResponse.json(
        { message: permissionCheck.error },
        { status: permissionCheck.status }
      )
    }

    const body = await request.json()
    const validatedData = createRoleSchema.parse(body)

    // Verificar se nome já existe
    const existingRole = await prisma.role.findUnique({
      where: { name: validatedData.name }
    })

    if (existingRole) {
      return NextResponse.json(
        { message: 'Nome da role já está em uso' },
        { status: 400 }
      )
    }

    // Verificar se permissões existem
    if (validatedData.permissionIds.length > 0) {
      const existingPermissions = await prisma.permission.findMany({
        where: { id: { in: validatedData.permissionIds } }
      })

      if (existingPermissions.length !== validatedData.permissionIds.length) {
        return NextResponse.json(
          { message: 'Uma ou mais permissões não existem' },
          { status: 400 }
        )
      }
    }

    // Criar role
    const role = await prisma.role.create({
      data: {
        name: validatedData.name,
        description: validatedData.description,
        rolePermissions: {
          create: validatedData.permissionIds.map(permissionId => ({
            permissionId
          }))
        }
      },
      include: {
        rolePermissions: {
          include: {
            permission: {
              select: {
                id: true,
                name: true,
                description: true
              }
            }
          }
        },
        _count: {
          select: {
            userRoles: true
          }
        }
      }
    })

    // Log de auditoria
    await logAuditActionWithRequest(
      request,
      {
        userId: permissionCheck.user!.id,
        action: 'CREATE',
        resource: 'ROLE',
        resourceId: role.id,
        newValues: {
          name: role.name,
          description: role.description,
          assignedPermissions: validatedData.permissionIds
        }
      }
    )

    return NextResponse.json(role, { status: 201 })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { message: 'Dados inválidos', errors: error.issues },
        { status: 400 }
      )
    }

    console.error('Erro ao criar role:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}