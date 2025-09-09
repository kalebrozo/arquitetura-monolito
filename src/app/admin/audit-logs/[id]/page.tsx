"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { ArrowLeft, User, Calendar, Globe, Monitor, Database, FileText } from "lucide-react"

interface AuditLogDetail {
  id: string
  userId: string
  userName: string
  userEmail: string
  action: string
  resource: string
  resourceId: string
  oldValues: any
  newValues: any
  ipAddress: string
  userAgent: string
  timestamp: string
  createdAt: string
}

export default function AuditLogDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [log, setLog] = useState<AuditLogDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (params.id) {
      fetchLogDetail(params.id as string)
    }
  }, [params.id])

  const fetchLogDetail = async (id: string) => {
    try {
      const response = await fetch(`/api/admin/audit-logs/${id}`)
      if (response.ok) {
        const data = await response.json()
        setLog(data)
      } else {
        toast.error('Log não encontrado')
        router.back()
      }
    } catch (error) {
      toast.error('Erro ao carregar detalhes do log')
      router.back()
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

  const formatJsonValue = (value: any) => {
    if (value === null || value === undefined) {
      return 'N/A'
    }
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2)
    }
    return String(value)
  }

  if (loading) {
    return (
      <div className="container mx-auto py-10">
        <div className="text-center py-8">Carregando...</div>
      </div>
    )
  }

  if (!log) {
    return (
      <div className="container mx-auto py-10">
        <div className="text-center py-8">Log não encontrado</div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-10">
      <div className="flex items-center gap-4 mb-8">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.back()}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Detalhes do Log de Auditoria</h1>
          <p className="text-muted-foreground">ID: {log.id}</p>
        </div>
      </div>

      <div className="grid gap-6">
        {/* Informações Básicas */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Informações Básicas
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Ação</label>
                <div>
                  <Badge variant={getActionBadgeVariant(log.action)} className="text-sm">
                    {log.action}
                  </Badge>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Recurso</label>
                <p className="text-sm font-medium">{log.resource}</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">ID do Recurso</label>
                <p className="text-sm font-mono bg-muted px-2 py-1 rounded">{log.resourceId}</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Data/Hora</label>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm">
                    {(() => {
                      try {
                        const date = new Date(log.createdAt)
                        if (isNaN(date.getTime())) {
                          return 'Data inválida'
                        }
                        return format(date, 'dd/MM/yyyy HH:mm:ss', { locale: ptBR })
                      } catch (error) {
                        return 'Data inválida'
                      }
                    })()}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Informações do Usuário */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Usuário
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Nome</label>
                <p className="text-sm font-medium">{log.userName}</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Email</label>
                <p className="text-sm">{log.userEmail || 'N/A'}</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">ID do Usuário</label>
                <p className="text-sm font-mono bg-muted px-2 py-1 rounded">{log.userId}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Informações Técnicas */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="h-5 w-5" />
              Informações Técnicas
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  Endereço IP
                </label>
                <p className="text-sm font-mono bg-muted px-2 py-1 rounded">{log.ipAddress}</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">User Agent</label>
                <p className="text-sm bg-muted px-3 py-2 rounded break-all">{log.userAgent}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Alterações de Dados */}
        {(log.oldValues || log.newValues) && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                Alterações de Dados
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {log.oldValues && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Valores Anteriores</label>
                  <pre className="text-xs bg-muted p-4 rounded-lg overflow-auto max-h-64">
                    {formatJsonValue(log.oldValues)}
                  </pre>
                </div>
              )}
              
              {log.oldValues && log.newValues && (
                <Separator />
              )}
              
              {log.newValues && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Novos Valores</label>
                  <pre className="text-xs bg-muted p-4 rounded-lg overflow-auto max-h-64">
                    {formatJsonValue(log.newValues)}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}