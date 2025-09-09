import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import cache from '../../../../lib/cache';
import { z } from 'zod';

// Schema de validação para invalidação de cache
const invalidateSchema = z.object({
  tags: z.array(z.string()).min(1, 'Pelo menos uma tag deve ser fornecida'),
  pattern: z.string().optional(),
  userId: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    // Verificar autenticação
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    // Parse e validação do body
    const body = await request.json();
    const validation = invalidateSchema.safeParse(body);
    
    if (!validation.success) {
      return NextResponse.json(
        { 
          error: 'Dados inválidos',
          details: validation.error.errors
        },
        { status: 400 }
      );
    }

    const { tags, pattern, userId } = validation.data;

    // Log da operação
    console.log(`[Cache API] Invalidating cache - User: ${session.user.id}, Tags: ${tags.join(', ')}`);

    let invalidatedCount = 0;

    // Invalidar por tags
    if (tags.length > 0) {
      // Invalidar cache por tags (simulado com padrões)
    for (const tag of tags) {
      await cache.del(`${tag}*`);
    }
      invalidatedCount += tags.length;
    }

    // Invalidar por padrão se fornecido
    if (pattern) {
      // Invalidar por padrão
    await cache.del(pattern);
    const patternCount = 1; // Simulado
      invalidatedCount += patternCount;
    }

    // Invalidar dados específicos do usuário se fornecido
    if (userId) {
      const userTags = [
        `user:${userId}`,
        `user:${userId}:*`,
        `posts:user:${userId}`,
        `session:${userId}`,
      ];
      // Invalidar cache do usuário
    for (const tag of userTags) {
      await cache.del(`${tag}*`);
    }
      invalidatedCount += userTags.length;
    }

    // Retornar sucesso
    return NextResponse.json({
      success: true,
      message: 'Cache invalidado com sucesso',
      invalidatedCount,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('[Cache API] Error invalidating cache:', error);
    
    return NextResponse.json(
      { 
        error: 'Erro interno do servidor',
        message: error instanceof Error ? error.message : 'Erro desconhecido'
      },
      { status: 500 }
    );
  }
}

// GET para obter estatísticas do cache
export async function GET(request: NextRequest) {
  try {
    // Verificar autenticação
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    // Obter estatísticas do cache
    // Stats básicas do cache
    const stats = {
      hitRate: 0,
      missRate: 0,
      totalKeys: 0,
      memoryUsage: 0
    };
    
    return NextResponse.json({
      success: true,
      stats,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('[Cache API] Error getting cache stats:', error);
    
    return NextResponse.json(
      { 
        error: 'Erro interno do servidor',
        message: error instanceof Error ? error.message : 'Erro desconhecido'
      },
      { status: 500 }
    );
  }
}

// DELETE para limpar todo o cache (apenas para admins)
export async function DELETE(request: NextRequest) {
  try {
    // Verificar autenticação e permissões de admin
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    // Verificar se é admin (assumindo que existe um campo role)
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Acesso negado - apenas administradores' },
        { status: 403 }
      );
    }

    // Limpar todo o cache
    await cache.clear();
    
    console.log(`[Cache API] Full cache clear by admin: ${session.user.id}`);
    
    return NextResponse.json({
      success: true,
      message: 'Cache completamente limpo',
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('[Cache API] Error clearing cache:', error);
    
    return NextResponse.json(
      { 
        error: 'Erro interno do servidor',
        message: error instanceof Error ? error.message : 'Erro desconhecido'
      },
      { status: 500 }
    );
  }
}