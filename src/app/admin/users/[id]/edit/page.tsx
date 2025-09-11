"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { ArrowLeft, User } from "lucide-react"
import { UniversalComponents } from "@/lib/components/universal"
import { z } from "zod"

// Schema de validação para edição de usuário
const editUserSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  email: z.string().email("Email inválido"),
  active: z.string().transform((val) => val === 'true').default('true'),
  roleIds: z.array(z.string()).default([])
})

interface User {
  id: string
  name: string
  email: string
  isActive: boolean
  createdAt: string
  userRoles?: {
    roleId: string
    role: {
      id: string
      name: string
    }
  }[]
}

interface Role {
  id: string
  name: string
  description: string
}

function EditUserPageContent() {
  const router = useRouter()
  const params = useParams()
  const userId = params.id as string
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [roles, setRoles] = useState<Role[]>([])
  const [formData, setFormData] = useState<any>(null)

  useEffect(() => {
    if (userId) {
      fetchUser()
      fetchRoles()
    }
  }, [userId])

  const fetchUser = async () => {
    try {
      const response = await fetch(`/api/admin/users/${userId}`)
      if (response.ok) {
        const userData = await response.json()
        setUser(userData)
        setFormData({
          name: userData.name,
          email: userData.email,
          active: userData.isActive ? 'true' : 'false',
          roleIds: userData.userRoles?.map((ur: any) => ur.roleId || ur.role?.id) || []
        })
      } else {
        toast.error('Erro ao carregar usuário')
        router.push('/admin/users')
      }
    } catch (error) {
      toast.error('Erro ao carregar usuário')
      router.push('/admin/users')
    } finally {
      setLoading(false)
    }
  }

  const fetchRoles = async () => {
    try {
      const response = await fetch('/api/admin/roles')
      if (response.ok) {
        const data = await response.json()
        setRoles(data.roles || data)
      }
    } catch (error) {
      console.error('Erro ao carregar roles:', error)
    }
  }

  // Campos do formulário
  const formFields = [
    {
      name: 'name',
      label: 'Nome Completo',
      type: 'text' as const,
      placeholder: 'Ex: João Silva',
      required: true
    },
    {
      name: 'email',
      label: 'Email',
      type: 'email' as const,
      placeholder: 'Ex: joao@empresa.com',
      required: true
    },
    {
      name: 'active',
      label: 'Status',
      type: 'select' as const,
      placeholder: 'Selecione o status',
      required: true,
      options: [
        { label: 'Ativo', value: 'true' },
        { label: 'Inativo', value: 'false' }
      ]
    },
    {
      name: 'roleIds',
      label: 'Roles',
      type: 'multiselect' as const,
      placeholder: 'Selecione as roles',
      options: roles.map(role => ({
        label: `${role.name} - ${role.description}`,
        value: role.id
      }))
    }
  ]

  const handleSubmit = async (data: any) => {
    setSaving(true)
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          active: data.active === 'true',
          roleIds: data.roleIds
        }),
      })

      if (response.ok) {
        toast.success('Usuário atualizado com sucesso!')
        router.push('/admin/users')
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao atualizar usuário')
      }
    } catch (error) {
      toast.error('Erro ao atualizar usuário')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="container mx-auto py-8 px-4 max-w-4xl">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Usuário não encontrado</h1>
          <p className="text-gray-600 mb-4">O usuário que você está tentando editar não existe.</p>
          <Button onClick={() => router.push('/admin/users')}>Voltar para Usuários</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="flex items-center gap-4 mb-8">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => router.back()}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <User className="h-8 w-8" />
            Editar Usuário
          </h1>
          <p className="text-gray-600 mt-1">Edite as informações do usuário</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Informações do Usuário</CardTitle>
          <CardDescription>
            Edite as informações do usuário {user.name}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {formData && (
            <>
              <UniversalComponents.ValidatedForm
                schema={editUserSchema}
                onSubmit={handleSubmit}
                fields={formFields}
                loading={saving}
                submitText="Salvar Alterações"
                defaultValues={formData}
              />
              
              {/* Informações adicionais */}
              <div className="bg-gray-50 p-4 rounded-lg mt-6">
                <h4 className="font-medium text-gray-900 mb-2">Informações do Sistema</h4>
                <div className="text-sm text-gray-600 space-y-1">
                  <p><strong>ID:</strong> {user.id}</p>
                  <p><strong>Criado em:</strong> {new Date(user.createdAt).toLocaleDateString('pt-BR')}</p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default function EditUserPage() {
  return (
    <AuthGuard requiredPermissions={['users.update']}>
      <EditUserPageContent />
    </AuthGuard>
  )
}