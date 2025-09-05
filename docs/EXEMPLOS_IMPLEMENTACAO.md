# Exemplos de Implementação - Componentes Principais

## 1. Componentes de Autenticação

### 1.1 Formulário de Login
```typescript
// src/components/auth/SignInForm.tsx
"use client"

import { useState } from "react"
import { signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { signInSchema } from "@/lib/validations/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2 } from "lucide-react"
import type { z } from "zod"

type SignInFormData = z.infer<typeof signInSchema>

export function SignInForm() {
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema)
  })
  
  const onSubmit = async (data: SignInFormData) => {
    setIsLoading(true)
    setError(null)
    
    try {
      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false
      })
      
      if (result?.error) {
        setError("Email ou senha inválidos")
      } else {
        router.push("/dashboard")
        router.refresh()
      }
    } catch (error) {
      setError("Erro interno do servidor")
    } finally {
      setIsLoading(false)
    }
  }
  
  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle>Entrar</CardTitle>
        <CardDescription>
          Digite suas credenciais para acessar o sistema
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="seu@email.com"
              {...register("email")}
              disabled={isLoading}
            />
            {errors.email && (
              <p className="text-sm text-red-500">{errors.email.message}</p>
            )}
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              {...register("password")}
              disabled={isLoading}
            />
            {errors.password && (
              <p className="text-sm text-red-500">{errors.password.message}</p>
            )}
          </div>
          
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Entrar
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
```

### 1.2 Guard de Permissão
```typescript
// src/components/auth/PermissionGuard.tsx
"use client"

import { useSession } from "next-auth/react"
import { ReactNode } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ShieldX } from "lucide-react"

interface PermissionGuardProps {
  permission?: string
  role?: string
  anyOf?: string[]
  allOf?: string[]
  fallback?: ReactNode
  children: ReactNode
}

export function PermissionGuard({
  permission,
  role,
  anyOf,
  allOf,
  fallback,
  children
}: PermissionGuardProps) {
  const { data: session, status } = useSession()
  
  if (status === "loading") {
    return <div className="animate-pulse bg-gray-200 h-20 rounded" />
  }
  
  if (!session) {
    return fallback || (
      <Alert variant="destructive">
        <ShieldX className="h-4 w-4" />
        <AlertDescription>
          Você precisa estar logado para acessar este conteúdo.
        </AlertDescription>
      </Alert>
    )
  }
  
  const userPermissions = session.user.permissions || []
  const userRoles = session.user.roles || []
  
  let hasAccess = true
  
  // Verificar permissão específica
  if (permission && !userPermissions.includes(permission)) {
    hasAccess = false
  }
  
  // Verificar role específico
  if (role && !userRoles.includes(role)) {
    hasAccess = false
  }
  
  // Verificar se tem pelo menos uma das permissões/roles
  if (anyOf && !anyOf.some(item => 
    userPermissions.includes(item) || userRoles.includes(item)
  )) {
    hasAccess = false
  }
  
  // Verificar se tem todas as permissões/roles
  if (allOf && !allOf.every(item => 
    userPermissions.includes(item) || userRoles.includes(item)
  )) {
    hasAccess = false
  }
  
  if (!hasAccess) {
    return fallback || (
      <Alert variant="destructive">
        <ShieldX className="h-4 w-4" />
        <AlertDescription>
          Você não tem permissão para acessar este conteúdo.
        </AlertDescription>
      </Alert>
    )
  }
  
  return <>{children}</>
}
```

## 2. Layout e Navegação

