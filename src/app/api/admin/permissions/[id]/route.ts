import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { requireAuth, hasPermission } from '@/lib/auth-helpers'
import { logAuditActionWithRequest } from '@/lib/audit'

// Schema de validação para atualização de permissão
const updatePermissionSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres').max(100, 'Nome deve ter no máximo 100 caracteres'),
  description: z.string().min(5, 'Descrição deve ter pelo menos 5 caracteres').max(200, 'Descrição deve ter no máximo 200 caracteres'),
  resource: z.string().min(2, 'Recurso deve ter pelo menos 2 caracteres'),
  action: z.string().min(2, 'Ação deve ter pelo menos 2 caracteres')
})

// GET /api/admin/permissions/[id] - Buscar permissão por ID
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth()

    // Verificar permissão
    if (!(await hasPermission(user, 'permissions.read'))) {
      return NextResponse.json(
        { message: 'Sem permissão para visualizar permissões' },
        { status: 403 }
      )
    }

    const { id } = params

    // Buscar permissão
    const permission = await prisma.permission.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            rolePermissions: true
          }
        }
      }
    })

    if (!permission) {
      return NextResponse.json(
        { message: 'Permissão não encontrada' },
        { status: 404 }
      )
    }

    return NextResponse.json(permission)
  } catch (error) {
    console.error('Erro ao buscar permissão:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/permissions/[id] - Atualizar permissão
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth()

    // Verificar permissão
    if (!(await hasPermission(user, 'permissions.update'))) {
      return NextResponse.json(
        { message: 'Sem permissão para atualizar permissões' },
        { status: 403 }
      )
    }

    const { id } = params
    const body = await request.json()

    // Validar dados
    const validationResult = updatePermissionSchema.safeParse(body)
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

    // Verificar se a permissão existe
    const existingPermission = await prisma.permission.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            rolePermissions: true
          }
        }
      }
    })

    if (!existingPermission) {
      return NextResponse.json(
        { message: 'Permissão não encontrada' },
        { status: 404 }
      )
    }

    // Verificar se já existe outra permissão com o mesmo nome
    const duplicatePermission = await prisma.permission.findFirst({
      where: {
        name,
        id: { not: id }
      }
    })

    if (duplicatePermission) {
      return NextResponse.json(
        { message: 'Já existe uma permissão com este nome' },
        { status: 400 }
      )
    }

    // Salvar valores antigos para auditoria
    const oldValues = {
      name: existingPermission.name,
      description: existingPermission.description,
      resource: existingPermission.resource,
      action: existingPermission.action
    }

    // Atualizar permissão
    const updatedPermission = await prisma.permission.update({
      where: { id },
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
      action: 'UPDATE',
      resource: 'PERMISSION',
      resourceId: updatedPermission.id,
      oldValues,
      newValues: {
        name: updatedPermission.name,
        description: updatedPermission.description,
        resource: updatedPermission.resource,
        action: updatedPermission.action
      }
    })

    return NextResponse.json({
      message: 'Permissão atualizada com sucesso',
      permission: updatedPermission
    })
  } catch (error) {
    console.error('Erro ao atualizar permissão:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/permissions/[id] - Excluir permissão
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth()

    // Verificar permissão
    if (!(await hasPermission(user, 'permissions.delete'))) {
      return NextResponse.json(
        { message: 'Sem permissão para excluir permissões' },
        { status: 403 }
      )
    }

    const { id } = params

    // Verificar se a permissão existe
    const existingPermission = await prisma.permission.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            rolePermissions: true
          }
        }
      }
    })

    if (!existingPermission) {
      return NextResponse.json(
        { message: 'Permissão não encontrada' },
        { status: 404 }
      )
    }

    // Verificar se a permissão está sendo usada
    if (existingPermission._count.rolePermissions > 0) {
      return NextResponse.json(
        { 
          message: `Não é possível excluir esta permissão pois ela está sendo usada por ${existingPermission._count.rolePermissions} role(s)` 
        },
        { status: 400 }
      )
    }

    // Salvar valores para auditoria
    const oldValues = {
      name: existingPermission.name,
      description: existingPermission.description,
      resource: existingPermission.resource,
      action: existingPermission.action
    }

    // Excluir permissão
    await prisma.permission.delete({
      where: { id }
    })

    // Log de auditoria
    await logAuditActionWithRequest(request, {
      userId: user.id,
      action: 'DELETE',
      resource: 'PERMISSION',
      resourceId: id,
      oldValues
    })

    return NextResponse.json({
      message: 'Permissão excluída com sucesso'
    })
  } catch (error) {
    console.error('Erro ao excluir permissão:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}