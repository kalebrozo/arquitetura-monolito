import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { requireAuth, hasPermission } from '@/lib/auth-helpers'
import { cacheService as cache } from '@/lib/cache'
import { CacheTags } from '@/lib/cache-middleware'

// Schema de validação para toggle de status
const toggleStatusSchema = z.object({
  isActive: z.boolean()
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

// PATCH - Toggle status do usuário
export async function PATCH(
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
    const validatedData = toggleStatusSchema.parse(body)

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

    // Não permitir que o usuário desative a si mesmo
    if (id === permissionCheck.user!.id && !validatedData.isActive) {
      return NextResponse.json(
        { message: 'Não é possível desativar sua própria conta' },
        { status: 400 }
      )
    }

    // Verificar se é o último admin ativo sendo desativado
    const isAdmin = existingUser.userRoles.some(userRole => userRole.role.name === 'admin')
    if (isAdmin && !validatedData.isActive) {
      const activeAdminCount = await prisma.user.count({
        where: {
          isActive: true,
          id: { not: id }, // Excluir o usuário atual da contagem
          userRoles: {
            some: {
              role: {
                name: 'admin'
              }
            }
          }
        }
      })

      if (activeAdminCount === 0) {
        return NextResponse.json(
          { message: 'Não é possível desativar o último administrador ativo' },
          { status: 400 }
        )
      }
    }

    // Atualizar status do usuário
    const updatedUser = await prisma.user.update({
      where: { id },
      data: { isActive: validatedData.isActive },
      include: {
          userRoles: {
            include: {
              role: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          }
        }
      })

    // Invalidar cache relacionado a usuários
    const invalidationPromises = [
      // Cache específico do usuário
      cache.del(`user:${id}`),
      // Listas de usuários (incluindo admin) - usar padrões mais específicos
      cache.del('users-*'),
      cache.del('admin-users-*'),
      // Estatísticas que podem incluir contagem de usuários ativos
      cache.del('stats-*'),
      cache.del('dashboard-stats*')
    ]

    await Promise.all(invalidationPromises)

    console.log(`[Cache INVALIDATE] User status toggled: ${id}, invalidated cache patterns: users-*, admin-users-*, stats-*`)

    // Log de auditoria
    await createAuditLog(
      permissionCheck.user!.id,
      'UPDATE',
      'USER',
      id,
      { isActive: existingUser.isActive },
      { isActive: validatedData.isActive }
    )

    // Remover senha do resultado
    const { password, ...safeUser } = updatedUser

    return NextResponse.json({
      message: `Usuário ${validatedData.isActive ? 'ativado' : 'desativado'} com sucesso`,
      user: safeUser
    })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { message: 'Dados inválidos', errors: error.issues },
        { status: 400 }
      )
    }

    console.error('Erro ao alterar status do usuário:', error)
    return NextResponse.json(
      { message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}