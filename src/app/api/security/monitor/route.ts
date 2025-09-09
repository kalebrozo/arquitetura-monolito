import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { SecurityMonitorUtils } from '@/lib/security-monitor'
import type { SecurityEvent } from '@/lib/security-monitor'

/**
 * GET /api/security/monitor
 * Retorna as métricas de segurança atuais
 */
export async function GET() {
  try {
    // Temporariamente removendo autenticação para debug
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
        metrics,
        lastUpdate: new Date().toISOString()
      }
    })
  } catch (error) {
    console.error('Erro ao obter métricas de segurança:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor', details: error instanceof Error ? error.message : 'Erro desconhecido' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/security/monitor
 * Inicia ou para o monitoramento de segurança
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    
    if (!session?.user?.permissions?.includes('admin.access')) {
      return NextResponse.json(
        { error: 'Acesso negado' },
        { status: 403 }
      )
    }

    const { action } = await request.json()
    
    if (action === 'start') {
      await SecurityMonitorUtils.start()
      return NextResponse.json({
        success: true,
        message: 'Monitoramento iniciado'
      })
    } else if (action === 'stop') {
      SecurityMonitorUtils.stop()
      return NextResponse.json({
        success: true,
        message: 'Monitoramento parado'
      })
    } else {
      return NextResponse.json(
        { error: 'Ação inválida' },
        { status: 400 }
      )
    }
  } catch (error) {
    console.error('Erro ao controlar monitoramento:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}