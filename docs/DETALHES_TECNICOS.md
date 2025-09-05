# Detalhes Técnicos - Sistema Base Monolítico

## 1. Schema do Banco de Dados (Prisma)

### 1.1 Schema Completo
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// Usuários do sistema
model User {
  id          String   @id @default(cuid())
  email       String   @unique
  username    String?  @unique
  name        String?
  password    String
  emailVerified DateTime?
  image       String?
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  lastLoginAt DateTime?
  
  // Relacionamentos
  userRoles   UserRole[]
  sessions    Session[]
  auditLogs   AuditLog[]
  
  @@map("users")
}

// Papéis/Funções
model Role {
  id          String   @id @default(cuid())
  name        String   @unique
  description String?
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Relacionamentos
  userRoles       UserRole[]
  rolePermissions RolePermission[]
  
  @@map("roles")
}

// Permissões
model Permission {
  id          String   @id @default(cuid())
  name        String   @unique
  resource    String   // ex: "user", "role", "audit"
  action      String   // ex: "create", "read", "update", "delete"
  description String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Relacionamentos
  rolePermissions RolePermission[]
  
  @@unique([resource, action])
  @@map("permissions")
}

// Relacionamento Usuário-Papel (N:N)
model UserRole {
  id        String   @id @default(cuid())
  userId    String
  roleId    String
  assignedAt DateTime @default(now())
  assignedBy String?
  expiresAt  DateTime?
  
  // Relacionamentos
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  role Role @relation(fields: [roleId], references: [id], onDelete: Cascade)
  
  @@unique([userId, roleId])
  @@map("user_roles")
}

// Relacionamento Papel-Permissão (N:N)
model RolePermission {
  id           String   @id @default(cuid())
  roleId       String
  permissionId String
  grantedAt    DateTime @default(now())
  grantedBy    String?
  
  // Relacionamentos
  role       Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)
  
  @@unique([roleId, permissionId])
  @@map("role_permissions")
}

// Sessões de usuário
model Session {
  id           String   @id @default(cuid())
  sessionToken String   @unique
  userId       String
  expires      DateTime
  ipAddress    String?
  userAgent    String?
  createdAt    DateTime @default(now())
  
  // Relacionamentos
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@map("sessions")
}

// Logs de auditoria
model AuditLog {
  id          String   @id @default(cuid())
  userId      String?
  action      String   // ex: "CREATE_USER", "UPDATE_ROLE", "LOGIN"
  resource    String   // ex: "user", "role", "session"
  resourceId  String?
  oldValues   Json?
  newValues   Json?
  ipAddress   String?
  userAgent   String?
  success     Boolean  @default(true)
  errorMessage String?
  metadata    Json?
  createdAt   DateTime @default(now())
  
  // Relacionamentos
  user User? @relation(fields: [userId], references: [id], onDelete: SetNull)
  
  @@index([userId])
  @@index([action])
  @@index([resource])
  @@index([createdAt])
  @@map("audit_logs")
}

// Configurações do sistema
model SystemConfig {
  id        String   @id @default(cuid())
  key       String   @unique
  value     String
  type      String   @default("string") // string, number, boolean, json
  description String?
  isPublic  Boolean  @default(false)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  @@map("system_configs")
}
```

## 2. Sistema de Autenticação (NextAuth.js)

### 2.1 Configuração NextAuth
```typescript
// src/lib/auth.ts
import { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "@/lib/db"
import bcrypt from "bcryptjs"
import { z } from "zod"

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        try {
          const { email, password } = loginSchema.parse(credentials)
          
          const user = await prisma.user.findUnique({
            where: { email },
            include: {
              userRoles: {
                include: {
                  role: {
                    include: {
                      rolePermissions: {
                        include: {
                          permission: true
                        }
                      }
                    }
                  }
                }
              }
            }
          })
          
          if (!user || !user.isActive) {
            return null
          }
          
          const isValidPassword = await bcrypt.compare(password, user.password)
          
          if (!isValidPassword) {
            return null
          }
          
          // Atualizar último login
          await prisma.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() }
          })
          
          // Log de auditoria
          await prisma.auditLog.create({
            data: {
              userId: user.id,
              action: "LOGIN",
              resource: "session",
              success: true
            }
          })
          
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            image: user.image,
            roles: user.userRoles.map(ur => ur.role.name),
            permissions: user.userRoles.flatMap(ur => 
              ur.role.rolePermissions.map(rp => 
                `${rp.permission.resource}:${rp.permission.action}`
              )
            )
          }
        } catch (error) {
          console.error("Auth error:", error)
          return null
        }
      }
    })
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 dias
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.roles = user.roles
        token.permissions = user.permissions
      }
      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.sub
        session.user.roles = token.roles as string[]
        session.user.permissions = token.permissions as string[]
      }
      return session
    }
  },
  pages: {
    signIn: "/auth/signin",
    signUp: "/auth/signup",
    error: "/auth/error",
  },
  events: {
    async signOut({ token }) {
      if (token?.sub) {
        await prisma.auditLog.create({
          data: {
            userId: token.sub,
            action: "LOGOUT",
            resource: "session",
            success: true
          }
        })
      }
    }
  }
}
```

### 2.2 Middleware de Autorização
```typescript
// src/lib/auth/permissions.ts
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"

