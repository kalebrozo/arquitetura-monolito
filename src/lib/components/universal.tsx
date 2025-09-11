'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Search, Download, FileText, FileSpreadsheet, ChevronLeft, ChevronRight } from 'lucide-react';

// === TIPOS E INTERFACES ===

interface Column<T = any> {
  key: string;
  label: string;
  sortable?: boolean;
  filterable?: boolean;
  render?: (value: any, row: T) => React.ReactNode;
  width?: string;
  align?: 'left' | 'center' | 'right';
}

interface PaginationData {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface FilterConfig {
  type: 'text' | 'select' | 'date' | 'dateRange';
  options?: { label: string; value: string }[];
  placeholder?: string;
}

interface DataTableProps<T = any> {
  data: T[];
  columns: Column<T>[];
  pagination?: PaginationData;
  onPageChange?: (page: number) => void;
  onSort?: (key: string, direction: 'asc' | 'desc') => void;
  onFilter?: (filters: Record<string, any>) => void;
  onExport?: (format: 'csv' | 'excel' | 'pdf') => void;
  loading?: boolean;
  searchable?: boolean;
  exportable?: boolean;
  filters?: Record<string, FilterConfig>;
}

interface FormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'number' | 'select' | 'textarea' | 'checkbox' | 'multiselect';
  placeholder?: string;
  options?: { label: string; value: string }[];
  required?: boolean;
  validation?: any;
}

interface ValidatedFormProps {
  schema: z.ZodSchema;
  onSubmit: (data: any) => void | Promise<void>;
  fields: FormField[];
  defaultValues?: Record<string, any>;
  loading?: boolean;
  submitText?: string;
  className?: string;
}

// === COMPONENTES PRINCIPAIS ===

