import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth, hasPermission } from '@/lib/auth-helpers'

interface SystemMetrics {
  database: {
    status: 'connected' | 'disconnected'
    responseTime: number
    activeConnections: number
  }
  memory: {
    used: number
    total: number
    free: number
  }
  uptime: number
  timestamp: string
  version: string
  environment: string
}

async function checkDatabaseHealth(): Promise<SystemMetrics['database']> {
  const start = Date.now()
  
  try {
    await prisma.$queryRaw`SELECT 1`
    const responseTime = Date.now() - start
    
    // Obter número de conexões ativas (PostgreSQL)
    const connections = await prisma.$queryRaw`
      SELECT count(*) as active_connections 
      FROM pg_stat_activity 
      WHERE state = 'active'
    `
    
    return {
      status: 'connected',
      responseTime,
      activeConnections: Number((connections as any)[0]?.active_connections || 0)
    }
  } catch (error) {
    return {
      status: 'disconnected',
      responseTime: -1,
      activeConnections: 0
    }
  }
}

function getMemoryUsage(): SystemMetrics['memory'] {
  const memUsage = process.memoryUsage()
  const total = memUsage.heapTotal + memUsage.external + memUsage.arrayBuffers
  const used = memUsage.heapUsed
  const free = total - used

  return {
    used: Math.round(used / 1024 / 1024), // MB
    total: Math.round(total / 1024 / 1024), // MB
    free: Math.round(free / 1024 / 1024) // MB
  }
}

export async function GET(request: NextRequest) {
  try {
    // Verificar autenticação e permissão
    const user = await requireAuth()
    
    if (!await hasPermission(user, 'system.metrics')) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      )
    }

    const [database, memory] = await Promise.all([
      checkDatabaseHealth(),
      Promise.resolve(getMemoryUsage())
    ])

    const metrics: SystemMetrics = {
      database,
      memory,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '0.1.0',
      environment: process.env.NODE_ENV || 'development',
    }

    return NextResponse.json(metrics)
  } catch (error) {
    console.error('Error fetching metrics:', error)
    
    return NextResponse.json(
      { 
        error: 'Failed to fetch system metrics',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    )
  }
}