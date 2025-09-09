'use client'

import React, { memo, useCallback, useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { 
  usePrismaOptimization, 
  usePrismaQueryMetrics, 
  usePrismaAutoOptimization 
} from '@/hooks/use-prisma-optimization'
import { 
  Database, 
  Activity, 
  AlertTriangle, 
  CheckCircle, 
  RefreshCw, 
  Trash2,
  TrendingUp,
  Clock,
  Zap
} from 'lucide-react'

// Componente para estatísticas de conexão
const ConnectionStatsCard = memo(({ 
  title, 
  value, 
  max, 
  description, 
  variant = 'default' 
}: {
  title: string
  value: number
  max?: number
  description: string
  variant?: 'default' | 'warning' | 'danger'
}) => {
  const percentage = max ? (value / max) * 100 : 0
  const colorClass = useMemo(() => {
    switch (variant) {
      case 'warning': return 'text-yellow-600'
      case 'danger': return 'text-red-600'
      default: return 'text-blue-600'
    }
  }, [variant])

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className={`text-2xl font-bold ${colorClass}`}>
          {value}
          {max && <span className="text-sm text-gray-500 ml-1">/ {max}</span>}
        </CardTitle>
        <CardDescription>{title}</CardDescription>
      </CardHeader>
      <CardContent>
        {max && (
          <Progress 
            value={percentage} 
            className="mb-2"
          />
        )}
        <p className="text-sm text-gray-600">{description}</p>
      </CardContent>
    </Card>
  )
})

ConnectionStatsCard.displayName = 'ConnectionStatsCard'

// Componente para métricas de query
const QueryMetricItem = memo(({ 
  metric 
}: {
  metric: any
}) => {
  const formatDuration = useCallback((duration: number) => {
    if (duration < 1000) return `${duration}ms`
    return `${(duration / 1000).toFixed(2)}s`
  }, [])

  const getVariant = useCallback((duration: number) => {
    if (duration > 5000) return 'destructive'
    if (duration > 1000) return 'secondary'
    return 'default'
  }, [])

  return (
    <div className="flex items-center justify-between p-3 border rounded-lg">
      <div className="flex-1">
        <div className="font-medium">{metric.name}</div>
        <div className="text-sm text-gray-500">
          {new Date(metric.timestamp).toLocaleTimeString()}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={getVariant(metric.duration)}>
          {formatDuration(metric.duration)}
        </Badge>
        {metric.metadata?.error && (
          <Badge variant="destructive">Erro</Badge>
        )}
      </div>
    </div>
  )
})

QueryMetricItem.displayName = 'QueryMetricItem'

