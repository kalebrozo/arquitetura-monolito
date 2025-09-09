import { prisma } from './prisma'

// Tipo para usuário com roles e permissões
type UserWithRoles = {
  id: string
  userRoles: {
    role: {
      id: string
      name: string
      rolePermissions: {
        permission: {
          id: string
          name: string
        }
      }[]
    }
  }[]
}

interface UserWithPermissions {
  id: string
  permissions?: string[]
}

/**
 * Verifica se um usuário tem uma permissão específica
 * @param user - Usuário da sessão
 * @param permission - Nome da permissão (ex: 'users.read', 'roles.create')
 * @returns boolean
 */
export function hasPermission(user: UserWithPermissions | undefined, permission: string): boolean {
  // Se não há usuário, não tem permissão
  if (!user?.id) {
    return false
  }

  // Se o usuário não tem permissões, não tem permissão
  if (!user.permissions || !Array.isArray(user.permissions)) {
    return false
  }

  // Verificar se o usuário tem a permissão específica
  return user.permissions.includes(permission)
}

/**
 * Busca um usuário completo com roles e permissões
 * @param userId - ID do usuário
 * @returns Usuário com roles e permissões ou null
 */
export async function getUserWithPermissions(userId: string): Promise<UserWithRoles | null> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        userRoles: {
          select: {
            role: {
              select: {
                id: true,
                name: true,
                rolePermissions: {
                  select: {
                    permission: {
                      select: {
                        id: true,
                        name: true
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    })

    return user
  } catch (error) {
    console.error('Erro ao buscar usuário com permissões:', error)
    return null
  }
}

/**
 * Verifica se um usuário tem uma permissão específica (versão assíncrona)
 * @param userId - ID do usuário
 * @param permission - Nome da permissão
 * @returns boolean
 */
export async function checkUserPermission(userId: string, permission: string): Promise<boolean> {
  try {
    const user = await getUserWithPermissions(userId)
    if (!user) return false
    
    // Converter para UserWithPermissions
    const permissions = await getUserPermissions(userId)
    return hasPermission({ id: userId, permissions }, permission)
  } catch (error) {
    console.error('Erro ao verificar permissão:', error)
    return false
  }
}

/**
 * Lista todas as permissões de um usuário
 * @param userId - ID do usuário
 * @returns Array de nomes de permissões
 */
export async function getUserPermissions(userId: string): Promise<string[]> {
  try {
    const user = await getUserWithPermissions(userId)
    if (!user) return []

    const permissions = new Set<string>()
    
    user.userRoles.forEach(userRole => {
      userRole.role.rolePermissions.forEach(rolePermission => {
        permissions.add(rolePermission.permission.name)
      })
    })

    return Array.from(permissions)
  } catch (error) {
    console.error('Erro ao buscar permissões do usuário:', error)
    return []
  }
}

/**
 * Verifica se um usuário tem pelo menos uma das permissões especificadas
 * @param user - Usuário da sessão
 * @param permissions - Array de nomes de permissões
 * @returns boolean
 */
export function hasAnyPermission(user: UserWithPermissions | undefined, permissions: string[]): boolean {
  return permissions.some(permission => hasPermission(user, permission))
}

/**
 * Verifica se um usuário tem todas as permissões especificadas
 * @param user - Usuário da sessão
 * @param permissions - Array de nomes de permissões
 * @returns boolean
 */
export function hasAllPermissions(user: UserWithPermissions | undefined, permissions: string[]): boolean {
  return permissions.every(permission => hasPermission(user, permission))
}

/**
 * Constantes de permissões para facilitar o uso
 */
export const PERMISSIONS = {
  // Usuários
  USERS_READ: 'users.read',
  USERS_CREATE: 'users.create',
  USERS_UPDATE: 'users.update',
  USERS_DELETE: 'users.delete',
  
  // Roles
  ROLES_READ: 'roles.read',
  ROLES_CREATE: 'roles.create',
  ROLES_UPDATE: 'roles.update',
  ROLES_DELETE: 'roles.delete',
  
  // Permissões
  PERMISSIONS_READ: 'permissions.read',
  PERMISSIONS_CREATE: 'permissions.create',
  PERMISSIONS_UPDATE: 'permissions.update',
  PERMISSIONS_DELETE: 'permissions.delete',
  
  // Dashboard
  DASHBOARD_READ: 'dashboard.read',
  DASHBOARD_MANAGE: 'dashboard.manage',
  
  // Auditoria
  AUDIT_READ: 'audit.read',
  AUDIT_CREATE: 'audit.create',
  AUDIT_DELETE: 'audit.delete',
  
  // Sistema
  SYSTEM_METRICS: 'system.metrics',
  SYSTEM_HEALTH: 'system.health',
  SYSTEM_CONFIG: 'system.config',
  SYSTEM_BACKUP: 'system.backup',
  SYSTEM_RESTORE: 'system.restore',
  
  // Administração
  ADMIN_ACCESS: 'admin.access',
  ADMIN_SETTINGS: 'admin.settings',
  ADMIN_LOGS: 'admin.logs',
  
  // Segurança
  SECURITY_READ: 'security.read',
  SECURITY_MANAGE: 'security.manage',
  SECURITY_ALERTS: 'security.alerts',
  SECURITY_SESSIONS: 'security.sessions',
  
  // Relatórios
  REPORTS_READ: 'reports.read',
  REPORTS_CREATE: 'reports.create',
  REPORTS_EXPORT: 'reports.export'
} as const