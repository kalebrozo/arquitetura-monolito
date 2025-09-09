import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '../../../lib/prisma';
import cache from '../../../lib/cache';
import { CacheKeyGenerator, CacheTTL, CacheTags } from '../../../lib/cache-middleware';
import { z } from 'zod';

// Schema de validação para criação de usuário
const createUserSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().email('Email inválido'),
  role: z.enum(['USER', 'ADMIN']).optional().default('USER'),
});

// Schema de validação para filtros
const filtersSchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val) : 1),
  limit: z.string().optional().transform(val => val ? parseInt(val) : 10),
  search: z.string().optional(),
  role: z.enum(['USER', 'ADMIN']).optional(),
  sortBy: z.enum(['name', 'email', 'createdAt']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});

// GET - Listar usuários com cache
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

    // Parse e validação dos parâmetros
    const { searchParams } = new URL(request.url);
    const filters = filtersSchema.parse(Object.fromEntries(searchParams));
    
    // Gerar chave de cache baseada nos filtros
    const cacheKey = CacheKeyGenerator.userList(filters);
    
    // Tentar buscar do cache primeiro
    const cached = await cache.get(cacheKey);
    if (cached) {
      console.log(`[Cache HIT] Users list: ${cacheKey}`);
      return NextResponse.json({
        ...cached,
        fromCache: true,
        cacheTimestamp: new Date().toISOString(),
      });
    }

    console.log(`[Cache MISS] Users list: ${cacheKey}`);

    // Construir query do Prisma
    const where: any = {};
    
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    
    if (filters.role) {
      where.role = filters.role;
    }

    // Calcular offset para paginação
    const offset = (filters.page - 1) * filters.limit;

    // Buscar usuários e total
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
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
        },
        orderBy: {
          [filters.sortBy]: filters.sortOrder,
        },
        skip: offset,
        take: filters.limit,
      }),
      prisma.user.count({ where }),
    ]);

    // Preparar resposta
    const response = {
      users,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
        hasNext: filters.page < Math.ceil(total / filters.limit),
        hasPrev: filters.page > 1,
      },
      filters,
    };

    // Salvar no cache
    await cache.set(
      cacheKey,
      JSON.stringify(response),
      {
        ttl: CacheTTL.USER_LIST
      }
    );

    console.log(`[Cache SET] Users list: ${cacheKey}`);

    return NextResponse.json({
      ...response,
      fromCache: false,
    });

  } catch (error) {
    console.error('[Users API] Error fetching users:', error);
    
    return NextResponse.json(
      { 
        error: 'Erro interno do servidor',
        message: error instanceof Error ? error.message : 'Erro desconhecido'
      },
      { status: 500 }
    );
  }
}

// POST - Criar usuário com invalidação de cache
export async function POST(request: NextRequest) {
  try {
    // Verificar autenticação e permissões
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    // Verificar se é admin (assumindo que apenas admins podem criar usuários)
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Acesso negado - apenas administradores' },
        { status: 403 }
      );
    }

    // Parse e validação do body
    const body = await request.json();
    const validation = createUserSchema.safeParse(body);
    
    if (!validation.success) {
      return NextResponse.json(
        { 
          error: 'Dados inválidos',
          details: validation.error.errors
        },
        { status: 400 }
      );
    }

    const { name, email, role } = validation.data;

    // Verificar se email já existe
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'Email já está em uso' },
        { status: 409 }
      );
    }

    // Criar usuário
    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        role,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Invalidar cache relacionado a usuários
    await cache.del('users-*');
    
    // Também invalidar estatísticas que podem incluir contagem de usuários
    await cache.del('stats-*');

    console.log(`[Cache INVALIDATE] User created: ${newUser.id}, invalidated tags: ${CacheTags.USERS.join(', ')}`);

    return NextResponse.json({
      user: newUser,
      message: 'Usuário criado com sucesso',
    }, { status: 201 });

  } catch (error) {
    console.error('[Users API] Error creating user:', error);
    
    return NextResponse.json(
      { 
        error: 'Erro interno do servidor',
        message: error instanceof Error ? error.message : 'Erro desconhecido'
      },
      { status: 500 }
    );
  }
}

// PUT - Atualizar múltiplos usuários (bulk update)
export async function PUT(request: NextRequest) {
  try {
    // Verificar autenticação e permissões
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Acesso negado - apenas administradores' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { userIds, updates } = body;

    if (!Array.isArray(userIds) || userIds.length === 0) {
      return NextResponse.json(
        { error: 'IDs de usuários são obrigatórios' },
        { status: 400 }
      );
    }

    // Atualizar usuários
    const updatedUsers = await prisma.user.updateMany({
      where: {
        id: { in: userIds },
      },
      data: updates,
    });

    // Invalidar cache para cada usuário atualizado e listas
    const invalidationPromises = [
      cache.del('users-*'),
      cache.del('stats-*'),
      ...userIds.map((userId: string) => 
        cache.del(`user:${userId}`)
      ),
    ];

    await Promise.all(invalidationPromises);

    console.log(`[Cache INVALIDATE] Bulk user update: ${userIds.length} users, invalidated related cache`);

    return NextResponse.json({
      message: `${updatedUsers.count} usuários atualizados com sucesso`,
      updatedCount: updatedUsers.count,
    });

  } catch (error) {
    console.error('[Users API] Error bulk updating users:', error);
    
    return NextResponse.json(
      { 
        error: 'Erro interno do servidor',
        message: error instanceof Error ? error.message : 'Erro desconhecido'
      },
      { status: 500 }
    );
  }
}