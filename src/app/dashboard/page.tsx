"use client"

import { useState, useCallback, useMemo, memo } from "react"
import { AuthGuard } from "@/components/auth/auth-guard"
import { useAuth } from "@/hooks/use-auth"
import { useDashboardStats, useDashboardOverview, useDashboardCharts } from "@/hooks/use-dashboard-stats"
import { signOut } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LogOut, User, Shield, Key, Users, FileText, TrendingUp, Activity, BarChart3 } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts'

export default function DashboardPage() {
  return (
    <AuthGuard requiredPermissions={["dashboard.read"]}>
      <DashboardContent />
    </AuthGuard>
  )
}



// Componente de card de estatística memoizado
const StatCard = memo<{
  title: string;
  value: string | number;
  icon: React.ReactNode;
  description?: string;
}>(({ title, value, icon, description }) => (
  <Card>
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium">{title}</CardTitle>
      {icon}
    </CardHeader>
    <CardContent>
      <div className="text-2xl font-bold">{value}</div>
      {description && (
        <p className="text-xs text-muted-foreground mt-1">{description}</p>
      )}
    </CardContent>
  </Card>
));

StatCard.displayName = 'StatCard';

function DashboardContent() {
  const { user } = useAuth()
  const router = useRouter()
  const [period, setPeriod] = useState('30')

  // Hook otimizado para estatísticas
  const { stats, loading, error, refetch, isStale } = useDashboardStats({
    period,
    refreshInterval: 5 * 60 * 1000, // 5 minutos
    enabled: true
  })

  // Hooks para dados específicos memoizados
  const overview = useDashboardOverview(stats)
  const charts = useDashboardCharts(stats)

  const handleSignOut = useCallback(() => {
    signOut({ callbackUrl: "/auth/signin" })
  }, [])

  const handlePeriodChange = useCallback((newPeriod: string) => {
    setPeriod(newPeriod)
  }, [])

  const handleRefresh = useCallback(() => {
    refetch()
  }, [refetch])

  const COLORS = useMemo(() => ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'], [])

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-gray-600 mt-1">
              Bem-vindo ao sistema, {user?.name || user?.email}
            </p>
          </div>
          <Button onClick={handleSignOut} variant="outline">
            <LogOut className="h-4 w-4 mr-2" />
            Sair
          </Button>
        </div>

        {/* User Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* User Info */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Informações do Usuário
              </CardTitle>
              <User className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="text-sm">
                  <strong>Email:</strong> {user?.email}
                </p>
                <p className="text-sm">
                  <strong>Nome:</strong> {user?.name || "Não informado"}
                </p>
                <p className="text-sm">
                  <strong>Status:</strong> Ativo
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Roles */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Funções (Roles)
              </CardTitle>
              <Shield className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">
                  ADMIN
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Permissions Count */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Permissões
              </CardTitle>
              <Key className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                5
              </div>
              <p className="text-xs text-muted-foreground">
                permissões ativas
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Permissions List */}
        <Card>
          <CardHeader>
            <CardTitle>Suas Permissões</CardTitle>
            <CardDescription>
              Lista de todas as permissões que você possui no sistema
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              <Badge variant="outline" className="justify-start">
                dashboard.read
              </Badge>
              <Badge variant="outline" className="justify-start">
                users.read
              </Badge>
              <Badge variant="outline" className="justify-start">
                roles.read
              </Badge>
              <Badge variant="outline" className="justify-start">
                permissions.read
              </Badge>
              <Badge variant="outline" className="justify-start">
                audit.read
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Estatísticas e Métricas */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-bold">Estatísticas do Sistema</h2>
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Selecionar período" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Últimos 7 dias</SelectItem>
                <SelectItem value="30">Últimos 30 dias</SelectItem>
                <SelectItem value="90">Últimos 90 dias</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {[...Array(4)].map((_, i) => (
                <Card key={i} className="p-6">
                  <div className="animate-pulse">
                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                    <div className="h-8 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </Card>
              ))}
            </div>
          ) : stats ? (
            <>
              {/* Cards de Estatísticas */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <Card className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total de Usuários</p>
                      <p className="text-3xl font-bold">{stats.overview.totalUsers}</p>
                    </div>
                    <Users className="h-8 w-8 text-blue-600" />
                  </div>
                </Card>

                <Card className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Roles Ativas</p>
                      <p className="text-3xl font-bold">{stats.overview.totalRoles}</p>
                    </div>
                    <Shield className="h-8 w-8 text-green-600" />
                  </div>
                </Card>

                <Card className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Permissões</p>
                      <p className="text-3xl font-bold">{stats.overview.totalPermissions}</p>
                    </div>
                    <Key className="h-8 w-8 text-purple-600" />
                  </div>
                </Card>

                <Card className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Logs de Auditoria</p>
                      <p className="text-3xl font-bold">{stats.overview.totalAuditLogs}</p>
                    </div>
                    <FileText className="h-8 w-8 text-orange-600" />
                  </div>
                </Card>
              </div>

              {/* Gráficos */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* Atividade por Dia */}
                <Card className="p-6">
                  <div className="flex items-center mb-4">
                    <Activity className="h-5 w-5 mr-2" />
                    <h3 className="text-lg font-semibold">Atividade por Dia</h3>
                  </div>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={stats.activityByDay}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Line type="monotone" dataKey="count" stroke="#8884d8" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </Card>

                {/* Usuários por Status */}
                <Card className="p-6">
                  <div className="flex items-center mb-4">
                    <BarChart3 className="h-5 w-5 mr-2" />
                    <h3 className="text-lg font-semibold">Usuários por Status</h3>
                  </div>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={stats.usersByStatus}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ status, count }) => `${status}: ${count}`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="count"
                      >
                        {stats.usersByStatus.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </Card>

                {/* Crescimento de Usuários */}
                <Card className="p-6">
                  <div className="flex items-center mb-4">
                    <TrendingUp className="h-5 w-5 mr-2" />
                    <h3 className="text-lg font-semibold">Crescimento de Usuários</h3>
                  </div>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={stats.userGrowth}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="count" fill="#82ca9d" />
                    </BarChart>
                  </ResponsiveContainer>
                </Card>

                {/* Top Ações */}
                <Card className="p-6">
                  <h3 className="text-lg font-semibold mb-4">Ações Mais Comuns</h3>
                  <div className="space-y-3">
                    {stats.topActions.map((action, index) => (
                      <div key={index} className="flex justify-between items-center">
                        <span className="text-sm font-medium">{action.action}</span>
                        <span className="text-sm text-gray-600">{action.count}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {/* Logs Recentes */}
              <Card className="p-6 mb-8">
                <h3 className="text-lg font-semibold mb-4">Logs Recentes</h3>
                <div className="space-y-3">
                  {stats.recentAuditLogs.map((log, index) => (
                    <div key={index} className="flex justify-between items-center p-3 bg-gray-50 rounded">
                      <div>
                        <p className="text-sm font-medium">{log.action}</p>
                        <p className="text-xs text-gray-600">{log.resource}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-600">{log.user?.name || 'Sistema'}</p>
                        <p className="text-xs text-gray-500">{new Date(log.createdAt).toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          ) : (
            <Card className="p-6">
              <p className="text-center text-gray-600">Erro ao carregar estatísticas</p>
            </Card>
          )}
        </div>

        {/* Quick Actions */}
        <div className="mt-8">
          <h2 className="text-xl font-semibold mb-4">Ações Rápidas</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.push('/admin/users')}>
              <CardContent className="p-6 text-center">
                <Users className="h-8 w-8 mx-auto mb-2 text-blue-500" />
                <h3 className="font-medium">Gerenciar Usuários</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Visualizar e gerenciar usuários
                </p>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.push('/admin/roles')}>
              <CardContent className="p-6 text-center">
                <Shield className="h-8 w-8 mx-auto mb-2 text-green-500" />
                <h3 className="font-medium">Gerenciar Roles</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Configurar funções e permissões
                </p>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow">
              <CardContent className="p-6 text-center">
                <Key className="h-8 w-8 mx-auto mb-2 text-purple-500" />
                <h3 className="font-medium">Permissões</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Visualizar todas as permissões
                </p>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.push('/admin/audit')}>
              <CardContent className="p-6 text-center">
                <FileText className="h-8 w-8 mx-auto mb-2 text-red-500" />
                <h3 className="font-medium">Logs de Auditoria</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Visualizar atividades do sistema
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}