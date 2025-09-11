'use client';

import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Activity, 
  Clock, 
  Database, 
  Zap, 
  TrendingUp, 
  TrendingDown,
  RefreshCw,
  AlertTriangle,
  CheckCircle
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface PerformanceMetrics {
  responseTime: {
    avg: number;
    p95: number;
    p99: number;
  };
  throughput: {
    requestsPerSecond: number;
    requestsPerMinute: number;
  };
  database: {
    connectionPool: {
      active: number;
      idle: number;
      total: number;
    };
    queryTime: {
      avg: number;
      slowest: number;
    };
  };
  cache: {
    hitRate: number;
    missRate: number;
    evictionRate: number;
    memoryUsage: number;
  };
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  cpu: {
    usage: number;
  };
  errors: {
    rate: number;
    count: number;
  };
  history: Array<{
    timestamp: string;
    responseTime: number;
    throughput: number;
    cacheHitRate: number;
    cpuUsage: number;
  }>;
}

// Componente de métrica memoizado
const MetricCard = memo<{
  title: string;
  value: string | number;
  unit?: string;
  icon: React.ReactNode;
  trend?: 'up' | 'down' | 'stable';
  status?: 'good' | 'warning' | 'critical';
  description?: string;
}>(({ title, value, unit, icon, trend, status, description }) => {
  const getStatusColor = () => {
    switch (status) {
      case 'good': return 'text-green-600';
      case 'warning': return 'text-yellow-600';
      case 'critical': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getTrendIcon = () => {
    switch (trend) {
      case 'up': return <TrendingUp className="h-3 w-3 text-green-600" />;
      case 'down': return <TrendingDown className="h-3 w-3 text-red-600" />;
      default: return null;
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="flex items-center gap-1">
          {getTrendIcon()}
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold ${getStatusColor()}`}>
          {value}{unit && <span className="text-sm ml-1">{unit}</span>}
        </div>
        {description && (
          <p className="text-xs text-muted-foreground mt-1">{description}</p>
        )}
      </CardContent>
    </Card>
  );
});

MetricCard.displayName = 'MetricCard';

// Componente de progresso memoizado
const ProgressCard = memo<{
  title: string;
  value: number;
  max: number;
  unit?: string;
  icon: React.ReactNode;
  status?: 'good' | 'warning' | 'critical';
}>(({ title, value, max, unit, icon, status }) => {
  const percentage = (value / max) * 100;
  
  const getProgressColor = () => {
    if (percentage > 90) return 'bg-red-500';
    if (percentage > 70) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>{value}{unit}</span>
            <span className="text-muted-foreground">{max}{unit}</span>
          </div>
          <Progress value={percentage} className="h-2" />
          <div className="text-xs text-muted-foreground">
            {percentage.toFixed(1)}% utilizado
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

ProgressCard.displayName = 'ProgressCard';

export function PerformanceMonitor() {
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const fetchMetrics = useCallback(async () => {
    try {
      setError(null);
      const response = await fetch('/api/admin/performance');
      
      if (!response.ok) {
        throw new Error('Falha ao carregar métricas de performance');
      }
      
      const data = await response.json();
      setMetrics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido');
      console.error('Erro ao buscar métricas:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRefresh = useCallback(() => {
    setLoading(true);
    fetchMetrics();
  }, [fetchMetrics]);

  const toggleAutoRefresh = useCallback(() => {
    setAutoRefresh(prev => !prev);
  }, []);

  // Métricas calculadas memoizadas
  const calculatedMetrics = useMemo(() => {
    if (!metrics) return null;

    return {
      overallHealth: (
        metrics.responseTime.avg < 200 &&
        metrics.cache.hitRate > 80 &&
        metrics.cpu.usage < 70 &&
        metrics.errors.rate < 1
      ) ? 'good' : (
        metrics.responseTime.avg < 500 &&
        metrics.cache.hitRate > 60 &&
        metrics.cpu.usage < 85 &&
        metrics.errors.rate < 5
      ) ? 'warning' : 'critical',
      
      cacheEfficiency: metrics.cache.hitRate,
      dbPoolUtilization: (metrics.database.connectionPool.active / metrics.database.connectionPool.total) * 100,
    };
  }, [metrics]);

  // Auto refresh
  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(fetchMetrics, 5 * 60 * 1000); // 5 minutos
    return () => clearInterval(interval);
  }, [fetchMetrics, autoRefresh]);

  if (loading && !metrics) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Monitor de Performance</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-gray-200 rounded w-1/2"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Monitor de Performance</h2>
          <Button onClick={handleRefresh} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Tentar Novamente
          </Button>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              <span>Erro ao carregar métricas: {error}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Monitor de Performance</h2>
          <p className="text-muted-foreground">
            Monitoramento em tempo real das métricas do sistema
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={toggleAutoRefresh}
            variant={autoRefresh ? "default" : "outline"}
            size="sm"
          >
            <Activity className="h-4 w-4 mr-2" />
            Auto Refresh {autoRefresh ? 'ON' : 'OFF'}
          </Button>
          <Button onClick={handleRefresh} variant="outline" size="sm" disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Status Geral */}
      {calculatedMetrics && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {calculatedMetrics.overallHealth === 'good' ? (
                <CheckCircle className="h-5 w-5 text-green-600" />
              ) : calculatedMetrics.overallHealth === 'warning' ? (
                <AlertTriangle className="h-5 w-5 text-yellow-600" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-red-600" />
              )}
              Status do Sistema
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Badge 
              variant={calculatedMetrics.overallHealth === 'good' ? 'default' : 'destructive'}
              className="text-sm"
            >
              {calculatedMetrics.overallHealth === 'good' ? 'Saudável' : 
               calculatedMetrics.overallHealth === 'warning' ? 'Atenção' : 'Crítico'}
            </Badge>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Visão Geral</TabsTrigger>
          <TabsTrigger value="database">Banco de Dados</TabsTrigger>
          <TabsTrigger value="cache">Cache</TabsTrigger>
          <TabsTrigger value="system">Sistema</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {metrics && (
              <>
                <MetricCard
                  title="Tempo de Resposta Médio"
                  value={metrics.responseTime.avg}
                  unit="ms"
                  icon={<Clock className="h-4 w-4 text-muted-foreground" />}
                  status={metrics.responseTime.avg < 200 ? 'good' : metrics.responseTime.avg < 500 ? 'warning' : 'critical'}
                />
                
                <MetricCard
                  title="Requisições/Segundo"
                  value={metrics.throughput.requestsPerSecond}
                  icon={<Zap className="h-4 w-4 text-muted-foreground" />}
                  status="good"
                />
                
                <MetricCard
                  title="Taxa de Acerto Cache"
                  value={metrics.cache.hitRate.toFixed(1)}
                  unit="%"
                  icon={<Database className="h-4 w-4 text-muted-foreground" />}
                  status={metrics.cache.hitRate > 80 ? 'good' : metrics.cache.hitRate > 60 ? 'warning' : 'critical'}
                />
                
                <MetricCard
                  title="Taxa de Erro"
                  value={metrics.errors.rate.toFixed(2)}
                  unit="%"
                  icon={<AlertTriangle className="h-4 w-4 text-muted-foreground" />}
                  status={metrics.errors.rate < 1 ? 'good' : metrics.errors.rate < 5 ? 'warning' : 'critical'}
                />
              </>
            )}
          </div>

          {/* Gráfico de Histórico */}
          {metrics?.history && (
            <Card>
              <CardHeader>
                <CardTitle>Histórico de Performance</CardTitle>
                <CardDescription>
                  Métricas dos últimos 60 minutos
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={metrics.history}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="timestamp" 
                      tickFormatter={(value) => new Date(value).toLocaleTimeString()}
                    />
                    <YAxis />
                    <Tooltip 
                      labelFormatter={(value) => new Date(value).toLocaleString()}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="responseTime" 
                      stroke="#8884d8" 
                      name="Tempo Resposta (ms)"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="throughput" 
                      stroke="#82ca9d" 
                      name="Throughput (req/s)"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="database" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {metrics && (
              <>
                <ProgressCard
                  title="Pool de Conexões"
                  value={metrics.database.connectionPool.active}
                  max={metrics.database.connectionPool.total}
                  icon={<Database className="h-4 w-4 text-muted-foreground" />}
                />
                
                <MetricCard
                  title="Tempo Médio de Query"
                  value={metrics.database.queryTime.avg}
                  unit="ms"
                  icon={<Clock className="h-4 w-4 text-muted-foreground" />}
                  status={metrics.database.queryTime.avg < 50 ? 'good' : metrics.database.queryTime.avg < 200 ? 'warning' : 'critical'}
                />
              </>
            )}
          </div>
        </TabsContent>

        <TabsContent value="cache" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {metrics && (
              <>
                <MetricCard
                  title="Taxa de Acerto"
                  value={metrics.cache.hitRate.toFixed(1)}
                  unit="%"
                  icon={<CheckCircle className="h-4 w-4 text-muted-foreground" />}
                  status={metrics.cache.hitRate > 80 ? 'good' : 'warning'}
                />
                
                <MetricCard
                  title="Taxa de Miss"
                  value={metrics.cache.missRate.toFixed(1)}
                  unit="%"
                  icon={<AlertTriangle className="h-4 w-4 text-muted-foreground" />}
                  status={metrics.cache.missRate < 20 ? 'good' : 'warning'}
                />
                
                <MetricCard
                  title="Uso de Memória"
                  value={metrics.cache.memoryUsage}
                  unit="MB"
                  icon={<Database className="h-4 w-4 text-muted-foreground" />}
                  status="good"
                />
              </>
            )}
          </div>
        </TabsContent>

        <TabsContent value="system" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {metrics && (
              <>
                <ProgressCard
                  title="Uso de Memória"
                  value={metrics.memory.used}
                  max={metrics.memory.total}
                  unit="MB"
                  icon={<Activity className="h-4 w-4 text-muted-foreground" />}
                />
                
                <MetricCard
                  title="Uso de CPU"
                  value={metrics.cpu.usage.toFixed(1)}
                  unit="%"
                  icon={<Zap className="h-4 w-4 text-muted-foreground" />}
                  status={metrics.cpu.usage < 70 ? 'good' : metrics.cpu.usage < 85 ? 'warning' : 'critical'}
                />
              </>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default memo(PerformanceMonitor);