export async function requireAuth() {
  const session = await getServerSession(authOptions)
  
  if (!session) {
    redirect("/auth/signin")
  }
  
  return session
}

export async function requirePermission(permission: string) {
  const session = await requireAuth()
  
  if (!session.user.permissions?.includes(permission)) {
    throw new Error("Insufficient permissions")
  }
  
  return session
}

export async function requireRole(role: string) {
  const session = await requireAuth()
  
  if (!session.user.roles?.includes(role)) {
    throw new Error("Insufficient role")
  }
  
  return session
}

// Hook para componentes
export function usePermissions() {
  const { data: session } = useSession()
  
  const hasPermission = (permission: string) => {
    return session?.user.permissions?.includes(permission) ?? false
  }
  
  const hasRole = (role: string) => {
    return session?.user.roles?.includes(role) ?? false
  }
  
  const hasAnyRole = (roles: string[]) => {
    return roles.some(role => hasRole(role))
  }
  
  return {
    hasPermission,
    hasRole,
    hasAnyRole,
    permissions: session?.user.permissions ?? [],
    roles: session?.user.roles ?? []
  }
}
```

## 3. Sistema de Logs e Auditoria

### 3.1 Logger Winston
```typescript
// src/lib/logger.ts
import winston from "winston"
import path from "path"

const logDir = "logs"

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: "monolito-app" },
  transports: [
    // Arquivo para erros
    new winston.transports.File({
      filename: path.join(logDir, "error.log"),
      level: "error",
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    // Arquivo para todos os logs
    new winston.transports.File({
      filename: path.join(logDir, "combined.log"),
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  ],
})

// Em desenvolvimento, também log no console
if (process.env.NODE_ENV !== "production") {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    })
  )
}

export { logger }

// Utilitários de log
export const logAudit = async (data: {
  userId?: string
  action: string
  resource: string
  resourceId?: string
  oldValues?: any
  newValues?: any
  ipAddress?: string
  userAgent?: string
  success?: boolean
  errorMessage?: string
  metadata?: any
}) => {
  try {
    await prisma.auditLog.create({ data })
    logger.info("Audit log created", data)
  } catch (error) {
    logger.error("Failed to create audit log", { error, data })
  }
}
```

### 3.2 Interceptador de Auditoria
```typescript
// src/lib/audit/interceptor.ts
import { NextRequest } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { logAudit } from "@/lib/logger"

export async function auditMiddleware(
  request: NextRequest,
  action: string,
  resource: string,
  resourceId?: string,
  oldValues?: any,
  newValues?: any
) {
  try {
    const session = await getServerSession(authOptions)
    const ipAddress = request.ip || request.headers.get("x-forwarded-for") || "unknown"
    const userAgent = request.headers.get("user-agent") || "unknown"
    
    await logAudit({
      userId: session?.user?.id,
      action,
      resource,
      resourceId,
      oldValues,
      newValues,
      ipAddress,
      userAgent,
      success: true
    })
  } catch (error) {
    console.error("Audit middleware error:", error)
  }
}
```

## 4. Validações com Zod

### 4.1 Schemas de Validação
```typescript
// src/lib/validations/auth.ts
import { z } from "zod"

export const signUpSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  email: z.string().email("Email inválido"),
  password: z
    .string()
    .min(8, "Senha deve ter pelo menos 8 caracteres")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, "Senha deve conter ao menos uma letra minúscula, uma maiúscula e um número"),
  confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
  message: "Senhas não coincidem",
  path: ["confirmPassword"]
})

export const signInSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(1, "Senha é obrigatória")
})

export const updateProfileSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres").optional(),
  email: z.string().email("Email inválido").optional(),
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(8, "Senha deve ter pelo menos 8 caracteres")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, "Senha deve conter ao menos uma letra minúscula, uma maiúscula e um número")
    .optional()
}).refine((data) => {
  if (data.newPassword && !data.currentPassword) {
    return false
  }
  return true
}, {
  message: "Senha atual é obrigatória para alterar a senha",
  path: ["currentPassword"]
})
```

### 4.2 Schemas para RBAC
```typescript
// src/lib/validations/rbac.ts
import { z } from "zod"

export const createRoleSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  description: z.string().optional()
})

export const createPermissionSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  resource: z.string().min(1, "Recurso é obrigatório"),
  action: z.enum(["create", "read", "update", "delete", "manage"]),
  description: z.string().optional()
})

export const assignRoleSchema = z.object({
  userId: z.string().cuid(),
  roleId: z.string().cuid(),
  expiresAt: z.date().optional()
})
```

## 5. API Routes Exemplo

### 5.1 API de Usuários
```typescript
// src/app/api/users/route.ts
import { NextRequest, NextResponse } from "next/server"
import { requirePermission } from "@/lib/auth/permissions"
import { prisma } from "@/lib/db"
import { auditMiddleware } from "@/lib/audit/interceptor"
import { logger } from "@/lib/logger"

