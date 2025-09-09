import { userSchema, roleSchema, permissionSchema } from '@/lib/validations'

describe('Validation Schemas', () => {
  describe('userSchema', () => {
    it('should validate a valid user object', () => {
      const validUser = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123'
      }

      const result = userSchema.safeParse(validUser)
      expect(result.success).toBe(true)
    })

    it('should reject invalid email format', () => {
      const invalidUser = {
        name: 'John Doe',
        email: 'invalid-email',
        password: 'password123'
      }

      const result = userSchema.safeParse(invalidUser)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('email')
      }
    })

    it('should reject empty name', () => {
      const invalidUser = {
        name: '',
        email: 'john@example.com',
        password: 'password123'
      }

      const result = userSchema.safeParse(invalidUser)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name')
      }
    })

    it('should reject short password', () => {
      const invalidUser = {
        name: 'John Doe',
        email: 'john@example.com',
        password: '123'
      }

      const result = userSchema.safeParse(invalidUser)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('password')
      }
    })

    it('should reject missing required fields', () => {
      const invalidUser = {
        name: 'John Doe'
      }

      const result = userSchema.safeParse(invalidUser)
      expect(result.success).toBe(false)
    })

    it('should accept optional roleIds array', () => {
      const userWithRoles = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        roleIds: ['role1', 'role2']
      }

      const result = userSchema.safeParse(userWithRoles)
      expect(result.success).toBe(true)
    })
  })

  describe('roleSchema', () => {
    it('should validate a valid role object', () => {
      const validRole = {
        name: 'Admin',
        description: 'Administrator role'
      }

      const result = roleSchema.safeParse(validRole)
      expect(result.success).toBe(true)
    })

    it('should reject empty name', () => {
      const invalidRole = {
        name: '',
        description: 'Administrator role'
      }

      const result = roleSchema.safeParse(invalidRole)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name')
      }
    })

    it('should accept optional description', () => {
      const roleWithoutDescription = {
        name: 'Admin'
      }

      const result = roleSchema.safeParse(roleWithoutDescription)
      expect(result.success).toBe(true)
    })

    it('should accept optional permissionIds array', () => {
      const roleWithPermissions = {
        name: 'Admin',
        description: 'Administrator role',
        permissionIds: ['perm1', 'perm2']
      }

      const result = roleSchema.safeParse(roleWithPermissions)
      expect(result.success).toBe(true)
    })
  })

  describe('permissionSchema', () => {
    it('should validate a valid permission object', () => {
      const validPermission = {
        name: 'READ_USERS',
        description: 'Read users permission',
        resource: 'users',
        action: 'read'
      }

      const result = permissionSchema.safeParse(validPermission)
      expect(result.success).toBe(true)
    })

    it('should reject empty name', () => {
      const invalidPermission = {
        name: '',
        description: 'Read users permission',
        resource: 'users',
        action: 'read'
      }

      const result = permissionSchema.safeParse(invalidPermission)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name')
      }
    })

    it('should accept optional description', () => {
      const permissionWithoutDescription = {
        name: 'READ_USERS',
        resource: 'users',
        action: 'read'
      }

      const result = permissionSchema.safeParse(permissionWithoutDescription)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.description).toBeUndefined()
      }
    })

    it('should reject invalid permission name format', () => {
      const invalidPermission = {
        name: '',
        description: 'Read users permission',
        resource: 'users',
        action: 'read'
      }

      const result = permissionSchema.safeParse(invalidPermission)
      expect(result.success).toBe(false)
      if (!result.success) {
        const nameError = result.error.issues.find(issue => issue.path.includes('name'))
        expect(nameError).toBeDefined()
      }
    })
  })
})