import { PrismaClient } from '@prisma/client'
import { performanceMonitor } from './performance-monitor'

// Configurações de connection pooling otimizadas
const prismaConfig = {
  log: process.env.NODE_ENV === 'development' 
    ? ['query', 'info', 'warn', 'error'] as const
    : ['warn', 'error'] as const,
  
  // Configurações de connection pooling
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
  
  // Configurações de performance
  __internal: {
    engine: {
      // Pool de conexões otimizado
      connectionLimit: parseInt(process.env.DATABASE_CONNECTION_LIMIT || '25'), // Aumentado de 10 para 25
      poolTimeout: parseInt(process.env.DATABASE_POOL_TIMEOUT || '5000'), // Reduzido de 10s para 5s
      
      // Timeout para queries individuais
      queryTimeout: parseInt(process.env.DATABASE_QUERY_TIMEOUT || '15000'), // Reduzido de 30s para 15s
      
      // Configurações de SSL para produção
      sslmode: process.env.NODE_ENV === 'production' ? 'require' : 'prefer',
    },
  },
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Função para criar cliente Prisma com monitoramento
function createPrismaClient() {
  const baseClient = new PrismaClient(prismaConfig)
  
  // Extensão para monitoramento de performance (substitui $use depreciado)
  const client = baseClient.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const startTime = Date.now()
          
          try {
            const result = await query(args)
            const endTime = Date.now()
            const duration = endTime - startTime
            
            // Registrar métrica de performance
            await performanceMonitor.recordMetric({
              timestamp: startTime,
              method: 'DATABASE',
              path: `${model}.${operation}`,
              statusCode: 200,
        responseTime: duration,
      })
      
            // Log de queries lentas (> 1s)
            if (duration > 1000) {
              console.warn(`Slow query detected: ${model}.${operation} took ${duration}ms`)
            }
            
            // Log de desenvolvimento
            if (process.env.NODE_ENV === 'development') {
              console.log(`🔍 ${model}.${operation}`, args)
            }
            
            return result
          } catch (error) {
            const endTime = Date.now()
            const duration = endTime - startTime
            
            // Registrar erro
            await performanceMonitor.recordMetric({
              timestamp: startTime,
              method: 'DATABASE',
              path: `${model}.${operation}`,
              statusCode: 500,
              responseTime: duration,
            })
            
            console.error(`Database error in ${model}.${operation}:`, error)
            throw error
          }
        }
      }
    }
  })
  
  return client
}

// Singleton do cliente Prisma
export const prisma = globalForPrisma.prisma ?? createPrismaClient()

// Prevenir múltiplas instâncias em desenvolvimento
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

// Função para verificar saúde da conexão
export async function checkDatabaseHealth(): Promise<{
  status: 'healthy' | 'unhealthy'
  responseTime: number
  error?: string
}> {
  const startTime = Date.now()
  
  try {
    await prisma.$queryRaw`SELECT 1`
    const responseTime = Date.now() - startTime
    
    return {
      status: 'healthy',
      responseTime,
    }
  } catch (error) {
    const responseTime = Date.now() - startTime
    
    return {
      status: 'unhealthy',
      responseTime,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

// Função para obter estatísticas do pool de conexões
export async function getDatabaseStats(): Promise<{
  connectionCount: number
  activeConnections: number
  idleConnections: number
  queryCount: number
}> {
  try {
    // Estas queries são específicas do PostgreSQL
    // Adapte conforme seu banco de dados
    const [connectionStats] = await prisma.$queryRaw<Array<{
      total_connections: number
      active_connections: number
      idle_connections: number
    }>>`
      SELECT 
        (SELECT count(*) FROM pg_stat_activity) as total_connections,
        (SELECT count(*) FROM pg_stat_activity WHERE state = 'active') as active_connections,
        (SELECT count(*) FROM pg_stat_activity WHERE state = 'idle') as idle_connections
    `
    
    const [queryStats] = await prisma.$queryRaw<Array<{
      query_count: bigint
    }>>`
      SELECT sum(calls) as query_count FROM pg_stat_statements
    `
    
    return {
      connectionCount: connectionStats?.total_connections || 0,
      activeConnections: connectionStats?.active_connections || 0,
      idleConnections: connectionStats?.idle_connections || 0,
      queryCount: Number(queryStats?.query_count || 0),
    }
  } catch (error) {
    console.error('Error getting database stats:', error)
    return {
      connectionCount: 0,
      activeConnections: 0,
      idleConnections: 0,
      queryCount: 0,
    }
  }
}

// Função para limpar conexões ociosas
export async function cleanupIdleConnections(): Promise<void> {
  try {
    await prisma.$disconnect()
    console.log('Database connections cleaned up')
  } catch (error) {
    console.error('Error cleaning up connections:', error)
  }
}

// Graceful shutdown - Edge Runtime compatible
// Note: Process event handlers are not supported in Edge Runtime
// Cleanup will be handled by the runtime environment