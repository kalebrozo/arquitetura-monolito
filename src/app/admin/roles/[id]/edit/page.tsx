'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, Shield, Save } from 'lucide-react'
import { toast } from 'sonner'
import { AuthGuard } from '@/components/auth/auth-guard'

interface Permission {
  id: string
  name: string
  description: string
}

interface Role {
  id: string
  name: string
  description: string
  permissions: Permission[]
}

interface UpdateRoleData {
  name: string
  description: string
  permissionIds: string[]
}

export default function EditRolePage() {
  const router = useRouter()
  const params = useParams()
  const roleId = params.id as string
  
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [role, setRole] = useState<Role | null>(null)
  const [formData, setFormData] = useState<UpdateRoleData>({
    name: '',
    description: '',
    permissionIds: []
  })

  useEffect(() => {
    if (roleId) {
      fetchRole()
      fetchPermissions()
    }
  }, [roleId])

  const fetchRole = async () => {
    try {
      const response = await fetch(`/api/admin/roles/${roleId}`)
      if (response.ok) {
        const data = await response.json()
        const role = data.role
        const roleData = {
          ...role,
          permissions: role.rolePermissions?.map((rp: any) => rp.permission) || []
        }
        setRole(roleData)
        setFormData({
          name: roleData.name,
          description: roleData.description,
          permissionIds: roleData.permissions.map((p: Permission) => p.id)
        })
      } else {
        toast.error('Role não encontrada')
        router.push('/admin/roles')
      }
    } catch (error) {
      toast.error('Erro ao carregar role')
      router.push('/admin/roles')
    } finally {
      setInitialLoading(false)
    }
  }

  const fetchPermissions = async () => {
    try {
      const response = await fetch('/api/admin/permissions')
      if (response.ok) {
        const data = await response.json()
        setPermissions(data.permissions || data)
      }
    } catch (error) {
      console.error('Erro ao carregar permissões:', error)
    }
  }

  const handlePermissionToggle = (permissionId: string) => {
    setFormData(prev => ({
      ...prev,
      permissionIds: prev.permissionIds.includes(permissionId)
        ? prev.permissionIds.filter(id => id !== permissionId)
        : [...prev.permissionIds, permissionId]
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.name.trim() || !formData.description.trim()) {
      toast.error('Nome e descrição são obrigatórios')
      return
    }

    try {
      setLoading(true)
      const response = await fetch(`/api/admin/roles/${roleId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        toast.success('Role atualizada com sucesso!')
        router.push('/admin/roles')
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao atualizar role')
      }
    } catch (error) {
      toast.error('Erro ao atualizar role')
    } finally {
      setLoading(false)
    }
  }

  // Agrupar permissões por categoria
  const groupedPermissions = permissions.reduce((acc, permission) => {
    const [category] = permission.name.split('.')
    const categoryKey = category && category.length > 0 ? category : 'outros'
    if (!acc[categoryKey]) {
      acc[categoryKey] = []
    }
    acc[categoryKey].push(permission)
    return acc
  }, {} as Record<string, Permission[]>)

  if (initialLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  if (!role) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Role não encontrada</h2>
          <p className="text-gray-600 mb-4">A role que você está tentando editar não existe.</p>
          <Button onClick={() => router.push('/admin/roles')}>Voltar para Roles</Button>
        </div>
      </div>
    )
  }

  return (
    <AuthGuard requiredPermissions={["roles.update"]}>
      <div className="container mx-auto py-8 px-4 max-w-4xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/admin/roles')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <Shield className="h-8 w-8" />
              Editar Role
            </h1>
            <p className="text-gray-600 mt-2">
              Edite as informações e permissões da role "{role.name}"
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Informações Básicas */}
          <Card>
            <CardHeader>
              <CardTitle>Informações Básicas</CardTitle>
              <CardDescription>
                Edite o nome e descrição da role
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="name">Nome da Role *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ex: Administrador, Editor, Visualizador"
                  required
                  disabled={role.name === 'admin'} // Não permitir editar role admin
                />
                {role.name === 'admin' && (
                  <p className="text-sm text-amber-600 mt-1">
                    ⚠️ O nome da role "admin" não pode ser alterado por questões de segurança.
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="description">Descrição *</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Descreva as responsabilidades desta role"
                  rows={3}
                  required
                />
              </div>
            </CardContent>
          </Card>

          {/* Permissões */}
          <Card>
            <CardHeader>
              <CardTitle>Permissões</CardTitle>
              <CardDescription>
                Selecione as permissões que esta role terá
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {Object.entries(groupedPermissions).map(([category, categoryPermissions]) => (
                  <div key={category} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-sm font-medium">
                        {category.charAt(0).toUpperCase() + category.slice(1)}
                      </Badge>
                      <span className="text-sm text-gray-500">
                        ({categoryPermissions.length} permissões)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 ml-4">
                      {categoryPermissions.map((permission) => (
                        <div key={permission.id} className="flex items-start space-x-3">
                          <Checkbox
                            id={`perm-${permission.id}`}
                            checked={formData.permissionIds.includes(permission.id)}
                            onCheckedChange={() => handlePermissionToggle(permission.id)}
                            disabled={role.name === 'admin'} // Não permitir editar permissões da role admin
                          />
                          <Label htmlFor={`perm-${permission.id}`} className="text-sm cursor-pointer">
                            <span className="font-medium">{permission.name}</span>
                            <span className="text-gray-500 ml-2 block">- {permission.description}</span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {role.name === 'admin' && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                    <p className="text-sm text-amber-800">
                      ⚠️ As permissões da role "admin" não podem ser alteradas por questões de segurança.
                      Esta role sempre terá acesso total ao sistema.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Ações */}
          <div className="flex justify-end gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push('/admin/roles')}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={loading} className="flex items-center gap-2">
              <Save className="h-4 w-4" />
              {loading ? 'Salvando...' : 'Salvar Alterações'}
            </Button>
          </div>
        </form>
      </div>
    </AuthGuard>
  )
}