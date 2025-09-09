'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useDeleteConfirmation } from '@/components/ui/delete-confirmation-modal'
import { Trash2, AlertTriangle, Info } from 'lucide-react'
import { toast } from 'sonner'

export default function DeleteModalDemoPage() {
  const [isDeleting, setIsDeleting] = useState(false)
  const { openModal, Modal } = useDeleteConfirmation()

  const handleDeleteSimple = () => {
    openModal(
      {
        title: 'Excluir Item',
        description: 'Você tem certeza que deseja excluir este item?',
        itemName: 'Documento Importante.pdf',
        isLoading: isDeleting
      },
      async () => {
        setIsDeleting(true)
        // Simular operação de exclusão
        await new Promise(resolve => setTimeout(resolve, 2000))
        setIsDeleting(false)
        toast.success('Item excluído com sucesso!')
      }
    )
  }

  const handleDeleteWithConsequences = () => {
    openModal(
      {
        title: 'Excluir Permissão do Sistema',
        description: 'Você está prestes a excluir uma permissão crítica do sistema. Esta ação terá impactos significativos.',
        itemName: 'users.delete',
        consequences: [
          'A permissão "users.delete" será removida permanentemente',
          '15 perfis de usuário perderão esta permissão',
          'Usuários não poderão mais excluir contas',
          'Esta ação não pode ser desfeita',
          'Pode afetar o funcionamento de outras funcionalidades'
        ],
        isLoading: isDeleting
      },
      async () => {
        setIsDeleting(true)
        // Simular operação de exclusão
        await new Promise(resolve => setTimeout(resolve, 3000))
        setIsDeleting(false)
        toast.success('Permissão excluída com sucesso!')
      }
    )
  }

  const handleDeleteDatabase = () => {
    openModal(
      {
        title: 'Excluir Banco de Dados',
        description: 'ATENÇÃO: Você está prestes a excluir TODOS os dados do sistema. Esta é uma operação extremamente perigosa.',
        itemName: 'production_database',
        consequences: [
          'TODOS os dados serão perdidos permanentemente',
          'Todos os usuários perderão acesso ao sistema',
          'Todas as configurações serão resetadas',
          'Backups automáticos serão interrompidos',
          'O sistema ficará completamente inutilizável',
          'Esta ação é IRREVERSÍVEL'
        ],
        isLoading: isDeleting
      },
      async () => {
        setIsDeleting(true)
        // Simular operação de exclusão
        await new Promise(resolve => setTimeout(resolve, 4000))
        setIsDeleting(false)
        toast.error('Operação cancelada por segurança!')
      }
    )
  }

  return (
    <div className="container mx-auto py-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Demonstração do Modal de Exclusão</h1>
        <p className="text-muted-foreground">
          Esta página demonstra o componente de modal de confirmação de exclusão com diferentes cenários.
        </p>
      </div>

      <div className="grid gap-6">
        {/* Informações sobre o Modal */}
        <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950 dark:border-blue-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-800 dark:text-blue-200">
              <Info className="h-5 w-5" />
              Características do Modal
            </CardTitle>
          </CardHeader>
          <CardContent className="text-blue-700 dark:text-blue-300">
            <ul className="space-y-2 text-sm">
              <li className="flex items-start gap-2">
                <span className="text-blue-500 mt-0.5">•</span>
                <span><strong>Validação de confirmação:</strong> O usuário deve digitar "EXCLUIR" para habilitar o botão</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-500 mt-0.5">•</span>
                <span><strong>Ícone de alerta:</strong> Visual claro indicando ação perigosa</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-500 mt-0.5">•</span>
                <span><strong>Bloqueio de interação:</strong> Modal bloqueia interação com o resto da página</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-500 mt-0.5">•</span>
                <span><strong>Design acessível:</strong> Suporte a teclado e leitores de tela</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-500 mt-0.5">•</span>
                <span><strong>Estados de carregamento:</strong> Feedback visual durante operações</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        {/* Exemplos de Uso */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Exemplo Simples */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Exclusão Simples</CardTitle>
              <CardDescription>
                Modal básico para exclusão de um item comum
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleDeleteSimple}
                variant="outline"
                className="w-full"
                disabled={isDeleting}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Excluir Documento
              </Button>
            </CardContent>
          </Card>

          {/* Exemplo com Consequências */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Exclusão com Consequências</CardTitle>
              <CardDescription>
                Modal com lista detalhada de consequências da ação
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleDeleteWithConsequences}
                variant="outline"
                className="w-full text-orange-600 border-orange-300 hover:bg-orange-50"
                disabled={isDeleting}
              >
                <AlertTriangle className="h-4 w-4 mr-2" />
                Excluir Permissão
              </Button>
            </CardContent>
          </Card>

          {/* Exemplo Crítico */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Exclusão Crítica</CardTitle>
              <CardDescription>
                Modal para ações extremamente perigosas com múltiplas consequências
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleDeleteDatabase}
                variant="destructive"
                className="w-full"
                disabled={isDeleting}
              >
                <AlertTriangle className="h-4 w-4 mr-2" />
                Excluir Banco de Dados
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Instruções de Uso */}
        <Card>
          <CardHeader>
            <CardTitle>Como Usar o Componente</CardTitle>
            <CardDescription>
              Instruções para implementar o modal em seus próprios componentes
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 text-sm">
              <div>
                <h4 className="font-semibold mb-2">1. Importar o hook:</h4>
                <code className="bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded text-xs">
                  import {`{ useDeleteConfirmation }`} from '@/components/ui/delete-confirmation-modal'
                </code>
              </div>
              
              <div>
                <h4 className="font-semibold mb-2">2. Usar o hook no componente:</h4>
                <code className="bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded text-xs">
                  const {`{ openModal, Modal }`} = useDeleteConfirmation()
                </code>
              </div>
              
              <div>
                <h4 className="font-semibold mb-2">3. Renderizar o Modal:</h4>
                <code className="bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded text-xs">
                  {`{Modal}`}
                </code>
              </div>
              
              <div>
                <h4 className="font-semibold mb-2">4. Abrir o modal:</h4>
                <code className="bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded text-xs block whitespace-pre-wrap">
{`openModal({
  title: 'Título do Modal',
  description: 'Descrição da ação',
  itemName: 'Nome do item',
  consequences: ['Lista', 'de', 'consequências']
}, () => {
  // Função executada na confirmação
})`}
                </code>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Renderizar o Modal */}
      {Modal}
    </div>
  )
}