import { NextRequest, NextResponse } from 'next/server';
import cache from './cache';
import { auth } from '@/auth';

// Middleware para invalidação automática de cache
export async function cacheInvalidationMiddleware(
  request: NextRequest,
  response: NextResponse
) {
  const method = request.method;
  const pathname = request.nextUrl.pathname;
  
  // Só processa métodos que modificam dados
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    return response;
  }

  try {
    const session = await auth();
    const userId = session?.user?.id;

    // Mapear rotas para tags de invalidação
    const invalidationMap: Record<string, string[]> = {
      '/api/users': ['users', 'user-list', 'user-stats'],
      '/api/admin/users': ['users', 'user-list', 'user-stats', 'admin-users'],
      '/api/posts': ['posts', 'post-list', 'post-stats'],
      '/api/comments': ['comments', 'comment-list'],
      '/api/admin': ['admin-data', 'admin-stats'],
      '/api/auth': ['auth-sessions', 'user-sessions'],
    };

    // Encontrar tags para invalidar baseado na rota
    const tagsToInvalidate: string[] = [];
    
    for (const [route, tags] of Object.entries(invalidationMap)) {
      if (pathname.startsWith(route)) {
        tagsToInvalidate.push(...tags);
        
        // Adicionar tags específicas do usuário se disponível
        if (userId) {
          tagsToInvalidate.push(
            ...tags.map(tag => `${tag}:${userId}`)
          );
        }
        break;
      }
    }

    // Invalidar cache se houver tags
    if (tagsToInvalidate.length > 0) {
      await cache.invalidateByTags(tagsToInvalidate);
      
      console.log(`[Cache] Invalidated tags: ${tagsToInvalidate.join(', ')} for ${method} ${pathname}`);
    }

    // Adicionar headers de cache invalidation
    response.headers.set('X-Cache-Invalidated', tagsToInvalidate.join(','));
    response.headers.set('X-Cache-Timestamp', new Date().toISOString());

  } catch (error) {
    console.error('[Cache Middleware] Error:', error);
    // Não falhar a requisição por erro de cache
  }

  return response;
}

// Hook para React Query com invalidação automática
export function useCacheInvalidation() {
  const invalidateCache = async (tags: string[]) => {
    try {
      await fetch('/api/cache/invalidate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ tags }),
      });
    } catch (error) {
      console.error('Failed to invalidate cache:', error);
    }
  };

  return { invalidateCache };
}

// Decorator para métodos que precisam invalidar cache
export function CacheInvalidate(tags: string[]) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      try {
        const result = await originalMethod.apply(this, args);
        
        // Invalidar cache após sucesso
        await cache.invalidateByTags(tags);
        
        console.log(`[Cache Decorator] Invalidated tags: ${tags.join(', ')} after ${propertyKey}`);
        
        return result;
      } catch (error) {
        // Re-throw o erro original
        throw error;
      }
    };

    return descriptor;
  };
}

// Utilitário para gerar chaves de cache consistentes
export class CacheKeyGenerator {
  static user(userId: string, suffix?: string): string {
    return suffix ? `user:${userId}:${suffix}` : `user:${userId}`;
  }

  static userList(filters?: Record<string, any>): string {
    const filterStr = filters ? `:${JSON.stringify(filters)}` : '';
    return `users:list${filterStr}`;
  }

  static post(postId: string, suffix?: string): string {
    return suffix ? `post:${postId}:${suffix}` : `post:${postId}`;
  }

  static postList(userId?: string, filters?: Record<string, any>): string {
    const userStr = userId ? `:user:${userId}` : '';
    const filterStr = filters ? `:${JSON.stringify(filters)}` : '';
    return `posts:list${userStr}${filterStr}`;
  }

  static stats(type: string, period?: string): string {
    const periodStr = period ? `:${period}` : '';
    return `stats:${type}${periodStr}`;
  }

  static session(sessionId: string): string {
    return `session:${sessionId}`;
  }

  static adminData(type: string, filters?: Record<string, any>): string {
    const filterStr = filters ? `:${JSON.stringify(filters)}` : '';
    return `admin:${type}${filterStr}`;
  }
}

// Configurações de TTL por tipo de dados
export const CacheTTL = {
  USER_PROFILE: 15 * 60, // 15 minutos
  USER_LIST: 5 * 60, // 5 minutos
  POST_CONTENT: 30 * 60, // 30 minutos
  POST_LIST: 10 * 60, // 10 minutos
  STATS: 60 * 60, // 1 hora
  SESSION: 24 * 60 * 60, // 24 horas
  ADMIN_DATA: 5 * 60, // 5 minutos
  SEARCH_RESULTS: 15 * 60, // 15 minutos
} as const;

// Tags de invalidação por categoria
export const CacheTags = {
  USERS: ['users', 'user-list', 'user-stats'],
  POSTS: ['posts', 'post-list', 'post-stats'],
  COMMENTS: ['comments', 'comment-list'],
  ADMIN: ['admin-data', 'admin-stats'],
  AUTH: ['auth-sessions', 'user-sessions'],
  STATS: ['stats', 'user-stats', 'post-stats', 'admin-stats'],
} as const;