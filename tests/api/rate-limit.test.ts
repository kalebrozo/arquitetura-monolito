/**
 * @jest-environment node
 */

import { rateLimitService } from '@/lib/rate-limit'

describe('Rate Limiting Service', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should allow first request within limit', async () => {
    const result = await rateLimitService.checkLimit('test-ip-1', 'public')
    
    expect(result.success).toBe(true)
    expect(result.limit).toBe(100)
    expect(result.remaining).toBe(99)
    expect(result.reset).toBeGreaterThan(0)
  })

  it('should use different limits for auth routes', async () => {
    const result = await rateLimitService.checkLimit('test-ip-2', 'auth')
    
    expect(result.limit).toBe(10)
    expect(result.remaining).toBe(9)
  })

  it('should use different limits for admin routes', async () => {
    const result = await rateLimitService.checkLimit('test-ip-3', 'admin')
    
    expect(result.limit).toBe(50)
    expect(result.remaining).toBe(49)
  })

  it('should block requests after limit is exceeded', async () => {
    const ip = 'test-ip-4'
    
    // Fazer múltiplas requisições
    for (let i = 0; i < 10; i++) {
      await rateLimitService.checkLimit(ip, 'auth')
    }
    
    // A 11ª requisição deve ser bloqueada
    const result = await rateLimitService.checkLimit(ip, 'auth')
    expect(result.success).toBe(false)
    expect(result.remaining).toBe(0)
  })
})