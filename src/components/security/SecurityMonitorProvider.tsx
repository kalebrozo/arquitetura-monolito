'use client'

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react'
import { useSession } from 'next-auth/react'
import type { SecurityMetrics } from '@/lib/security-monitor'

/**
 * Interface para o contexto do monitor de segurança
 */
interface SecurityMonitorContextType {
  isMonitoringActive: boolean
  metrics: SecurityMetrics | null
  lastUpdate: Date | null
  error: string | null
  startMonitoring: () => Promise<void>
  stopMonitoring: () => Promise<void>
  reportEvent: (event: {
    type: string
    severity: 'low' | 'medium' | 'high' | 'critical'
    message: string
    metadata?: Record<string, any>
  }) => Promise<void>
}

/**
 * Contexto do monitor de segurança
 */
const SecurityMonitorContext = createContext<SecurityMonitorContextType | null>(null)

/**
 * Hook para usar o contexto do monitor de segurança
 */
export function useSecurityMonitorContext() {
  const context = useContext(SecurityMonitorContext)
  if (!context) {
    throw new Error('useSecurityMonitorContext deve ser usado dentro de SecurityMonitorProvider')
  }
  return context
}

/**
 * Props do provider
 */
interface SecurityMonitorProviderProps {
  children: React.ReactNode
}

/**
 * Provider do monitor de segurança
 */
