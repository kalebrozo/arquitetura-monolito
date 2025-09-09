import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { requireAuth, hasPermission } from '@/lib/auth-helpers'
import { logAuditActionWithRequest } from '@/lib/audit'

// Schema de validação para criação de permissão
const createPermissionSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres').max(100, 'Nome deve ter no máximo 100 caracteres'),
  description: z.string().min(5, 'Descrição deve ter pelo menos 5 caracteres').max(200, 'Descrição deve ter no máximo 200 caracteres'),
  resource: z.string().min(2, 'Recurso deve ter pelo menos 2 caracteres'),
  action: z.string().min(2, 'Ação deve ter pelo menos 2 caracteres')
})

// GET /api/admin/permissions - Listar permissões
export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth()

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const search = searchParams.get('search') || ''
    const category = searchParams.get('category') || ''

    const skip = (page - 1) * limit

    // Construir filtros
    const where: any = {}
    
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } }
      ]
    }

    if (category) {
      where.resource = category
    }

    // Buscar permissões com paginação e todas as permissões para extrair recursos/ações
    const [permissions, allPermissions, total] = await Promise.all([
      prisma.permission.findMany({
        where,
        skip,
        take: limit,
        include: {
          _count: {
            select: {
              rolePermissions: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      }),
      prisma.permission.findMany({
        select: {
          resource: true,
          action: true
        }
      }),
      prisma.permission.count({ where })
    ])

    // Extrair categorias das permissões retornadas
    const categories = [...new Set(permissions.map(p => p.resource))]
    
    // Extrair recursos e ações de todas as permissões do banco
    const resources = [...new Set(allPermissions.map(p => p.resource))]
    const actions = [...new Set(allPermissions.map(p => p.action))]

    return NextResponse.json({
      permissions,
      categories,
      resources,
      actions,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    console.error('Erro ao buscar permissões:', error)
    
    // Se for erro de autenticação, retornar 401
    if (error instanceof Error && error.message === 'Não autorizado') {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }
    
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

// POST /api/admin/permissions - Criar nova permissão
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()

    // Verificar permissão
    if (!(await hasPermission(user, 'permissions.create'))) {
      return NextResponse.json(
        { message: 'Sem permissão para criar permissões' },
        { status: 403 }
      )
    }

    const body = await request.json()

    // Validar dados
    const validationResult = createPermissionSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          message: 'Dados inválidos',
          errors: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { name, description, resource, action } = validationResult.data

    // Verificar se a permissão já existe
    const existingPermission = await prisma.permission.findUnique({
      where: { name }
    })

    if (existingPermission) {
      return NextResponse.json(
        { message: 'Já existe uma permissão com este nome' },
        { status: 400 }
      )
    }

    // Criar permissão
    const permission = await prisma.permission.create({
      data: {
        name,
        description,
        resource,
        action
      },
      include: {
        _count: {
          select: {
            rolePermissions: true
          }
        }
      }
    })

    // Log de auditoria
    await logAuditActionWithRequest(request, {
      userId: user.id,
      action: 'CREATE',
      resource: 'PERMISSION',
      resourceId: permission.id,
      newValues: {
        name: permission.name,
        description: permission.description,
        resource: permission.resource,
        action: permission.action
      }
    })

    return NextResponse.json({
      message: 'Permissão criada com sucesso',
      permission
    }, { status: 201 })
  } catch (error) {
    console.error('Erro ao criar permissão:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}