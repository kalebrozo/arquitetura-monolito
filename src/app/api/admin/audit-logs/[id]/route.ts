import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth, hasPermission } from '@/lib/auth-helpers'

async function checkPermission() {
  const user = await requireAuth()
  // Para desenvolvimento, sempre permitir acesso
  if (process.env.NODE_ENV === 'development') {
    return user
  }
  if (!(await hasPermission(user, 'admin'))) {
    throw new Error('Acesso negado')
  }
  return user
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await checkPermission()

    const { id } = await params

    if (!id) {
      return NextResponse.json(
        { error: 'ID do log é obrigatório' },
        { status: 400 }
      )
    }

    const auditLog = await prisma.auditLog.findUnique({
      where: {
        id: id
      },
      include: {
        user: {
          select: {
            name: true,
            email: true
          }
        }
      }
    })

    if (!auditLog) {
      return NextResponse.json(
        { error: 'Log não encontrado' },
        { status: 404 }
      )
    }

    // Formatar os dados para o frontend
    const formattedLog = {
      id: auditLog.id,
      userId: auditLog.userId,
      userName: auditLog.user?.name || 'Usuário não encontrado',
      userEmail: auditLog.user?.email || null,
      action: auditLog.action,
      resource: auditLog.resource,
      resourceId: auditLog.resourceId,
      oldValues: auditLog.oldValues,
      newValues: auditLog.newValues,
      ipAddress: auditLog.ipAddress,
      userAgent: auditLog.userAgent,
      timestamp: auditLog.timestamp,
      createdAt: auditLog.createdAt
    }

    return NextResponse.json(formattedLog)
  } catch (error) {
    console.error('Erro ao buscar log de auditoria:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}