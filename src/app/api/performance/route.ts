import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth-helpers'

export async function GET() {
  try {
    const user = await requireAuth()

    // Métricas básicas de performance
    const metrics = {
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      database: {
        users: await prisma.user.count(),
        roles: await prisma.role.count(),
        permissions: await prisma.permission.count(),
        auditLogs: await prisma.auditLog.count()
      }
    }

    return NextResponse.json(metrics)
  } catch (error) {
    console.error('Performance metrics error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}