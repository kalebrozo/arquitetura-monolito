import { useSession } from "next-auth/react"
import { useMemo, useCallback } from "react"

// Cache para permissões para evitar recálculos
const permissionCache = new Map<string, boolean>();
const roleCache = new Map<string, boolean>();

export function useAuth() {
  const { data: session, status } = useSession()

  const user = useMemo(() => {
    // Bypass para desenvolvimento
    if (process.env.NODE_ENV === 'development' && !session?.user) {
      return {
        id: 'dev-user-id',
        name: 'Dev User',
        email: 'dev@example.com',
        roles: ['admin'],
        permissions: ['roles.create', 'roles.read', 'roles.update', 'roles.delete']
      }
    }
    if (!session?.user) return null
    return session.user
  }, [session])

  // Memoizar roles e permissions para evitar acessos repetidos
  const userRoles = useMemo(() => {
    return (user as any)?.roles || [];
  }, [user]);

  const userPermissions = useMemo(() => {
    return (user as any)?.permissions || [];
  }, [user]);

  // Limpar cache quando usuário muda
  useMemo(() => {
    if (user) {
      permissionCache.clear();
      roleCache.clear();
    }
  }, [user?.id]);

  const hasRole = useCallback((role: string) => {
    if (!user || !userRoles.length) return false;
    
    const cacheKey = `${user.id}:role:${role}`;
    if (roleCache.has(cacheKey)) {
      return roleCache.get(cacheKey)!;
    }
    
    const result = userRoles.includes(role);
    roleCache.set(cacheKey, result);
    return result;
  }, [user, userRoles]);

  const hasPermission = useCallback((permission: string) => {
    if (!user || !userPermissions.length) return false;
    
    const cacheKey = `${user.id}:permission:${permission}`;
    if (permissionCache.has(cacheKey)) {
      return permissionCache.get(cacheKey)!;
    }
    
    const result = userPermissions.includes(permission);
    permissionCache.set(cacheKey, result);
    return result;
  }, [user, userPermissions]);

  const hasAnyRole = useCallback((roles: string[]) => {
    if (!user || !userRoles.length) return false;
    
    const cacheKey = `${user.id}:anyRole:${roles.sort().join(',')}`;
    if (roleCache.has(cacheKey)) {
      return roleCache.get(cacheKey)!;
    }
    
    const result = roles.some(role => userRoles.includes(role));
    roleCache.set(cacheKey, result);
    return result;
  }, [user, userRoles]);

  const hasAnyPermission = useCallback((permissions: string[]) => {
    if (!user || !userPermissions.length) return false;
    
    const cacheKey = `${user.id}:anyPermission:${permissions.sort().join(',')}`;
    if (permissionCache.has(cacheKey)) {
      return permissionCache.get(cacheKey)!;
    }
    
    const result = permissions.some(permission => userPermissions.includes(permission));
    permissionCache.set(cacheKey, result);
    return result;
  }, [user, userPermissions]);

  return {
    user,
    isLoading: status === "loading",
    isAuthenticated: !!user,
    hasRole,
    hasPermission,
    hasAnyRole,
    hasAnyPermission,
  }
}