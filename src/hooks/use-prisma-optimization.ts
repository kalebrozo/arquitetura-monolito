import { useEffect, useCallback, useRef, useState } from 'react'
import { prisma, getConnectionPoolStats, cleanupIdleConnections, checkDatabaseHealth } from '@/lib/prisma'
import { performanceMonitor } from '@/lib/performance-monitor'

interface ConnectionPoolStats {
  activeConnections: number
  idleConnections: number
  totalConnections: number
  maxConnections: number
  pendingRequests: number
  lastCleanup: Date | null
}

interface DatabaseHealth {
  isHealthy: boolean
  responseTime: number
  lastCheck: Date
  error?: string
}

interface PrismaOptimizationHook {
  connectionStats: ConnectionPoolStats | null
  databaseHealth: DatabaseHealth | null
  isLoading: boolean
  error: string | null
  refreshStats: () => Promise<void>
  forceCleanup: () => Promise<void>
  checkHealth: () => Promise<void>
}

const STATS_REFRESH_INTERVAL = 30000 // 30 segundos
const HEALTH_CHECK_INTERVAL = 60000 // 1 minuto
const CLEANUP_INTERVAL = 300000 // 5 minutos

export function usePrismaOptimization(): PrismaOptimizationHook {
  const [connectionStats, setConnectionStats] = useState<ConnectionPoolStats | null>(null)
  const [databaseHealth, setDatabaseHealth] = useState<DatabaseHealth | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  const statsIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const healthIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const cleanupIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const refreshStats = useCallback(async () => {
    try {
      const perfMetric = performanceMonitor.startMetric('prisma_stats_fetch', 'database')
      const stats = await getConnectionPoolStats()
      perfMetric.end()
      
      setConnectionStats(stats)
      setError(null)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao buscar estatísticas'
      setError(errorMessage)
      console.error('Erro ao buscar estatísticas do pool de conexões:', err)
    }
  }, [])

  const checkHealth = useCallback(async () => {
    try {
      const perfMetric = performanceMonitor.startMetric('database_health_check', 'database')
      const startTime = Date.now()
      
      const isHealthy = await checkDatabaseHealth()
      const responseTime = Date.now() - startTime
      
      perfMetric.end()
      
      setDatabaseHealth({
        isHealthy,
        responseTime,
        lastCheck: new Date()
      })
      
      if (!isHealthy) {
        setError('Banco de dados não está saudável')
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro na verificação de saúde'
      setDatabaseHealth({
        isHealthy: false,
        responseTime: -1,
        lastCheck: new Date(),
        error: errorMessage
      })
      setError(errorMessage)
      console.error('Erro na verificação de saúde do banco:', err)
    }
  }, [])

  const forceCleanup = useCallback(async () => {
    try {
      const perfMetric = performanceMonitor.startMetric('prisma_cleanup', 'database')
      await cleanupIdleConnections()
      perfMetric.end()
      
      // Atualizar estatísticas após limpeza
      await refreshStats()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro na limpeza de conexões'
      setError(errorMessage)
      console.error('Erro na limpeza de conexões:', err)
    }
  }, [refreshStats])

  // Inicializar monitoramento
  useEffect(() => {
    const initializeMonitoring = async () => {
      setIsLoading(true)
      
      try {
        // Buscar dados iniciais
        await Promise.all([
          refreshStats(),
          checkHealth()
        ])
      } catch (err) {
        console.error('Erro na inicialização do monitoramento:', err)
      } finally {
        setIsLoading(false)
      }
    }

    initializeMonitoring()
  }, [])

  // Configurar intervalos de monitoramento
  useEffect(() => {
    // Intervalo para estatísticas
    statsIntervalRef.current = setInterval(refreshStats, STATS_REFRESH_INTERVAL)
    
    // Intervalo para verificação de saúde
    healthIntervalRef.current = setInterval(checkHealth, HEALTH_CHECK_INTERVAL)
    
    // Intervalo para limpeza automática
    cleanupIntervalRef.current = setInterval(forceCleanup, CLEANUP_INTERVAL)

    return () => {
      if (statsIntervalRef.current) {
        clearInterval(statsIntervalRef.current)
      }
      if (healthIntervalRef.current) {
        clearInterval(healthIntervalRef.current)
      }
      if (cleanupIntervalRef.current) {
        clearInterval(cleanupIntervalRef.current)
      }
    }
  }, [refreshStats, checkHealth, forceCleanup])

  // Monitorar visibilidade da página para pausar/retomar monitoramento
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Pausar intervalos quando a página não está visível
        if (statsIntervalRef.current) {
          clearInterval(statsIntervalRef.current)
          statsIntervalRef.current = null
        }
        if (healthIntervalRef.current) {
          clearInterval(healthIntervalRef.current)
          healthIntervalRef.current = null
        }
      } else {
        // Retomar intervalos quando a página volta a ficar visível
        if (!statsIntervalRef.current) {
          statsIntervalRef.current = setInterval(refreshStats, STATS_REFRESH_INTERVAL)
        }
        if (!healthIntervalRef.current) {
          healthIntervalRef.current = setInterval(checkHealth, HEALTH_CHECK_INTERVAL)
        }
        
        // Atualizar dados imediatamente
        refreshStats()
        checkHealth()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [refreshStats, checkHealth])

  return {
    connectionStats,
    databaseHealth,
    isLoading,
    error,
    refreshStats,
    forceCleanup,
    checkHealth
  }
}

