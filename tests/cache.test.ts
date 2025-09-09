import { cacheService } from '@/lib/cache'

describe('Cache Service', () => {
  beforeEach(() => {
    cacheService.clear()
  })

  it('should store and retrieve data', async () => {
    const testData = { message: 'Hello World' }
    await cacheService.set('test-key', testData)
    
    const retrieved = await cacheService.get('test-key')
    expect(retrieved).toEqual(testData)
  })

  it('should return null for non-existent keys', async () => {
    const retrieved = await cacheService.get('non-existent')
    expect(retrieved).toBeNull()
  })

  it('should check if key exists', async () => {
    await cacheService.set('exists-test', { data: true })
    
    expect(await cacheService.exists('exists-test')).toBe(true)
    expect(await cacheService.exists('not-exists')).toBe(false)
  })

  it('should delete keys', async () => {
    await cacheService.set('delete-test', { data: true })
    expect(await cacheService.exists('delete-test')).toBe(true)
    
    await cacheService.del('delete-test')
    expect(await cacheService.exists('delete-test')).toBe(false)
  })

  it('should invalidate by pattern', async () => {
    await cacheService.set('admin-users-1', { data: 'test1' })
    await cacheService.set('admin-users-2', { data: 'test2' })
    await cacheService.set('admin-stats-30', { data: 'stats' })
    
    await cacheService.invalidatePattern('admin-users-*')
    
    expect(await cacheService.get('admin-users-1')).toBeNull()
    expect(await cacheService.get('admin-users-2')).toBeNull()
    expect(await cacheService.get('admin-stats-30')).toBeDefined()
  })
})