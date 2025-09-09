'use client';

import React, { useState, memo, useCallback, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useCacheStats, useCacheInvalidation } from '@/hooks/use-cache';
import { Trash2, RefreshCw, Database, Clock, Tag, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

interface CacheStats {
  totalKeys: number;
  memoryUsage: string;
  hitRate: number;
  missRate: number;
  operations: {
    gets: number;
    sets: number;
    deletes: number;
  };
  topKeys: Array<{
    key: string;
    hits: number;
    lastAccess: string;
  }>;
}

// Componente de estatística memoizado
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

// Componente de chave de cache memoizado
const CacheKeyItem = memo<{
  item: { key: string; hits: number; lastAccess: string };
  index: number;
}>(({ item, index }) => (
  <div key={index} className="flex items-center justify-between p-2 border rounded">
    <div className="flex-1">
      <code className="text-sm bg-muted px-2 py-1 rounded">
        {item.key}
      </code>
    </div>
    <div className="flex items-center gap-2">
      <Badge variant="secondary">
        {item.hits} hits
      </Badge>
      <span className="text-xs text-muted-foreground">
        {new Date(item.lastAccess).toLocaleString()}
      </span>
    </div>
  </div>
));

CacheKeyItem.displayName = 'CacheKeyItem';

export function CacheManager() {
  const [tagsToInvalidate, setTagsToInvalidate] = useState('');
  const [patternToInvalidate, setPatternToInvalidate] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const { data: cacheStats, refetch: refetchStats, isLoading: statsLoading } = useCacheStats();
  const { invalidateCache } = useCacheInvalidation();

  const handleInvalidateByTags = useCallback(async () => {
    if (!tagsToInvalidate.trim()) {
      toast.error('Por favor, insira pelo menos uma tag');
      return;
    }

    setIsLoading(true);
    try {
      const tags = tagsToInvalidate.split(',').map(tag => tag.trim()).filter(Boolean);
      await invalidateCache(tags);
      toast.success(`Cache invalidado para ${tags.length} tag(s)`);
      setTagsToInvalidate('');
      refetchStats();
    } catch (error) {
      toast.error('Erro ao invalidar cache');
      console.error('Cache invalidation error:', error);
    } finally {
      setIsLoading(false);
    }
  }, [tagsToInvalidate, invalidateCache, refetchStats]);

  const handleInvalidateByPattern = useCallback(async () => {
    if (!patternToInvalidate.trim()) {
      toast.error('Por favor, insira um padrão');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/cache/invalidate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          tags: [], 
          pattern: patternToInvalidate 
        }),
      });

      if (!response.ok) {
        throw new Error('Falha ao invalidar por padrão');
      }

      const result = await response.json();
      toast.success(`Cache invalidado: ${result.invalidatedCount} chaves`);
      setPatternToInvalidate('');
      refetchStats();
    } catch (error) {
      toast.error('Erro ao invalidar cache por padrão');
      console.error('Pattern invalidation error:', error);
    } finally {
      setIsLoading(false);
    }
  }, [patternToInvalidate, refetchStats]);

  const handleClearAllCache = useCallback(async () => {
    if (!confirm('Tem certeza que deseja limpar todo o cache? Esta ação não pode ser desfeita.')) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/cache/invalidate', {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Falha ao limpar cache');
      }

      toast.success('Todo o cache foi limpo com sucesso');
      refetchStats();
    } catch (error) {
      toast.error('Erro ao limpar cache');
      console.error('Clear cache error:', error);
    } finally {
      setIsLoading(false);
    }
  }, [refetchStats]);

  const stats = cacheStats?.stats as CacheStats | undefined;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Gerenciamento de Cache</h2>
          <p className="text-muted-foreground">
            Monitore e gerencie o cache Redis da aplicação
          </p>
        </div>
        <Button
          onClick={() => refetchStats()}
          variant="outline"
          size="sm"
          disabled={statsLoading}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${statsLoading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      {/* Estatísticas do Cache */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total de Chaves"
          value={statsLoading ? '...' : stats?.totalKeys?.toLocaleString() || '0'}
          icon={<Database className="h-4 w-4 text-muted-foreground" />}
        />
        
        <StatCard
          title="Uso de Memória"
          value={statsLoading ? '...' : stats?.memoryUsage || 'N/A'}
          icon={<Database className="h-4 w-4 text-muted-foreground" />}
        />
        
        <StatCard
          title="Taxa de Acerto"
          value={statsLoading ? '...' : `${(stats?.hitRate || 0).toFixed(1)}%`}
          icon={<Clock className="h-4 w-4 text-muted-foreground" />}
        />
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Operações</CardTitle>
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-sm space-y-1">
              <div>Gets: {stats?.operations?.gets?.toLocaleString() || '0'}</div>
              <div>Sets: {stats?.operations?.sets?.toLocaleString() || '0'}</div>
              <div>Deletes: {stats?.operations?.deletes?.toLocaleString() || '0'}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Ações de Invalidação */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5" />
              Invalidar por Tags
            </CardTitle>
            <CardDescription>
              Invalide cache usando tags específicas (separadas por vírgula)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tags">Tags</Label>
              <Input
                id="tags"
                placeholder="users, posts, user-list"
                value={tagsToInvalidate}
                onChange={(e) => setTagsToInvalidate(e.target.value)}
              />
            </div>
            <Button
              onClick={handleInvalidateByTags}
              disabled={isLoading || !tagsToInvalidate.trim()}
              className="w-full"
            >
              {isLoading ? 'Invalidando...' : 'Invalidar por Tags'}
            </Button>
            <div className="text-xs text-muted-foreground">
              <strong>Tags comuns:</strong> users, posts, user-list, post-list, stats, admin-data
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Invalidar por Padrão
            </CardTitle>
            <CardDescription>
              Invalide cache usando padrões de chave (wildcards suportados)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pattern">Padrão</Label>
              <Input
                id="pattern"
                placeholder="user:*, posts:list:*"
                value={patternToInvalidate}
                onChange={(e) => setPatternToInvalidate(e.target.value)}
              />
            </div>
            <Button
              onClick={handleInvalidateByPattern}
              disabled={isLoading || !patternToInvalidate.trim()}
              className="w-full"
            >
              {isLoading ? 'Invalidando...' : 'Invalidar por Padrão'}
            </Button>
            <div className="text-xs text-muted-foreground">
              <strong>Exemplos:</strong> user:123:*, posts:*, session:*
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chaves Mais Acessadas */}
      {stats?.topKeys && stats.topKeys.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Chaves Mais Acessadas</CardTitle>
            <CardDescription>
              As chaves de cache com maior número de acessos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.topKeys.map((item, index) => (
                <CacheKeyItem key={index} item={item} index={index} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Ação Perigosa */}
      <Card className="border-destructive">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Zona de Perigo
          </CardTitle>
          <CardDescription>
            Ações irreversíveis que afetam todo o sistema de cache
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert className="mb-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Limpar todo o cache pode impactar temporariamente a performance da aplicação.
            </AlertDescription>
          </Alert>
          <Button
            onClick={handleClearAllCache}
            disabled={isLoading}
            variant="destructive"
            className="w-full"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            {isLoading ? 'Limpando...' : 'Limpar Todo o Cache'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}