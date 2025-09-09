"use client"

import { useAuth } from "@/hooks/use-auth"
import { useRouter } from "next/navigation"
import { useEffect, ReactNode } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertTriangle } from "lucide-react"

interface AuthGuardProps {
  children: ReactNode
  requiredRoles?: string[]
  requiredPermissions?: string[]
  fallback?: ReactNode
}

export function AuthGuard({
  children,
  requiredRoles = [],
  requiredPermissions = [],
  fallback
}: AuthGuardProps) {
  const { user, isLoading, isAuthenticated, hasAnyRole, hasAnyPermission } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/auth/signin")
    }
  }, [isLoading, isAuthenticated, router])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return null
  }

  // Verificar roles se especificadas
  if (requiredRoles.length > 0 && !hasAnyRole(requiredRoles)) {
    return (
      fallback || (
        <div className="flex items-center justify-center min-h-screen p-4">
          <Alert className="max-w-md">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Você não tem permissão para acessar esta página.
              Roles necessárias: {requiredRoles.join(", ")}
            </AlertDescription>
          </Alert>
        </div>
      )
    )
  }

  // Verificar permissões se especificadas
  if (requiredPermissions.length > 0 && !hasAnyPermission(requiredPermissions)) {
    return (
      fallback || (
        <div className="flex items-center justify-center min-h-screen p-4">
          <Alert className="max-w-md">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Você não tem permissão para acessar esta página.
              Permissões necessárias: {requiredPermissions.join(", ")}
            </AlertDescription>
          </Alert>
        </div>
      )
    )
  }

  return <>{children}</>
}