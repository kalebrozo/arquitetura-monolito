"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { UniversalComponents } from "@/lib/components/universal"
import { z } from "zod"

// Schema de validação para criação de permissão
const createPermissionSchema = z.object({
  description: z.string().min(1, "Descrição é obrigatória"),
  resource: z.string().min(1, "Recurso é obrigatório").regex(/^[a-zA-Z0-9_-]+$/, "Recurso deve conter apenas letras, números, hífens e underscores"),
  action: z.string().min(1, "Ação é obrigatória").regex(/^[a-zA-Z0-9_-]+$/, "Ação deve conter apenas letras, números, hífens e underscores")
})

function NewPermissionPageContent() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  // Campos do formulário
  const formFields = [
    {
      name: 'resource',
      label: 'Recurso',
      type: 'text' as const,
      placeholder: 'Ex: users, roles, permissions',
      required: true,
      description: 'Nome do recurso que será controlado'
    },
    {
      name: 'action',
      label: 'Ação',
      type: 'text' as const,
      placeholder: 'Ex: create, read, update, delete',
      required: true,
      description: 'Ação que pode ser executada no recurso'
    },
    {
      name: 'description',
      label: 'Descrição',
      type: 'textarea' as const,
      placeholder: 'Descreva o que esta permissão permite fazer',
      required: true,
      description: 'Descrição clara do que esta permissão permite'
    }
  ]

  const handleSubmit = async (data: z.infer<typeof createPermissionSchema>) => {
    try {
      setLoading(true)
      
      // Construir o nome da permissão automaticamente
      const permissionName = `${data.resource}.${data.action}`
      
      const response = await fetch('/api/admin/permissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: permissionName,
          description: data.description,
          resource: data.resource,
          action: data.action
        }),
      })

      if (response.ok) {
        toast.success('Permissão criada com sucesso!')
        router.push('/admin/permissions')
      } else {
        const responseData = await response.json()
        toast.error(responseData.message || 'Erro ao criar permissão')
      }
    } catch (error) {
      console.error('Erro:', error)
      toast.error('Erro ao criar permissão')
    } finally {
      setLoading(false)
    }
  }

  // Adicionar opções para o campo de ação
  const updatedFormFields = formFields.map(field => {
    if (field.name === 'action') {
      return {
        ...field,
        type: 'select' as const,
        options: [
          { label: 'create - Criar', value: 'create' },
          { label: 'read - Visualizar', value: 'read' },
          { label: 'update - Atualizar', value: 'update' },
          { label: 'delete - Excluir', value: 'delete' },
          { label: 'list - Listar', value: 'list' },
          { label: 'manage - Gerenciar', value: 'manage' }
        ]
      }
    }
    return field
  })

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="flex items-center gap-4 mb-8">
        <Link href="/admin/permissions">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
        </Link>
        <h1 className="text-3xl font-bold">Nova Permissão</h1>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Criar Nova Permissão</CardTitle>
          <CardDescription>
            Preencha os campos abaixo para criar uma nova permissão no sistema. O nome será gerado automaticamente como "recurso.ação".
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UniversalComponents.ValidatedForm
            schema={createPermissionSchema}
            onSubmit={handleSubmit}
            fields={updatedFormFields}
            loading={loading}
            submitText="Criar Permissão"
          />
        </CardContent>
      </Card>
    </div>
  )
}

export default function NewPermissionPage() {
  return (
    <AuthGuard requiredPermissions={['permissions.create']}>
      <NewPermissionPageContent />
    </AuthGuard>
  )
}