"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { ArrowLeft, Loader2 } from "lucide-react"
import Link from "next/link"
import { UniversalComponents } from "@/lib/components/universal"
import { z } from "zod"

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

// Schema de validação para edição de permissão
const editPermissionSchema = z.object({
  description: z.string().min(1, "Descrição é obrigatória"),
  resource: z.string().min(1, "Recurso é obrigatório").regex(/^[a-zA-Z0-9_-]+$/, "Recurso deve conter apenas letras, números, hífens e underscores"),
  action: z.string().min(1, "Ação é obrigatória").regex(/^[a-zA-Z0-9_-]+$/, "Ação deve conter apenas letras, números, hífens e underscores")
})

function EditPermissionPageContent() {
  const router = useRouter()
  const params = useParams()
  const permissionId = params.id as string
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [permission, setPermission] = useState<Permission | null>(null)
  const [formData, setFormData] = useState<z.infer<typeof editPermissionSchema> | null>(null)

  useEffect(() => {
    fetchPermission()
  }, [permissionId])

  const fetchPermission = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/admin/permissions/${permissionId}`)
      
      if (response.ok) {
        const data = await response.json()
        setPermission(data)
        setFormData({
          description: data.description,
          resource: data.resource,
          action: data.action
        })
      } else {
        toast.error('Permissão não encontrada')
        router.push('/admin/permissions')
      }
    } catch (error) {
      console.error('Erro:', error)
      toast.error('Erro ao carregar permissão')
      router.push('/admin/permissions')
    } finally {
      setLoading(false)
    }
  }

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
      type: 'select' as const,
      placeholder: 'Selecione uma ação',
      required: true,
      description: 'Ação que pode ser executada no recurso',
      options: [
        { label: 'create - Criar', value: 'create' },
        { label: 'read - Visualizar', value: 'read' },
        { label: 'update - Atualizar', value: 'update' },
        { label: 'delete - Excluir', value: 'delete' },
        { label: 'list - Listar', value: 'list' },
        { label: 'manage - Gerenciar', value: 'manage' }
      ]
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

  const handleSubmit = async (data: z.infer<typeof editPermissionSchema>) => {
    try {
      setSaving(true)
      
      // Construir o nome da permissão automaticamente
      const permissionName = `${data.resource}.${data.action}`
      
      const response = await fetch(`/api/admin/permissions/${permissionId}`, {
        method: 'PUT',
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
        toast.success('Permissão atualizada com sucesso!')
        router.push('/admin/permissions')
      } else {
        const responseData = await response.json()
        toast.error(responseData.message || 'Erro ao atualizar permissão')
      }
    } catch (error) {
      console.error('Erro:', error)
      toast.error('Erro ao atualizar permissão')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!permission || !formData) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-gray-500">Permissão não encontrada</p>
        </div>
      </div>
    )
  }


  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="flex items-center gap-4 mb-8">
        <Link href="/admin/permissions">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
        </Link>
        <h1 className="text-3xl font-bold">Editar Permissão</h1>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Editar Permissão</CardTitle>
          <CardDescription>
            Modifique os campos abaixo para atualizar a permissão. O nome será gerado automaticamente como "recurso.ação".
            {permission._count.rolePermissions > 0 && (
              <span className="block mt-2 text-amber-600">
                ⚠️ Esta permissão está sendo usada por {permission._count.rolePermissions} role(s)
              </span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <p className="text-sm font-medium text-gray-700">Nome atual da permissão:</p>
            <p className="text-lg font-mono text-gray-900">{permission.name}</p>
          </div>
          
          <UniversalComponents.ValidatedForm
            schema={editPermissionSchema}
            onSubmit={handleSubmit}
            fields={formFields}
            loading={saving}
            submitText="Salvar Alterações"
            defaultValues={formData}
          />
        </CardContent>
      </Card>
    </div>
  )
}

export default function EditPermissionPage() {
  return (
    <AuthGuard requiredPermissions={['permissions.update']}>
      <EditPermissionPageContent />
    </AuthGuard>
  )
}