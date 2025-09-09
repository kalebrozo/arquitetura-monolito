// Exemplos de uso do cache com invalidação automática
// Este arquivo demonstra como implementar cache com invalidação para operações CRUD

import cache, { cacheHelpers, withCache } from './cache'
import { prisma } from './prisma'

// Exemplo 1: Cache de usuários com invalidação automática
export class UserCacheService {
  // Buscar usuário por ID com cache
  static async getUserById(id: string) {
    return withCache(
      `user:${id}`,
      async () => {
        const user = await prisma.user.findUnique({
          where: { id },
          include: { profile: true }
        })
        return user
      },
      {
        ttl: 3600, // 1 hora
        tags: ['user', `user:${id}`]
      }
    )
  }

  // Listar usuários com cache
  static async getUsers(page: number = 1, limit: number = 10) {
    return withCache(
      `users:page:${page}:limit:${limit}`,
      async () => {
        const users = await prisma.user.findMany({
          skip: (page - 1) * limit,
          take: limit,
          include: { profile: true }
        })
        return users
      },
      {
        ttl: 1800, // 30 minutos
        tags: ['user', 'list']
      }
    )
  }

  // Contar usuários com cache
  static async getUserCount() {
    return withCache(
      'users:count',
      async () => {
        const count = await prisma.user.count()
        return count
      },
      {
        ttl: 3600, // 1 hora
        tags: ['user', 'count']
      }
    )
  }

  // Criar usuário com invalidação automática
  static async createUser(userData: any) {
    const user = await prisma.user.create({
      data: userData,
      include: { profile: true }
    })

    // Invalidar cache automaticamente após criação
    await cacheHelpers.afterCreate('user', user.id)

    return user
  }

  // Atualizar usuário com invalidação automática
  static async updateUser(id: string, userData: any) {
    const user = await prisma.user.update({
      where: { id },
      data: userData,
      include: { profile: true }
    })

    // Invalidar cache automaticamente após atualização
    await cacheHelpers.afterUpdate('user', id)

    return user
  }

  // Deletar usuário com invalidação automática
  static async deleteUser(id: string) {
    const user = await prisma.user.delete({
      where: { id }
    })

    // Invalidar cache automaticamente após exclusão
    await cacheHelpers.afterDelete('user', id)

    return user
  }
}

// Exemplo 2: Cache de posts com relacionamentos
export class PostCacheService {
  // Buscar posts do usuário com cache
  static async getUserPosts(userId: string, page: number = 1) {
    return withCache(
      `user:${userId}:posts:page:${page}`,
      async () => {
        const posts = await prisma.post.findMany({
          where: { authorId: userId },
          skip: (page - 1) * 10,
          take: 10,
          include: {
            author: true,
            comments: {
              take: 5,
              include: { author: true }
            }
          },
          orderBy: { createdAt: 'desc' }
        })
        return posts
      },
      {
        ttl: 1800, // 30 minutos
        tags: ['post', `user:${userId}`, 'list']
      }
    )
  }

  // Criar post com invalidação de múltiplas entidades
  static async createPost(postData: any) {
    const post = await prisma.post.create({
      data: postData,
      include: { author: true }
    })

    // Invalidar cache de posts e do usuário
    await Promise.all([
      cacheHelpers.afterCreate('post', post.id),
      cacheHelpers.invalidateEntity('user', post.authorId)
    ])

    return post
  }
}

// Exemplo 3: Cache de estatísticas com TTL baixo
export class StatsCacheService {
  // Dashboard stats com cache de curta duração
  static async getDashboardStats() {
    return withCache(
      'dashboard:stats',
      async () => {
        const [userCount, postCount, activeUsers] = await Promise.all([
          prisma.user.count(),
          prisma.post.count(),
          prisma.user.count({
            where: {
              lastLoginAt: {
                gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // últimas 24h
              }
            }
          })
        ])

        return {
          users: userCount,
          posts: postCount,
          activeUsers,
          timestamp: new Date().toISOString()
        }
      },
      {
        ttl: 300, // 5 minutos
        tags: ['stats', 'dashboard']
      }
    )
  }

  // Invalidar stats quando dados relevantes mudam
  static async invalidateStats() {
    await cacheHelpers.invalidateEntity('stats')
  }
}

// Exemplo 4: Middleware para invalidação automática em rotas API
export const cacheMiddleware = {
  // Middleware para invalidar cache após operações CRUD
  invalidateAfterMutation: (entityType: string) => {
    return async (req: any, res: any, next: any) => {
      // Executar a operação original
      const originalSend = res.send
      
      res.send = function(data: any) {
        // Se a operação foi bem-sucedida, invalidar cache
        if (res.statusCode >= 200 && res.statusCode < 300) {
          const method = req.method.toLowerCase()
          const entityId = req.params.id
          
          switch (method) {
            case 'post':
              cacheHelpers.afterCreate(entityType, entityId)
              break
            case 'put':
            case 'patch':
              if (entityId) {
                cacheHelpers.afterUpdate(entityType, entityId)
              }
              break
            case 'delete':
              if (entityId) {
                cacheHelpers.afterDelete(entityType, entityId)
              }
              break
          }
        }
        
        return originalSend.call(this, data)
      }
      
      next()
    }
  }
}

// Exemplo 5: Hook para React Query com cache Redis
export const useUserWithCache = (userId: string) => {
  return {
    queryKey: ['user', userId],
    queryFn: () => UserCacheService.getUserById(userId),
    staleTime: 5 * 60 * 1000, // 5 minutos
    cacheTime: 10 * 60 * 1000, // 10 minutos
  }
}

// Exemplo 6: Função utilitária para cache de sessão
export const SessionCacheService = {
  async getSession(sessionId: string) {
    return withCache(
      `session:${sessionId}`,
      async () => {
        const session = await prisma.session.findUnique({
          where: { id: sessionId },
          include: { user: true }
        })
        return session
      },
      {
        ttl: 1800, // 30 minutos
        tags: ['session', `session:${sessionId}`]
      }
    )
  },

  async invalidateUserSessions(userId: string) {
    // Invalidar todas as sessões do usuário
    await cache.invalidatePattern(`session:*`)
    await cacheHelpers.invalidateEntity('user', userId)
  }
}