import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { requireAuth, hasPermission } from '@/lib/auth-helpers'
import { cacheService as cache } from '@/lib/cache'

// Schema de validação para atualização de usuário
const updateUserSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').optional(),
  email: z.string().email('Email inválido').optional(),
  active: z.boolean().optional(),
  roleIds: z.array(z.string()).optional()
})

// Função para verificar permissões
async function checkPermission(permission: string) {
  const user = await requireAuth()
  
  if (!hasPermission(user, permission)) {
    return { error: 'Sem permissão', status: 403 }
  }

  return { user }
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

// GET - Buscar usuário específico
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const permissionCheck = await checkPermission('users.read')
    if (permissionCheck.error) {
      return NextResponse.json(
        { message: permissionCheck.error },
        { status: permissionCheck.status }
      )
    }

    const user = await prisma.user.findUnique({
      where: { id },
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

    if (!user) {
      return NextResponse.json(
        { message: 'Usuário não encontrado' },
        { status: 404 }
      )
    }

    // Remover senha do resultado
    const { password, ...safeUser } = user

    return NextResponse.json(safeUser)

  } catch (error) {
    console.error('Erro ao buscar usuário:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

// PUT - Atualizar usuário
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const permissionCheck = await checkPermission('users.update')
    if (permissionCheck.error) {
      return NextResponse.json(
        { message: permissionCheck.error },
        { status: permissionCheck.status }
      )
    }

    const body = await request.json()
    const validatedData = updateUserSchema.parse(body)

    // Verificar se usuário existe
    const existingUser = await prisma.user.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: {
            role: true
          }
        }
      }
    })

    if (!existingUser) {
      return NextResponse.json(
        { message: 'Usuário não encontrado' },
        { status: 404 }
      )
    }

    // Verificar se email já está em uso por outro usuário
    if (validatedData.email && validatedData.email !== existingUser.email) {
      const emailInUse = await prisma.user.findUnique({
        where: { email: validatedData.email }
      })

      if (emailInUse) {
        return NextResponse.json(
          { message: 'Email já está em uso' },
          { status: 400 }
        )
      }
    }

    // Verificar se roles existem
    if (validatedData.roleIds && validatedData.roleIds.length > 0) {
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

    // Preparar dados para atualização
    const updateData: any = {}
    
    if (validatedData.name !== undefined) updateData.name = validatedData.name
    if (validatedData.email !== undefined) updateData.email = validatedData.email
    if (validatedData.active !== undefined) updateData.isActive = validatedData.active

    // Atualizar roles se fornecidas
    if (validatedData.roleIds !== undefined) {
      updateData.userRoles = {
        deleteMany: {},
        create: validatedData.roleIds.map(roleId => ({
          roleId: roleId
        }))
      }
    }

    // Atualizar usuário
    const updatedUser = await prisma.user.update({
      where: { id },
      data: updateData,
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
      permissionCheck.user!.id,
      'UPDATE',
      'USER',
      id,
      {
        email: existingUser.email,
        name: existingUser.name,
        roles: existingUser.userRoles.map(ur => ur.role.id)
      },
      {
        email: updatedUser.email,
        name: updatedUser.name,
        roles: validatedData.roleIds || existingUser.userRoles.map(ur => ur.role.id)
      }
    )

    // Invalidar cache relacionado
    const invalidationPromises = [
      // Cache específico do usuário
      cache.del(`user:${id}`),
      // Listas de usuários
      cache.del('users-*'),
      cache.del('admin-users-*'),
      // Estatísticas se o role mudou
      ...(validatedData.roleIds ? [cache.del('stats-*')] : []),
    ];

    await Promise.all(invalidationPromises);

    console.log(`[Cache INVALIDATE] Admin user updated: ${id}, invalidated related cache`);

    // Remover senha do resultado
    const { password, ...safeUser } = updatedUser

    return NextResponse.json(safeUser)

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { message: 'Dados inválidos', errors: error.issues },
        { status: 400 }
      )
    }

    console.error('Erro ao atualizar usuário:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

// DELETE - Excluir usuário
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const permissionCheck = await checkPermission('users.delete')
    if (permissionCheck.error) {
      return NextResponse.json(
        { message: permissionCheck.error },
        { status: permissionCheck.status }
      )
    }

    // Verificar se usuário existe
    const existingUser = await prisma.user.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: {
            role: true
          }
        }
      }
    })

    if (!existingUser) {
      return NextResponse.json(
        { message: 'Usuário não encontrado' },
        { status: 404 }
      )
    }

    // Não permitir que o usuário delete a si mesmo
    if (id === permissionCheck.user!.id) {
      return NextResponse.json(
        { message: 'Não é possível excluir sua própria conta' },
        { status: 400 }
      )
    }

    // Verificar se é o último admin
    const isAdmin = existingUser.userRoles.some(userRole => userRole.role.name === 'admin')
    if (isAdmin) {
      const adminCount = await prisma.user.count({
        where: {
          isActive: true,
          userRoles: {
            some: {
              role: {
                name: 'admin'
              }
            }
          }
        }
      })

      if (adminCount <= 1) {
        return NextResponse.json(
          { message: 'Não é possível excluir o último administrador ativo' },
          { status: 400 }
        )
      }
    }

    // Log de auditoria (antes da exclusão)
    await createAuditLog(
      permissionCheck.user!.id,
      'DELETE',
      'USER',
      id,
      {
        email: existingUser.email,
        name: existingUser.name,
        roles: existingUser.userRoles.map(ur => ur.role.id)
      }
    )

    // Excluir usuário
    await prisma.user.delete({
      where: { id }
    })

    // Invalidar cache relacionado
    const invalidationPromises = [
      // Cache específico do usuário
      cache.del(`user:${id}`),
      // Listas de usuários
      cache.del('users-*'),
      cache.del('admin-users-*'),
      // Estatísticas
      cache.del('stats-*'),
    ];

    await Promise.all(invalidationPromises);

    console.log(`[Cache INVALIDATE] Admin user deleted: ${id}, invalidated related cache`);

    return NextResponse.json(
      { message: 'Usuário excluído com sucesso' },
      { status: 200 }
    )

  } catch (error) {
    console.error('Erro ao excluir usuário:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}