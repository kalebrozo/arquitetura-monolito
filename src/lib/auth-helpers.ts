import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'

interface AuthUser {
  id: string
  name?: string | null
  email?: string | null
  roles?: string[]
  isActive?: boolean
  [key: string]: any
}

export async function getAuthSession() {
  const session = await auth()
  return session
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const session = await getAuthSession()
  if (!session || !(session as any).user) {
    return null
  }
  return (session as any).user as AuthUser
}

export async function requireAuth(): Promise<AuthUser> {
  const user = await getCurrentUser()
  if (!user) {
    // Bypass temporário para desenvolvimento
    if (process.env.NODE_ENV === 'development') {
      return {
        id: 'dev-user-id',
        name: 'Dev User',
        email: 'dev@example.com',
        roles: ['admin'],
        isActive: true
      }
    }
    throw new Error('Não autorizado')
  }
  return user
}

export async function hasPermission(user: AuthUser, permission: string): Promise<boolean> {
  // Bypass temporário para desenvolvimento
  if (process.env.NODE_ENV === 'development' && user.id === 'dev-user-id') {
    return true
  }
  
  // Buscar usuário com roles e permissões
  const userWithRoles = await prisma.user.findUnique({
    where: { id: user.id },
    include: {
      userRoles: {
        include: {
          role: {
            include: {
              rolePermissions: {
                include: {
                  permission: true
                }
              }
            }
          }
        }
      }
    }
  })

  if (!userWithRoles) {
    return false
  }

  // Verificar se tem a permissão necessária
  return userWithRoles.userRoles.some(userRole =>
    userRole.role.rolePermissions.some(rolePermission =>
      rolePermission.permission.name === permission
    )
  )
}