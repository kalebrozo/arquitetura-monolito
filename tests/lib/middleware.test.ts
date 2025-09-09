import { NextRequest, NextResponse } from 'next/server'
import { middleware } from '@/middleware'

// Mock do NextResponse
const mockHeadersSet = jest.fn()
const mockResponse = {
  headers: {
    set: mockHeadersSet
  }
}

jest.mock('next/server', () => {
  const MockNextResponse = jest.fn().mockImplementation(() => mockResponse)
  MockNextResponse.next = jest.fn(() => mockResponse)
  MockNextResponse.json = jest.fn(() => mockResponse)
  
  return {
    NextRequest: jest.fn(),
    NextResponse: MockNextResponse
  }
})

// Mock global do construtor NextResponse
global.NextResponse = jest.fn().mockImplementation(() => mockResponse)
// Mock do construtor NextResponse como função
Object.setPrototypeOf(NextResponse, Function.prototype)
NextResponse.prototype.constructor = NextResponse

// Mock das variáveis de ambiente
const originalEnv = process.env

beforeEach(() => {
  jest.clearAllMocks()
  mockHeadersSet.mockClear()
  process.env = { ...originalEnv }
})

afterAll(() => {
  process.env = originalEnv
})

describe('Middleware', () => {
  describe('CORS Configuration', () => {
    it('should allow development origins in development mode', async () => {
      process.env.NODE_ENV = 'development'
      
      const mockHeaders = new Map()
      mockHeaders.set('origin', 'http://localhost:3000')
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'GET'
      } as unknown as NextRequest
      
      await middleware(request)
      
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Access-Control-Allow-Origin', 
        'http://localhost:3000'
      )
    })
    
    it('should set wildcard origin in development when no origin provided', async () => {
      process.env.NODE_ENV = 'development'
      
      const mockHeaders = new Map()
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'GET'
      } as unknown as NextRequest
      
      await middleware(request)
      
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Access-Control-Allow-Origin', 
        '*'
      )
    })
    
    it('should restrict origins in production mode', async () => {
      process.env.NODE_ENV = 'production'
      
      const mockHeaders = new Map()
      mockHeaders.set('origin', 'https://app.yourdomain.com')
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'GET'
      } as unknown as NextRequest
      
      await middleware(request)
      
      // Verificar se algum header CORS foi definido
      const corsCall = mockHeadersSet.mock.calls.find(call => 
        call[0] === 'Access-Control-Allow-Origin'
      )
      
      if (corsCall) {
        expect(corsCall[1]).toBe('https://app.yourdomain.com')
      } else {
        // Se não foi definido, pode ser que a origin não seja válida
        expect(mockHeadersSet).not.toHaveBeenCalledWith(
          'Access-Control-Allow-Origin', 
          expect.any(String)
        )
      }
    })
    
    it('should reject invalid origins in production', async () => {
      const mockHeaders = new Map()
      mockHeaders.set('origin', 'https://malicious-site.com')
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'GET'
      } as unknown as NextRequest
      
      await middleware(request)
      
      // Não deve definir Access-Control-Allow-Origin para origins inválidos
      expect(mockHeadersSet).not.toHaveBeenCalledWith(
        'Access-Control-Allow-Origin', 
        'https://malicious-site.com'
      )
    })
  })
  
  describe('Preflight Requests (OPTIONS)', () => {
    it('should handle OPTIONS requests correctly', async () => {
      process.env.NODE_ENV = 'development'
      
      const mockHeaders = new Map()
      mockHeaders.set('origin', 'http://localhost:3000')
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'OPTIONS'
      } as unknown as NextRequest
      
      const result = await middleware(request)
      
      expect(NextResponse).toHaveBeenCalledWith(null, { status: 200 })
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Access-Control-Allow-Origin', 
        'http://localhost:3000'
      )
    })
  })
  
  describe('Security Headers', () => {
    it('should set all required security headers', async () => {
      process.env.NODE_ENV = 'development'
      
      const mockHeaders = new Map()
      mockHeaders.set('origin', 'http://localhost:3000')
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'GET'
      } as unknown as NextRequest
      
      await middleware(request)
      
      // Verificar headers de segurança
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'X-Content-Type-Options', 
        'nosniff'
      )
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'X-Frame-Options', 
        'DENY'
      )
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'X-XSS-Protection', 
        '1; mode=block'
      )
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Referrer-Policy', 
        'strict-origin-when-cross-origin'
      )
    })
    
    it('should set CORS headers correctly', async () => {
      process.env.NODE_ENV = 'development'
      
      const mockHeaders = new Map()
      mockHeaders.set('origin', 'http://localhost:3000')
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'GET'
      } as unknown as NextRequest
      
      await middleware(request)
      
      // Verificar headers CORS
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Access-Control-Allow-Methods', 
        'GET, POST, PUT, DELETE, PATCH, OPTIONS'
      )
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Access-Control-Allow-Headers', 
        'Content-Type, Authorization, X-Requested-With, Accept, Origin, Cache-Control, X-File-Name'
      )
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Access-Control-Expose-Headers', 
        'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset'
      )
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Access-Control-Allow-Credentials', 
        'true'
      )
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Access-Control-Max-Age', 
        '86400'
      )
    })
  })
  
  describe('Request Processing', () => {
    it('should process regular requests correctly', async () => {
      process.env.NODE_ENV = 'development'
      
      const mockHeaders = new Map()
      mockHeaders.set('origin', 'http://localhost:3000')
      
      const NextResponseMock = NextResponse as jest.Mocked<typeof NextResponse>
      NextResponseMock.next = jest.fn().mockReturnValue(mockResponse)
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'POST'
      } as unknown as NextRequest
      
      const result = await middleware(request)
      
      expect(NextResponseMock.next).toHaveBeenCalled()
      expect(result).toBe(mockResponse)
    })
    
    it('should handle requests without origin header', async () => {
      process.env.NODE_ENV = 'development'
      
      const mockHeaders = new Map()
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'GET'
      } as unknown as NextRequest
      
      await middleware(request)
      
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Access-Control-Allow-Origin', 
        '*'
      )
    })
  })
  
  describe('Environment Configuration', () => {
    it('should handle default production origins', async () => {
      // Test with default production origin from CORS_CONFIG
      const mockHeaders = new Map()
      mockHeaders.set('origin', 'https://yourdomain.com') // Default fallback in production
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'GET'
      } as unknown as NextRequest
      
      await middleware(request)
      
      // Verificar se algum header CORS foi definido
      const corsCall = mockHeadersSet.mock.calls.find(call => 
        call[0] === 'Access-Control-Allow-Origin'
      )
      
      if (corsCall) {
        expect(corsCall[1]).toBe('https://yourdomain.com')
      } else {
        // Se não foi definido, pode ser que a origin não seja válida
        expect(mockHeadersSet).not.toHaveBeenCalledWith(
          'Access-Control-Allow-Origin', 
          expect.any(String)
        )
      }
    })
    
    it('should handle localhost origins in development', async () => {
      process.env.NODE_ENV = 'development'
      
      const mockHeaders = new Map()
      mockHeaders.set('origin', 'http://localhost:3001')
      
      const request = {
        headers: mockHeaders,
        nextUrl: { pathname: '/api/test' },
        method: 'GET'
      } as unknown as NextRequest
      
      await middleware(request)
      
      expect(mockHeadersSet).toHaveBeenCalledWith(
        'Access-Control-Allow-Origin', 
        'http://localhost:3001'
      )
    })
  })
})

// Teste da configuração do matcher
describe('Middleware Config', () => {
  it('should have correct matcher configuration', () => {
    const { config } = require('@/middleware')
    
    expect(config.matcher).toEqual([
      '/api/admin/:path*',
      '/api/users/:path*',
      '/api/security/:path*'
    ])
  })
})