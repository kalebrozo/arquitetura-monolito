"use client"

import { useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Shield, Users, Key, BarChart3 } from "lucide-react"

export default function Home() {
  const { data: session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === "loading") return // Ainda carregando
    
    if (session) {
      router.push("/dashboard")
    }
  }, [session, status, router])

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  if (session) {
    return null // Redirecionando para dashboard
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center">
              <Shield className="h-8 w-8 text-blue-600 mr-3" />
              <h1 className="text-2xl font-bold text-gray-900">Monolito App</h1>
            </div>
            <Button onClick={() => router.push("/auth/signin")}>
              Entrar
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 sm:text-5xl md:text-6xl">
            Sistema de Gestão
            <span className="text-blue-600"> Monolítico</span>
          </h1>
          <p className="mt-3 max-w-md mx-auto text-base text-gray-500 sm:text-lg md:mt-5 md:text-xl md:max-w-3xl">
            Aplicação completa com autenticação, controle de acesso baseado em roles (RBAC), 
            auditoria e monitoramento integrados.
          </p>
          <div className="mt-5 max-w-md mx-auto sm:flex sm:justify-center md:mt-8">
            <Button 
              size="lg" 
              onClick={() => router.push("/auth/signin")}
              className="w-full sm:w-auto"
            >
              Acessar Sistema
            </Button>
          </div>
        </div>

        {/* Features */}
        <div className="mt-20">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-900">Funcionalidades</h2>
            <p className="mt-4 text-lg text-gray-600">
              Tudo que você precisa para gerenciar usuários e permissões
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="text-center">
              <CardHeader>
                <Users className="h-12 w-12 text-blue-600 mx-auto" />
                <CardTitle>Gestão de Usuários</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Crie, edite e gerencie usuários com facilidade. 
                  Controle de status e informações completas.
                </CardDescription>
              </CardContent>
            </Card>

            <Card className="text-center">
              <CardHeader>
                <Shield className="h-12 w-12 text-green-600 mx-auto" />
                <CardTitle>Controle RBAC</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Sistema completo de roles e permissões. 
                  Controle granular de acesso às funcionalidades.
                </CardDescription>
              </CardContent>
            </Card>

            <Card className="text-center">
              <CardHeader>
                <Key className="h-12 w-12 text-purple-600 mx-auto" />
                <CardTitle>Autenticação Segura</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  NextAuth.js integrado com criptografia bcrypt. 
                  Sessões seguras e gerenciamento de tokens.
                </CardDescription>
              </CardContent>
            </Card>

            <Card className="text-center">
              <CardHeader>
                <BarChart3 className="h-12 w-12 text-orange-600 mx-auto" />
                <CardTitle>Auditoria Completa</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Logs detalhados de todas as ações. 
                  Rastreamento completo para compliance e segurança.
                </CardDescription>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Tech Stack */}
        <div className="mt-20">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-900">Stack Tecnológica</h2>
            <p className="mt-4 text-lg text-gray-600">
              Construído com as melhores tecnologias modernas
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="bg-white p-6 rounded-lg shadow text-center">
              <h3 className="font-semibold text-gray-900">Next.js 14</h3>
              <p className="text-sm text-gray-600">React Framework</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow text-center">
              <h3 className="font-semibold text-gray-900">TypeScript</h3>
              <p className="text-sm text-gray-600">Type Safety</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow text-center">
              <h3 className="font-semibold text-gray-900">Prisma</h3>
              <p className="text-sm text-gray-600">Database ORM</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow text-center">
              <h3 className="font-semibold text-gray-900">PostgreSQL</h3>
              <p className="text-sm text-gray-600">Database</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow text-center">
              <h3 className="font-semibold text-gray-900">NextAuth.js</h3>
              <p className="text-sm text-gray-600">Authentication</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow text-center">
              <h3 className="font-semibold text-gray-900">Tailwind CSS</h3>
              <p className="text-sm text-gray-600">Styling</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow text-center">
              <h3 className="font-semibold text-gray-900">shadcn/ui</h3>
              <p className="text-sm text-gray-600">UI Components</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow text-center">
              <h3 className="font-semibold text-gray-900">Docker</h3>
              <p className="text-sm text-gray-600">Containerization</p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-gray-600">
            <p>&copy; 2024 Monolito App. Desenvolvido com Next.js e TypeScript.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
