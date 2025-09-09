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
    const resource = searchParams.get('resource') // Filtrar por recurso específico
    const action = searchParams.get('action') // Filtrar por ação específica

    // Buscar permissões com seus roles
    const whereClause: any = {}
    if (resource) {
      whereClause.resource = resource
    }
    if (action) {
      whereClause.action = action
    }

    const permissions = await prisma.permission.findMany({
      where: whereClause,
      include: {
        rolePermissions: {
          include: {
            role: {
              select: {
                id: true,
                name: true,
                isActive: true
              }
            }
          }
        }
      },
      orderBy: [
        { resource: 'asc' },
        { action: 'asc' }
      ]
    })

    // Preparar dados para exportação
    const exportData = permissions.map(permission => ({
      id: permission.id,
      nome: permission.name,
      descricao: permission.description || 'N/A',
      recurso: permission.resource,
      acao: permission.action,
      totalRoles: permission.rolePermissions.length,
      rolesAtivos: permission.rolePermissions.filter(rp => rp.role.isActive).length,
      roles: permission.rolePermissions.map(rp => rp.role.name).join(', ') || 'Nenhum',
      dataCriacao: permission.createdAt.toLocaleDateString('pt-BR'),
      dataAtualizacao: permission.updatedAt.toLocaleDateString('pt-BR')
    }))

    if (format === 'pdf') {
      // Gerar PDF
      const pdf = new jsPDF()
      
      // Título
      pdf.setFontSize(16)
      pdf.text('Relatório de Permissões', 14, 22)
      
      // Data de geração
      pdf.setFontSize(10)
      pdf.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, 14, 30)
      pdf.text(`Total de permissões: ${permissions.length}`, 14, 36)
      
      // Filtros aplicados
      let filterText = ''
      if (resource) filterText += `Recurso: ${resource} `
      if (action) filterText += `Ação: ${action}`
      if (filterText) {
        pdf.text(`Filtros: ${filterText}`, 14, 42)
      }
      
      // Tabela
      autoTable(pdf, {
        startY: filterText ? 50 : 45,
        head: [[
          'Nome',
          'Recurso',
          'Ação',
          'Total Roles',
          'Roles Ativos',
          'Data Criação'
        ]],
        body: exportData.map(permission => [
          permission.nome,
          permission.recurso,
          permission.acao,
          permission.totalRoles,
          permission.rolesAtivos,
          permission.dataCriacao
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
          0: { cellWidth: 35 },
          1: { cellWidth: 25 },
          2: { cellWidth: 25 },
          3: { cellWidth: 20 },
          4: { cellWidth: 20 },
          5: { cellWidth: 25 }
        }
      })
      
      const pdfBuffer = Buffer.from(pdf.output('arraybuffer'))
      
      // Log da auditoria
      await logAuditAction({
        userId: session.user.id,
        action: 'EXPORT_PERMISSIONS_PDF',
        resource: 'permissions',
        newValues: {
          totalPermissions: permissions.length,
          filters: { resource, action },
          timestamp: new Date().toISOString()
        }
      })
      
      return new NextResponse(pdfBuffer, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="permissoes_${new Date().toISOString().split('T')[0]}.pdf"`
        }
      })
    } else {
      // Gerar CSV
      const tmpFilePath = join(tmpdir(), `permissoes_${Date.now()}.csv`)
      
      const csvWriter = createObjectCsvWriter({
        path: tmpFilePath,
        header: [
          { id: 'id', title: 'ID' },
          { id: 'nome', title: 'Nome' },
          { id: 'descricao', title: 'Descrição' },
          { id: 'recurso', title: 'Recurso' },
          { id: 'acao', title: 'Ação' },
          { id: 'totalRoles', title: 'Total Roles' },
          { id: 'rolesAtivos', title: 'Roles Ativos' },
          { id: 'roles', title: 'Roles' },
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
        action: 'EXPORT_PERMISSIONS_CSV',
        resource: 'permissions',
        newValues: {
          totalPermissions: permissions.length,
          filters: { resource, action },
          timestamp: new Date().toISOString()
        }
      })
      
      return new NextResponse(csvWithBom, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="permissoes_${new Date().toISOString().split('T')[0]}.csv"`
        }
      })
    }
  } catch (error) {
    console.error('Erro na exportação de permissões:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}