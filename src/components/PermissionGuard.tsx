'use client'

import { useAuth } from '@/hooks/use-auth'
import { ReactNode } from 'react'

interface PermissionGuardProps {
  children: ReactNode
  permission?: string
  anyPermission?: string[]
  allPermissions?: string[]
  fallback?: ReactNode
}

export function PermissionGuard({
  children,
  permission,
  anyPermission,
  allPermissions,
  fallback
}: PermissionGuardProps) {
  const { user, isLoading, hasPermission, hasAnyPermission } = useAuth()

  // Se ainda está carregando ou não está autenticado, não renderiza
  if (isLoading || !user) {
    return fallback || null
  }

  // Verificar permissão única
  if (permission && !hasPermission(permission)) {
    return fallback || null
  }

  // Verificar se tem pelo menos uma das permissões
  if (anyPermission && !hasAnyPermission(anyPermission)) {
    return fallback || null
  }

  // Verificar se tem todas as permissões
  if (allPermissions && !allPermissions.every(perm => hasPermission(perm))) {
    return fallback || null
  }

  return <>{children}</>
}