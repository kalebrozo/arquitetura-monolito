import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { SecurityMonitorUtils } from '@/lib/security-monitor'
import type { SecurityEvent } from '@/lib/security-monitor'

/**
 * GET /api/security/events
 * Retorna os eventos de segurança
 */
export async function GET() {
  try {
    // const session = await auth()
    
    // if (!session?.user?.permissions?.includes('admin.access')) {
    //   return NextResponse.json(
    //     { error: 'Acesso negado' },
    //     { status: 403 }
    //   )
    // }

    const metrics = SecurityMonitorUtils.getMetrics()
    
    return NextResponse.json({
      success: true,
      data: {
        totalEvents: metrics.totalEvents,
        criticalEvents: metrics.criticalEvents,
        lastUpdate: new Date().toISOString()
      }
    })
  } catch (error) {
    console.error('Erro ao obter eventos de segurança:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/security/events
 * Reporta um evento de segurança
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    
    // Permitir eventos de usuários autenticados ou eventos de login
    const body = await request.json()
    const { type, severity, message, metadata } = body
    
    // Validar dados obrigatórios
    if (!type || !severity || !message) {
      return NextResponse.json(
        { error: 'Campos obrigatórios: type, severity, message' },
        { status: 400 }
      )
    }
    
    // Validar severity
    if (!['low', 'medium', 'high', 'critical'].includes(severity)) {
      return NextResponse.json(
        { error: 'Severity deve ser: low, medium, high ou critical' },
        { status: 400 }
      )
    }
    
    // Obter informações da requisição
    const forwarded = request.headers.get('x-forwarded-for')
    const ip = forwarded ? forwarded.split(',')[0] : request.ip || 'unknown'
    const userAgent = request.headers.get('user-agent') || 'unknown'
    
    // Criar evento de segurança
    const event: Omit<SecurityEvent, 'timestamp'> = {
      type,
      severity,
      message,
      userId: session?.user?.id,
      ipAddress: ip,
      userAgent,
      metadata: {
        ...metadata,
        sessionId: session?.user?.id,
        userEmail: session?.user?.email
      }
    }
    
    // Reportar evento
    SecurityMonitorUtils.reportEvent(event)
    
    return NextResponse.json({
      success: true,
      message: 'Evento reportado com sucesso'
    })
  } catch (error) {
    console.error('Erro ao reportar evento de segurança:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}