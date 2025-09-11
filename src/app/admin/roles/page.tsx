"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { 
  Shield, 
  Plus, 
  Edit, 
  Trash2, 
  Users,
  MoreHorizontal
} from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useDeleteConfirmation } from "@/components/ui/delete-confirmation-modal"
import { UniversalComponents } from "@/lib/components/universal"

interface Permission {
  id: string
  name: string
  description: string
}

interface Role {
  id: string
  name: string
  description: string
  createdAt: string
  updatedAt: string
  permissions: Permission[]
  _count: {
    users: number
  }
}

// Interfaces removidas - agora usamos páginas separadas para criar/editar

export default function RolesPage() {
  const router = useRouter()
  const [roles, setRoles] = useState<Role[]>([])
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

  // Carregar roles
  useEffect(() => {
    fetchRoles()
  }, [pagination.page, pagination.limit, currentFilters, currentSort])

  const fetchRoles = async () => {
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
      
      const response = await fetch(`/api/admin/roles?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        
        if (data.roles && Array.isArray(data.roles)) {
          // Transformar a estrutura dos dados para corresponder à interface
          const transformedRoles = data.roles.map((role: any) => ({
            ...role,
            permissions: role.rolePermissions?.map((rp: any) => rp.permission) || [],
            _count: {
              users: role._count?.userRoles || 0
            }
          }))
          
          setRoles(transformedRoles)
          setPagination({
            page: data.page || 1,
            limit: data.limit || 10,
            total: data.total || 0,
            totalPages: data.totalPages || 0
          })
        } else {
          console.error('Dados de roles não são um array:', data)
          toast.error('Formato de dados inválido')
        }
      } else {
        toast.error('Erro ao carregar roles')
      }
    } catch (error) {
      console.error('Erro:', error)
      toast.error('Erro ao carregar roles')
    } finally {
      setLoading(false)
    }
  }

  // Funções de navegação
  const handleCreateRole = () => {
    router.push('/admin/roles/new')
  }

  const handleEditRole = (role: Role) => {
    router.push(`/admin/roles/${role.id}/edit`)
  }

  const handleDeleteRole = async (role: Role) => {
    const consequences = [
      `A role "${role.name}" será removida permanentemente`,
      `${role._count.users} usuário(s) perderão esta role`,
      `${role.permissions.length} permissão(ões) serão desassociadas`,
      'Esta ação não pode ser desfeita',
      'Pode afetar o acesso de usuários ao sistema'
    ]

    openModal(
      {
        title: 'Excluir Role do Sistema',
        description: 'Você está prestes a excluir uma role do sistema. Esta ação terá impactos significativos no controle de acesso.',
        itemName: role.name,
        consequences,
        isLoading: deletingId === role.id
      },
      async () => {
        setDeletingId(role.id)
        try {
          const response = await fetch(`/api/admin/roles/${role.id}`, {
            method: 'DELETE',
          })

          if (response.ok) {
            toast.success('Role excluída com sucesso!')
            // Recarregar dados mantendo a página atual
            fetchRoles()
          } else {
            const error = await response.json()
            toast.error(error.message || 'Erro ao excluir role')
          }
        } catch (error) {
          toast.error('Erro ao excluir role')
        } finally {
          setDeletingId(null)
        }
      }
    )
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

  const exportRoles = async (format: 'csv' | 'excel' | 'pdf') => {
    setExporting(true)
    try {
      const response = await fetch(`/api/admin/roles/export?format=${format}`)
      
      if (!response.ok) {
        throw new Error('Erro ao exportar roles')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.style.display = 'none'
      a.href = url
      
      const today = new Date().toISOString().split('T')[0]
      a.download = `roles_${today}.${format}`
      
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      
      toast.success(`Roles exportadas em ${format.toUpperCase()} com sucesso!`)
    } catch (error) {
      console.error('Erro ao exportar roles:', error)
      toast.error('Erro ao exportar roles')
    } finally {
      setExporting(false)
    }
  }

  // Configuração das colunas para a DataTable
  const columns = [
    {
      key: 'name',
      label: 'Nome',
      sortable: true,
      render: (value: string, row: Role) => (
        <div className="font-medium">{value}</div>
      )
    },
    {
      key: 'description',
      label: 'Descrição',
      sortable: true
    },
    {
      key: 'permissions',
      label: 'Permissões',
      render: (value: Permission[], row: Role) => (
        <div className="flex flex-wrap gap-1">
          {value.slice(0, 3).map((permission) => (
            <Badge key={permission.id} variant="secondary" className="text-xs">
              {permission.name}
            </Badge>
          ))}
          {value.length > 3 && (
            <Badge variant="outline" className="text-xs">
              +{value.length - 3}
            </Badge>
          )}
        </div>
      )
    },
    {
      key: '_count.users',
      label: 'Usuários',
      sortable: true,
      render: (value: number) => (
        <div className="flex items-center gap-1">
          <Users className="h-4 w-4 text-gray-500" />
          <span>{value}</span>
        </div>
      )
    },
    {
      key: 'createdAt',
      label: 'Criado em',
      sortable: true,
      render: (value: string) => new Date(value).toLocaleDateString('pt-BR')
    },
    {
      key: 'actions',
      label: 'Ações',
      align: 'right' as const,
      render: (value: any, row: Role) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => handleEditRole(row)}>
              <Edit className="h-4 w-4 mr-2" />
              Editar
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => handleDeleteRole(row)}
              className="text-red-600"
              disabled={row.name === 'admin' || deletingId === row.id}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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

  // Filtros para a DataTable
  const filters = {
    permissions: {
      type: 'select' as const,
      placeholder: 'Filtrar por permissões',
      options: Array.from(new Set(roles.flatMap(r => r.permissions.map(p => p.name)))).map(permission => ({
        label: permission,
        value: permission
      }))
    }
  }

  return (
    <AuthGuard requiredPermissions={["roles.read"]}>
      <div className="container mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Shield className="h-8 w-8" />
              Roles
            </h1>
            <p className="text-gray-600 mt-1">Gerencie as roles do sistema</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleCreateRole}>
              <Plus className="h-4 w-4 mr-2" />
              Nova Role
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Roles ({roles.length})</CardTitle>
            <CardDescription>
              Lista de todas as roles cadastradas no sistema
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UniversalComponents.DataTable
              data={roles}
              columns={columns}
              loading={loading}
              searchable={true}
              exportable={true}
              filters={filters}
              onExport={exportRoles}
              pagination={pagination}
              onPageChange={handlePageChange}
              onSort={handleSort}
              onFilter={handleFilter}
            />
          </CardContent>
        </Card>
        {Modal}
      </div>
    </AuthGuard>
  )
}