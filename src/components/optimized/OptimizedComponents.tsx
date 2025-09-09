'use client';

import React, { memo, useMemo, useCallback, lazy, Suspense } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Users, Activity, TrendingUp, Database } from 'lucide-react';

// Lazy loading de componentes pesados
const LazyChart = lazy(() => import('recharts').then(module => ({ default: module.LineChart })));
const LazyBarChart = lazy(() => import('recharts').then(module => ({ default: module.BarChart })));
const LazyPieChart = lazy(() => import('recharts').then(module => ({ default: module.PieChart })));

// Componente de loading otimizado
const ChartSkeleton = memo(() => (
  <div className="space-y-3">
    <Skeleton className="h-4 w-full" />
    <Skeleton className="h-32 w-full" />
    <div className="flex space-x-2">
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-4 w-16" />
    </div>
  </div>
));

// Interface para props de estatísticas
interface StatsCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: React.ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
}

// Componente de card de estatísticas otimizado
export const OptimizedStatsCard = memo<StatsCardProps>(({ 
  title, 
  value, 
  description, 
  icon, 
  trend, 
  className 
}) => {
  const formattedValue = useMemo(() => {
    if (typeof value === 'number') {
      return value.toLocaleString('pt-BR');
    }
    return value;
  }, [value]);

  const trendColor = useMemo(() => {
    if (!trend) return '';
    return trend.isPositive ? 'text-green-600' : 'text-red-600';
  }, [trend]);

  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="h-4 w-4 text-muted-foreground">{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{formattedValue}</div>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
        {trend && (
          <div className={`text-xs ${trendColor} flex items-center mt-1`}>
            <span>{trend.isPositive ? '↗' : '↘'}</span>
            <span className="ml-1">{Math.abs(trend.value)}%</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

OptimizedStatsCard.displayName = 'OptimizedStatsCard';

// Interface para dados de usuário
interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  status: 'active' | 'inactive' | 'pending';
  lastLogin?: Date;
}

interface OptimizedUserTableProps {
  users: User[];
  onUserClick?: (user: User) => void;
  onUserEdit?: (user: User) => void;
  onUserDelete?: (user: User) => void;
  loading?: boolean;
}

// Componente de linha de usuário otimizado
const OptimizedUserRow = memo<{
  user: User;
  onUserClick?: (user: User) => void;
  onUserEdit?: (user: User) => void;
  onUserDelete?: (user: User) => void;
}>(({ user, onUserClick, onUserEdit, onUserDelete }) => {
  const handleClick = useCallback(() => {
    onUserClick?.(user);
  }, [user, onUserClick]);

  const handleEdit = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onUserEdit?.(user);
  }, [user, onUserEdit]);

  const handleDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onUserDelete?.(user);
  }, [user, onUserDelete]);

  const statusColor = useMemo(() => {
    switch (user.status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'inactive': return 'bg-red-100 text-red-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  }, [user.status]);

  const lastLoginFormatted = useMemo(() => {
    if (!user.lastLogin) return 'Nunca';
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(user.lastLogin));
  }, [user.lastLogin]);

  return (
    <TableRow 
      className="cursor-pointer hover:bg-muted/50" 
      onClick={handleClick}
    >
      <TableCell className="font-medium">{user.name}</TableCell>
      <TableCell>{user.email}</TableCell>
      <TableCell>
        <Badge className={statusColor}>
          {user.status}
        </Badge>
      </TableCell>
      <TableCell>{user.role}</TableCell>
      <TableCell>{lastLoginFormatted}</TableCell>
      <TableCell>
        <div className="flex space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleEdit}
          >
            Editar
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDelete}
          >
            Excluir
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
});

OptimizedUserRow.displayName = 'OptimizedUserRow';

// Tabela de usuários otimizada
export const OptimizedUserTable = memo<OptimizedUserTableProps>(({ 
  users, 
  onUserClick, 
  onUserEdit, 
  onUserDelete, 
  loading = false 
}) => {
  const memoizedRows = useMemo(() => {
    return users.map(user => (
      <OptimizedUserRow
        key={user.id}
        user={user}
        onUserClick={onUserClick}
        onUserEdit={onUserEdit}
        onUserDelete={onUserDelete}
      />
    ));
  }, [users, onUserClick, onUserEdit, onUserDelete]);

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nome</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Função</TableHead>
          <TableHead>Último Login</TableHead>
          <TableHead>Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {memoizedRows}
      </TableBody>
    </Table>
  );
});

OptimizedUserTable.displayName = 'OptimizedUserTable';

// Interface para dados de gráfico
interface ChartData {
  name: string;
  value: number;
  [key: string]: any;
}

interface OptimizedChartProps {
  data: ChartData[];
  type: 'line' | 'bar' | 'pie';
  width?: number;
  height?: number;
  className?: string;
}

// Componente de gráfico otimizado com lazy loading
export const OptimizedChart = memo<OptimizedChartProps>(({ 
  data, 
  type, 
  width = 400, 
  height = 300, 
  className 
}) => {
  const chartProps = useMemo(() => ({
    width,
    height,
    data,
    margin: { top: 5, right: 30, left: 20, bottom: 5 }
  }), [data, width, height]);

  const renderChart = useCallback(() => {
    switch (type) {
      case 'line':
        return (
          <Suspense fallback={<ChartSkeleton />}>
            <LazyChart {...chartProps}>
              {/* Configurações do gráfico de linha */}
            </LazyChart>
          </Suspense>
        );
      case 'bar':
        return (
          <Suspense fallback={<ChartSkeleton />}>
            <LazyBarChart {...chartProps}>
              {/* Configurações do gráfico de barras */}
            </LazyBarChart>
          </Suspense>
        );
      case 'pie':
        return (
          <Suspense fallback={<ChartSkeleton />}>
            <LazyPieChart {...chartProps}>
              {/* Configurações do gráfico de pizza */}
            </LazyPieChart>
          </Suspense>
        );
      default:
        return <div>Tipo de gráfico não suportado</div>;
    }
  }, [type, chartProps]);

  return (
    <div className={className}>
      {renderChart()}
    </div>
  );
});

OptimizedChart.displayName = 'OptimizedChart';

// Hook otimizado para filtros
export function useOptimizedFilters<T>(data: T[], filterFn: (item: T, filters: any) => boolean) {
  const [filters, setFilters] = React.useState<any>({});

  const filteredData = useMemo(() => {
    if (Object.keys(filters).length === 0) return data;
    return data.filter(item => filterFn(item, filters));
  }, [data, filters, filterFn]);

  const updateFilter = useCallback((key: string, value: any) => {
    setFilters((prev: any) => ({
      ...prev,
      [key]: value
    }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({});
  }, []);

  return {
    filteredData,
    filters,
    updateFilter,
    clearFilters
  };
}

// Hook otimizado para paginação
export function useOptimizedPagination<T>(data: T[], itemsPerPage: number = 10) {
  const [currentPage, setCurrentPage] = React.useState(1);

  const totalPages = useMemo(() => {
    return Math.ceil(data.length / itemsPerPage);
  }, [data.length, itemsPerPage]);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return data.slice(startIndex, endIndex);
  }, [data, currentPage, itemsPerPage]);

  const goToPage = useCallback((page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  }, [totalPages]);

  const nextPage = useCallback(() => {
    goToPage(currentPage + 1);
  }, [currentPage, goToPage]);

  const prevPage = useCallback(() => {
    goToPage(currentPage - 1);
  }, [currentPage, goToPage]);

  return {
    currentPage,
    totalPages,
    paginatedData,
    goToPage,
    nextPage,
    prevPage,
    hasNextPage: currentPage < totalPages,
    hasPrevPage: currentPage > 1
  };
}

// Componente de dashboard otimizado
interface OptimizedDashboardProps {
  stats: {
    totalUsers: number;
    activeUsers: number;
    totalSessions: number;
    securityAlerts: number;
  };
  users: User[];
  chartData: ChartData[];
  loading?: boolean;
}

export const OptimizedDashboard = memo<OptimizedDashboardProps>(({ 
  stats, 
  users, 
  chartData, 
  loading = false 
}) => {
  const statsCards = useMemo(() => [
    {
      title: 'Total de Usuários',
      value: stats.totalUsers,
      icon: <Users className="h-4 w-4" />,
      description: 'Usuários registrados'
    },
    {
      title: 'Usuários Ativos',
      value: stats.activeUsers,
      icon: <Activity className="h-4 w-4" />,
      description: 'Últimas 24 horas'
    },
    {
      title: 'Sessões Ativas',
      value: stats.totalSessions,
      icon: <TrendingUp className="h-4 w-4" />,
      description: 'Sessões em andamento'
    },
    {
      title: 'Alertas de Segurança',
      value: stats.securityAlerts,
      icon: <Database className="h-4 w-4" />,
      description: 'Alertas pendentes'
    }
  ], [stats]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cards de Estatísticas */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statsCards.map((card, index) => (
          <OptimizedStatsCard
            key={index}
            title={card.title}
            value={card.value}
            icon={card.icon}
            description={card.description}
          />
        ))}
      </div>

      {/* Gráfico */}
      <Card>
        <CardHeader>
          <CardTitle>Atividade dos Usuários</CardTitle>
          <CardDescription>
            Visualização da atividade dos usuários ao longo do tempo
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OptimizedChart
            data={chartData}
            type="line"
            width={800}
            height={300}
          />
        </CardContent>
      </Card>

      {/* Tabela de Usuários */}
      <Card>
        <CardHeader>
          <CardTitle>Usuários Recentes</CardTitle>
          <CardDescription>
            Lista dos usuários mais recentes do sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OptimizedUserTable users={users.slice(0, 10)} />
        </CardContent>
      </Card>
    </div>
  );
});

OptimizedDashboard.displayName = 'OptimizedDashboard';