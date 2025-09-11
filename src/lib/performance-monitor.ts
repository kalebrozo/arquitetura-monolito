import { NextRequest, NextResponse } from 'next/server';
import cache from './cache';

// Interface para métricas de performance
interface PerformanceMetric {
  timestamp: number;
  method: string;
  path: string;
  statusCode: number;
  responseTime: number;
  userAgent?: string;
  ip?: string;
  userId?: string;
}

// Interface para estatísticas agregadas
interface PerformanceStats {
  totalRequests: number;
  averageResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  errorRate: number;
  requestsPerSecond: number;
  slowestEndpoints: Array<{
    path: string;
    averageTime: number;
    count: number;
  }>;
}

// Classe para monitoramento de performance
class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private readonly maxMetrics = 10000; // Máximo de métricas em memória
  private readonly redisKeyPrefix = 'perf:';
  private readonly statsKey = 'perf:stats';
  private readonly metricsKey = 'perf:metrics';

  constructor() {
    // Limpar métricas antigas periodicamente
    setInterval(() => this.cleanupOldMetrics(), 10 * 60 * 1000); // 10 minutos
  }

  /**
   * Registra uma métrica de performance
   */
  async recordMetric(metric: PerformanceMetric): Promise<void> {
    try {
      // Adicionar à memória
      this.metrics.push(metric);
      
      // Limitar tamanho do array em memória
      if (this.metrics.length > this.maxMetrics) {
        this.metrics = this.metrics.slice(-this.maxMetrics / 2);
      }

      // Salvar no cache se disponível
      try {
        await this.saveToRedis(metric);
      } catch (error) {
        // Ignorar erros de cache para não afetar a aplicação
      }

      // Atualizar estatísticas agregadas
      await this.updateStats(metric);
    } catch (error) {
      console.error('Erro ao registrar métrica de performance:', error);
    }
  }

  /**
   * Salva métrica no cache
   */
  private async saveToRedis(metric: PerformanceMetric): Promise<void> {
    try {
      const key = `${this.metricsKey}:${Date.now()}`;
      await cache.set(key, metric, { ttl: 3600 }); // TTL de 1 hora
    } catch (error) {
      console.error('Erro ao salvar métrica no cache:', error);
    }
  }

  /**
   * Atualiza estatísticas agregadas
   */
  private async updateStats(metric: PerformanceMetric): Promise<void> {
    try {
      const now = Date.now();
      const windowKey = `${this.statsKey}:${Math.floor(now / 60000)}`; // Janela de 1 minuto
      
      // Salvar estatísticas básicas no cache
      const statsData = {
        total_requests: 1,
        total_response_time: metric.responseTime,
        error_count: metric.statusCode >= 400 ? 1 : 0,
        timestamp: now
      };
      
      await cache.set(windowKey, statsData, { ttl: 3600 });
      
      // Salvar estatísticas por endpoint
      const endpointKey = `${this.statsKey}:endpoint:${metric.path}`;
      const endpointData = {
        count: 1,
        total_time: metric.responseTime,
        path: metric.path
      };
      
      await cache.set(endpointKey, endpointData, { ttl: 3600 });
    } catch (error) {
      console.error('Erro ao atualizar estatísticas:', error);
    }
  }

  /**
   * Obtém estatísticas de performance
   */
  async getStats(timeRange: '1h' | '6h' | '24h' = '1h'): Promise<PerformanceStats> {
    try {
      const now = Date.now();
      const rangeMs = this.getTimeRangeMs(timeRange);
      const startTime = now - rangeMs;
      
      // Filtrar métricas por tempo
      const recentMetrics = this.metrics.filter(m => m.timestamp >= startTime);
      
      if (recentMetrics.length === 0) {
        return this.getEmptyStats();
      }

      // Calcular estatísticas
      const responseTimes = recentMetrics.map(m => m.responseTime).sort((a, b) => a - b);
      const totalRequests = recentMetrics.length;
      const errorCount = recentMetrics.filter(m => m.statusCode >= 400).length;
      const timeRangeSeconds = rangeMs / 1000;
      
      const stats: PerformanceStats = {
        totalRequests,
        averageResponseTime: this.calculateAverage(responseTimes),
        p95ResponseTime: this.calculatePercentile(responseTimes, 95),
        p99ResponseTime: this.calculatePercentile(responseTimes, 99),
        errorRate: (errorCount / totalRequests) * 100,
        requestsPerSecond: totalRequests / timeRangeSeconds,
        slowestEndpoints: this.calculateSlowestEndpoints(recentMetrics),
      };

      return stats;
    } catch (error) {
      console.error('Erro ao obter estatísticas:', error);
      return this.getEmptyStats();
    }
  }

  /**
   * Obtém métricas históricas
   */
  async getHistoricalMetrics(timeRange: '1h' | '6h' | '24h' = '1h'): Promise<PerformanceMetric[]> {
    const now = Date.now();
    const rangeMs = this.getTimeRangeMs(timeRange);
    const startTime = now - rangeMs;
    
    return this.metrics.filter(m => m.timestamp >= startTime);
  }

  /**
   * Limpa métricas antigas da memória
   */
  private cleanupOldMetrics(): void {
    const cutoff = Date.now() - (24 * 60 * 60 * 1000); // 24 horas
    this.metrics = this.metrics.filter(m => m.timestamp >= cutoff);
  }

  /**
   * Converte range de tempo para milissegundos
   */
  private getTimeRangeMs(timeRange: string): number {
    switch (timeRange) {
      case '1h': return 60 * 60 * 1000;
      case '6h': return 6 * 60 * 60 * 1000;
      case '24h': return 24 * 60 * 60 * 1000;
      default: return 60 * 60 * 1000;
    }
  }

  /**
   * Calcula média de um array de números
   */
  private calculateAverage(numbers: number[]): number {
    if (numbers.length === 0) return 0;
    return Math.round(numbers.reduce((sum, n) => sum + n, 0) / numbers.length);
  }

  /**
   * Calcula percentil de um array ordenado
   */
  private calculatePercentile(sortedNumbers: number[], percentile: number): number {
    if (sortedNumbers.length === 0) return 0;
    const index = Math.ceil((percentile / 100) * sortedNumbers.length) - 1;
    return sortedNumbers[Math.max(0, index)] || 0;
  }

  /**
   * Calcula endpoints mais lentos
   */
  private calculateSlowestEndpoints(metrics: PerformanceMetric[]): Array<{
    path: string;
    averageTime: number;
    count: number;
  }> {
    const endpointStats = new Map<string, { totalTime: number; count: number }>();
    
    metrics.forEach(metric => {
      const current = endpointStats.get(metric.path) || { totalTime: 0, count: 0 };
      current.totalTime += metric.responseTime;
      current.count += 1;
      endpointStats.set(metric.path, current);
    });
    
    return Array.from(endpointStats.entries())
      .map(([path, stats]) => ({
        path,
        averageTime: Math.round(stats.totalTime / stats.count),
        count: stats.count,
      }))
      .sort((a, b) => b.averageTime - a.averageTime)
      .slice(0, 10); // Top 10 endpoints mais lentos
  }

  /**
   * Retorna estatísticas vazias
   */
  private getEmptyStats(): PerformanceStats {
    return {
      totalRequests: 0,
      averageResponseTime: 0,
      p95ResponseTime: 0,
      p99ResponseTime: 0,
      errorRate: 0,
      requestsPerSecond: 0,
      slowestEndpoints: [],
    };
  }
}