export async function GET(request: NextRequest) {
  try {
    await requirePermission("user:read")
    
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    
    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } }
          ]
        }
      : {}
    
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          createdAt: true,
          lastLoginAt: true,
          userRoles: {
            include: {
              role: true
            }
          }
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" }
      }),
      prisma.user.count({ where })
    ])
    
    return NextResponse.json({
      users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    logger.error("Error fetching users", { error })
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requirePermission("user:create")
    const body = await request.json()
    
    // Validação seria feita aqui
    
    const user = await prisma.user.create({
      data: {
        ...body,
        password: await bcrypt.hash(body.password, 12)
      }
    })
    
    await auditMiddleware(
      request,
      "CREATE_USER",
      "user",
      user.id,
      null,
      { email: user.email, name: user.name }
    )
    
    return NextResponse.json(
      { message: "Usuário criado com sucesso", userId: user.id },
      { status: 201 }
    )
  } catch (error) {
    logger.error("Error creating user", { error })
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
```

## 6. Componentes de UI Base

### 6.1 Guard de Permissão
```typescript
// src/components/auth/PermissionGuard.tsx
"use client"

import { usePermissions } from "@/lib/auth/permissions"
import { ReactNode } from "react"

interface PermissionGuardProps {
  permission?: string
  role?: string
  fallback?: ReactNode
  children: ReactNode
}

export function PermissionGuard({
  permission,
  role,
  fallback = null,
  children
}: PermissionGuardProps) {
  const { hasPermission, hasRole } = usePermissions()
  
  const hasAccess = permission ? hasPermission(permission) : hasRole(role!)
  
  if (!hasAccess) {
    return <>{fallback}</>
  }
  
  return <>{children}</>
}
```

### 6.2 Layout com Sidebar
```typescript
// src/components/layout/DashboardLayout.tsx
import { Sidebar } from "./Sidebar"
import { Header } from "./Header"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <div className="flex h-screen bg-gray-100">
      <PermissionGuard permission="dashboard:read">
        <Sidebar />
      </PermissionGuard>
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-100 p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
```

## 7. Seed Data

### 7.1 Script de Seed
```typescript
// prisma/seed.ts
import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  // Criar permissões básicas
  const permissions = await Promise.all([
    // Usuários
    prisma.permission.create({
      data: { name: "Criar Usuário", resource: "user", action: "create" }
    }),
    prisma.permission.create({
      data: { name: "Visualizar Usuário", resource: "user", action: "read" }
    }),
    prisma.permission.create({
      data: { name: "Editar Usuário", resource: "user", action: "update" }
    }),
    prisma.permission.create({
      data: { name: "Excluir Usuário", resource: "user", action: "delete" }
    }),
    
    // Roles
    prisma.permission.create({
      data: { name: "Gerenciar Roles", resource: "role", action: "manage" }
    }),
    
    // Dashboard
    prisma.permission.create({
      data: { name: "Acessar Dashboard", resource: "dashboard", action: "read" }
    }),
    
    // Auditoria
    prisma.permission.create({
      data: { name: "Visualizar Logs", resource: "audit", action: "read" }
    })
  ])
  
  // Criar roles
  const adminRole = await prisma.role.create({
    data: {
      name: "admin",
      description: "Administrador do sistema"
    }
  })
  
  const managerRole = await prisma.role.create({
    data: {
      name: "manager",
      description: "Gerente"
    }
  })
  
  const userRole = await prisma.role.create({
    data: {
      name: "user",
      description: "Usuário comum"
    }
  })
  
  // Atribuir todas as permissões ao admin
  await Promise.all(
    permissions.map(permission =>
      prisma.rolePermission.create({
        data: {
          roleId: adminRole.id,
          permissionId: permission.id
        }
      })
    )
  )
  
  // Atribuir permissões limitadas ao manager
  const managerPermissions = permissions.filter(p => 
    p.resource !== "role" && p.action !== "delete"
  )
  
  await Promise.all(
    managerPermissions.map(permission =>
      prisma.rolePermission.create({
        data: {
          roleId: managerRole.id,
          permissionId: permission.id
        }
      })
    )
  )
  
  // Atribuir apenas leitura ao usuário comum
  const userPermissions = permissions.filter(p => 
    p.action === "read" && p.resource === "dashboard"
  )
  
  await Promise.all(
    userPermissions.map(permission =>
      prisma.rolePermission.create({
        data: {
          roleId: userRole.id,
          permissionId: permission.id
        }
      })
    )
  )
  
  // Criar usuário admin
  const adminUser = await prisma.user.create({
    data: {
      email: "admin@monolito.com",
      name: "Administrador",
      password: await bcrypt.hash("admin123", 12),
      emailVerified: new Date()
    }
  })
  
  // Atribuir role admin ao usuário
  await prisma.userRole.create({
    data: {
      userId: adminUser.id,
      roleId: adminRole.id
    }
  })
  
  console.log("Seed completed successfully!")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
```

---

Este documento complementa o plano principal com detalhes técnicos específicos para implementação. Cada seção pode ser expandida conforme necessário durante o desenvolvimento.