import { hasPermission, hasAnyPermission, hasAllPermissions, PERMISSIONS } from '@/lib/permissions'

describe('Permissions Library', () => {
  const mockUser = {
    id: '1',
    email: 'test@example.com',
    name: 'Test User',
    permissions: ['users.read', 'users.create', 'dashboard.read']
  }

  const mockUserWithoutPermissions = {
    id: '2',
    email: 'limited@example.com',
    name: 'Limited User',
    permissions: []
  }

  const mockUserWithNullPermissions = {
    id: '3',
    email: 'null@example.com',
    name: 'Null User',
    permissions: null
  }

  describe('hasPermission', () => {
    it('should return true when user has the specific permission', () => {
      expect(hasPermission(mockUser, 'users.read')).toBe(true)
      expect(hasPermission(mockUser, 'users.create')).toBe(true)
      expect(hasPermission(mockUser, 'dashboard.read')).toBe(true)
    })

    it('should return false when user does not have the specific permission', () => {
      expect(hasPermission(mockUser, 'users.delete')).toBe(false)
      expect(hasPermission(mockUser, 'roles.create')).toBe(false)
    })

    it('should return false when user has no permissions', () => {
      expect(hasPermission(mockUserWithoutPermissions, 'users.read')).toBe(false)
    })

    it('should return false when user permissions is null', () => {
      expect(hasPermission(mockUserWithNullPermissions, 'users.read')).toBe(false)
    })

    it('should return false when user is null or undefined', () => {
      expect(hasPermission(null, 'users.read')).toBe(false)
      expect(hasPermission(undefined, 'users.read')).toBe(false)
    })

    it('should return false when user has no id', () => {
      const userWithoutId = { permissions: ['users.read'] }
      expect(hasPermission(userWithoutId, 'users.read')).toBe(false)
    })
  })

  describe('hasAnyPermission', () => {
    it('should return true when user has at least one of the permissions', () => {
      expect(hasAnyPermission(mockUser, ['users.read', 'roles.create'])).toBe(true)
      expect(hasAnyPermission(mockUser, ['roles.create', 'dashboard.read'])).toBe(true)
    })

    it('should return false when user has none of the permissions', () => {
      expect(hasAnyPermission(mockUser, ['users.delete', 'roles.create'])).toBe(false)
    })

    it('should return false when permissions array is empty', () => {
      expect(hasAnyPermission(mockUser, [])).toBe(false)
    })

    it('should return false when user has no permissions', () => {
      expect(hasAnyPermission(mockUserWithoutPermissions, ['users.read'])).toBe(false)
    })
  })

  describe('hasAllPermissions', () => {
    it('should return true when user has all the permissions', () => {
      expect(hasAllPermissions(mockUser, ['users.read', 'users.create'])).toBe(true)
      expect(hasAllPermissions(mockUser, ['dashboard.read'])).toBe(true)
    })

    it('should return false when user is missing some permissions', () => {
      expect(hasAllPermissions(mockUser, ['users.read', 'users.delete'])).toBe(false)
      expect(hasAllPermissions(mockUser, ['users.create', 'roles.create'])).toBe(false)
    })

    it('should return true when permissions array is empty', () => {
      expect(hasAllPermissions(mockUser, [])).toBe(true)
    })

    it('should return false when user has no permissions', () => {
      expect(hasAllPermissions(mockUserWithoutPermissions, ['users.read'])).toBe(false)
    })
  })

  describe('PERMISSIONS constants', () => {
    it('should have all expected permission constants', () => {
      expect(PERMISSIONS.USERS_READ).toBe('users.read')
      expect(PERMISSIONS.USERS_CREATE).toBe('users.create')
      expect(PERMISSIONS.USERS_UPDATE).toBe('users.update')
      expect(PERMISSIONS.USERS_DELETE).toBe('users.delete')
      
      expect(PERMISSIONS.ROLES_READ).toBe('roles.read')
      expect(PERMISSIONS.ROLES_CREATE).toBe('roles.create')
      expect(PERMISSIONS.ROLES_UPDATE).toBe('roles.update')
      expect(PERMISSIONS.ROLES_DELETE).toBe('roles.delete')
      
      expect(PERMISSIONS.PERMISSIONS_READ).toBe('permissions.read')
      expect(PERMISSIONS.PERMISSIONS_CREATE).toBe('permissions.create')
      expect(PERMISSIONS.PERMISSIONS_UPDATE).toBe('permissions.update')
      expect(PERMISSIONS.PERMISSIONS_DELETE).toBe('permissions.delete')
      
      expect(PERMISSIONS.DASHBOARD_READ).toBe('dashboard.read')
      expect(PERMISSIONS.AUDIT_READ).toBe('audit.read')
      expect(PERMISSIONS.AUDIT_CREATE).toBe('audit.create')
    })
  })
})