export const UniversalComponents = {
  // === TABELA AVANÇADA COM RECURSOS COMPLETOS ===
  DataTable: <T extends Record<string, any>>({
    data,
    columns,
    pagination,
    onPageChange,
    onSort,
    onFilter,
    onExport,
    loading = false,
    searchable = true,
    exportable = true,
    filters
  }: DataTableProps<T>) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
    const [activeFilters, setActiveFilters] = useState<Record<string, any>>({});

    // Filtrar dados baseado na busca
    const filteredData = useMemo(() => {
      if (!searchTerm) return data;
      return data.filter(item =>
        Object.values(item).some(value =>
          String(value).toLowerCase().includes(searchTerm.toLowerCase())
        )
      );
    }, [data, searchTerm]);

    // Ordenar dados
    const sortedData = useMemo(() => {
      if (!sortConfig) return filteredData;
      return [...filteredData].sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }, [filteredData, sortConfig]);

    const handleSort = useCallback((key: string) => {
      const direction = sortConfig?.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc';
      setSortConfig({ key, direction });
      onSort?.(key, direction);
    }, [sortConfig, onSort]);

    const handleExport = useCallback((format: 'csv' | 'excel' | 'pdf') => {
      onExport?.(format);
    }, [onExport]);

    if (loading) {
      return (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* Barra de ferramentas */}
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          {searchable && (
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Buscar..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          )}
          
          {exportable && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport('csv')}
              >
                <FileText className="h-4 w-4 mr-2" />
                CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport('excel')}
              >
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Excel
              </Button>
            </div>
          )}
        </div>

        {/* Filtros */}
        {filters && (
          <div className="flex flex-wrap gap-4">
            {Object.entries(filters).map(([key, config]) => (
              <div key={key} className="min-w-[200px]">
                {config.type === 'select' && (
                  <Select
                    value={activeFilters[key] || 'all'}
                    onValueChange={(value) => {
                      const newFilters = { ...activeFilters, [key]: value === 'all' ? '' : value };
                      setActiveFilters(newFilters);
                      onFilter?.(newFilters);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={config.placeholder} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      {config.options?.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tabela */}
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead
                    key={column.key}
                    className={`${column.width ? `w-${column.width}` : ''} ${
                      column.align === 'center' ? 'text-center' :
                      column.align === 'right' ? 'text-right' : 'text-left'
                    } ${
                      column.sortable ? 'cursor-pointer hover:bg-gray-50' : ''
                    }`}
                    onClick={() => column.sortable && handleSort(column.key)}
                  >
                    <div className="flex items-center gap-2">
                      {column.label}
                      {column.sortable && sortConfig?.key === column.key && (
                        <span className="text-xs">
                          {sortConfig.direction === 'asc' ? '↑' : '↓'}
                        </span>
                      )}
                    </div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="text-center py-8">
                    Nenhum resultado encontrado
                  </TableCell>
                </TableRow>
              ) : (
                sortedData.map((row, index) => (
                  <TableRow key={row.id || index}>
                    {columns.map((column) => (
                      <TableCell
                        key={column.key}
                        className={`${
                          column.align === 'center' ? 'text-center' :
                          column.align === 'right' ? 'text-right' : 'text-left'
                        }`}
                      >
                        {column.render
                          ? column.render(row[column.key], row)
                          : row[column.key]
                        }
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Paginação */}
        {pagination && (
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-500">
              Mostrando {((pagination.page - 1) * pagination.limit) + 1} a{' '}
              {Math.min(pagination.page * pagination.limit, pagination.total)} de{' '}
              {pagination.total} resultados
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange?.(pagination.page - 1)}
                disabled={pagination.page <= 1}
              >
                <ChevronLeft className="h-4 w-4" />
                Anterior
              </Button>
              <span className="text-sm">
                Página {pagination.page} de {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange?.(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
              >
                Próxima
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  },

  // === FORMULÁRIO VALIDADO ===
  ValidatedForm: ({
    schema,
    onSubmit,
    fields,
    defaultValues = {},
    loading = false,
    submitText = 'Enviar',
    className = ''
  }: ValidatedFormProps) => {
    // Garantir que todos os campos tenham valores iniciais para evitar inputs não controlados
    const initialValues = fields.reduce((acc, field) => {
      if (defaultValues[field.name] !== undefined) {
        acc[field.name] = defaultValues[field.name];
      } else {
        // Definir valores padrão baseados no tipo do campo
        switch (field.type) {
          case 'select':
            acc[field.name] = '';
            break;
          case 'multiselect':
            acc[field.name] = [];
            break;
          case 'checkbox':
            acc[field.name] = false;
            break;
          default:
            acc[field.name] = '';
        }
      }
      return acc;
    }, {} as Record<string, any>);

    const form = useForm({
      resolver: zodResolver(schema),
      defaultValues: initialValues
    });

    const handleSubmit = useCallback(async (data: any) => {
      try {
        await onSubmit(data);
      } catch (error) {
        console.error('Erro no formulário:', error);
      }
    }, [onSubmit]);

    return (
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className={`space-y-6 ${className}`}>
          {fields.map((field) => (
            <FormField
              key={field.name}
              control={form.control}
              name={field.name}
              render={({ field: formField }) => (
                <FormItem>
                  <FormLabel>
                    {field.label}
                    {field.required && <span className="text-red-500 ml-1">*</span>}
                  </FormLabel>
                  <FormControl>
                    {field.type === 'select' ? (
                      <Select
                        onValueChange={formField.onChange}
                        value={formField.value}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={field.placeholder} />
                        </SelectTrigger>
                        <SelectContent>
                          {field.options?.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : field.type === 'multiselect' ? (
                      <div className="space-y-2">
                        <div className="text-sm text-muted-foreground">{field.placeholder}</div>
                        <div className="border rounded-md p-3 max-h-48 overflow-y-auto space-y-2">
                          {field.options?.map((option) => {
                            const isSelected = Array.isArray(formField.value) && formField.value.includes(option.value);
                            return (
                              <div key={option.value} className="flex items-center space-x-2">
                                <input
                                  type="checkbox"
                                  id={`${field.name}-${option.value}`}
                                  checked={isSelected}
                                  onChange={(e) => {
                                    const currentValues = Array.isArray(formField.value) ? formField.value : [];
                                    if (e.target.checked) {
                                      formField.onChange([...currentValues, option.value]);
                                    } else {
                                      formField.onChange(currentValues.filter(v => v !== option.value));
                                    }
                                  }}
                                  className="rounded border-gray-300 text-primary focus:ring-primary"
                                />
                                <label
                                  htmlFor={`${field.name}-${option.value}`}
                                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                                >
                                  {option.label}
                                </label>
                              </div>
                            );
                          })}
                        </div>
                        {Array.isArray(formField.value) && formField.value.length > 0 && (
                          <div className="text-xs text-muted-foreground">
                            {formField.value.length} item(s) selecionado(s)
                          </div>
                        )}
                      </div>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        {...formField}
                        placeholder={field.placeholder}
                        className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    ) : (
                      <Input
                        {...formField}
                        type={field.type}
                        placeholder={field.placeholder}
                      />
                    )}
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Enviando...' : submitText}
          </Button>
        </form>
      </Form>
    );
  },

  // === COMPONENTE DE LOADING ===
  LoadingSpinner: () => (
    <div className="flex items-center justify-center p-8">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
  ),

  // === COMPONENTE DE ERRO ===
  ErrorAlert: ({ message }: { message: string }) => (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
};

export default UniversalComponents;