export function SecurityMonitorProvider({ children }: SecurityMonitorProviderProps) {
  const { data: session, status } = useSession()
  const [isMonitoringActive, setIsMonitoringActive] = useState(false)
  const [metrics, setMetrics] = useState<SecurityMetrics | null>(null)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [error, setError] = useState<string | null>(null)

  /**
   * Inicia o monitoramento de segurança
   */
  const startMonitoring = useCallback(async () => {
    try {
      const response = await fetch('/api/security/monitor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ action: 'start' })
      })
      
      if (!response.ok) {
        if (response.status === 403) {
          throw new Error('Acesso negado: permissões de administrador necessárias')
        } else if (response.status === 401) {
          throw new Error('Não autenticado: faça login para continuar')
        } else {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.error || `Falha ao iniciar monitoramento (${response.status})`)
        }
      }
      
      setIsMonitoringActive(true)
      setError(null)
      console.log('Monitor de segurança iniciado')
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido'
      setError(errorMessage)
      console.error('Erro ao iniciar monitor de segurança:', err)
    }
  }, [])

  /**
   * Para o monitoramento de segurança
   */
  const stopMonitoring = useCallback(async () => {
    try {
      await fetch('/api/security/monitor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ action: 'stop' })
      })
      setIsMonitoringActive(false)
      setError(null)
      console.log('Monitor de segurança parado')
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido'
      setError(errorMessage)
      console.error('Erro ao parar monitor de segurança:', err)
    }
  }, [])

  /**
   * Atualiza as métricas
   */
  const updateMetrics = useCallback(async () => {
    try {
      const response = await fetch('/api/security/monitor', {
        credentials: 'include'
      })
      
      if (!response.ok) {
        if (response.status === 403) {
          throw new Error('Acesso negado: permissões de administrador necessárias')
        } else if (response.status === 401) {
          throw new Error('Não autenticado: faça login para continuar')
        } else {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.error || `Falha ao obter métricas (${response.status})`)
        }
      }
      
      const data = await response.json()
      setMetrics(data.data.metrics)
      setLastUpdate(new Date(data.data.lastUpdate))
      setError(null)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao obter métricas'
      setError(errorMessage)
      console.error('Erro ao atualizar métricas:', err)
    }
  }, [])

  /**
   * Reporta um evento de segurança
   */
  const reportEvent = useCallback(async (event: {
    type: string
    severity: 'low' | 'medium' | 'high' | 'critical'
    message: string
    metadata?: Record<string, any>
  }) => {
    try {
      const response = await fetch('/api/security/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          ...event,
          metadata: {
            ...event.metadata,
            userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined
          }
        })
      })
      
      if (!response.ok) {
        if (response.status === 403) {
          throw new Error('Acesso negado: permissões de administrador necessárias')
        } else if (response.status === 401) {
          throw new Error('Não autenticado: faça login para continuar')
        } else {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.error || `Falha ao reportar evento (${response.status})`)
        }
      }
      
      // Atualizar métricas após reportar evento
      await updateMetrics()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao reportar evento'
      setError(errorMessage)
      console.error('Erro ao reportar evento de segurança:', err)
    }
  }, [updateMetrics])

  // Efeito para iniciar o monitoramento quando o usuário estiver autenticado
  useEffect(() => {
    const handleMonitoring = async () => {
      if (status === 'authenticated' && session?.user?.permissions?.includes('admin.access')) {
        // Apenas administradores podem iniciar o monitoramento automático
        await startMonitoring()
      } else if (status === 'unauthenticated') {
        // Parar monitoramento se usuário não estiver autenticado
        if (isMonitoringActive) {
          await stopMonitoring()
        }
      }
    }
    
    handleMonitoring()

    // Cleanup ao desmontar
    return () => {
      if (isMonitoringActive) {
        stopMonitoring()
      }
    }
  }, [status, session])

  // Efeito para atualizar métricas periodicamente
  useEffect(() => {
    if (isMonitoringActive) {
      // Atualizar métricas imediatamente
      updateMetrics()
      
      // Configurar atualização periódica
      const interval = setInterval(() => {
        updateMetrics()
      }, 2 * 60 * 1000) // A cada 2 minutos
      
      return () => clearInterval(interval)
    }
  }, [isMonitoringActive])

  // Efeito para reportar eventos de navegação
  useEffect(() => {
    if (typeof window !== 'undefined' && session?.user) {
      // Reportar evento de início de sessão
      reportEvent({
        type: 'user_session_start',
        severity: 'low',
        message: `Usuário ${session.user.email} iniciou sessão`,
        metadata: {
          userId: session.user.id,
          userEmail: session.user.email,
          userAgent: window.navigator.userAgent,
          timestamp: new Date().toISOString()
        }
      })

      // Listener para eventos de erro global
      const handleError = (event: ErrorEvent) => {
        reportEvent({
          type: 'client_error',
          severity: 'medium',
          message: `Erro no cliente: ${event.message}`,
          metadata: {
            error: event.error?.toString(),
            filename: event.filename,
            lineno: event.lineno,
            colno: event.colno,
            stack: event.error?.stack
          }
        })
      }

      // Listener para eventos de rejeição de promise
      const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
        reportEvent({
          type: 'unhandled_promise_rejection',
          severity: 'high',
          message: `Promise rejeitada: ${event.reason}`,
          metadata: {
            reason: event.reason?.toString(),
            stack: event.reason?.stack
          }
        })
      }

      // Listener para mudanças de visibilidade da página
      const handleVisibilityChange = () => {
        if (document.hidden) {
          reportEvent({
            type: 'page_hidden',
            severity: 'low',
            message: 'Página ficou oculta',
            metadata: {
              timestamp: new Date().toISOString()
            }
          })
        } else {
          reportEvent({
            type: 'page_visible',
            severity: 'low',
            message: 'Página ficou visível',
            metadata: {
              timestamp: new Date().toISOString()
            }
          })
        }
      }

      // Adicionar listeners
      window.addEventListener('error', handleError)
      window.addEventListener('unhandledrejection', handleUnhandledRejection)
      document.addEventListener('visibilitychange', handleVisibilityChange)

      // Cleanup
      return () => {
        window.removeEventListener('error', handleError)
        window.removeEventListener('unhandledrejection', handleUnhandledRejection)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
      }
    }
  }, [session])

  // Efeito para reportar evento de saída quando a página for fechada
  useEffect(() => {
    if (typeof window !== 'undefined' && session?.user) {
      const handleBeforeUnload = () => {
        // Usar sendBeacon para garantir que o evento seja enviado
        if (navigator.sendBeacon) {
          const eventData = {
            type: 'user_session_end',
            severity: 'low',
            message: `Usuário ${session.user.email} encerrou sessão`,
            metadata: {
              userId: session.user.id,
              userEmail: session.user.email,
              timestamp: new Date().toISOString()
            }
          }
          
          navigator.sendBeacon('/api/security/events', JSON.stringify(eventData))
        }
      }

      window.addEventListener('beforeunload', handleBeforeUnload)
      
      return () => {
        window.removeEventListener('beforeunload', handleBeforeUnload)
      }
    }
  }, [session])

  const contextValue: SecurityMonitorContextType = useMemo(() => ({
    isMonitoringActive,
    metrics,
    lastUpdate,
    error,
    startMonitoring,
    stopMonitoring,
    reportEvent
  }), [isMonitoringActive, metrics, lastUpdate, error, startMonitoring, stopMonitoring, reportEvent])

  return (
    <SecurityMonitorContext.Provider value={contextValue}>
      {children}
      
      {/* Indicador visual de erro (apenas para desenvolvimento) */}
      {process.env.NODE_ENV === 'development' && error && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            background: 'red',
            color: 'white',
            padding: '8px',
            fontSize: '12px',
            zIndex: 9999,
            maxWidth: '300px',
            wordBreak: 'break-word'
          }}
        >
          Security Monitor Error: {error}
        </div>
      )}
      
      {/* Indicador visual de status (apenas para desenvolvimento) */}
      {process.env.NODE_ENV === 'development' && (
        <div 
          style={{
            position: 'fixed',
            bottom: 0,
            right: 0,
            background: isMonitoringActive ? 'green' : 'orange',
            color: 'white',
            padding: '4px 8px',
            fontSize: '10px',
            zIndex: 9999
          }}
        >
          Security Monitor: {isMonitoringActive ? 'Active' : 'Inactive'}
          {metrics && ` | Alerts: ${metrics.activeAlerts} | Events: ${metrics.totalEvents}`}
        </div>
      )}
    </SecurityMonitorContext.Provider>
  )
}