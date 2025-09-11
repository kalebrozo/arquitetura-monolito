'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { ArrowLeft, Shield, Save } from 'lucide-react'
import { toast } from 'sonner'
import { AuthGuard } from '@/components/auth/auth-guard'
import { UniversalComponents } from '@/lib/components/universal'
import { z } from 'zod'

interface Permission {
  id: string
  name: string
  description: string
}

// Schema de validação
const createRoleSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  description: z.string().min(10, 'Descrição deve ter pelo menos 10 caracteres'),
  permissionIds: z.array(z.string()).default([])
})

interface CreateRoleData {
  name: string
  description: string
  permissionIds: string[]
}

export default function NewRolePage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])

  useEffect(() => {
    fetchPermissions()
  }, [])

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
    setSelectedPermissions(prev => 
      prev.includes(permissionId)
        ? prev.filter(id => id !== permissionId)
        : [...prev, permissionId]
    )
  }

  const handleSubmit = async (data: CreateRoleData) => {
    try {
      setLoading(true)
      const formData = {
        ...data,
        permissionIds: selectedPermissions
      }
      
      const response = await fetch('/api/admin/roles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        toast.success('Role criada com sucesso!')
        router.push('/admin/roles')
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao criar role')
      }
    } catch (error) {
      toast.error('Erro ao criar role')
    } finally {
      setLoading(false)
    }
  }

  // Campos do formulário
  const formFields = [
    {
      name: 'name',
      label: 'Nome da Role',
      type: 'text' as const,
      placeholder: 'Ex: Administrador, Editor, Visualizador',
      required: true
    },
    {
      name: 'description',
      label: 'Descrição',
      type: 'textarea' as const,
      placeholder: 'Descreva as responsabilidades desta role',
      required: true
    }
  ]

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

  return (
    <AuthGuard requiredPermissions={["roles.create"]}>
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
              Nova Role
            </h1>
            <p className="text-gray-600 mt-2">
              Crie uma nova role e defina suas permissões
            </p>
          </div>
        </div>

        <UniversalComponents.ValidatedForm
          schema={createRoleSchema}
          onSubmit={handleSubmit}
          fields={formFields}
          submitText="Criar Role"
          submitIcon={<Save className="h-4 w-4" />}
          isLoading={loading}
          className="space-y-6"
        >
          {/* Informações Básicas são renderizadas pelo ValidatedForm */}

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
                            checked={selectedPermissions.includes(permission.id)}
                            onCheckedChange={() => handlePermissionToggle(permission.id)}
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
              </div>
            </CardContent>
          </Card>
        </UniversalComponents.ValidatedForm>

      </div>
    </AuthGuard>
  )
}