### 2.1 Sidebar de Navegação
```typescript
// src/components/layout/Sidebar.tsx
"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import {
  Home,
  Users,
  Shield,
  Key,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight
} from "lucide-react"

interface NavItem {
  title: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  permission?: string
  role?: string
}

const navItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: Home,
    permission: "dashboard:read"
  },
  {
    title: "Usuários",
    href: "/users",
    icon: Users,
    permission: "user:read"
  },
  {
    title: "Roles",
    href: "/roles",
    icon: Shield,
    permission: "role:read"
  },
  {
    title: "Permissões",
    href: "/permissions",
    icon: Key,
    permission: "permission:read"
  },
  {
    title: "Auditoria",
    href: "/audit",
    icon: FileText,
    permission: "audit:read"
  },
  {
    title: "Configurações",
    href: "/settings",
    icon: Settings,
    role: "admin"
  }
]

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const pathname = usePathname()
  
  return (
    <div className={cn(
      "relative flex flex-col bg-white border-r transition-all duration-300",
      collapsed ? "w-16" : "w-64"
    )}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        {!collapsed && (
          <h2 className="text-lg font-semibold">Monolito</h2>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCollapsed(!collapsed)}
          className="ml-auto"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </Button>
      </div>
      
      {/* Navigation */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-2">
          {navItems.map((item) => (
            <PermissionGuard
              key={item.href}
              permission={item.permission}
              role={item.role}
            >
              <Link
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-gray-100",
                  pathname === item.href
                    ? "bg-gray-100 text-gray-900 font-medium"
                    : "text-gray-600",
                  collapsed && "justify-center"
                )}
              >
                <item.icon className="h-4 w-4 flex-shrink-0" />
                {!collapsed && <span>{item.title}</span>}
              </Link>
            </PermissionGuard>
          ))}
        </nav>
      </ScrollArea>
    </div>
  )
}
```

### 2.2 Header com Menu do Usuário
```typescript
// src/components/layout/Header.tsx
"use client"

import { useSession, signOut } from "next-auth/react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { User, Settings, LogOut, Bell } from "lucide-react"
import Link from "next/link"

export function Header() {
  const { data: session } = useSession()
  
  const handleSignOut = () => {
    signOut({ callbackUrl: "/auth/signin" })
  }
  
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map(n => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }
  
  return (
    <header className="flex items-center justify-between px-6 py-4 bg-white border-b">
      <div className="flex items-center space-x-4">
        <h1 className="text-xl font-semibold text-gray-900">
          Sistema Monolítico
        </h1>
      </div>
      
      <div className="flex items-center space-x-4">
        {/* Notificações */}
        <Button variant="ghost" size="sm">
          <Bell className="h-4 w-4" />
        </Button>
        
        {/* Menu do usuário */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-8 w-8 rounded-full">
              <Avatar className="h-8 w-8">
                <AvatarImage src={session?.user?.image || ""} />
                <AvatarFallback>
                  {session?.user?.name ? getInitials(session.user.name) : "U"}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">
                  {session?.user?.name || "Usuário"}
                </p>
                <p className="text-xs leading-none text-muted-foreground">
                  {session?.user?.email}
                </p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {session?.user?.roles?.map((role) => (
                    <Badge key={role} variant="secondary" className="text-xs">
                      {role}
                    </Badge>
                  ))}
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/profile" className="flex items-center">
                <User className="mr-2 h-4 w-4" />
                <span>Perfil</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings" className="flex items-center">
                <Settings className="mr-2 h-4 w-4" />
                <span>Configurações</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              <span>Sair</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
```

## 3. Tabelas de Dados

### 3.1 Tabela de Usuários
```typescript
// src/components/tables/UsersTable.tsx
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { MoreHorizontal, Edit, Trash2, Eye } from "lucide-react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"

interface User {
  id: string
  name: string
  email: string
  isActive: boolean
  createdAt: string
  lastLoginAt?: string
  userRoles: {
    role: {
      name: string
    }
  }[]
}

interface UsersTableProps {
  users: User[]
  onEdit?: (user: User) => void
  onDelete?: (user: User) => void
}

export function UsersTable({ users, onEdit, onDelete }: UsersTableProps) {
  const router = useRouter()
  
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map(n => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }
  
  const formatDate = (dateString: string) => {
    return format(new Date(dateString), "dd/MM/yyyy HH:mm", { locale: ptBR })
  }
  
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Usuário</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Roles</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Último Login</TableHead>
            <TableHead>Criado em</TableHead>
            <TableHead className="w-[70px]">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                <div className="flex items-center space-x-3">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src="" />
                    <AvatarFallback className="text-xs">
                      {getInitials(user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-medium">{user.name}</div>
                  </div>
                </div>
              </TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {user.userRoles.map((userRole, index) => (
                    <Badge key={index} variant="secondary">
                      {userRole.role.name}
                    </Badge>
                  ))}
                </div>
              </TableCell>
              <TableCell>
                <Badge variant={user.isActive ? "default" : "secondary"}>
                  {user.isActive ? "Ativo" : "Inativo"}
                </Badge>
              </TableCell>
              <TableCell>
                {user.lastLoginAt ? formatDate(user.lastLoginAt) : "Nunca"}
              </TableCell>
              <TableCell>{formatDate(user.createdAt)}</TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => router.push(`/users/${user.id}`)}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      Visualizar
                    </DropdownMenuItem>
                    <PermissionGuard permission="user:update">
                      <DropdownMenuItem onClick={() => onEdit?.(user)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Editar
                      </DropdownMenuItem>
                    </PermissionGuard>
                    <PermissionGuard permission="user:delete">
                      <DropdownMenuItem
                        onClick={() => onDelete?.(user)}
                        className="text-red-600"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Excluir
                      </DropdownMenuItem>
                    </PermissionGuard>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
```

