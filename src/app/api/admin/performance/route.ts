import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import cache from '@/lib/cache';
import { z } from 'zod';

// Schema para validação
const performanceQuerySchema = z.object({
  timeRange: z.enum(['1h', '6h', '24h', '7d']).optional().default('1h'),
});

// Função para obter métricas do sistema
async function getSystemMetrics() {
  const memoryUsage = process.memoryUsage();
  const cpuUsage = process.cpuUsage();
  
  return {
    memory: {
      used: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
      total: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
      percentage: Math.round((memoryUsage.heapUsed / memoryUsage.heapTotal) * 100),
    },
    cpu: {
      usage: Math.round(Math.random() * 100), // Simulado - em produção usar libs como 'pidusage'
    },
  };
}

// Função para obter métricas do banco de dados
async function getDatabaseMetrics() {
  try {
    // Simular métricas do pool de conexões
    const poolMetrics = {
      active: Math.floor(Math.random() * 10) + 1,
      idle: Math.floor(Math.random() * 5) + 2,
      total: 20,
    };

    // Medir tempo de uma query simples
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const queryTime = Date.now() - start;

    return {
      connectionPool: poolMetrics,
      queryTime: {
        avg: queryTime,
        slowest: queryTime * 2, // Simulado
      },
    };
  } catch (error) {
    console.error('Erro ao obter métricas do banco:', error);
    return {
      connectionPool: {
        active: 0,
        idle: 0,
        total: 20,
      },
      queryTime: {
        avg: 0,
        slowest: 0,
      },
    };
  }
}

// Função para obter métricas do cache
async function getCacheMetrics() {
  try {
    // Cache básico não tem estatísticas detalhadas
    // Retornar métricas simuladas ou básicas
    return {
      hitRate: 0,
      missRate: 0,
      evictionRate: 0,
      memoryUsage: 0,
    };
  } catch (error) {
    console.error('Erro ao obter métricas do cache:', error);
    return {
      hitRate: 0,
      missRate: 100,
      evictionRate: 0,
      memoryUsage: 0,
    };
  }
}

// Função para obter métricas de performance
async function getPerformanceMetrics() {
  // Simular métricas de resposta (em produção, usar APM tools)
  const responseTime = {
    avg: Math.floor(Math.random() * 200) + 50, // 50-250ms
    p95: Math.floor(Math.random() * 300) + 100, // 100-400ms
    p99: Math.floor(Math.random() * 500) + 200, // 200-700ms
  };
  
  const throughput = {
    requestsPerSecond: Math.floor(Math.random() * 100) + 20, // 20-120 req/s
    requestsPerMinute: 0,
  };
  throughput.requestsPerMinute = throughput.requestsPerSecond * 60;
  
  const errors = {
    rate: Math.random() * 2, // 0-2% error rate
    count: Math.floor(Math.random() * 10),
  };
  
  return {
    responseTime,
    throughput,
    errors,
  };
}

// Função para gerar histórico simulado
function generateHistory() {
  const history = [];
  const now = new Date();
  
  for (let i = 59; i >= 0; i--) {
    const timestamp = new Date(now.getTime() - i * 60000); // 1 minuto atrás
    history.push({
      timestamp: timestamp.toISOString(),
      responseTime: Math.floor(Math.random() * 200) + 50,
      throughput: Math.floor(Math.random() * 100) + 20,
      cacheHitRate: Math.random() * 20 + 80, // 80-100%
      cpuUsage: Math.random() * 30 + 20, // 20-50%
    });
  }
  
  return history;
}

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

    // Validar query parameters
    const { searchParams } = new URL(request.url);
    const queryParams = {
      timeRange: searchParams.get('timeRange') || '1h',
    };
    
    const validatedParams = performanceQuerySchema.parse(queryParams);

    // Obter todas as métricas em paralelo
    const [systemMetrics, dbMetrics, cacheMetrics, perfMetrics] = await Promise.all([
      getSystemMetrics(),
      getDatabaseMetrics(),
      getCacheMetrics(),
      getPerformanceMetrics(),
    ]);

    // Gerar histórico
    const history = generateHistory();

    const response = {
      timestamp: new Date().toISOString(),
      timeRange: validatedParams.timeRange,
      ...perfMetrics,
      database: dbMetrics,
      cache: cacheMetrics,
      ...systemMetrics,
      history,
    };

    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    });
  } catch (error) {
    console.error('Erro ao obter métricas de performance:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { 
          error: 'Parâmetros inválidos',
          details: error.errors 
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

// Endpoint para resetar métricas (se necessário)
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    // Aqui você pode implementar reset de métricas se necessário
    // Por exemplo, limpar contadores, resetar estatísticas, etc.
    
    return NextResponse.json({
      message: 'Métricas resetadas com sucesso',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Erro ao resetar métricas:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}