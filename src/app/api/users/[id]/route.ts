import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '../../../../lib/prisma';
import cache from '../../../../lib/cache';
import { CacheKeyGenerator, CacheTTL, CacheTags } from '../../../../lib/cache-middleware';
import { z } from 'zod';

// Schema de validação para atualização de usuário
const updateUserSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').optional(),
  email: z.string().email('Email inválido').optional(),
  role: z.enum(['USER', 'ADMIN']).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'Pelo menos um campo deve ser fornecido para atualização',
});

interface RouteParams {
  params: {
    id: string;
  };
}

// GET - Buscar usuário por ID com cache
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = params;

    // Verificar autenticação
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    // Verificar se o usuário pode acessar este perfil
    const canAccess = session.user.role === 'ADMIN' || session.user.id === id;
    if (!canAccess) {
      return NextResponse.json(
        { error: 'Acesso negado' },
        { status: 403 }
      );
    }

    // Gerar chave de cache
    const cacheKey = CacheKeyGenerator.user(id);
    
    // Tentar buscar do cache primeiro
    const cached = await cache.get(cacheKey);
    if (cached) {
      console.log(`[Cache HIT] User: ${cacheKey}`);
      return NextResponse.json({
        ...cached,
        fromCache: true,
        cacheTimestamp: new Date().toISOString(),
      });
    }

    console.log(`[Cache MISS] User: ${cacheKey}`);

    // Buscar usuário do banco
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            posts: true,
            sessions: true,
          },
        },
        // Incluir posts recentes se for o próprio usuário ou admin
        ...(canAccess && {
          posts: {
            select: {
              id: true,
              title: true,
              createdAt: true,
              published: true,
            },
            orderBy: {
              createdAt: 'desc',
            },
            take: 5,
          },
        }),
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Usuário não encontrado' },
        { status: 404 }
      );
    }

    // Preparar resposta
    const response = {
      user,
      permissions: {
        canEdit: session.user.role === 'ADMIN' || session.user.id === id,
        canDelete: session.user.role === 'ADMIN' && session.user.id !== id,
        canViewPosts: canAccess,
      },
    };

    // Salvar no cache
    await cache.set(
      cacheKey,
      JSON.stringify(response),
      {
        ttl: CacheTTL.USER_PROFILE
      }
    );

    console.log(`[Cache SET] User: ${cacheKey}`);

    return NextResponse.json({
      ...response,
      fromCache: false,
    });

  } catch (error) {
    console.error('[User API] Error fetching user:', error);
    
    return NextResponse.json(
      { 
        error: 'Erro interno do servidor',
        message: error instanceof Error ? error.message : 'Erro desconhecido'
      },
      { status: 500 }
    );
  }
}

// PUT - Atualizar usuário com invalidação de cache
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = params;

    // Verificar autenticação
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    // Verificar permissões
    const canEdit = session.user.role === 'ADMIN' || session.user.id === id;
    if (!canEdit) {
      return NextResponse.json(
        { error: 'Acesso negado' },
        { status: 403 }
      );
    }

    // Parse e validação do body
    const body = await request.json();
    const validation = updateUserSchema.safeParse(body);
    
    if (!validation.success) {
      return NextResponse.json(
        { 
          error: 'Dados inválidos',
          details: validation.error.errors
        },
        { status: 400 }
      );
    }

    const updates = validation.data;

    // Verificar se email já existe (se estiver sendo atualizado)
    if (updates.email) {
      const existingUser = await prisma.user.findFirst({
        where: {
          email: updates.email,
          NOT: { id },
        },
      });

      if (existingUser) {
        return NextResponse.json(
          { error: 'Email já está em uso' },
          { status: 409 }
        );
      }
    }

    // Verificar se usuário existe
    const existingUser = await prisma.user.findUnique({
      where: { id },
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: 'Usuário não encontrado' },
        { status: 404 }
      );
    }

    // Atualizar usuário
    const updatedUser = await prisma.user.update({
      where: { id },
      data: updates,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Invalidar cache relacionado
    const invalidationPromises = [
      // Cache específico do usuário
      cache.del(`user:${id}`),
      // Listas de usuários
      cache.del('users-*'),
      // Estatísticas se o role mudou
      ...(updates.role ? [cache.del('stats-*')] : []),
    ];

    await Promise.all(invalidationPromises);

    console.log(`[Cache INVALIDATE] User updated: ${id}, invalidated related cache`);

    return NextResponse.json({
      user: updatedUser,
      message: 'Usuário atualizado com sucesso',
    });

  } catch (error) {
    console.error('[User API] Error updating user:', error);
    
    return NextResponse.json(
      { 
        error: 'Erro interno do servidor',
        message: error instanceof Error ? error.message : 'Erro desconhecido'
      },
      { status: 500 }
    );
  }
}

// DELETE - Deletar usuário com invalidação de cache
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = params;

    // Verificar autenticação e permissões (apenas admins)
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Acesso negado - apenas administradores' },
        { status: 403 }
      );
    }

    // Não permitir que admin delete a si mesmo
    if (session.user.id === id) {
      return NextResponse.json(
        { error: 'Não é possível deletar sua própria conta' },
        { status: 400 }
      );
    }

    // Verificar se usuário existe
    const existingUser = await prisma.user.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            posts: true,
            sessions: true,
          },
        },
      },
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: 'Usuário não encontrado' },
        { status: 404 }
      );
    }

    // Deletar usuário (cascade irá deletar posts e sessões relacionadas)
    await prisma.user.delete({
      where: { id },
    });

    // Invalidar cache relacionado
    const invalidationPromises = [
      // Cache específico do usuário
      cache.del(`user:${id}`),
      // Listas de usuários
      cache.del('users-*'),
      // Posts do usuário
      cache.del(`posts:user:${id}`),
      // Sessões do usuário
      cache.del(`session:${id}`),
      // Estatísticas
      cache.del('stats-*'),
    ];

    await Promise.all(invalidationPromises);

    console.log(`[Cache INVALIDATE] User deleted: ${id}, invalidated all related cache`);

    return NextResponse.json({
      message: 'Usuário deletado com sucesso',
      deletedUser: {
        id: existingUser.id,
        name: existingUser.name,
        email: existingUser.email,
        postsCount: existingUser._count.posts,
        sessionsCount: existingUser._count.sessions,
      },
    });

  } catch (error) {
    console.error('[User API] Error deleting user:', error);
    
    return NextResponse.json(
      { 
        error: 'Erro interno do servidor',
        message: error instanceof Error ? error.message : 'Erro desconhecido'
      },
      { status: 500 }
    );
  }
}