## 4. Formulários

### 4.1 Formulário de Usuário
```typescript
// src/components/forms/UserForm.tsx
"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2 } from "lucide-react"

const userFormSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  email: z.string().email("Email inválido"),
  password: z.string().min(8, "Senha deve ter pelo menos 8 caracteres").optional(),
  isActive: z.boolean().default(true),
  roleIds: z.array(z.string()).min(1, "Selecione pelo menos um role")
})

type UserFormData = z.infer<typeof userFormSchema>

interface Role {
  id: string
  name: string
  description?: string
}

interface UserFormProps {
  user?: {
    id: string
    name: string
    email: string
    isActive: boolean
    userRoles: { roleId: string }[]
  }
  roles: Role[]
  onSubmit: (data: UserFormData) => Promise<void>
  onCancel: () => void
}

export function UserForm({ user, roles, onSubmit, onCancel }: UserFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<UserFormData>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      name: user?.name || "",
      email: user?.email || "",
      isActive: user?.isActive ?? true,
      roleIds: user?.userRoles.map(ur => ur.roleId) || []
    }
  })
  
  const watchedRoleIds = watch("roleIds")
  
  const handleFormSubmit = async (data: UserFormData) => {
    setIsLoading(true)
    setError(null)
    
    try {
      await onSubmit(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar usuário")
    } finally {
      setIsLoading(false)
    }
  }
  
  const handleRoleChange = (roleId: string, checked: boolean) => {
    const currentRoles = watchedRoleIds || []
    if (checked) {
      setValue("roleIds", [...currentRoles, roleId])
    } else {
      setValue("roleIds", currentRoles.filter(id => id !== roleId))
    }
  }
  
  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>
          {user ? "Editar Usuário" : "Novo Usuário"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          
          {/* Nome */}
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input
              id="name"
              {...register("name")}
              disabled={isLoading}
            />
            {errors.name && (
              <p className="text-sm text-red-500">{errors.name.message}</p>
            )}
          </div>
          
          {/* Email */}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              {...register("email")}
              disabled={isLoading}
            />
            {errors.email && (
              <p className="text-sm text-red-500">{errors.email.message}</p>
            )}
          </div>
          
          {/* Senha (apenas para novos usuários) */}
          {!user && (
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                {...register("password")}
                disabled={isLoading}
              />
              {errors.password && (
                <p className="text-sm text-red-500">{errors.password.message}</p>
              )}
            </div>
          )}
          
          {/* Status */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="isActive"
              checked={watch("isActive")}
              onCheckedChange={(checked) => setValue("isActive", !!checked)}
              disabled={isLoading}
            />
            <Label htmlFor="isActive">Usuário ativo</Label>
          </div>
          
          {/* Roles */}
          <div className="space-y-3">
            <Label>Roles</Label>
            <div className="space-y-2">
              {roles.map((role) => (
                <div key={role.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={`role-${role.id}`}
                    checked={watchedRoleIds?.includes(role.id) || false}
                    onCheckedChange={(checked) => 
                      handleRoleChange(role.id, !!checked)
                    }
                    disabled={isLoading}
                  />
                  <Label htmlFor={`role-${role.id}`} className="flex-1">
                    <div>
                      <div className="font-medium">{role.name}</div>
                      {role.description && (
                        <div className="text-sm text-gray-500">
                          {role.description}
                        </div>
                      )}
                    </div>
                  </Label>
                </div>
              ))}
            </div>
            {errors.roleIds && (
              <p className="text-sm text-red-500">{errors.roleIds.message}</p>
            )}
          </div>
          
          {/* Botões */}
          <div className="flex justify-end space-x-2">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isLoading}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {user ? "Atualizar" : "Criar"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
```

## 5. Hooks Customizados

