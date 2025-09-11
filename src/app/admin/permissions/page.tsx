"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { Shield, Plus, Edit, Trash2, MoreHorizontal } from "lucide-react"
import { useDeleteConfirmation } from "@/components/ui/delete-confirmation-modal"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { UniversalComponents } from "@/lib/components/universal"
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

function PermissionsPageContent() {
  const router = useRouter()
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  })
  const [currentFilters, setCurrentFilters] = useState<Record<string, any>>({})
  const [currentSort, setCurrentSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null)
  
  const { openModal, Modal } = useDeleteConfirmation()

  useEffect(() => {
    fetchPermissions()
  }, [pagination.page, pagination.limit, currentFilters, currentSort])

  const fetchPermissions = async () => {
    try {
      setLoading(true)
      
      // Construir parâmetros da URL
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString()
      })
      
      // Adicionar filtros
      Object.entries(currentFilters).forEach(([key, value]) => {
        if (value && value !== 'all') {
          params.append(key, value)
        }
      })
      
      // Adicionar ordenação
      if (currentSort) {
        params.append('sortBy', currentSort.key)
        params.append('sortOrder', currentSort.direction)
      }
      
      const response = await fetch(`/api/admin/permissions?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        
        if (data.permissions && Array.isArray(data.permissions)) {
          setPermissions(data.permissions)
          setPagination({
            page: data.page || 1,
            limit: data.limit || 10,
            total: data.total || 0,
            totalPages: data.totalPages || 0
          })
        } else {
          console.error('Dados de permissões não são um array:', data)
          toast.error('Formato de dados inválido')
        }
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

  const handleEditPermission = (permission: Permission) => {
    router.push(`/admin/permissions/${permission.id}/edit`)
  }

  const deletePermission = async (permissionId: string) => {
    try {
      setDeletingId(permissionId)
      const response = await fetch(`/api/admin/permissions/${permissionId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        toast.success('Permissão excluída com sucesso')
        // Recarregar dados mantendo a página atual
        fetchPermissions()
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

  const handlePageChange = (page: number) => {
    setPagination(prev => ({ ...prev, page }))
  }

  const handleSort = (key: string, direction: 'asc' | 'desc') => {
    setCurrentSort({ key, direction })
    setPagination(prev => ({ ...prev, page: 1 })) // Voltar para primeira página ao ordenar
  }

  const handleFilter = (filters: Record<string, any>) => {
    setCurrentFilters(filters)
    setPagination(prev => ({ ...prev, page: 1 })) // Voltar para primeira página ao filtrar
  }

  const handleDeletePermission = (permission: Permission) => {
    openModal({
      title: 'Excluir Permissão',
      description: `Tem certeza que deseja excluir a permissão "${permission.name}"? Esta ação não pode ser desfeita.`,
      onConfirm: () => deletePermission(permission.id)
    })
  }

  const exportPermissions = async (format: 'csv' | 'excel' | 'pdf') => {
    setExporting(true)
    try {
      const response = await fetch(`/api/admin/permissions/export?format=${format}`)
      
      if (!response.ok) {
        throw new Error('Erro ao exportar permissões')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.style.display = 'none'
      a.href = url
      
      const today = new Date().toISOString().split('T')[0]
      a.download = `permissoes_${today}.${format}`
      
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      
      toast.success(`Permissões exportadas em ${format.toUpperCase()} com sucesso!`)
    } catch (error) {
      console.error('Erro ao exportar permissões:', error)
      toast.error('Erro ao exportar permissões')
    } finally {
      setExporting(false)
    }
  }

  // Definir colunas para o DataTable
  const columns = [
    {
      key: 'name',
      label: 'Nome',
      sortable: true
    },
    {
      key: 'description',
      label: 'Descrição',
      sortable: true
    },
    {
      key: 'resource',
      label: 'Recurso',
      sortable: true,
      render: (value: string) => (
        <Badge variant="outline">{value}</Badge>
      )
    },
    {
      key: 'action',
      label: 'Ação',
      sortable: true,
      render: (value: string) => (
        <Badge variant="secondary">{value}</Badge>
      )
    },
    {
      key: '_count.rolePermissions',
      label: 'Usos',
      sortable: true,
      render: (value: number) => (
        <Badge variant="outline">
          {value} roles
        </Badge>
      )
    },
    {
      key: 'actions',
      label: 'Ações',
      align: 'right' as const,
      render: (value: any, row: Permission) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => handleEditPermission(row)}>
              <Edit className="h-4 w-4 mr-2" />
              Editar
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => handleDeletePermission(row)}
              className="text-red-600"
              disabled={deletingId === row.id}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    }
  ]

  // Filtros para a DataTable
  const filters = {
    resource: {
      type: 'select' as const,
      placeholder: 'Filtrar por recurso',
      options: Array.from(new Set(permissions.map(p => p.resource))).map(resource => ({
        label: resource,
        value: resource
      }))
    },
    action: {
      type: 'select' as const,
      placeholder: 'Filtrar por ação',
      options: Array.from(new Set(permissions.map(p => p.action))).map(action => ({
        label: action,
        value: action
      }))
    }
  }

  return (
    <div className="container mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Shield className="h-8 w-8" />
            Permissões
          </h1>
          <p className="text-gray-600 mt-1">Gerencie as permissões do sistema</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => router.push('/admin/permissions/new')}>
            <Plus className="h-4 w-4 mr-2" />
            Nova Permissão
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Permissões ({permissions.length})</CardTitle>
          <CardDescription>
            Lista de todas as permissões cadastradas no sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UniversalComponents.DataTable
            data={permissions}
            columns={columns}
            pagination={pagination}
            onPageChange={handlePageChange}
            onSort={handleSort}
            onFilter={handleFilter}
            loading={loading}
            searchable={true}
            exportable={true}
            filters={filters}
            onExport={exportPermissions}
          />
        </CardContent>
      </Card>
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