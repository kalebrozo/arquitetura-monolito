// Teste de integração do cache Redis
// Este arquivo testa a funcionalidade do cache com invalidação automática

import cache, { cacheHelpers } from './cache'

// Função para testar a conectividade e funcionalidade do Redis
export async function testRedisCache() {
  console.log('🧪 Iniciando testes do cache Redis...')
  
  try {
    // Teste 1: Health Check
    console.log('\n1️⃣ Testando health check...')
    const health = await cache.healthCheck()
    console.log('Health status:', health)
    
    // Teste 2: Operações básicas de cache
    console.log('\n2️⃣ Testando operações básicas...')
    
    // Set
    const setResult = await cache.set('test:basic', { message: 'Hello Redis!' }, {
      ttl: 60,
      tags: ['test', 'basic']
    })
    console.log('Set result:', setResult)
    
    // Get
    const getValue = await cache.get('test:basic')
    console.log('Get result:', getValue)
    
    // Exists
    const existsResult = await cache.exists('test:basic')
    console.log('Exists result:', existsResult)
    
    // Teste 3: Cache com tags
    console.log('\n3️⃣ Testando cache com tags...')
    
    await cache.set('user:1', { id: 1, name: 'João' }, {
      ttl: 300,
      tags: ['user', 'user:1']
    })
    
    await cache.set('user:2', { id: 2, name: 'Maria' }, {
      ttl: 300,
      tags: ['user', 'user:2']
    })
    
    await cache.set('users:list', [{ id: 1 }, { id: 2 }], {
      ttl: 300,
      tags: ['user', 'list']
    })
    
    console.log('Usuários cachados com sucesso')
    
    // Teste 4: Invalidação por tags
    console.log('\n4️⃣ Testando invalidação por tags...')
    
    const invalidatedCount = await cache.invalidateByTags(['user'])
    console.log('Itens invalidados:', invalidatedCount)
    
    // Verificar se foram removidos
    const user1After = await cache.get('user:1')
    const user2After = await cache.get('user:2')
    const listAfter = await cache.get('users:list')
    
    console.log('user:1 após invalidação:', user1After) // deve ser null
    console.log('user:2 após invalidação:', user2After) // deve ser null
    console.log('users:list após invalidação:', listAfter) // deve ser null
    
    // Teste 5: Invalidação automática CRUD
    console.log('\n5️⃣ Testando invalidação automática CRUD...')
    
    // Simular criação de usuário
    await cache.set('user:3', { id: 3, name: 'Pedro' }, {
      ttl: 300,
      tags: ['user', 'user:3']
    })
    
    await cache.set('users:count', 3, {
      ttl: 300,
      tags: ['user', 'count']
    })
    
    console.log('Cache antes da invalidação:')
    console.log('- user:3:', await cache.get('user:3'))
    console.log('- users:count:', await cache.get('users:count'))
    
    // Simular atualização
    await cacheHelpers.afterUpdate('user', '3')
    
    console.log('Cache após invalidação de UPDATE:')
    console.log('- user:3:', await cache.get('user:3')) // deve ser null
    console.log('- users:count:', await cache.get('users:count')) // deve ser null
    
    // Teste 6: Padrões de invalidação
    console.log('\n6️⃣ Testando invalidação por padrões...')
    
    await cache.set('session:abc123', { userId: 1 }, { ttl: 300 })
    await cache.set('session:def456', { userId: 2 }, { ttl: 300 })
    await cache.set('session:ghi789', { userId: 3 }, { ttl: 300 })
    
    const patternCount = await cache.invalidatePattern('session:*')
    console.log('Sessões invalidadas por padrão:', patternCount)
    
    // Teste 7: Estatísticas do cache
    console.log('\n7️⃣ Estatísticas do cache...')
    const stats = await cache.getStats()
    console.log('Stats:', stats)
    
    // Teste 8: Teste de performance
    console.log('\n8️⃣ Teste de performance...')
    
    const startTime = Date.now()
    const promises = []
    
    // 100 operações simultâneas
    for (let i = 0; i < 100; i++) {
      promises.push(
        cache.set(`perf:${i}`, { index: i, timestamp: Date.now() }, {
          ttl: 60,
          tags: ['performance']
        })
      )
    }
    
    await Promise.all(promises)
    const endTime = Date.now()
    
    console.log(`100 operações SET em ${endTime - startTime}ms`)
    
    // Teste de GET em lote
    const getStartTime = Date.now()
    const getPromises = []
    
    for (let i = 0; i < 100; i++) {
      getPromises.push(cache.get(`perf:${i}`))
    }
    
    const results = await Promise.all(getPromises)
    const getEndTime = Date.now()
    
    console.log(`100 operações GET em ${getEndTime - getStartTime}ms`)
    console.log(`Resultados válidos: ${results.filter(r => r !== null).length}/100`)
    
    // Limpeza
    await cache.invalidateByTags(['performance'])
    
    console.log('\n✅ Todos os testes concluídos com sucesso!')
    
    return {
      success: true,
      health,
      stats,
      performance: {
        setTime: endTime - startTime,
        getTime: getEndTime - getStartTime,
        validResults: results.filter(r => r !== null).length
      }
    }
    
  } catch (error) {
    console.error('❌ Erro durante os testes:', error)
    return {
      success: false,
      error: error.message
    }
  }
}

// Função para testar cache com dados reais (simulados)
export async function testCacheWithMockData() {
  console.log('🎭 Testando cache com dados simulados...')
  
  try {
    // Simular dados de usuários
    const mockUsers = [
      { id: '1', name: 'João Silva', email: 'joao@example.com' },
      { id: '2', name: 'Maria Santos', email: 'maria@example.com' },
      { id: '3', name: 'Pedro Costa', email: 'pedro@example.com' }
    ]
    
    // Cache individual de usuários
    for (const user of mockUsers) {
      await cache.set(`user:${user.id}`, user, {
        ttl: 3600,
        tags: ['user', `user:${user.id}`]
      })
    }
    
    // Cache de lista de usuários
    await cache.set('users:list:page:1', mockUsers, {
      ttl: 1800,
      tags: ['user', 'list']
    })
    
    // Cache de contagem
    await cache.set('users:count', mockUsers.length, {
      ttl: 3600,
      tags: ['user', 'count']
    })
    
    console.log('✅ Dados simulados cachados com sucesso')
    
    // Simular operação de atualização
    console.log('\n🔄 Simulando atualização do usuário 2...')
    await cacheHelpers.afterUpdate('user', '2')
    
    // Verificar invalidação
    const user2 = await cache.get('user:2')
    const usersList = await cache.get('users:list:page:1')
    const usersCount = await cache.get('users:count')
    
    console.log('Após invalidação:')
    console.log('- user:2:', user2) // deve ser null
    console.log('- users:list:', usersList) // deve ser null
    console.log('- users:count:', usersCount) // deve ser null
    
    // Usuários não afetados devem permanecer
    const user1 = await cache.get('user:1')
    const user3 = await cache.get('user:3')
    
    console.log('- user:1 (não afetado):', user1) // deve existir
    console.log('- user:3 (não afetado):', user3) // deve existir
    
    return { success: true }
    
  } catch (error) {
    console.error('❌ Erro no teste com dados simulados:', error)
    return { success: false, error: error.message }
  }
}

// Executar testes se chamado diretamente
if (require.main === module) {
  (async () => {
    await testRedisCache()
    await testCacheWithMockData()
    process.exit(0)
  })()
}