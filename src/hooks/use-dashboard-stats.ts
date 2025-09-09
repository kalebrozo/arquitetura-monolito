'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';

interface Stats {
  overview: {
    totalUsers: number;
    totalRoles: number;
    totalPermissions: number;
    totalAuditLogs: number;
    newUsersInPeriod: number;
  };
  usersByStatus: Array<{ status: string; count: number }>;
  activityByDay: Array<{ date: string; count: number }>;
  topActions: Array<{ action: string; count: number }>;
  topResources: Array<{ resource: string; count: number }>;
  topUsers: Array<{ user: { name: string; email: string }; activityCount: number }>;
  recentAuditLogs: Array<any>;
  userGrowth: Array<{ month: string; count: number }>;
  period: number;
}

interface UseDashboardStatsOptions {
  period?: string;
  refreshInterval?: number;
  enabled?: boolean;
}

interface UseDashboardStatsReturn {
  stats: Stats | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  isStale: boolean;
}

const CACHE_KEY = 'dashboard-stats';
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutos

// Cache simples em memória
const cache = new Map<string, { data: Stats; timestamp: number }>();

export function useDashboardStats({
  period = '30',
  refreshInterval,
  enabled = true
}: UseDashboardStatsOptions = {}): UseDashboardStatsReturn {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<number>(0);

  // Verifica se os dados estão obsoletos
  const isStale = useMemo(() => {
    return Date.now() - lastFetch > CACHE_DURATION;
  }, [lastFetch]);

  // Função para buscar dados com cache
  const fetchStats = useCallback(async (force = false) => {
    if (!enabled) return;

    const cacheKey = `${CACHE_KEY}-${period}`;
    const cached = cache.get(cacheKey);
    
    // Verifica cache se não for forçado
    if (!force && cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      setStats(cached.data);
      setLoading(false);
      setError(null);
      setLastFetch(cached.timestamp);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`/api/admin/stats?period=${period}`, {
        headers: {
          'Cache-Control': 'no-cache',
        },
      });
      
      if (!response.ok) {
        throw new Error(`Erro ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      // Atualiza cache
      const timestamp = Date.now();
      cache.set(cacheKey, { data, timestamp });
      
      setStats(data);
      setLastFetch(timestamp);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido';
      setError(errorMessage);
      console.error('Erro ao carregar estatísticas:', err);
    } finally {
      setLoading(false);
    }
  }, [period, enabled]);

  // Função para forçar atualização
  const refetch = useCallback(() => {
    return fetchStats(true);
  }, [fetchStats]);

  // Efeito para buscar dados iniciais
  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Efeito para refresh automático
  useEffect(() => {
    if (!refreshInterval || !enabled) return;

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchStats();
      }
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [fetchStats, refreshInterval, enabled]);

  // Efeito para atualizar quando a página fica visível
  useEffect(() => {
    if (!enabled) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isStale) {
        fetchStats();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [fetchStats, isStale, enabled]);

  return {
    stats,
    loading,
    error,
    refetch,
    isStale,
  };
}

// Hook para limpar cache
export function useClearDashboardCache() {
  return useCallback(() => {
    cache.clear();
  }, []);
}

// Hook para estatísticas específicas com memoização
export function useDashboardOverview(stats: Stats | null) {
  return useMemo(() => {
    if (!stats) return null;
    
    return {
      totalUsers: stats.overview.totalUsers,
      totalRoles: stats.overview.totalRoles,
      totalPermissions: stats.overview.totalPermissions,
      totalAuditLogs: stats.overview.totalAuditLogs,
      newUsersInPeriod: stats.overview.newUsersInPeriod,
      growthRate: stats.userGrowth.length > 1 
        ? ((stats.userGrowth[stats.userGrowth.length - 1]?.count || 0) - 
           (stats.userGrowth[stats.userGrowth.length - 2]?.count || 0)) / 
          (stats.userGrowth[stats.userGrowth.length - 2]?.count || 1) * 100
        : 0
    };
  }, [stats]);
}

// Hook para dados de gráficos com memoização
export function useDashboardCharts(stats: Stats | null) {
  return useMemo(() => {
    if (!stats) return null;
    
    return {
      usersByStatus: stats.usersByStatus,
      activityByDay: stats.activityByDay,
      topActions: stats.topActions.slice(0, 5), // Limita a 5 itens
      topResources: stats.topResources.slice(0, 5),
      userGrowth: stats.userGrowth,
    };
  }, [stats]);
}