// Hook para métricas específicas de queries
export function usePrismaQueryMetrics() {
  const [queryMetrics, setQueryMetrics] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const fetchQueryMetrics = useCallback(async () => {
    setIsLoading(true)
    try {
      // Buscar métricas de queries do performance monitor
      const metrics = performanceMonitor.getMetrics()
      const dbMetrics = metrics.filter(m => m.type === 'database')
      setQueryMetrics(dbMetrics)
    } catch (err) {
      console.error('Erro ao buscar métricas de queries:', err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchQueryMetrics()
    
    // Atualizar métricas a cada 30 segundos
    const interval = setInterval(fetchQueryMetrics, 5 * 60 * 1000) // A cada 5 minutos
    
    return () => clearInterval(interval)
  }, [fetchQueryMetrics])

  return {
    queryMetrics,
    isLoading,
    refreshMetrics: fetchQueryMetrics
  }
}

// Hook para otimizações automáticas
export function usePrismaAutoOptimization() {
  const { connectionStats, databaseHealth } = usePrismaOptimization()
  const [optimizationActions, setOptimizationActions] = useState<string[]>([])

  useEffect(() => {
    const actions: string[] = []

    if (connectionStats) {
      // Verificar se há muitas conexões ociosas
      if (connectionStats.idleConnections > connectionStats.activeConnections * 2) {
        actions.push('Muitas conexões ociosas detectadas - considere limpeza')
      }

      // Verificar se o pool está próximo do limite
      if (connectionStats.totalConnections > connectionStats.maxConnections * 0.8) {
        actions.push('Pool de conexões próximo do limite - considere aumentar maxConnections')
      }

      // Verificar se há muitas requisições pendentes
      if (connectionStats.pendingRequests > 10) {
        actions.push('Muitas requisições pendentes - possível gargalo de performance')
      }
    }

    if (databaseHealth) {
      // Verificar tempo de resposta
      if (databaseHealth.responseTime > 1000) {
        actions.push('Tempo de resposta do banco alto - verificar queries lentas')
      }

      if (!databaseHealth.isHealthy) {
        actions.push('Banco de dados não está saudável - verificar conectividade')
      }
    }

    setOptimizationActions(actions)
  }, [connectionStats, databaseHealth])

  return {
    optimizationActions,
    hasOptimizationSuggestions: optimizationActions.length > 0
  }
}