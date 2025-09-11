"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { ArrowLeft, User } from "lucide-react"
import { UniversalComponents } from "@/lib/components/universal"
import { z } from "zod"

// Schema de validação para criação de usuário
const createUserSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
  confirmPassword: z.string(),
  active: z.string().transform((val) => val === 'true'),
  roleIds: z.array(z.string()).default([])
}).refine((data) => data.password === data.confirmPassword, {
  message: "Senhas não coincidem",
  path: ["confirmPassword"]
})

interface Role {
  id: string
  name: string
  description: string
}

function NewUserPageContent() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [roles, setRoles] = useState<Role[]>([])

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

  // Carregar roles disponíveis
  useEffect(() => {
    fetchRoles()
  }, [])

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
      name: 'password',
      label: 'Senha',
      type: 'password' as const,
      placeholder: 'Mínimo 6 caracteres',
      required: true
    },
    {
      name: 'confirmPassword',
      label: 'Confirmar Senha',
      type: 'password' as const,
      placeholder: 'Repita a senha',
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
    setLoading(true)
    try {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          password: data.password,
          active: data.active,
          roleIds: data.roleIds
        }),
      })

      if (response.ok) {
        toast.success('Usuário criado com sucesso!')
        router.push('/admin/users')
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao criar usuário')
      }
    } catch (error) {
      toast.error('Erro ao criar usuário')
    } finally {
      setLoading(false)
    }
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
            Novo Usuário
          </h1>
          <p className="text-gray-600 mt-1">Crie um novo usuário e defina suas permissões</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Informações do Usuário</CardTitle>
          <CardDescription>
            Preencha as informações básicas do usuário
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UniversalComponents.ValidatedForm
            schema={createUserSchema}
            onSubmit={handleSubmit}
            fields={formFields}
            loading={loading}
            submitText="Criar Usuário"
            defaultValues={{
              active: 'true',
              roleIds: []
            }}
          />
        </CardContent>
      </Card>
    </div>
  )
}

export default function NewUserPage() {
  return (
    <AuthGuard requiredPermissions={['users.create']}>
      <NewUserPageContent />
    </AuthGuard>
  )
}