### 5.1 Hook para Gerenciamento de Usuários
```typescript
// src/hooks/useUsers.ts
import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"

interface User {
  id: string
  name: string
  email: string
  isActive: boolean
  createdAt: string
  lastLoginAt?: string
  userRoles: {
    role: {
      name: string
    }
  }[]
}

interface UseUsersOptions {
  page?: number
  limit?: number
  search?: string
}

interface UseUsersReturn {
  users: User[]
  total: number
  pages: number
  loading: boolean
  error: string | null
  refetch: () => void
  createUser: (data: any) => Promise<void>
  updateUser: (id: string, data: any) => Promise<void>
  deleteUser: (id: string) => Promise<void>
}

export function useUsers(options: UseUsersOptions = {}): UseUsersReturn {
  const { page = 1, limit = 10, search = "" } = options
  const { data: session } = useSession()
  const [users, setUsers] = useState<User[]>([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  const fetchUsers = async () => {
    if (!session) return
    
    setLoading(true)
    setError(null)
    
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(search && { search })
      })
      
      const response = await fetch(`/api/users?${params}`)
      
      if (!response.ok) {
        throw new Error("Erro ao carregar usuários")
      }
      
      const data = await response.json()
      setUsers(data.users)
      setTotal(data.pagination.total)
      setPages(data.pagination.pages)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido")
    } finally {
      setLoading(false)
    }
  }
  
  const createUser = async (userData: any) => {
    const response = await fetch("/api/users", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(userData)
    })
    
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || "Erro ao criar usuário")
    }
    
    await fetchUsers()
  }
  
  const updateUser = async (id: string, userData: any) => {
    const response = await fetch(`/api/users/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(userData)
    })
    
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || "Erro ao atualizar usuário")
    }
    
    await fetchUsers()
  }
  
  const deleteUser = async (id: string) => {
    const response = await fetch(`/api/users/${id}`, {
      method: "DELETE"
    })
    
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || "Erro ao excluir usuário")
    }
    
    await fetchUsers()
  }
  
  useEffect(() => {
    fetchUsers()
  }, [session, page, limit, search])
  
  return {
    users,
    total,
    pages,
    loading,
    error,
    refetch: fetchUsers,
    createUser,
    updateUser,
    deleteUser
  }
}
```

### 5.2 Hook para Permissões
```typescript
// src/hooks/usePermissions.ts
import { useSession } from "next-auth/react"
import { useMemo } from "react"

interface UsePermissionsReturn {
  hasPermission: (permission: string) => boolean
  hasRole: (role: string) => boolean
  hasAnyRole: (roles: string[]) => boolean
  hasAllRoles: (roles: string[]) => boolean
  hasAnyPermission: (permissions: string[]) => boolean
  hasAllPermissions: (permissions: string[]) => boolean
  permissions: string[]
  roles: string[]
  isAdmin: boolean
  isManager: boolean
  isUser: boolean
}

export function usePermissions(): UsePermissionsReturn {
  const { data: session } = useSession()
  
  const permissions = useMemo(() => {
    return session?.user?.permissions || []
  }, [session])
  
  const roles = useMemo(() => {
    return session?.user?.roles || []
  }, [session])
  
  const hasPermission = (permission: string): boolean => {
    return permissions.includes(permission)
  }
  
  const hasRole = (role: string): boolean => {
    return roles.includes(role)
  }
  
  const hasAnyRole = (rolesToCheck: string[]): boolean => {
    return rolesToCheck.some(role => roles.includes(role))
  }
  
  const hasAllRoles = (rolesToCheck: string[]): boolean => {
    return rolesToCheck.every(role => roles.includes(role))
  }
  
  const hasAnyPermission = (permissionsToCheck: string[]): boolean => {
    return permissionsToCheck.some(permission => permissions.includes(permission))
  }
  
  const hasAllPermissions = (permissionsToCheck: string[]): boolean => {
    return permissionsToCheck.every(permission => permissions.includes(permission))
  }
  
  const isAdmin = hasRole("admin")
  const isManager = hasRole("manager")
  const isUser = hasRole("user")
  
  return {
    hasPermission,
    hasRole,
    hasAnyRole,
    hasAllRoles,
    hasAnyPermission,
    hasAllPermissions,
    permissions,
    roles,
    isAdmin,
    isManager,
    isUser
  }
}
```

## 6. Páginas Exemplo

### 6.1 Página de Dashboard
```typescript
// src/app/(dashboard)/dashboard/page.tsx
import { Suspense } from "react"
import { requireAuth } from "@/lib/auth/permissions"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { Users, Shield, FileText, Activity } from "lucide-react"
import { prisma } from "@/lib/db"

