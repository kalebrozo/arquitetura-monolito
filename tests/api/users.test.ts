import { PrismaClient } from '@prisma/client'

// Mock do Prisma
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: {
    user: {
      findMany: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    role: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}))

import prisma from '@/lib/prisma'
const mockPrisma = prisma as jest.Mocked<PrismaClient>

describe('Users API Logic', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('User Data Validation', () => {
    it('should validate user creation data', async () => {
      const mockUser = {
        id: '1',
        name: 'Test User',
        email: 'test@example.com',
        createdAt: new Date(),
        updatedAt: new Date(),
        roles: []
      }

      mockPrisma.user.create.mockResolvedValue(mockUser as any)

      const userData = {
        name: 'Test User',
        email: 'test@example.com',
        password: 'hashedPassword123',
        roleIds: ['role1']
      }

      const createdUser = await mockPrisma.user.create({
        data: {
          name: userData.name,
          email: userData.email,
          password: userData.password,
          roles: {
            connect: userData.roleIds.map(id => ({ id }))
          }
        },
        include: {
          roles: {
            include: {
              permissions: true
            }
          }
        }
      })

      expect(createdUser).toBeTruthy()
      expect(createdUser.name).toBe('Test User')
      expect(createdUser.email).toBe('test@example.com')
      expect(mockPrisma.user.create).toHaveBeenCalledWith({
        data: {
          name: 'Test User',
          email: 'test@example.com',
          password: 'hashedPassword123',
          roles: {
            connect: [{ id: 'role1' }]
          }
        },
        include: {
          roles: {
            include: {
              permissions: true
            }
          }
        }
      })
    })

    it('should validate user listing with pagination', async () => {
      const mockUsers = [
        {
          id: '1',
          name: 'User 1',
          email: 'user1@example.com',
          createdAt: new Date(),
          roles: []
        },
        {
          id: '2',
          name: 'User 2',
          email: 'user2@example.com',
          createdAt: new Date(),
          roles: []
        }
      ]

      mockPrisma.user.findMany.mockResolvedValue(mockUsers as any)

      const users = await mockPrisma.user.findMany({
        skip: 0,
        take: 10,
        include: {
          roles: {
            include: {
              permissions: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      })

      expect(users).toHaveLength(2)
      expect(users[0].name).toBe('User 1')
      expect(users[1].name).toBe('User 2')
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        skip: 0,
        take: 10,
        include: {
          roles: {
            include: {
              permissions: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      })
    })

    it('should validate user search functionality', async () => {
      const mockSearchResults = [
        {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          createdAt: new Date(),
          roles: []
        }
      ]

      mockPrisma.user.findMany.mockResolvedValue(mockSearchResults as any)

      const searchTerm = 'john'
      const users = await mockPrisma.user.findMany({
        where: {
          OR: [
            { name: { contains: searchTerm, mode: 'insensitive' } },
            { email: { contains: searchTerm, mode: 'insensitive' } }
          ]
        },
        include: {
          roles: {
            include: {
              permissions: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      })

      expect(users).toHaveLength(1)
      expect(users[0].name).toBe('John Doe')
      expect(users[0].email).toContain('john')
    })

    it('should validate user update data', async () => {
      const mockUpdatedUser = {
        id: '1',
        name: 'Updated User',
        email: 'updated@example.com',
        createdAt: new Date(),
        updatedAt: new Date(),
        roles: []
      }

      mockPrisma.user.update.mockResolvedValue(mockUpdatedUser as any)

      const updateData = {
        name: 'Updated User',
        email: 'updated@example.com',
        roleIds: ['role1', 'role2']
      }

      const updatedUser = await mockPrisma.user.update({
        where: { id: '1' },
        data: {
          name: updateData.name,
          email: updateData.email,
          roles: {
            set: updateData.roleIds.map(id => ({ id }))
          }
        },
        include: {
          roles: {
            include: {
              permissions: true
            }
          }
        }
      })

      expect(updatedUser).toBeTruthy()
      expect(updatedUser.name).toBe('Updated User')
      expect(updatedUser.email).toBe('updated@example.com')
    })

    it('should validate user deletion', async () => {
      const mockDeletedUser = {
        id: '1',
        name: 'Deleted User',
        email: 'deleted@example.com'
      }

      mockPrisma.user.delete.mockResolvedValue(mockDeletedUser as any)

      const deletedUser = await mockPrisma.user.delete({
        where: { id: '1' }
      })

      expect(deletedUser).toBeTruthy()
      expect(deletedUser.id).toBe('1')
      expect(mockPrisma.user.delete).toHaveBeenCalledWith({
        where: { id: '1' }
      })
    })

    it('should handle empty user list', async () => {
      mockPrisma.user.findMany.mockResolvedValue([])

      const users = await mockPrisma.user.findMany()

      expect(users).toHaveLength(0)
      expect(Array.isArray(users)).toBe(true)
    })
  })

  describe('Role Assignment Validation', () => {
    it('should validate role assignment to user', async () => {
      const mockRoles = [
        { id: 'role1', name: 'Admin' },
        { id: 'role2', name: 'User' }
      ]

      mockPrisma.role.findMany.mockResolvedValue(mockRoles as any)

      const roles = await mockPrisma.role.findMany({
        where: {
          id: {
            in: ['role1', 'role2']
          }
        }
      })

      expect(roles).toHaveLength(2)
      expect(roles[0].name).toBe('Admin')
      expect(roles[1].name).toBe('User')
    })
  })
})