// Instância singleton do monitor
export const performanceMonitor = new PerformanceMonitor();

/**
 * Middleware para monitoramento de performance
 */
export function createPerformanceMiddleware() {
  return async (request: NextRequest, response: NextResponse) => {
    const startTime = Date.now();
    
    // Aguardar a resposta
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    
    // Extrair informações da requisição
    const metric: PerformanceMetric = {
      timestamp: startTime,
      method: request.method,
      path: new URL(request.url).pathname,
      statusCode: response.status,
      responseTime,
      userAgent: request.headers.get('user-agent') || undefined,
      ip: request.headers.get('x-forwarded-for') || 
          request.headers.get('x-real-ip') || 
          'unknown',
    };
    
    // Registrar métrica
    await performanceMonitor.recordMetric(metric);
    
    return response;
  };
}

/**
 * Hook para medir performance de funções
 */
export function measurePerformance<T>(
  fn: () => Promise<T>,
  context: { path: string; method: string }
): Promise<T> {
  return new Promise(async (resolve, reject) => {
    const startTime = Date.now();
    
    try {
      const result = await fn();
      const endTime = Date.now();
      
      await performanceMonitor.recordMetric({
        timestamp: startTime,
        method: context.method,
        path: context.path,
        statusCode: 200,
        responseTime: endTime - startTime,
      });
      
      resolve(result);
    } catch (error) {
      const endTime = Date.now();
      
      await performanceMonitor.recordMetric({
        timestamp: startTime,
        method: context.method,
        path: context.path,
        statusCode: 500,
        responseTime: endTime - startTime,
      });
      
      reject(error);
    }
  });
}

/**
 * Decorator para medir performance de métodos
 */
export function Performance(path: string, method: string = 'FUNCTION') {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    
    descriptor.value = async function (...args: any[]) {
      return measurePerformance(
        () => originalMethod.apply(this, args),
        { path, method }
      );
    };
    
    return descriptor;
  };
}