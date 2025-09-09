import { createMocks } from 'node-mocks-http'
import { POST as registerHandler } from '@/app/api/auth/register/route'

// Mock do NextAuth
jest.mock('next-auth', () => ({
  default: jest.fn(() => ({
    handlers: {
      GET: jest.fn(),
      POST: jest.fn()
    },
    auth: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn()
  }))
}))

// Mock do Prisma
jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn()
    }
  }
}))

// Import the mocked prisma for test setup
import { prisma } from '@/lib/prisma'

// Mock do bcryptjs
jest.mock('bcryptjs', () => ({
  hash: jest.fn(() => Promise.resolve('hashedPassword')),
  compare: jest.fn(() => Promise.resolve(true))
}))

// Mock do audit log
jest.mock('@/lib/audit', () => ({
  logAuditActionWithRequest: jest.fn(() => Promise.resolve())
}))

describe('Auth API Routes', () => {
  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks()
    
    // Mock user not found (allows registration)
    ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)
    
    // Mock successful user creation
    ;(prisma.user.create as jest.Mock).mockResolvedValue({
      id: '1',
      name: 'Test User',
      email: 'test@example.com',
      password: 'hashedPassword',
      createdAt: new Date(),
      updatedAt: new Date()
    })
  })

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      const { req } = createMocks({
        method: 'POST',
        body: {
          name: 'Test User',
          email: 'test@example.com',
          password: 'Test123!@#',
        },
      })

      // Add json method to request mock
      req.json = jest.fn().mockResolvedValue({
        name: 'Test User',
        email: 'test@example.com',
        password: 'Test123!@#',
      })

      const response = await registerHandler(req)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(data).toHaveProperty('user')
      expect(data.user.email).toBe('test@example.com')
    })

    it('should validate required fields', async () => {
      const { req } = createMocks({
        method: 'POST',
        body: {
          email: 'test@example.com',
        },
      })

      // Add json method to request mock
      req.json = jest.fn().mockResolvedValue({
        email: 'test@example.com',
      })

      const response = await registerHandler(req)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data).toHaveProperty('error')
    })

    it('should validate email format', async () => {
      const { req } = createMocks({
        method: 'POST',
        body: {
          name: 'Test User',
          email: 'invalid-email',
          password: 'Test123!@#',
        },
      })

      // Add json method to request mock
      req.json = jest.fn().mockResolvedValue({
        name: 'Test User',
        email: 'invalid-email',
        password: 'Test123!@#',
      })

      const response = await registerHandler(req)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Dados inválidos')
    })

    it('should validate password strength', async () => {
      const { req } = createMocks({
        method: 'POST',
        body: {
          name: 'Test User',
          email: 'test@example.com',
          password: 'weak',
        },
      })

      // Add json method to request mock
      req.json = jest.fn().mockResolvedValue({
        name: 'Test User',
        email: 'test@example.com',
        password: 'weak',
      })

      const response = await registerHandler(req)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Dados inválidos')
    })
  })


})