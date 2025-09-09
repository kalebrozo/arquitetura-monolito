"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { ArrowLeft, Save, X, Loader2 } from "lucide-react"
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

interface PermissionForm {
  name: string
  description: string
  resource: string
  action: string
}

function EditPermissionPageContent() {
  const router = useRouter()
  const params = useParams()
  const permissionId = params.id as string
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [permission, setPermission] = useState<Permission | null>(null)
  const [form, setForm] = useState<PermissionForm>({
    name: "",
    description: "",
    resource: "",
    action: ""
  })
  const [errors, setErrors] = useState<Partial<PermissionForm>>({})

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
        setForm({
          name: data.name,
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

  const validateForm = (): boolean => {
    const newErrors: Partial<PermissionForm> = {}

    if (!form.name.trim()) {
      newErrors.name = "Nome é obrigatório"
    } else if (!/^[a-zA-Z0-9._-]+$/.test(form.name)) {
      newErrors.name = "Nome deve conter apenas letras, números, pontos, hífens e underscores"
    }

    if (!form.description.trim()) {
      newErrors.description = "Descrição é obrigatória"
    }

    if (!form.resource.trim()) {
      newErrors.resource = "Recurso é obrigatório"
    } else if (!/^[a-zA-Z0-9_-]+$/.test(form.resource)) {
      newErrors.resource = "Recurso deve conter apenas letras, números, hífens e underscores"
    }

    if (!form.action.trim()) {
      newErrors.action = "Ação é obrigatória"
    } else if (!/^[a-zA-Z0-9_-]+$/.test(form.action)) {
      newErrors.action = "Ação deve conter apenas letras, números, hífens e underscores"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      toast.error("Por favor, corrija os erros no formulário")
      return
    }

    try {
      setSaving(true)
      
      // Construir o nome da permissão automaticamente
      const permissionName = `${form.resource}.${form.action}`
      
      const response = await fetch(`/api/admin/permissions/${permissionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: permissionName,
          description: form.description,
          resource: form.resource,
          action: form.action
        }),
      })

      if (response.ok) {
        toast.success('Permissão atualizada com sucesso!')
        router.push('/admin/permissions')
      } else {
        const data = await response.json()
        toast.error(data.message || 'Erro ao atualizar permissão')
      }
    } catch (error) {
      console.error('Erro:', error)
      toast.error('Erro ao atualizar permissão')
    } finally {
      setSaving(false)
    }
  }

  const handleInputChange = (field: keyof PermissionForm, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }))
    
    // Limpar erro do campo quando o usuário começar a digitar
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }))
    }
    
    // Atualizar o nome automaticamente quando recurso ou ação mudarem
    if (field === 'resource' || field === 'action') {
      const newResource = field === 'resource' ? value : form.resource
      const newAction = field === 'action' ? value : form.action
      
      if (newResource && newAction) {
        setForm(prev => ({ ...prev, name: `${newResource}.${newAction}` }))
      }
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Carregando permissão...</p>
        </div>
      </div>
    )
  }

  if (!permission) {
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
            Modifique os campos abaixo para atualizar a permissão
            {permission._count.rolePermissions > 0 && (
              <span className="block mt-2 text-amber-600">
                ⚠️ Esta permissão está sendo usada por {permission._count.rolePermissions} role(s)
              </span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Nome da Permissão (somente leitura) */}
            <div className="space-y-2">
              <Label htmlFor="name">Nome da Permissão</Label>
              <Input
                id="name"
                value={form.name}
                readOnly
                className="bg-gray-50"
              />
              <p className="text-sm text-gray-500">
                O nome será atualizado automaticamente baseado no recurso e ação
              </p>
            </div>

            {/* Recurso */}
            <div className="space-y-2">
              <Label htmlFor="resource">Recurso *</Label>
              <Input
                id="resource"
                value={form.resource}
                onChange={(e) => handleInputChange('resource', e.target.value)}
                placeholder="Ex: users, roles, permissions"
                className={errors.resource ? "border-red-500" : ""}
              />
              {errors.resource && (
                <p className="text-sm text-red-500">{errors.resource}</p>
              )}
              <p className="text-sm text-gray-500">
                Identifica o recurso do sistema (ex: users, roles, permissions)
              </p>
            </div>

            {/* Ação */}
            <div className="space-y-2">
              <Label htmlFor="action">Ação *</Label>
              <Select value={form.action} onValueChange={(value) => handleInputChange('action', value)}>
                <SelectTrigger className={errors.action ? "border-red-500" : ""}>
                  <SelectValue placeholder="Selecione uma ação" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="create">create - Criar</SelectItem>
                  <SelectItem value="read">read - Visualizar</SelectItem>
                  <SelectItem value="update">update - Atualizar</SelectItem>
                  <SelectItem value="delete">delete - Excluir</SelectItem>
                  <SelectItem value="list">list - Listar</SelectItem>
                  <SelectItem value="manage">manage - Gerenciar</SelectItem>
                </SelectContent>
              </Select>
              {errors.action && (
                <p className="text-sm text-red-500">{errors.action}</p>
              )}
              <p className="text-sm text-gray-500">
                Define a ação que pode ser realizada no recurso
              </p>
            </div>

            {/* Descrição */}
            <div className="space-y-2">
              <Label htmlFor="description">Descrição *</Label>
              <Textarea
                id="description"
                value={form.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Descreva o que esta permissão permite fazer..."
                rows={3}
                className={errors.description ? "border-red-500" : ""}
              />
              {errors.description && (
                <p className="text-sm text-red-500">{errors.description}</p>
              )}
              <p className="text-sm text-gray-500">
                Explique claramente o que esta permissão permite ao usuário
              </p>
            </div>

            {/* Botões de Ação */}
            <div className="flex gap-4 pt-4">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Salvar Alterações
              </Button>
              <Link href="/admin/permissions">
                <Button type="button" variant="outline">
                  <X className="h-4 w-4 mr-2" />
                  Cancelar
                </Button>
              </Link>
            </div>
          </form>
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