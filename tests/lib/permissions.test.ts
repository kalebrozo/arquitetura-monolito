import {
  hasPermission,
  getUserWithPermissions,
  checkUserPermission,
  getUserPermissions,
  hasAnyPermission,
  hasAllPermissions,
  PERMISSIONS
} from '@/lib/permissions'

// Mock do Prisma
jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn()
    }
  }
}))

import { prisma } from '@/lib/prisma'
const mockPrisma = prisma as jest.Mocked<typeof prisma>

describe('Permissions System', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('hasPermission', () => {
    it('should return false when user is undefined', () => {
      const result = hasPermission(undefined, 'users.read')
      expect(result).toBe(false)
    })

    it('should return false when user has no id', () => {
      const user = { id: '', permissions: ['users.read'] }
      const result = hasPermission(user, 'users.read')
      expect(result).toBe(false)
    })

    it('should return false when user has no permissions', () => {
      const user = { id: 'user1' }
      const result = hasPermission(user, 'users.read')
      expect(result).toBe(false)
    })

    it('should return false when permissions is not an array', () => {
      const user = { id: 'user1', permissions: 'invalid' as any }
      const result = hasPermission(user, 'users.read')
      expect(result).toBe(false)
    })

    it('should return true when user has the specific permission', () => {
      const user = {
        id: 'user1',
        permissions: ['users.read', 'users.create']
      }
      const result = hasPermission(user, 'users.read')
      expect(result).toBe(true)
    })

    it('should return false when user does not have the specific permission', () => {
      const user = {
        id: 'user1',
        permissions: ['users.create', 'users.update']
      }
      const result = hasPermission(user, 'users.read')
      expect(result).toBe(false)
    })

    it('should work with PERMISSIONS constants', () => {
      const user = {
        id: 'user1',
        permissions: [PERMISSIONS.USERS_READ, PERMISSIONS.ROLES_CREATE]
      }
      expect(hasPermission(user, PERMISSIONS.USERS_READ)).toBe(true)
      expect(hasPermission(user, PERMISSIONS.USERS_DELETE)).toBe(false)
    })
  })

  describe('getUserWithPermissions', () => {
    it('should return user with roles and permissions', async () => {
      const mockUser = {
        id: 'user1',
        userRoles: [
          {
            role: {
              id: 'role1',
              name: 'Admin',
              rolePermissions: [
                {
                  permission: {
                    id: 'perm1',
                    name: 'users.read'
                  }
                },
                {
                  permission: {
                    id: 'perm2',
                    name: 'users.create'
                  }
                }
              ]
            }
          }
        ]
      }

      mockPrisma.user.findUnique.mockResolvedValue(mockUser)

      const result = await getUserWithPermissions('user1')

      expect(result).toEqual(mockUser)
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user1' },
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
    })

    it('should return null when user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)

      const result = await getUserWithPermissions('nonexistent')

      expect(result).toBeNull()
    })

    it('should handle database errors gracefully', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      mockPrisma.user.findUnique.mockRejectedValue(new Error('Database error'))

      const result = await getUserWithPermissions('user1')

      expect(result).toBeNull()
      expect(consoleSpy).toHaveBeenCalledWith(
        'Erro ao buscar usuário com permissões:',
        expect.any(Error)
      )

      consoleSpy.mockRestore()
    })
  })

  describe('getUserPermissions', () => {
    it('should return array of permission names', async () => {
      const mockUser = {
        id: 'user1',
        userRoles: [
          {
            role: {
              id: 'role1',
              name: 'Admin',
              rolePermissions: [
                {
                  permission: {
                    id: 'perm1',
                    name: 'users.read'
                  }
                },
                {
                  permission: {
                    id: 'perm2',
                    name: 'users.create'
                  }
                }
              ]
            }
          },
          {
            role: {
              id: 'role2',
              name: 'Editor',
              rolePermissions: [
                {
                  permission: {
                    id: 'perm3',
                    name: 'users.update'
                  }
                },
                {
                  permission: {
                    id: 'perm1', // Duplicated permission
                    name: 'users.read'
                  }
                }
              ]
            }
          }
        ]
      }

      mockPrisma.user.findUnique.mockResolvedValue(mockUser)

      const result = await getUserPermissions('user1')

      expect(result).toEqual(expect.arrayContaining([
        'users.read',
        'users.create',
        'users.update'
      ]))
      expect(result).toHaveLength(3) // Should deduplicate permissions
    })

    it('should return empty array when user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)

      const result = await getUserPermissions('nonexistent')

      expect(result).toEqual([])
    })

    it('should handle database errors gracefully', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      mockPrisma.user.findUnique.mockRejectedValue(new Error('Database error'))

      const result = await getUserPermissions('user1')

      expect(result).toEqual([])
      expect(consoleSpy).toHaveBeenCalledWith(
        'Erro ao buscar usuário com permissões:',
        expect.any(Error)
      )

      consoleSpy.mockRestore()
    })
  })

  describe('checkUserPermission', () => {
    it('should return true when user has permission', async () => {
      const mockUser = {
        id: 'user1',
        userRoles: [
          {
            role: {
              id: 'role1',
              name: 'Admin',
              rolePermissions: [
                {
                  permission: {
                    id: 'perm1',
                    name: 'users.read'
                  }
                }
              ]
            }
          }
        ]
      }

      mockPrisma.user.findUnique.mockResolvedValue(mockUser)

      const result = await checkUserPermission('user1', 'users.read')

      expect(result).toBe(true)
    })

    it('should return false when user does not have permission', async () => {
      const mockUser = {
        id: 'user1',
        userRoles: [
          {
            role: {
              id: 'role1',
              name: 'User',
              rolePermissions: [
                {
                  permission: {
                    id: 'perm1',
                    name: 'users.read'
                  }
                }
              ]
            }
          }
        ]
      }

      mockPrisma.user.findUnique.mockResolvedValue(mockUser)

      const result = await checkUserPermission('user1', 'users.delete')

      expect(result).toBe(false)
    })

    it('should return false when user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)

      const result = await checkUserPermission('nonexistent', 'users.read')

      expect(result).toBe(false)
    })

    it('should handle errors gracefully', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      mockPrisma.user.findUnique.mockRejectedValue(new Error('Database error'))

      const result = await checkUserPermission('user1', 'users.read')

      expect(result).toBe(false)
      expect(consoleSpy).toHaveBeenCalledWith(
        'Erro ao buscar usuário com permissões:',
        expect.any(Error)
      )

      consoleSpy.mockRestore()
    })
  })

  describe('hasAnyPermission', () => {
    it('should return true when user has at least one permission', () => {
      const user = {
        id: 'user1',
        permissions: ['users.read', 'roles.create']
      }

      const result = hasAnyPermission(user, ['users.delete', 'users.read', 'admin.access'])

      expect(result).toBe(true)
    })

    it('should return false when user has none of the permissions', () => {
      const user = {
        id: 'user1',
        permissions: ['users.read', 'roles.create']
      }

      const result = hasAnyPermission(user, ['users.delete', 'admin.access'])

      expect(result).toBe(false)
    })

    it('should return false when user is undefined', () => {
      const result = hasAnyPermission(undefined, ['users.read'])

      expect(result).toBe(false)
    })

    it('should return false when permissions array is empty', () => {
      const user = {
        id: 'user1',
        permissions: ['users.read']
      }

      const result = hasAnyPermission(user, [])

      expect(result).toBe(false)
    })
  })

  describe('hasAllPermissions', () => {
    it('should return true when user has all permissions', () => {
      const user = {
        id: 'user1',
        permissions: ['users.read', 'users.create', 'users.update', 'roles.create']
      }

      const result = hasAllPermissions(user, ['users.read', 'users.create'])

      expect(result).toBe(true)
    })

    it('should return false when user is missing some permissions', () => {
      const user = {
        id: 'user1',
        permissions: ['users.read', 'roles.create']
      }

      const result = hasAllPermissions(user, ['users.read', 'users.delete'])

      expect(result).toBe(false)
    })

    it('should return false when user is undefined', () => {
      const result = hasAllPermissions(undefined, ['users.read'])

      expect(result).toBe(false)
    })

    it('should return true when permissions array is empty', () => {
      const user = {
        id: 'user1',
        permissions: ['users.read']
      }

      const result = hasAllPermissions(user, [])

      expect(result).toBe(true)
    })
  })

  describe('PERMISSIONS constants', () => {
    it('should have all expected permission constants', () => {
      // Users
      expect(PERMISSIONS.USERS_READ).toBe('users.read')
      expect(PERMISSIONS.USERS_CREATE).toBe('users.create')
      expect(PERMISSIONS.USERS_UPDATE).toBe('users.update')
      expect(PERMISSIONS.USERS_DELETE).toBe('users.delete')

      // Roles
      expect(PERMISSIONS.ROLES_READ).toBe('roles.read')
      expect(PERMISSIONS.ROLES_CREATE).toBe('roles.create')
      expect(PERMISSIONS.ROLES_UPDATE).toBe('roles.update')
      expect(PERMISSIONS.ROLES_DELETE).toBe('roles.delete')

      // Permissions
      expect(PERMISSIONS.PERMISSIONS_READ).toBe('permissions.read')
      expect(PERMISSIONS.PERMISSIONS_CREATE).toBe('permissions.create')
      expect(PERMISSIONS.PERMISSIONS_UPDATE).toBe('permissions.update')
      expect(PERMISSIONS.PERMISSIONS_DELETE).toBe('permissions.delete')

      // Dashboard
      expect(PERMISSIONS.DASHBOARD_READ).toBe('dashboard.read')
      expect(PERMISSIONS.DASHBOARD_MANAGE).toBe('dashboard.manage')

      // Audit
      expect(PERMISSIONS.AUDIT_READ).toBe('audit.read')
      expect(PERMISSIONS.AUDIT_CREATE).toBe('audit.create')
      expect(PERMISSIONS.AUDIT_DELETE).toBe('audit.delete')

      // System
      expect(PERMISSIONS.SYSTEM_METRICS).toBe('system.metrics')
      expect(PERMISSIONS.SYSTEM_HEALTH).toBe('system.health')
      expect(PERMISSIONS.SYSTEM_CONFIG).toBe('system.config')
      expect(PERMISSIONS.SYSTEM_BACKUP).toBe('system.backup')
      expect(PERMISSIONS.SYSTEM_RESTORE).toBe('system.restore')

      // Admin
      expect(PERMISSIONS.ADMIN_ACCESS).toBe('admin.access')
      expect(PERMISSIONS.ADMIN_SETTINGS).toBe('admin.settings')
      expect(PERMISSIONS.ADMIN_LOGS).toBe('admin.logs')

      // Security
      expect(PERMISSIONS.SECURITY_READ).toBe('security.read')
      expect(PERMISSIONS.SECURITY_MANAGE).toBe('security.manage')
      expect(PERMISSIONS.SECURITY_ALERTS).toBe('security.alerts')
      expect(PERMISSIONS.SECURITY_SESSIONS).toBe('security.sessions')

      // Reports
      expect(PERMISSIONS.REPORTS_READ).toBe('reports.read')
      expect(PERMISSIONS.REPORTS_CREATE).toBe('reports.create')
      expect(PERMISSIONS.REPORTS_EXPORT).toBe('reports.export')
    })
  })

  describe('Integration Tests', () => {
    it('should work with complex user role scenarios', async () => {
      const mockUser = {
        id: 'user1',
        userRoles: [
          {
            role: {
              id: 'admin-role',
              name: 'Administrator',
              rolePermissions: [
                { permission: { id: '1', name: PERMISSIONS.USERS_READ } },
                { permission: { id: '2', name: PERMISSIONS.USERS_CREATE } },
                { permission: { id: '3', name: PERMISSIONS.USERS_UPDATE } },
                { permission: { id: '4', name: PERMISSIONS.USERS_DELETE } },
                { permission: { id: '5', name: PERMISSIONS.ADMIN_ACCESS } }
              ]
            }
          },
          {
            role: {
              id: 'security-role',
              name: 'Security Manager',
              rolePermissions: [
                { permission: { id: '6', name: PERMISSIONS.SECURITY_READ } },
                { permission: { id: '7', name: PERMISSIONS.SECURITY_MANAGE } },
                { permission: { id: '8', name: PERMISSIONS.SECURITY_ALERTS } }
              ]
            }
          }
        ]
      }

      mockPrisma.user.findUnique.mockResolvedValue(mockUser)

      const permissions = await getUserPermissions('user1')
      const userWithPermissions = { id: 'user1', permissions }

      // Test individual permissions
      expect(hasPermission(userWithPermissions, PERMISSIONS.USERS_READ)).toBe(true)
      expect(hasPermission(userWithPermissions, PERMISSIONS.SECURITY_MANAGE)).toBe(true)
      expect(hasPermission(userWithPermissions, PERMISSIONS.REPORTS_CREATE)).toBe(false)

      // Test any permissions
      expect(hasAnyPermission(userWithPermissions, [
        PERMISSIONS.USERS_READ,
        PERMISSIONS.REPORTS_CREATE
      ])).toBe(true)

      // Test all permissions
      expect(hasAllPermissions(userWithPermissions, [
        PERMISSIONS.USERS_READ,
        PERMISSIONS.SECURITY_READ
      ])).toBe(true)

      expect(hasAllPermissions(userWithPermissions, [
        PERMISSIONS.USERS_READ,
        PERMISSIONS.REPORTS_CREATE
      ])).toBe(false)
    })
  })
})