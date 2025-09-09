"use client"

import { useState, useEffect } from "react"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { Shield, Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Plus, Edit, Trash2, MoreHorizontal, Download, FileText, FileSpreadsheet } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useDeleteConfirmation } from "@/components/ui/delete-confirmation-modal"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import Link from "next/link"

interface Permission {
  id: string
  name: string
  description: string
  resource: string
  action: string
  _count: {
    rolePermissions: number
  }
}

interface Pagination {
  page: number
  limit: number
  total: number
  pages: number
}

function PermissionsPageContent() {
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10, // Alterar para 10 itens por página para forçar paginação
    total: 0,
    pages: 1
  })
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedResource, setSelectedResource] = useState("all")
  const [selectedAction, setSelectedAction] = useState("all")
  const [resources, setResources] = useState<string[]>([])
  const [actions, setActions] = useState<string[]>([])
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [exportingFormat, setExportingFormat] = useState<string | null>(null)
  
  const { openModal, Modal } = useDeleteConfirmation()

  useEffect(() => {
    fetchPermissions()
  }, [])

  const fetchPermissions = async (page = 1, search = "", resource = "all", action = "all") => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      params.append('page', page.toString())
      params.append('limit', pagination.limit.toString())
      if (search) params.append('search', search)
      
      // Ajustar filtros para usar a estrutura da API
      // A API filtra por 'name' usando startsWith, então precisamos construir o padrão correto
      let category = ""
      if (resource !== "all" && action !== "all") {
        // Filtro específico: recurso.ação
        category = `${resource}.${action}`
      } else if (resource !== "all") {
        // Filtro apenas por recurso
        category = resource
      } else if (action !== "all") {
        // Para filtrar apenas por ação, precisamos buscar todas as permissões
        // e filtrar no frontend, pois a API não suporta filtro isolado por ação
        category = ""
      }
      
      if (category) params.append('category', category)
      
      const response = await fetch(`/api/admin/permissions?${params}`)
      if (response.ok) {
        const data = await response.json()
        let filteredPermissions = data.permissions || []
        
        // Se estamos filtrando apenas por ação, fazer filtro no frontend
        if (action !== "all" && resource === "all") {
          filteredPermissions = filteredPermissions.filter((p: Permission) => 
            p.name.split('.')[1] === action
          )
        }
        
        setPermissions(filteredPermissions)
        setPagination(data.pagination || { page: 1, limit: 10, total: 0, pages: 1 })
        
        // Usar recursos e ações retornados pela API (de todas as permissões do banco)
        setResources(data.resources || [])
        setActions(data.actions || [])
      } else {
        toast.error('Erro ao carregar permissões')
      }
    } catch (error) {
      console.error('Erro:', error)
      toast.error('Erro ao carregar permissões')
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = () => {
    fetchPermissions(1, searchTerm, selectedResource, selectedAction)
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch()
    }
  }

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= pagination.pages) {
      fetchPermissions(newPage, searchTerm, selectedResource, selectedAction)
    }
  }

  const handleResourceChange = (resource: string) => {
    setSelectedResource(resource)
    fetchPermissions(1, searchTerm, resource, selectedAction)
  }

  const handleActionChange = (action: string) => {
    setSelectedAction(action)
    fetchPermissions(1, searchTerm, selectedResource, action)
  }

  const handleDeletePermission = async (permission: Permission) => {
    const consequences = [
      `A permissão "${permission.name}" será removida permanentemente`,
      `${permission._count.rolePermissions} perfil(is) de usuário perderão esta permissão`,
      'Esta ação não pode ser desfeita'
    ]

    openModal(
      {
        title: 'Excluir Permissão',
        description: 'Você está prestes a excluir uma permissão do sistema. Esta é uma ação irreversível que pode afetar o acesso de usuários.',
        itemName: permission.name,
        consequences,
        isLoading: deletingId === permission.id
      },
      async () => {
        try {
          setDeletingId(permission.id)
          const response = await fetch(`/api/admin/permissions/${permission.id}`, {
            method: 'DELETE'
          })

          if (response.ok) {
            toast.success('Permissão excluída com sucesso')
            // Recarregar a lista de permissões
            fetchPermissions(pagination.page, searchTerm, selectedResource, selectedAction)
          } else {
            const error = await response.json()
            toast.error(error.message || 'Erro ao excluir permissão')
          }
        } catch (error) {
          console.error('Erro ao excluir permissão:', error)
          toast.error('Erro ao excluir permissão')
        } finally {
          setDeletingId(null)
        }
      }
    )
  }

  // Função de exportação
  const handleExport = async (format: 'pdf' | 'csv') => {
    setExportingFormat(format)
    try {
      const response = await fetch(`/api/admin/permissions/export?format=${format}`)
      
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `permissions_${new Date().toISOString().split('T')[0]}.${format}`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
        toast.success(`Relatório ${format.toUpperCase()} exportado com sucesso!`)
      } else {
        toast.error('Erro ao exportar relatório')
      }
    } catch (error) {
      toast.error('Erro ao exportar relatório')
    } finally {
      setExportingFormat(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-10">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Permissões</h1>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="flex items-center gap-2" disabled={exportingFormat !== null}>
                <Download className="h-4 w-4" />
                {exportingFormat ? `Exportando ${exportingFormat.toUpperCase()}...` : 'Exportar'}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => handleExport('pdf')} disabled={exportingFormat !== null}>
                <FileText className="h-4 w-4 mr-2" />
                Exportar PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport('csv')} disabled={exportingFormat !== null}>
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Exportar CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Link href="/admin/permissions/new">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Nova Permissão
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lista de Permissões</CardTitle>
          <CardDescription>
            Gerencie as permissões do sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filtros */}
          <div className="mb-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              {/* Busca por Nome/Descrição */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Buscar por nome ou descrição..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyPress={handleKeyPress}
                    className="pl-10"
                  />
                </div>
              </div>
              
              {/* Filtro por Recurso */}
              <div className="w-full sm:w-48">
                <Select value={selectedResource} onValueChange={handleResourceChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filtrar por recurso" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os recursos</SelectItem>
                    {resources.map((resource) => (
                      <SelectItem key={resource} value={resource}>
                        {resource}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Filtro por Ação */}
              <div className="w-full sm:w-48">
                <Select value={selectedAction} onValueChange={handleActionChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filtrar por ação" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as ações</SelectItem>
                    {actions.map((action) => (
                      <SelectItem key={action} value={action}>
                        {action}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Botões de Ação */}
              <div className="flex gap-2">
                <Button onClick={handleSearch} size="sm">
                  <Search className="h-4 w-4 mr-2" />
                  Buscar
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    setSearchTerm("")
                    setSelectedResource("all")
                    setSelectedAction("all")
                    fetchPermissions(1, "", "all", "all")
                  }}
                >
                  Limpar
                </Button>
              </div>
            </div>
          </div>

          {permissions.length === 0 ? (
            <div className="text-center py-8">
              <Shield className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">Nenhuma permissão encontrada</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Recurso</TableHead>
                    <TableHead>Ação</TableHead>
                    <TableHead>Usos</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {permissions.map((permission) => (
                    <TableRow key={permission.id}>
                      <TableCell className="font-medium">{permission.name}</TableCell>
                      <TableCell>{permission.description}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{permission.resource}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{permission.action}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {permission._count.rolePermissions} roles
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/permissions/${permission.id}/edit`}>
                                <Edit className="h-4 w-4 mr-2" />
                                Editar
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleDeletePermission(permission)}
                              className="text-red-600"
                              disabled={deletingId === permission.id}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              {deletingId === permission.id ? 'Excluindo...' : 'Excluir'}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Paginação */}
              {pagination.pages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-gray-600">
                    Página {pagination.page} de {pagination.pages}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(1)}
                      disabled={pagination.page === 1}
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(pagination.page - 1)}
                      disabled={pagination.page === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-sm px-2 font-medium">
                      {pagination.page}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(pagination.page + 1)}
                      disabled={pagination.page === pagination.pages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(pagination.pages)}
                      disabled={pagination.page === pagination.pages}
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
      
      {/* Modal de Confirmação de Exclusão */}
      {Modal}
    </div>
  )
}

export default function PermissionsPage() {
  return (
    <AuthGuard requiredPermissions={['permissions.read']}>
      <PermissionsPageContent />
    </AuthGuard>
  )
}