async function getStats() {
  const [usersCount, rolesCount, auditLogsCount] = await Promise.all([
    prisma.user.count(),
    prisma.role.count(),
    prisma.auditLog.count({
      where: {
        createdAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // últimas 24h
        }
      }
    })
  ])
  
  return {
    usersCount,
    rolesCount,
    auditLogsCount
  }
}

function StatsCard({ title, value, description, icon: Icon }: {
  title: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}

export default async function DashboardPage() {
  await requireAuth()
  const stats = await getStats()
  
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Visão geral do sistema
        </p>
      </div>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <PermissionGuard permission="user:read">
          <StatsCard
            title="Total de Usuários"
            value={stats.usersCount}
            description="Usuários cadastrados no sistema"
            icon={Users}
          />
        </PermissionGuard>
        
        <PermissionGuard permission="role:read">
          <StatsCard
            title="Roles"
            value={stats.rolesCount}
            description="Papéis configurados"
            icon={Shield}
          />
        </PermissionGuard>
        
        <PermissionGuard permission="audit:read">
          <StatsCard
            title="Logs (24h)"
            value={stats.auditLogsCount}
            description="Atividades nas últimas 24h"
            icon={FileText}
          />
        </PermissionGuard>
        
        <StatsCard
          title="Sistema"
          value={1}
          description="Status: Online"
          icon={Activity}
        />
      </div>
      
      {/* Aqui você pode adicionar mais componentes como gráficos, tabelas recentes, etc. */}
    </div>
  )
}
```

### 6.2 Página de Usuários
```typescript
// src/app/(dashboard)/users/page.tsx
"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { UsersTable } from "@/components/tables/UsersTable"
import { UserForm } from "@/components/forms/UserForm"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useUsers } from "@/hooks/useUsers"
import { useDebounce } from "@/hooks/useDebounce"
import { Plus, Search } from "lucide-react"

export default function UsersPage() {
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  
  const debouncedSearch = useDebounce(search, 500)
  
  const {
    users,
    total,
    pages,
    loading,
    error,
    createUser,
    updateUser,
    deleteUser
  } = useUsers({
    page,
    search: debouncedSearch
  })
  
  const handleCreateUser = () => {
    setEditingUser(null)
    setShowForm(true)
  }
  
  const handleEditUser = (user) => {
    setEditingUser(user)
    setShowForm(true)
  }
  
  const handleFormSubmit = async (data) => {
    if (editingUser) {
      await updateUser(editingUser.id, data)
    } else {
      await createUser(data)
    }
    setShowForm(false)
    setEditingUser(null)
  }
  
  const handleDeleteUser = async (user) => {
    if (confirm(`Tem certeza que deseja excluir o usuário ${user.name}?`)) {
      await deleteUser(user.id)
    }
  }
  
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Usuários</h1>
          <p className="text-muted-foreground">
            Gerencie os usuários do sistema
          </p>
        </div>
        
        <PermissionGuard permission="user:create">
          <Button onClick={handleCreateUser}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Usuário
          </Button>
        </PermissionGuard>
      </div>
      
      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar usuários..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>
      
      {loading ? (
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900" />
        </div>
      ) : error ? (
        <div className="text-center py-8 text-red-500">{error}</div>
      ) : (
        <UsersTable
          users={users}
          onEdit={handleEditUser}
          onDelete={handleDeleteUser}
        />
      )}
      
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingUser ? "Editar Usuário" : "Novo Usuário"}
            </DialogTitle>
          </DialogHeader>
          <UserForm
            user={editingUser}
            roles={[]} // Você precisaria carregar os roles aqui
            onSubmit={handleFormSubmit}
            onCancel={() => setShowForm(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
```

---

Estes exemplos fornecem uma base sólida para implementar os componentes principais do sistema. Cada componente segue as melhores práticas do React e Next.js, incluindo:

- **TypeScript** para type safety
- **React Hook Form** para gerenciamento de formulários
- **Zod** para validação
- **shadcn/ui** para componentes de UI
- **Sistema de permissões** integrado
- **Hooks customizados** para lógica reutilizável
- **Padrões de loading e error handling**

Cada componente pode ser expandido e customizado conforme as necessidades específicas do projeto.