'use client'

import { useEffect, useState, useCallback } from 'react'
import { SecurityMonitorUtils } from '@/lib/security-monitor'
import type { SecurityMetrics } from '@/lib/security-monitor'

/**
 * Interface para o estado do hook
 */
interface SecurityMonitorState {
  isRunning: boolean
  metrics: SecurityMetrics | null
  lastUpdate: Date | null
  error: string | null
}

/**
 * Interface para dados do dashboard
 */
interface DashboardData {
  summary: {
    totalAlerts: number
    activeAlerts: number
    activeSessions: number
    securityScore: number
    riskLevel: string
  }
  alerts: {
    byType: Array<{ type: string; count: number }>
    bySeverity: Record<string, number>
  }
  realTimeMetrics: SecurityMetrics
  timestamp: string
}

/**
 * Hook para gerenciar o monitoramento de segurança
 */
export function useSecurityMonitor() {
  const [state, setState] = useState<SecurityMonitorState>({
    isRunning: false,
    metrics: null,
    lastUpdate: null,
    error: null
  })

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  /**
   * Inicia o monitoramento de segurança
   */
  const startMonitoring = useCallback(async () => {
    try {
      await SecurityMonitorUtils.start()
      setState(prev => ({
        ...prev,
        isRunning: true,
        error: null
      }))
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro desconhecido'
      }))
    }
  }, [])

  /**
   * Para o monitoramento de segurança
   */
  const stopMonitoring = useCallback(() => {
    try {
      SecurityMonitorUtils.stop()
      setState(prev => ({
        ...prev,
        isRunning: false,
        error: null
      }))
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro desconhecido'
      }))
    }
  }, [])

  /**
   * Atualiza as métricas do monitor
   */
  const updateMetrics = useCallback(() => {
    try {
      const metrics = SecurityMonitorUtils.getMetrics()
      setState(prev => ({
        ...prev,
        metrics,
        lastUpdate: new Date(),
        error: null
      }))
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro ao obter métricas'
      }))
    }
  }, [])

  /**
   * Busca dados do dashboard
   */
  const fetchDashboardData = useCallback(async (period: '1h' | '24h' | '7d' | '30d' = '24h') => {
    setIsLoading(true)
    try {
      const response = await fetch(`/api/security/dashboard?period=${period}&includeDetails=false`)
      
      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`)
      }
      
      const data = await response.json()
      setDashboardData(data)
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro ao buscar dados do dashboard'
      }))
    } finally {
      setIsLoading(false)
    }
  }, [])

  /**
   * Reporta um evento de segurança
   */
  const reportSecurityEvent = useCallback((event: {
    type: string
    severity: 'low' | 'medium' | 'high' | 'critical'
    message: string
    userId?: string
    ipAddress?: string
    userAgent?: string
    metadata?: Record<string, any>
  }) => {
    try {
      SecurityMonitorUtils.reportEvent(event)
      // Atualizar métricas após reportar evento
      updateMetrics()
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro ao reportar evento'
      }))
    }
  }, [updateMetrics])

  /**
   * Busca alertas de segurança
   */
  const fetchAlerts = useCallback(async (filters?: {
    severity?: 'low' | 'medium' | 'high' | 'critical'
    resolved?: boolean
    page?: number
    limit?: number
  }) => {
    try {
      const params = new URLSearchParams()
      if (filters?.severity) params.append('severity', filters.severity)
      if (filters?.resolved !== undefined) params.append('resolved', filters.resolved.toString())
      if (filters?.page) params.append('page', filters.page.toString())
      if (filters?.limit) params.append('limit', filters.limit.toString())

      const response = await fetch(`/api/security/alerts?${params.toString()}`)
      
      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`)
      }
      
      return await response.json()
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro ao buscar alertas'
      }))
      return null
    }
  }, [])

  /**
   * Resolve um alerta de segurança
   */
  const resolveAlert = useCallback(async (alertId: string, resolution: string, notes?: string) => {
    try {
      const response = await fetch('/api/security/alerts', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          alertId,
          resolution,
          notes
        })
      })
      
      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`)
      }
      
      return await response.json()
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro ao resolver alerta'
      }))
      return null
    }
  }, [])

  /**
   * Busca sessões ativas
   */
  const fetchSessions = useCallback(async (filters?: {
    userId?: string
    ipAddress?: string
    isActive?: boolean
    page?: number
    limit?: number
  }) => {
    try {
      const params = new URLSearchParams()
      if (filters?.userId) params.append('userId', filters.userId)
      if (filters?.ipAddress) params.append('ipAddress', filters.ipAddress)
      if (filters?.isActive !== undefined) params.append('isActive', filters.isActive.toString())
      if (filters?.page) params.append('page', filters.page.toString())
      if (filters?.limit) params.append('limit', filters.limit.toString())

      const response = await fetch(`/api/security/sessions?${params.toString()}`)
      
      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`)
      }
      
      return await response.json()
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro ao buscar sessões'
      }))
      return null
    }
  }, [])

  /**
   * Termina uma sessão
   */
  const terminateSession = useCallback(async (sessionId: string, reason?: string) => {
    try {
      const response = await fetch('/api/security/sessions', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sessionId,
          reason
        })
      })
      
      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`)
      }
      
      return await response.json()
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro ao terminar sessão'
      }))
      return null
    }
  }, [])

  // Efeito para atualizar métricas periodicamente
  useEffect(() => {
    if (state.isRunning) {
      const interval = setInterval(updateMetrics, 2 * 60 * 1000) // Atualizar a cada 2 minutos
      return () => clearInterval(interval)
    }
  }, [state.isRunning, updateMetrics])

  // Efeito para buscar dados iniciais do dashboard
  useEffect(() => {
    fetchDashboardData()
  }, [])

  return {
    // Estado
    isRunning: state.isRunning,
    metrics: state.metrics,
    lastUpdate: state.lastUpdate,
    error: state.error,
    dashboardData,
    isLoading,
    
    // Ações
    startMonitoring,
    stopMonitoring,
    updateMetrics,
    fetchDashboardData,
    reportSecurityEvent,
    
    // APIs
    fetchAlerts,
    resolveAlert,
    fetchSessions,
    terminateSession
  }
}

/**
 * Hook simplificado para métricas em tempo real
 */
export function useSecurityMetrics() {
  const [metrics, setMetrics] = useState<SecurityMetrics | null>(null)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)

  const updateMetrics = useCallback(() => {
    try {
      const newMetrics = SecurityMonitorUtils.getMetrics()
      setMetrics(newMetrics)
      setLastUpdate(new Date())
    } catch (error) {
      console.error('Erro ao obter métricas:', error)
    }
  }, [])

  useEffect(() => {
    // Atualizar métricas imediatamente
    updateMetrics()
    
    // Configurar atualização periódica
    const interval = setInterval(updateMetrics, 2 * 60 * 1000) // A cada 2 minutos
    
    return () => clearInterval(interval)
  }, [updateMetrics])

  return {
    metrics,
    lastUpdate,
    updateMetrics
  }
}

/**
 * Hook para reportar eventos de segurança de forma simples
 */
export function useSecurityReporter() {
  const reportEvent = useCallback((event: {
    type: string
    severity: 'low' | 'medium' | 'high' | 'critical'
    message: string
    metadata?: Record<string, any>
  }) => {
    try {
      SecurityMonitorUtils.reportEvent({
        ...event,
        userId: undefined, // Será preenchido pelo sistema se disponível
        ipAddress: undefined, // Será preenchido pelo sistema
        userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined
      })
    } catch (error) {
      console.error('Erro ao reportar evento de segurança:', error)
    }
  }, [])

  return { reportEvent }
}