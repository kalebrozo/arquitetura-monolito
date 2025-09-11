import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useRef } from 'react';
import cache from '../lib/cache';
import { CacheKeyGenerator, CacheTTL } from '../lib/cache-middleware';

// Hook para debouncing de invalidação de cache
function useDebounce<T extends (...args: any[]) => any>(callback: T, delay: number): T {
  const timeoutRef = useRef<NodeJS.Timeout>();
  
  return useCallback((...args: Parameters<T>) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    timeoutRef.current = setTimeout(() => {
      callback(...args);
    }, delay);
  }, [callback, delay]) as T;
}

// Hook para invalidação de cache via API com otimizações
export function useCacheInvalidation() {
  const queryClient = useQueryClient();
  const pendingInvalidations = useRef(new Set<string>());

  const invalidateCache = useCallback(async (tags: string[]) => {
    // Evitar invalidações duplicadas
    const uniqueTags = tags.filter(tag => !pendingInvalidations.current.has(tag));
    if (uniqueTags.length === 0) return;

    // Marcar tags como pendentes
    uniqueTags.forEach(tag => pendingInvalidations.current.add(tag));

    try {
      const response = await fetch('/api/cache/invalidate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ tags: uniqueTags }),
      });

      if (!response.ok) {
        throw new Error('Falha ao invalidar cache');
      }

      // Invalidar queries relacionadas no React Query em batch
      await Promise.all(
        uniqueTags.map(tag => 
          queryClient.invalidateQueries({ queryKey: [tag] })
        )
      );

      return await response.json();
    } catch (error) {
      console.error('Erro ao invalidar cache:', error);
      throw error;
    } finally {
      // Remover tags das pendentes
      uniqueTags.forEach(tag => pendingInvalidations.current.delete(tag));
    }
  }, [queryClient]);

  // Memoizar tags para evitar recriação desnecessária
  const getUserTags = useMemo(() => {
    return (userId: string) => [
      'users',
      'user-list',
      `user:${userId}`,
      `posts:user:${userId}`,
    ];
  }, []);

  const getPostTags = useMemo(() => {
    return (postId?: string) => {
      const tags = ['posts', 'post-list'];
      if (postId) {
        tags.push(`post:${postId}`);
      }
      return tags;
    };
  }, []);

  const invalidateUserCache = useCallback(async (userId: string) => {
    return invalidateCache(getUserTags(userId));
  }, [invalidateCache, getUserTags]);

  const invalidatePostCache = useCallback(async (postId?: string) => {
    return invalidateCache(getPostTags(postId));
  }, [invalidateCache, getPostTags]);

  // Versão com debounce para invalidações frequentes
  const debouncedInvalidateCache = useDebounce(invalidateCache, 300);
  const debouncedInvalidateUserCache = useDebounce(invalidateUserCache, 300);
  const debouncedInvalidatePostCache = useDebounce(invalidatePostCache, 300);

  return {
    invalidateCache,
    invalidateUserCache,
    invalidatePostCache,
    // Versões com debounce para uso em situações de alta frequência
    debouncedInvalidateCache,
    debouncedInvalidateUserCache,
    debouncedInvalidatePostCache,
  };
}

// Hook para dados de usuário com cache
export function useUserData(userId: string, enabled = true) {
  return useQuery({
    queryKey: [CacheKeyGenerator.user(userId)],
    queryFn: async () => {
      // Tentar buscar do cache primeiro
      const cached = await cache.get(CacheKeyGenerator.user(userId));
      if (cached) {
        return cached;
      }

      // Se não estiver em cache, buscar da API
      const response = await fetch(`/api/users/${userId}`);
      if (!response.ok) {
        throw new Error('Falha ao buscar dados do usuário');
      }
      
      const userData = await response.json();
      
      // Salvar no cache
      await cache.set(
        CacheKeyGenerator.user(userId),
        userData,
        {
          ttl: CacheTTL.USER_PROFILE
        }
      );
      
      return userData;
    },
    enabled,
    staleTime: CacheTTL.USER_PROFILE * 1000, // Converter para ms
    gcTime: CacheTTL.USER_PROFILE * 2 * 1000, // 2x o TTL
  });
}

