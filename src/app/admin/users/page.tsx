"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { toast } from "sonner"
import { Users, Plus, Edit, Trash2, MoreHorizontal, Power, RefreshCw } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Switch } from "@/components/ui/switch"
import { useDeleteConfirmation } from "@/components/ui/delete-confirmation-modal"
import { UniversalComponents } from "@/lib/components/universal"

interface User {
  id: string
  name: string
  email: string
  isActive: boolean
  createdAt: string
  roles?: {
    id: string
    name: string
  }[]
  userRoles?: {
    role: {
      id: string
      name: string
    }
  }[]
}

function UsersPageContent() {
  const router = useRouter()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [togglingStatusId, setTogglingStatusId] = useState<string | null>(null)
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

  const handleEditUser = (user: User) => {
    router.push(`/admin/users/${user.id}/edit`)
  }

  const handleDeleteUser = (user: User) => {
    const userRoles = user.roles || user.userRoles?.map(ur => ({ name: ur.role.name })) || []
    
    openModal({
      title: "Excluir Usuário",
      description: "Esta ação removerá permanentemente o usuário do sistema. Todos os dados associados serão perdidos e não poderão ser recuperados.",
      userInfo: {
        name: user.name,
        email: user.email,
        roles: userRoles,
        createdAt: user.createdAt,
        isActive: user.isActive
      },
      consequences: [
        "O usuário será removido permanentemente do sistema",
        "Todos os dados e histórico do usuário serão perdidos",
        "O acesso do usuário será revogado imediatamente",
        "Esta ação não pode ser desfeita",
        ...(userRoles.some(role => role.name === 'admin') ? ["⚠️ ATENÇÃO: Este usuário possui privilégios de administrador"] : [])
      ],
      onConfirm: () => deleteUser(user.id)
    })
  }

  const handleToggleStatus = async (user: User) => {
    setTogglingStatusId(user.id)
    try {
      const response = await fetch(`/api/admin/users/${user.id}/toggle-status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          isActive: !user.isActive
        }),
      })

      if (response.ok) {
        const result = await response.json()
        // Atualizar o usuário na lista local imediatamente
        setUsers(prevUsers => 
          prevUsers.map(u => 
            u.id === user.id 
              ? { ...u, isActive: !user.isActive }
              : u
          )
        )
        toast.success(result.message || `Usuário ${!user.isActive ? 'ativado' : 'desativado'} com sucesso!`)
        
        // Recarregar a lista após um pequeno delay para garantir que o cache foi invalidado
        setTimeout(() => {
          fetchUsers()
        }, 500)
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao alterar status do usuário')
      }
    } catch (error) {
      console.error('Erro ao alterar status:', error)
      toast.error('Erro ao alterar status do usuário')
    } finally {
      setTogglingStatusId(null)
    }
  }

  const deleteUser = async (userId: string) => {
    setDeletingId(id)
    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        throw new Error('Erro ao excluir usuário')
      }

      toast.success('Usuário excluído com sucesso!')
      // Recarregar dados mantendo a página atual
      fetchUsers()
    } catch (error) {
      console.error('Erro ao excluir usuário:', error)
      toast.error('Erro ao excluir usuário')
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

  const exportUsers = async (format: 'csv' | 'excel' | 'pdf') => {
    setExporting(true)
    try {
      const includeInactive = true // Incluir usuários inativos na exportação
      const response = await fetch(`/api/admin/users/export?format=${format}&includeInactive=${includeInactive}`)
      
      if (!response.ok) {
        throw new Error('Erro ao exportar usuários')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.style.display = 'none'
      a.href = url
      
      const today = new Date().toISOString().split('T')[0]
      a.download = `usuarios_${today}.${format}`
      
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      
      toast.success(`Usuários exportados em ${format.toUpperCase()} com sucesso!`)
    } catch (error) {
      console.error('Erro ao exportar usuários:', error)
      toast.error('Erro ao exportar usuários')
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [pagination.page, pagination.limit, currentFilters, currentSort])

  // Auto-refresh a cada 30 segundos para manter dados atualizados
  useEffect(() => {
    const interval = setInterval(() => {
      // Só atualiza se não estiver carregando e não estiver fazendo outras operações
      if (!loading && !deletingId && !togglingStatusId && !exporting) {
        fetchUsers()
      }
    }, 30000) // 30 segundos

    return () => clearInterval(interval)
  }, [loading, deletingId, togglingStatusId, exporting])

  const fetchUsers = async () => {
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
      
      const response = await fetch(`/api/admin/users?${params.toString()}`, {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      })
      if (response.ok) {
        const data = await response.json()
        
        if (data.users && Array.isArray(data.users)) {
          // Normalizar estrutura de dados
          const normalizedUsers = data.users.map((user: any) => ({
            ...user,
            roles: user.roles || 
                  (user.userRoles?.map((ur: any) => ur.role || ur) || [])
          }))
          
          setUsers(normalizedUsers)
          setPagination({
            page: data.page || 1,
            limit: data.limit || 10,
            total: data.total || 0,
            totalPages: data.totalPages || 0
          })
        } else {
          console.error('Dados de usuários não são um array:', data)
          toast.error('Formato de dados inválido')
        }
      } else {
        toast.error('Erro ao carregar usuários')
      }
    } catch (error) {
      console.error('Erro:', error)
      toast.error('Erro ao carregar usuários')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  // Configuração das colunas da DataTable
  const columns = [
    {
      key: 'name',
      label: 'Nome',
      sortable: true,
      render: (value: string, row: User) => (
        <div className="flex items-center gap-3">
          <Avatar className="h-8 w-8">
            <AvatarImage src={`https://api.dicebear.com/7.x/initials/svg?seed=${value}`} />
            <AvatarFallback>{value.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <span className="font-medium">{value}</span>
        </div>
      )
    },
    {
      key: 'email',
      label: 'Email',
      sortable: true
    },
    {
      key: 'isActive',
      label: 'Status',
      render: (value: boolean, row: User) => (
        <div className="flex items-center gap-2">
          <Switch
            checked={value}
            onCheckedChange={() => handleToggleStatus(row)}
            disabled={togglingStatusId === row.id}
            className="data-[state=checked]:bg-green-600"
          />
          <Badge variant={value ? "default" : "secondary"}>
            {value ? "Ativo" : "Inativo"}
          </Badge>
          {togglingStatusId === row.id && (
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900"></div>
          )}
        </div>
      )
    },
    {
      key: 'roles',
      label: 'Funções',
      render: (value: any[], row: User) => (
        <div className="flex flex-wrap gap-1 max-w-xs">
          {value?.slice(0, 2).map((role) => (
            <Badge key={role.id} variant="outline" className="text-xs">
              {role.name}
            </Badge>
          ))}
          {value && value.length > 2 && (
            <Badge variant="secondary" className="text-xs">
              +{value.length - 2}
            </Badge>
          )}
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
      render: (value: any, row: User) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => handleEditUser(row)}>
              <Edit className="h-4 w-4 mr-2" />
              Editar
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => handleToggleStatus(row)}
              disabled={togglingStatusId === row.id}
            >
              <Power className="h-4 w-4 mr-2" />
              {row.isActive ? 'Desativar' : 'Ativar'}
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => handleDeleteUser(row)}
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
    isActive: {
      type: 'select' as const,
      placeholder: 'Filtrar por status',
      options: [
        { label: 'Ativo', value: 'true' },
        { label: 'Inativo', value: 'false' }
      ]
    }
  }

  return (
    <div className="container mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Users className="h-8 w-8" />
            Usuários
          </h1>
          <p className="text-gray-600 mt-1">Gerencie os usuários do sistema</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => {
              toast.info('Atualizando lista de usuários...')
              fetchUsers()
            }}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
          <Button onClick={() => router.push('/admin/users/new')}>
            <Plus className="h-4 w-4 mr-2" />
            Novo Usuário
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Usuários ({users.length})</CardTitle>
          <CardDescription>
            Lista de todos os usuários cadastrados no sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UniversalComponents.DataTable
            data={users}
            columns={columns}
            loading={loading}
            searchable={true}
            exportable={true}
            filters={filters}
            onExport={exportUsers}
            pagination={pagination}
            onPageChange={handlePageChange}
            onSort={handleSort}
            onFilter={handleFilter}
          />
        </CardContent>
      </Card>
      {Modal}
    </div>
  )
}

export default function UsersPage() {
  return (
    <AuthGuard requiredPermissions={['users.read']}>
      <UsersPageContent />
    </AuthGuard>
  )
}