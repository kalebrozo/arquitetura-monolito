"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { toast } from "sonner"
import { 
  Shield, 
  Plus, 
  Edit, 
  Trash2, 
  Search, 
  Users,
  MoreHorizontal,
  Download,
  FileText,
  FileSpreadsheet
} from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useDeleteConfirmation } from "@/components/ui/delete-confirmation-modal"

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
  const [searchTerm, setSearchTerm] = useState("")
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [exportingFormat, setExportingFormat] = useState<string | null>(null)
  const { openModal, Modal } = useDeleteConfirmation()

  // Carregar roles
  useEffect(() => {
    fetchRoles()
  }, [])

  const fetchRoles = async () => {
    try {
      const response = await fetch('/api/admin/roles')
      if (response.ok) {
        const data = await response.json()
        // Transformar a estrutura dos dados para corresponder à interface
        const transformedRoles = (data.roles || data).map((role: any) => ({
          ...role,
          permissions: role.rolePermissions?.map((rp: any) => rp.permission) || [],
          _count: {
            users: role._count?.userRoles || 0
          }
        }))
        setRoles(transformedRoles)
      } else {
        toast.error('Erro ao carregar roles')
      }
    } catch (error) {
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

  // Funções de exportação
  const handleExport = async (format: 'pdf' | 'csv') => {
    setExportingFormat(format)
    try {
      const response = await fetch(`/api/admin/roles/export?format=${format}`)
      
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `roles_${new Date().toISOString().split('T')[0]}.${format}`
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

  // Funções de modal removidas - agora usamos páginas separadas

  // Filtrar roles
  const filteredRoles = roles.filter(role => {
    const matchesSearch = role.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         role.description.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  // Agrupamento removido - não é mais necessário na página principal

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  return (
    <AuthGuard requiredPermissions={["roles.read"]}>
      <div className="container mx-auto py-8 px-4">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <Shield className="h-8 w-8" />
              Gestão de Roles e Permissões
            </h1>
            <p className="text-gray-600 mt-2">
              Gerencie roles e suas permissões no sistema
            </p>
          </div>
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
            <Button onClick={handleCreateRole} className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Nova Role
            </Button>
          </div>
        </div>

        {/* Filtros */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Buscar por nome ou descrição..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabela de roles */}
        <Card>
          <CardHeader>
            <CardTitle>Roles ({filteredRoles.length})</CardTitle>
            <CardDescription>
              Lista de todas as roles cadastradas no sistema
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredRoles.length === 0 ? (
              <div className="text-center py-8">
                <Shield className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">Nenhuma role encontrada</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Permissões</TableHead>
                    <TableHead>Usuários</TableHead>
                    <TableHead>Criado em</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRoles.map((role) => (
                    <TableRow key={role.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Shield className="h-4 w-4 text-blue-600" />
                          {role.name}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <p className="truncate" title={role.description}>
                          {role.description}
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {role.permissions.slice(0, 3).map((permission) => (
                            <Badge key={permission.id} variant="outline" className="text-xs">
                              {permission.name}
                            </Badge>
                          ))}
                          {role.permissions.length > 3 && (
                            <Badge variant="secondary" className="text-xs">
                              +{role.permissions.length - 3}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Users className="h-4 w-4 text-gray-500" />
                          <span>{role._count.users}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {new Date(role.createdAt).toLocaleDateString('pt-BR')}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEditRole(role)}>
                              <Edit className="h-4 w-4 mr-2" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleDeleteRole(role)}
                              className="text-red-600"
                              disabled={role.name === 'admin' || deletingId === role.id}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Modais removidos - agora usamos páginas separadas */}

        {/* Modal de Confirmação de Exclusão */}
        {Modal}
      </div>
    </AuthGuard>
  )
}