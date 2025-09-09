import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { requireAuth, hasPermission } from '@/lib/auth-helpers'
import { logAuditActionWithRequest } from '@/lib/audit'

// Schema de validação para atualização de role
const updateRoleSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').max(50, 'Nome deve ter no máximo 50 caracteres'),
  description: z.string().min(5, 'Descrição deve ter pelo menos 5 caracteres').max(200, 'Descrição deve ter no máximo 200 caracteres'),
  permissionIds: z.array(z.string()).optional()
})

// GET /api/admin/roles/[id] - Buscar role específica
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await requireAuth()

    // Verificar permissão
    if (!(await hasPermission(user, 'roles.read'))) {
      return NextResponse.json(
        { message: 'Sem permissão para visualizar roles' },
        { status: 403 }
      )
    }

    const role = await prisma.role.findUnique({
      where: { id },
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

    if (!role) {
      return NextResponse.json(
        { message: 'Role não encontrada' },
        { status: 404 }
      )
    }

    return NextResponse.json({ role })
  } catch (error) {
    console.error('Erro ao buscar role:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/roles/[id] - Atualizar role
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await requireAuth()

    // Verificar permissão
    if (!(await hasPermission(user, 'roles.update'))) {
      return NextResponse.json(
        { message: 'Sem permissão para atualizar roles' },
        { status: 403 }
      )
    }

    const body = await request.json()

    // Validar dados
    const validationResult = updateRoleSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          message: 'Dados inválidos',
          errors: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { name, description, permissionIds } = validationResult.data

    // Verificar se a role existe
    const existingRole = await prisma.role.findUnique({
      where: { id },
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
        }
      }
    })

    if (!existingRole) {
      return NextResponse.json(
        { message: 'Role não encontrada' },
        { status: 404 }
      )
    }

    // Verificar se o nome já existe (exceto para a própria role)
    if (name !== existingRole.name) {
      const roleWithSameName = await prisma.role.findFirst({
        where: {
          name,
          id: { not: id }
        }
      })

      if (roleWithSameName) {
        return NextResponse.json(
          { message: 'Já existe uma role com este nome' },
          { status: 400 }
        )
      }
    }

    // Verificar se as permissões existem
    if (permissionIds && permissionIds.length > 0) {
      const existingPermissions = await prisma.permission.findMany({
        where: {
          id: { in: permissionIds }
        }
      })

      if (existingPermissions.length !== permissionIds.length) {
        return NextResponse.json(
          { message: 'Uma ou mais permissões não foram encontradas' },
          { status: 400 }
        )
      }
    }

    // Atualizar role
    const updatedRole = await prisma.role.update({
      where: { id },
      data: {
        name,
        description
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

    // Atualizar permissões se fornecidas
    if (permissionIds) {
      // Remover todas as permissões existentes
      await prisma.rolePermission.deleteMany({
        where: { roleId: id }
      })

      // Adicionar as novas permissões
      if (permissionIds.length > 0) {
        await prisma.rolePermission.createMany({
          data: permissionIds.map(permissionId => ({
            roleId: id,
            permissionId
          }))
        })
      }
    }

    // Buscar a role atualizada com as novas permissões
    const finalRole = await prisma.role.findUnique({
      where: { id },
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
    await logAuditActionWithRequest(request, {
      userId: user.id,
      action: 'UPDATE',
      resource: 'ROLE',
      resourceId: id,
      oldValues: {
        name: existingRole.name,
        description: existingRole.description,
        permissions: existingRole.rolePermissions.map(rp => rp.permission.name)
      },
      newValues: {
        name: finalRole.name,
        description: finalRole.description,
        permissions: finalRole.rolePermissions.map(rp => rp.permission.name)
      }
    })

    return NextResponse.json({
      message: 'Role atualizada com sucesso',
      role: finalRole
    })
  } catch (error) {
    console.error('Erro ao atualizar role:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/roles/[id] - Deletar role
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await requireAuth()

    // Verificar permissão
    if (!(await hasPermission(user, 'roles.delete'))) {
      return NextResponse.json(
        { message: 'Sem permissão para deletar roles' },
        { status: 403 }
      )
    }

    // Verificar se a role existe
    const existingRole = await prisma.role.findUnique({
      where: { id },
      include: {
        userRoles: true,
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
        }
      }
    })

    if (!existingRole) {
      return NextResponse.json(
        { message: 'Role não encontrada' },
        { status: 404 }
      )
    }

    // Não permitir deletar role admin
    if (existingRole.name === 'admin') {
      return NextResponse.json(
        { message: 'Não é possível deletar a role admin' },
        { status: 400 }
      )
    }

    // Verificar se há usuários associados
    if (existingRole.userRoles.length > 0) {
      return NextResponse.json(
        { 
          message: `Não é possível deletar a role. Existem ${existingRole.userRoles.length} usuário(s) associado(s)`,
          usersCount: existingRole.userRoles.length
        },
        { status: 400 }
      )
    }

    // Deletar role
    await prisma.role.delete({
      where: { id }
    })

    // Log de auditoria
    await logAuditActionWithRequest(request, {
      userId: user.id,
      action: 'DELETE',
      resource: 'ROLE',
      resourceId: id,
      oldValues: {
        name: existingRole.name,
        description: existingRole.description,
        permissions: existingRole.rolePermissions.map(rp => rp.permission.name)
      }
    })

    return NextResponse.json({
      message: 'Role deletada com sucesso'
    })
  } catch (error) {
    console.error('Erro ao deletar role:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}