// Componente principal
export default function DatabaseMonitor() {
  const {
    connectionStats,
    databaseHealth,
    isLoading,
    error,
    refreshStats,
    forceCleanup,
    checkHealth
  } = usePrismaOptimization()

  const {
    queryMetrics,
    isLoading: queryLoading,
    refreshMetrics
  } = usePrismaQueryMetrics()

  const {
    optimizationActions,
    hasOptimizationSuggestions
  } = usePrismaAutoOptimization()

  const handleRefreshAll = useCallback(async () => {
    await Promise.all([
      refreshStats(),
      checkHealth(),
      refreshMetrics()
    ])
  }, [refreshStats, checkHealth, refreshMetrics])

  const connectionVariant = useMemo(() => {
    if (!connectionStats) return 'default'
    const usage = connectionStats.totalConnections / connectionStats.maxConnections
    if (usage > 0.8) return 'danger'
    if (usage > 0.6) return 'warning'
    return 'default'
  }, [connectionStats])

  const healthStatus = useMemo(() => {
    if (!databaseHealth) return { icon: Clock, color: 'text-gray-500', text: 'Verificando...' }
    if (databaseHealth.isHealthy) {
      return { icon: CheckCircle, color: 'text-green-500', text: 'Saudável' }
    }
    return { icon: AlertTriangle, color: 'text-red-500', text: 'Problema' }
  }, [databaseHealth])

  const recentQueries = useMemo(() => {
    return queryMetrics
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10)
  }, [queryMetrics])

  const slowQueries = useMemo(() => {
    return queryMetrics
      .filter(m => m.duration > 1000)
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 5)
  }, [queryMetrics])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="h-8 w-8 animate-spin" />
        <span className="ml-2">Carregando métricas do banco...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Database className="h-8 w-8" />
            Monitor do Banco de Dados
          </h1>
          <p className="text-gray-600 mt-1">
            Monitoramento de performance e connection pooling do Prisma
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={forceCleanup} variant="outline" size="sm">
            <Trash2 className="h-4 w-4 mr-2" />
            Limpar Conexões
          </Button>
          <Button onClick={handleRefreshAll} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Status de Saúde */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <healthStatus.icon className={`h-5 w-5 ${healthStatus.color}`} />
            Status do Banco de Dados
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-lg font-semibold">{healthStatus.text}</div>
              {databaseHealth && (
                <div className="text-sm text-gray-500">
                  Tempo de resposta: {databaseHealth.responseTime}ms
                  <br />
                  Última verificação: {databaseHealth.lastCheck.toLocaleTimeString()}
                </div>
              )}
            </div>
            {databaseHealth?.error && (
              <Badge variant="destructive">{databaseHealth.error}</Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Alertas de Otimização */}
      {hasOptimizationSuggestions && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Sugestões de Otimização</AlertTitle>
          <AlertDescription>
            <ul className="list-disc list-inside space-y-1 mt-2">
              {optimizationActions.map((action, index) => (
                <li key={index}>{action}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Estatísticas de Conexão */}
      {connectionStats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <ConnectionStatsCard
            title="Conexões Ativas"
            value={connectionStats.activeConnections}
            max={connectionStats.maxConnections}
            description="Conexões atualmente em uso"
            variant={connectionVariant}
          />
          <ConnectionStatsCard
            title="Conexões Ociosas"
            value={connectionStats.idleConnections}
            description="Conexões disponíveis no pool"
          />
          <ConnectionStatsCard
            title="Total de Conexões"
            value={connectionStats.totalConnections}
            max={connectionStats.maxConnections}
            description="Todas as conexões no pool"
          />
          <ConnectionStatsCard
            title="Requisições Pendentes"
            value={connectionStats.pendingRequests}
            description="Aguardando conexão disponível"
            variant={connectionStats.pendingRequests > 5 ? 'warning' : 'default'}
          />
        </div>
      )}

      {/* Tabs para métricas detalhadas */}
      <Tabs defaultValue="recent" className="space-y-4">
        <TabsList>
          <TabsTrigger value="recent" className="flex items-center gap-2">
            <Activity className="h-4 w-4" />
            Queries Recentes
          </TabsTrigger>
          <TabsTrigger value="slow" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Queries Lentas
          </TabsTrigger>
        </TabsList>

        <TabsContent value="recent" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Queries Recentes</CardTitle>
              <CardDescription>
                Últimas 10 queries executadas no banco de dados
              </CardDescription>
            </CardHeader>
            <CardContent>
              {queryLoading ? (
                <div className="flex items-center justify-center p-4">
                  <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                  Carregando queries...
                </div>
              ) : recentQueries.length > 0 ? (
                <div className="space-y-2">
                  {recentQueries.map((metric, index) => (
                    <QueryMetricItem key={index} metric={metric} />
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center p-4">
                  Nenhuma query registrada
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="slow" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-yellow-500" />
                Queries Lentas
              </CardTitle>
              <CardDescription>
                Queries que levaram mais de 1 segundo para executar
              </CardDescription>
            </CardHeader>
            <CardContent>
              {slowQueries.length > 0 ? (
                <div className="space-y-2">
                  {slowQueries.map((metric, index) => (
                    <QueryMetricItem key={index} metric={metric} />
                  ))}
                </div>
              ) : (
                <p className="text-green-600 text-center p-4">
                  🎉 Nenhuma query lenta detectada!
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Erro */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Erro</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}