import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { checkUserPermission } from '@/lib/permissions'
import { logAuditAction } from '@/lib/audit'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { createObjectCsvWriter } from 'csv-writer'
import { writeFile } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    // Verificar permissão de exportação
    const hasPermission = await checkUserPermission(session.user.id, 'reports.export')
    if (!hasPermission) {
      return NextResponse.json({ error: 'Acesso negado' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const format = searchParams.get('format') || 'csv'
    const includeInactive = searchParams.get('includeInactive') === 'true'

    // Buscar usuários
    const users = await prisma.user.findMany({
      where: includeInactive ? {} : { isActive: true },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: {
                    permission: true
                  }
                }
              }
            }
          }
        },
        sessions: {
          where: {
            expires: {
              gt: new Date()
            }
          },
          take: 1,
          orderBy: {
            expires: 'desc'
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    // Preparar dados para exportação
    const exportData = users.map(user => {
      // Extrair permissões através da estrutura de relacionamentos
      const permissions = user.userRoles.flatMap(userRole => 
        userRole.role.rolePermissions.map(rp => rp.permission.name)
      )
      
      return {
        id: user.id,
        nome: user.name || '',
        email: user.email || '',
        ativo: user.isActive ? 'Sim' : 'Não',
        permissoes: permissions.join(', '),
        ultimoLogin: user.sessions[0]?.expires ? new Date(user.sessions[0].expires).toLocaleDateString('pt-BR') : 'Nunca',
        dataCriacao: new Date(user.createdAt).toLocaleDateString('pt-BR'),
        dataAtualizacao: new Date(user.updatedAt).toLocaleDateString('pt-BR')
      }
    })

    if (format === 'pdf') {
      // Gerar PDF
      const pdf = new jsPDF()
      
      // Título
      pdf.setFontSize(16)
      pdf.text('Relatório de Usuários', 14, 22)
      
      // Data de geração
      pdf.setFontSize(10)
      pdf.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, 14, 30)
      pdf.text(`Total de usuários: ${users.length}`, 14, 36)
      
      // Tabela
      autoTable(pdf, {
        startY: 45,
        head: [[
          'ID',
          'Nome',
          'Email',
          'Ativo',
          'Permissões',
          'Último Login',
          'Data Criação'
        ]],
        body: exportData.map(user => [
          user.id,
          user.nome,
          user.email,
          user.ativo,
          user.permissoes,
          user.ultimoLogin,
          user.dataCriacao
        ]),
        styles: {
          fontSize: 8,
          cellPadding: 2
        },
        headStyles: {
          fillColor: [66, 139, 202],
          textColor: 255
        },
        alternateRowStyles: {
          fillColor: [245, 245, 245]
        },
        margin: { top: 45 }
      })
      
      const pdfBuffer = Buffer.from(pdf.output('arraybuffer'))
      
      // Log da auditoria
      await logAuditAction({
        userId: session.user.id,
        action: 'EXPORT_USERS_PDF',
        resource: 'users',
        newValues: {
          totalUsers: users.length,
          includeInactive,
          timestamp: new Date().toISOString()
        }
      })
      
      return new NextResponse(pdfBuffer, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="usuarios_${new Date().toISOString().split('T')[0]}.pdf"`
        }
      })
    } else {
      // Gerar CSV
      const tmpFilePath = join(tmpdir(), `usuarios_${Date.now()}.csv`)
      
      const csvWriter = createObjectCsvWriter({
        path: tmpFilePath,
        header: [
          { id: 'id', title: 'ID' },
          { id: 'nome', title: 'Nome' },
          { id: 'email', title: 'Email' },
          { id: 'ativo', title: 'Ativo' },
          { id: 'permissoes', title: 'Permissões' },
          { id: 'ultimoLogin', title: 'Último Login' },
          { id: 'dataCriacao', title: 'Data Criação' },
          { id: 'dataAtualizacao', title: 'Data Atualização' }
        ],
        encoding: 'utf8'
      })
      
      await csvWriter.writeRecords(exportData)
      
      // Ler o arquivo CSV
      const fs = require('fs')
      const csvContent = fs.readFileSync(tmpFilePath, 'utf8')
      
      // Remover arquivo temporário
      fs.unlinkSync(tmpFilePath)
      
      // Adicionar BOM UTF-8 para garantir exibição correta de acentos
      const bomUtf8 = '\uFEFF'
      const csvWithBom = bomUtf8 + csvContent
      
      // Log da auditoria
      await logAuditAction({
        userId: session.user.id,
        action: 'EXPORT_USERS_CSV',
        resource: 'users',
        newValues: {
          totalUsers: users.length,
          includeInactive,
          timestamp: new Date().toISOString()
        }
      })
      
      return new NextResponse(csvWithBom, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="usuarios_${new Date().toISOString().split('T')[0]}.csv"`
        }
      })
    }
  } catch (error) {
    console.error('Erro na exportação de usuários:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}