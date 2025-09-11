import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { logAuditActionWithRequest } from '@/lib/audit'
import { rateLimitService } from '@/lib/rate-limit'
import { cacheInvalidationMiddleware } from '@/lib/cache-middleware'
import { performanceMonitor } from '@/lib/performance-monitor'

// Configuração de CORS
const CORS_CONFIG = {
  // Origins permitidos baseados no ambiente
  allowedOrigins: process.env.NODE_ENV === 'production' 
    ? [
        process.env.NEXTAUTH_URL || 'https://yourdomain.com',
        'https://app.yourdomain.com',
        // Adicione outros domínios de produção aqui
      ]
    : [
        'http://localhost:3000',
        'http://localhost:3001', 
        'http://127.0.0.1:3000',
        'http://127.0.0.1:3001'
      ],
  
  // Métodos HTTP permitidos
  allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  
  // Headers permitidos
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'Accept',
    'Origin',
    'Cache-Control',
    'X-File-Name'
  ],
  
  // Headers expostos para o cliente
  exposedHeaders: [
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining', 
    'X-RateLimit-Reset'
  ],
  
  // Permitir credenciais
  credentials: true,
  
  // Tempo de cache para preflight (em segundos)
  maxAge: 86400 // 24 horas
}

// Função para validar origin
function isValidOrigin(origin: string | null): boolean {
  if (!origin) {
    // Permitir requests sem origin (ex: mobile apps, Postman)
    return process.env.NODE_ENV === 'development'
  }
  
  return CORS_CONFIG.allowedOrigins.includes(origin)
}

// Função para aplicar headers CORS
function applyCorsHeaders(response: NextResponse, origin: string | null): NextResponse {
  // Definir origin permitido
  if (origin && isValidOrigin(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin)
  } else if (process.env.NODE_ENV === 'development') {
    response.headers.set('Access-Control-Allow-Origin', '*')
  }
  
  // Outros headers CORS
  response.headers.set('Access-Control-Allow-Methods', CORS_CONFIG.allowedMethods.join(', '))
  response.headers.set('Access-Control-Allow-Headers', CORS_CONFIG.allowedHeaders.join(', '))
  response.headers.set('Access-Control-Expose-Headers', CORS_CONFIG.exposedHeaders.join(', '))
  response.headers.set('Access-Control-Allow-Credentials', CORS_CONFIG.credentials.toString())
  response.headers.set('Access-Control-Max-Age', CORS_CONFIG.maxAge.toString())
  
  // Headers de segurança adicionais
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  
  return response
}

export async function middleware(request: NextRequest) {
  const origin = request.headers.get('origin')
  const pathname = request.nextUrl.pathname
  
  // Lidar com preflight requests (OPTIONS)
  if (request.method === 'OPTIONS') {
    const response = new NextResponse(null, { status: 200 })
    return applyCorsHeaders(response, origin)
  }
  
  // Processar requisição
  let response = NextResponse.next()
  
  // Aplicar invalidação de cache para operações que modificam dados
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
    response = await cacheInvalidationMiddleware(request, response)
  }
  
  return applyCorsHeaders(response, origin)
}

export const config = {
  matcher: [
    '/api/admin/:path*',
    '/api/users/:path*',
    '/api/security/:path*'
  ],
}