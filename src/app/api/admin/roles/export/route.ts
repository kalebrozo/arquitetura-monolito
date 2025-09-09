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
    // Verificar autenticação
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      )
    }

    // Verificar permissão
    const hasPermission = await checkUserPermission(session.user.id, 'reports.export')
    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Sem permissão para exportar relatórios' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const format = searchParams.get('format') || 'csv'
    const includeInactive = searchParams.get('includeInactive') === 'true'

    // Buscar roles com suas permissões
    const roles = await prisma.role.findMany({
      where: includeInactive ? {} : { isActive: true },
      include: {
        rolePermissions: {
          include: {
            permission: true
          }
        },
        userRoles: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    })

    // Preparar dados para exportação
    const exportData = roles.map(role => ({
      id: role.id,
      nome: role.name,
      descricao: role.description || 'N/A',
      ativo: role.isActive ? 'Sim' : 'Não',
      permissoes: role.rolePermissions.map(rp => rp.permission.name).join(', ') || 'Nenhuma',
      totalUsuarios: role.userRoles.length,
      usuarios: role.userRoles.map(ur => ur.user.name || ur.user.email).join(', ') || 'Nenhum',
      dataCriacao: role.createdAt.toLocaleDateString('pt-BR'),
      dataAtualizacao: role.updatedAt.toLocaleDateString('pt-BR')
    }))

    if (format === 'pdf') {
      // Gerar PDF
      const pdf = new jsPDF()
      
      // Título
      pdf.setFontSize(16)
      pdf.text('Relatório de Roles', 14, 22)
      
      // Data de geração
      pdf.setFontSize(10)
      pdf.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, 14, 30)
      pdf.text(`Total de roles: ${roles.length}`, 14, 36)
      
      // Tabela
      autoTable(pdf, {
        startY: 45,
        head: [[
          'ID',
          'Nome',
          'Descrição',
          'Ativo',
          'Permissões',
          'Total Usuários',
          'Data Criação'
        ]],
        body: exportData.map(role => [
          role.id,
          role.nome,
          role.descricao,
          role.ativo,
          role.permissoes.length > 50 ? role.permissoes.substring(0, 50) + '...' : role.permissoes,
          role.totalUsuarios,
          role.dataCriacao
        ]),
        styles: {
          fontSize: 8,
          cellPadding: 2
        },
        headStyles: {
          fillColor: [41, 128, 185],
          textColor: 255
        },
        columnStyles: {
          0: { cellWidth: 20 },
          1: { cellWidth: 25 },
          2: { cellWidth: 30 },
          3: { cellWidth: 15 },
          4: { cellWidth: 40 },
          5: { cellWidth: 20 },
          6: { cellWidth: 25 }
        }
      })
      
      const pdfBuffer = Buffer.from(pdf.output('arraybuffer'))
      
      // Log da auditoria
      await logAuditAction({
        userId: session.user.id,
        action: 'EXPORT_ROLES_PDF',
        resource: 'roles',
        newValues: {
          totalRoles: roles.length,
          includeInactive,
          timestamp: new Date().toISOString()
        }
      })
      
      return new NextResponse(pdfBuffer, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="roles_${new Date().toISOString().split('T')[0]}.pdf"`
        }
      })
    } else {
      // Gerar CSV
      const tmpFilePath = join(tmpdir(), `roles_${Date.now()}.csv`)
      
      const csvWriter = createObjectCsvWriter({
        path: tmpFilePath,
        header: [
          { id: 'id', title: 'ID' },
          { id: 'nome', title: 'Nome' },
          { id: 'descricao', title: 'Descrição' },
          { id: 'ativo', title: 'Ativo' },
          { id: 'permissoes', title: 'Permissões' },
          { id: 'totalUsuarios', title: 'Total Usuários' },
          { id: 'usuarios', title: 'Usuários' },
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
        action: 'EXPORT_ROLES_CSV',
        resource: 'roles',
        newValues: {
          totalRoles: roles.length,
          includeInactive,
          timestamp: new Date().toISOString()
        }
      })
      
      return new NextResponse(csvWithBom, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="roles_${new Date().toISOString().split('T')[0]}.csv"`
        }
      })
    }
  } catch (error) {
    console.error('Erro na exportação de roles:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}