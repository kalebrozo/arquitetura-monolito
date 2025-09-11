"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { toast } from "sonner"
import { 
  FileText, 
  Eye,
  Calendar,
  User,
  Activity,
  AlertCircle,
  CheckCircle,
  XCircle,
  Info
} from "lucide-react"
import { UniversalComponents } from "@/lib/components/universal"

interface AuditLog {
  id: string
  userId: string
  action: string
  resource: string
  resourceId: string | null
  details: any
  ipAddress: string | null
  userAgent: string | null
  timestamp: string
  user: {
    name: string | null
    email: string
  }
}



export default function AuditLogsPage() {
  const { data: session } = useSession()
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null)
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false)

  // Carregar logs
  useEffect(() => {
    fetchLogs()
  }, [])

  const fetchLogs = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/admin/audit')
      if (response.ok) {
        const data = await response.json()
        setLogs(data.logs || [])
          pages: data.pagination?.pages || 0
        }))
      } else {
        toast.error('Erro ao carregar logs de auditoria')
      }
    } catch (error) {
      toast.error('Erro ao carregar logs de auditoria')
    } finally {
      setLoading(false)
    }
  }

  const openDetailsDialog = (log: AuditLog) => {
    setSelectedLog(log)
    setIsDetailsDialogOpen(true)
  }

  // Configuração das colunas da DataTable
  const columns = [
    {
      key: 'user.name',
      label: 'Usuário',
      render: (log: AuditLog) => (
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-gray-500" />
          <div>
            <div className="font-medium">{log.user.name || 'N/A'}</div>
            <div className="text-sm text-gray-500">{log.user.email}</div>
          </div>
        </div>
      )
    },
    {
      key: 'action',
      label: 'Ação',
      render: (log: AuditLog) => (
        <Badge variant={getActionBadgeVariant(log.action)} className="flex items-center gap-1 w-fit">
          {getActionIcon(log.action)}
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
      key: 'timestamp',
      label: 'Data/Hora',
      render: (log: AuditLog) => (
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-gray-500" />
          <span className="text-sm">{formatDate(log.timestamp)}</span>
        </div>
      )
    },
    {
      key: 'ipAddress',
      label: 'IP',
      render: (log: AuditLog) => (
        <span className="text-sm font-mono">{log.ipAddress || 'N/A'}</span>
      )
    },
    {
      key: 'actions',
      label: 'Ações',
      render: (log: AuditLog) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => openDetailsDialog(log)}
          className="flex items-center gap-1"
        >
          <Eye className="h-4 w-4" />
          Detalhes
        </Button>
      )
    }
  ]

  const getActionBadgeVariant = (action: string) => {
    switch (action) {
      case 'CREATE':
        return 'default'
      case 'UPDATE':
        return 'secondary'
      case 'DELETE':
        return 'destructive'
      case 'LOGIN':
        return 'outline'
      default:
        return 'outline'
    }
  }

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'CREATE':
        return <CheckCircle className="h-4 w-4" />
      case 'UPDATE':
        return <Info className="h-4 w-4" />
      case 'DELETE':
        return <XCircle className="h-4 w-4" />
      case 'LOGIN':
        return <User className="h-4 w-4" />
      default:
        return <Activity className="h-4 w-4" />
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('pt-BR')
  }

  const formatDetails = (details: any) => {
    if (!details) return 'N/A'
    return JSON.stringify(details, null, 2)
  }

  if (loading && logs.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  return (
    <AuthGuard requiredPermissions={["audit.read"]}>
      <div className="container mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <FileText className="h-8 w-8" />
              Logs de Auditoria
            </h1>
            <p className="text-gray-600 mt-2">
              Visualize todas as atividades e alterações do sistema
            </p>
          </div>
        </div>

        <UniversalComponents.DataTable
          data={logs}
          columns={columns}
          searchPlaceholder="Buscar logs de auditoria..."
          emptyMessage="Nenhum log de auditoria encontrado"
          emptyIcon={<FileText className="h-12 w-12 text-gray-400" />}
          title="Logs de Auditoria"
          description="Visualize todas as atividades e alterações do sistema"
          enableExport={true}
          exportFileName="logs-auditoria"
        />

        {/* Dialog de Detalhes */}
        <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Detalhes do Log de Auditoria</DialogTitle>
              <DialogDescription>
                Informações completas sobre a atividade
              </DialogDescription>
            </DialogHeader>
            {selectedLog && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium text-gray-500">Data/Hora</Label>
                    <p className="text-sm">{formatDate(selectedLog.timestamp)}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-500">Usuário</Label>
                    <p className="text-sm">{selectedLog.user.name || selectedLog.user.email}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-500">Ação</Label>
                    <Badge variant={getActionBadgeVariant(selectedLog.action)} className="flex items-center gap-1 w-fit">
                      {getActionIcon(selectedLog.action)}
                      {selectedLog.action}
                    </Badge>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-500">Recurso</Label>
                    <p className="text-sm">{selectedLog.resource}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-500">ID do Recurso</Label>
                    <p className="text-sm font-mono">{selectedLog.resourceId || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-500">Endereço IP</Label>
                    <p className="text-sm font-mono">{selectedLog.ipAddress || 'N/A'}</p>
                  </div>
                </div>
                
                <div>
                  <Label className="text-sm font-medium text-gray-500">User Agent</Label>
                  <p className="text-sm break-all">{selectedLog.userAgent || 'N/A'}</p>
                </div>
                
                <div>
                  <Label className="text-sm font-medium text-gray-500">Detalhes</Label>
                  <pre className="text-xs bg-gray-50 p-3 rounded-md overflow-auto max-h-60">
                    {formatDetails(selectedLog.details)}
                  </pre>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AuthGuard>
  )
}