// Hook para lista de usuários com cache
export function useUserList(filters?: Record<string, any>) {
  const cacheKey = CacheKeyGenerator.userList(filters);
  
  return useQuery({
    queryKey: [cacheKey],
    queryFn: async () => {
      // Tentar buscar do cache primeiro
      const cached = await cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      // Buscar da API
      const params = new URLSearchParams(filters || {});
      const response = await fetch(`/api/users?${params}`);
      if (!response.ok) {
        throw new Error('Falha ao buscar lista de usuários');
      }
      
      const userList = await response.json();
      
      // Salvar no cache
      await cache.set(
        cacheKey,
        userList,
        {
          ttl: CacheTTL.USER_LIST
        }
      );
      
      return userList;
    },
    staleTime: CacheTTL.USER_LIST * 1000,
    gcTime: CacheTTL.USER_LIST * 2 * 1000,
  });
}

// Hook para posts com cache
export function usePostList(userId?: string, filters?: Record<string, any>) {
  const cacheKey = CacheKeyGenerator.postList(userId, filters);
  
  return useQuery({
    queryKey: [cacheKey],
    queryFn: async () => {
      // Tentar buscar do cache primeiro
      const cached = await cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      // Buscar da API
      const params = new URLSearchParams({
        ...(userId && { userId }),
        ...(filters || {}),
      });
      const response = await fetch(`/api/posts?${params}`);
      if (!response.ok) {
        throw new Error('Falha ao buscar posts');
      }
      
      const posts = await response.json();
      
      // Determinar tags baseado nos parâmetros
      const tags = ['posts', 'post-list'];
      if (userId) {
        tags.push(`posts:user:${userId}`);
      }
      
      // Salvar no cache
      await cache.set(
        cacheKey,
        posts,
        {
          ttl: CacheTTL.POST_LIST
        }
      );
      
      return posts;
    },
    staleTime: CacheTTL.POST_LIST * 1000,
    gcTime: CacheTTL.POST_LIST * 2 * 1000,
  });
}

// Hook para estatísticas com cache
export function useStats(type: string, period?: string) {
  const cacheKey = CacheKeyGenerator.stats(type, period);
  
  return useQuery({
    queryKey: [cacheKey],
    queryFn: async () => {
      // Tentar buscar do cache primeiro
      const cached = await cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      // Buscar da API
      const params = new URLSearchParams({
        type,
        ...(period && { period }),
      });
      const response = await fetch(`/api/stats?${params}`);
      if (!response.ok) {
        throw new Error('Falha ao buscar estatísticas');
      }
      
      const stats = await response.json();
      
      // Salvar no cache
      await cache.set(
        cacheKey,
        stats,
        {
          ttl: CacheTTL.STATS
        }
      );
      
      return stats;
    },
    staleTime: CacheTTL.STATS * 1000,
    gcTime: CacheTTL.STATS * 2 * 1000,
  });
}

// Hook para mutações com invalidação automática
export function useCreateUser() {
  const { invalidateUserCache } = useCacheInvalidation();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userData: any) => {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
      });

      if (!response.ok) {
        throw new Error('Falha ao criar usuário');
      }

      return response.json();
    },
    onSuccess: async (newUser) => {
      // Invalidar cache relacionado a usuários
      await invalidateUserCache(newUser.id);
      
      // Invalidar queries do React Query
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['user-list'] });
    },
  });
}

// Hook para atualizar usuário
export function useUpdateUser() {
  const { invalidateUserCache } = useCacheInvalidation();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ userId, userData }: { userId: string; userData: any }) => {
      const response = await fetch(`/api/users/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
      });

      if (!response.ok) {
        throw new Error('Falha ao atualizar usuário');
      }

      return response.json();
    },
    onSuccess: async (updatedUser, { userId }) => {
      // Invalidar cache específico do usuário
      await invalidateUserCache(userId);
      
      // Atualizar dados no React Query
      queryClient.setQueryData([CacheKeyGenerator.user(userId)], updatedUser);
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['user-list'] });
    },
  });
}

// Hook para estatísticas do cache
export function useCacheStats() {
  return useQuery({
    queryKey: ['cache-stats'],
    queryFn: async () => {
      const response = await fetch('/api/cache/invalidate');
      if (!response.ok) {
        throw new Error('Falha ao buscar estatísticas do cache');
      }
      return response.json();
    },
    refetchInterval: 5 * 60 * 1000, // Atualizar a cada 5 minutos
  });
}