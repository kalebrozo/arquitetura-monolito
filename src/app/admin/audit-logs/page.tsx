"use client"

import { useState, useEffect } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Eye, FileText, Calendar, User, Activity } from "lucide-react"
import { UniversalComponents } from "@/lib/components/universal"

interface AuditLog {
  id: string
  userId: string
  userName: string
  action: string
  resource: string
  resourceId: string
  changes: any
  ipAddress: string
  userAgent: string
  createdAt: string
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchLogs()
  }, [])

  const fetchLogs = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/admin/audit-logs')
      if (response.ok) {
        const data = await response.json()
        setLogs(data.logs || [])
      }
    } catch (error) {
      toast.error('Erro ao carregar logs de auditoria')
    } finally {
      setLoading(false)
    }
  }

  const getActionBadgeVariant = (action: string) => {
    switch (action) {
      case 'CREATE': return 'default' as const
      case 'UPDATE': return 'secondary' as const
      case 'DELETE': return 'destructive' as const
      default: return 'secondary' as const
    }
  }

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Data inválida'
    
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) {
        return 'Data inválida'
      }
      return format(date, 'dd/MM/yyyy HH:mm:ss', { locale: ptBR })
    } catch (error) {
      console.error('Erro ao formatar data:', error, 'dateString:', dateString)
      return 'Data inválida'
    }
  }

  // Configuração das colunas da DataTable
  const columns = [
    {
      key: 'userName',
      label: 'Usuário',
      render: (log: AuditLog) => (
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-gray-500" />
          <span className="font-medium">{log.userName}</span>
        </div>
      )
    },
    {
      key: 'action',
      label: 'Ação',
      render: (log: AuditLog) => (
        <Badge variant={getActionBadgeVariant(log.action)}>
          {log.action}
        </Badge>
      )
    },
    {
      key: 'resource',
      label: 'Recurso',
      render: (log: AuditLog) => (
        <div>
          <div className="font-medium">{log.resource}</div>
          {log.resourceId && (
            <div className="text-sm text-gray-500">ID: {log.resourceId}</div>
          )}
        </div>
      )
    },
    {
      key: 'createdAt',
      label: 'Data/Hora',
      render: (log: AuditLog) => (
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-gray-500" />
          <span className="text-sm">{formatDate(log.createdAt)}</span>
        </div>
      )
    },
    {
      key: 'ipAddress',
      label: 'IP',
      render: (log: AuditLog) => (
        <span className="text-sm font-mono">{log.ipAddress}</span>
      )
    },
    {
      key: 'actions',
      label: 'Ações',
      render: (log: AuditLog) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => console.log('Ver detalhes:', log)}
          className="flex items-center gap-1"
        >
          <Eye className="h-4 w-4" />
          Detalhes
        </Button>
      )
    }
  ]

  if (loading) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
        </div>
      )
    }

    return (
      <div className="container mx-auto">
        <UniversalComponents.DataTable
          data={logs}
          columns={columns}
          searchPlaceholder="Buscar logs de auditoria..."
          emptyMessage="Nenhum log de auditoria encontrado"
          emptyIcon={<FileText className="h-12 w-12 text-gray-400" />}
          title="Logs de Auditoria"
          description="Visualize todas as atividades do sistema"
          enableExport={true}
          exportFileName="logs-auditoria"
        />
      </div>
    )
}