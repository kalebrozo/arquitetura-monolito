'use client'

import { useState, useEffect } from 'react'
import { AlertTriangle, X, User, Mail, Shield, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface UserInfo {
  name: string
  email: string
  roles?: { name: string }[]
  createdAt?: string
  isActive?: boolean
}

interface DeleteConfirmationModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  itemName?: string
  userInfo?: UserInfo
  consequences?: string[]
  isLoading?: boolean
}

export function DeleteConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  itemName,
  userInfo,
  consequences = [],
  isLoading = false
}: DeleteConfirmationModalProps) {
  const [confirmationText, setConfirmationText] = useState('')
  const [isValid, setIsValid] = useState(false)

  const CONFIRMATION_WORD = 'EXCLUIR'

  useEffect(() => {
    setIsValid(confirmationText.trim().toUpperCase() === CONFIRMATION_WORD)
  }, [confirmationText])

  useEffect(() => {
    if (!isOpen) {
      setConfirmationText('')
      setIsValid(false)
    }
  }, [isOpen])

  const handleConfirm = () => {
    if (isValid && !isLoading) {
      onConfirm()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && isValid && !isLoading) {
      handleConfirm()
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent 
        className="sm:max-w-md"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={onClose}
      >
        <DialogHeader className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/20">
              <AlertTriangle className="h-6 w-6 text-red-600 dark:text-red-400" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                {title}
              </DialogTitle>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-8 w-8 p-0 hover:bg-gray-100 dark:hover:bg-gray-800"
              disabled={isLoading}
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Fechar</span>
            </Button>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <DialogDescription className="text-sm text-gray-600 dark:text-gray-400">
            {description}
          </DialogDescription>

          {userInfo && (
            <div className="rounded-lg bg-gradient-to-r from-red-50 to-orange-50 dark:from-red-950/20 dark:to-orange-950/20 p-4 border border-red-200 dark:border-red-800">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
                  <User className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <div className="flex-1 space-y-3">
                  <div>
                    <h4 className="font-semibold text-gray-900 dark:text-gray-100 text-base">
                      {userInfo.name}
                    </h4>
                    <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400 mt-1">
                      <Mail className="h-3 w-3" />
                      <span>{userInfo.email}</span>
                    </div>
                  </div>
                  
                  {userInfo.roles && userInfo.roles.length > 0 && (
                    <div className="flex items-center gap-2">
                      <Shield className="h-3 w-3 text-gray-500" />
                      <div className="flex flex-wrap gap-1">
                        {userInfo.roles.map((role, index) => (
                          <Badge key={index} variant="secondary" className="text-xs">
                            {role.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {userInfo.createdAt && (
                    <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                      <Calendar className="h-3 w-3" />
                      <span>Criado em {new Date(userInfo.createdAt).toLocaleDateString('pt-BR')}</span>
                    </div>
                  )}
                  
                  {userInfo.isActive !== undefined && (
                    <div className="flex items-center gap-2">
                      <div className={`h-2 w-2 rounded-full ${
                        userInfo.isActive ? 'bg-green-500' : 'bg-gray-400'
                      }`} />
                      <span className="text-xs text-gray-600 dark:text-gray-400">
                        {userInfo.isActive ? 'Usuário ativo' : 'Usuário inativo'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          
          {itemName && !userInfo && (
            <div className="rounded-md bg-gray-50 dark:bg-gray-800 p-3">
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                Item a ser excluído:
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400 font-mono">
                {itemName}
              </p>
            </div>
          )}

          {consequences.length > 0 && (
            <div className="rounded-lg bg-red-50 dark:bg-red-900/10 p-4 border border-red-200 dark:border-red-800">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                <p className="text-sm font-semibold text-red-800 dark:text-red-400">
                  Atenção: Consequências desta ação
                </p>
              </div>
              <Separator className="mb-3 bg-red-200 dark:bg-red-800" />
              <ul className="text-sm text-red-700 dark:text-red-300 space-y-2">
                {consequences.map((consequence, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30 mt-0.5 flex-shrink-0">
                      <span className="text-red-600 dark:text-red-400 text-xs font-bold">!</span>
                    </div>
                    <span className="leading-5">{consequence}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="confirmation-input" className="text-sm font-medium text-gray-900 dark:text-gray-100">
              Para confirmar, digite <span className="font-bold text-red-600 dark:text-red-400">{CONFIRMATION_WORD}</span> no campo abaixo:
            </Label>
            <Input
              id="confirmation-input"
              type="text"
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Digite "${CONFIRMATION_WORD}" para confirmar`}
              className={`
                ${isValid 
                  ? 'border-green-300 focus:border-green-500 focus:ring-green-500 dark:border-green-600' 
                  : 'border-gray-300 focus:border-red-500 focus:ring-red-500 dark:border-gray-600'
                }
              `}
              disabled={isLoading}
              autoComplete="off"
              spellCheck={false}
            />
            {confirmationText && !isValid && (
              <p className="text-xs text-red-600 dark:text-red-400">
                O texto deve ser exatamente "{CONFIRMATION_WORD}" (sem aspas)
              </p>
            )}
            {isValid && (
              <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                ✓ Confirmação válida
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
            className="w-full sm:w-auto"
          >
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={!isValid || isLoading}
            className="w-full sm:w-auto"
          >
            {isLoading ? (
              <>
                <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Excluindo...
              </>
            ) : (
              'Confirmar Exclusão'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Hook para facilitar o uso do modal
export function useDeleteConfirmation() {
  const [isOpen, setIsOpen] = useState(false)
  const [config, setConfig] = useState<Omit<DeleteConfirmationModalProps, 'isOpen' | 'onClose' | 'onConfirm'> | null>(null)
  const [onConfirmCallback, setOnConfirmCallback] = useState<(() => void) | null>(null)

  const openModal = (
    modalConfig: Omit<DeleteConfirmationModalProps, 'isOpen' | 'onClose' | 'onConfirm'>,
    onConfirm: () => void
  ) => {
    setConfig(modalConfig)
    setOnConfirmCallback(() => onConfirm)
    setIsOpen(true)
  }

  const closeModal = () => {
    setIsOpen(false)
    setConfig(null)
    setOnConfirmCallback(null)
  }

  const handleConfirm = () => {
    if (onConfirmCallback) {
      onConfirmCallback()
    }
    closeModal()
  }

  const Modal = config ? (
    <DeleteConfirmationModal
      {...config}
      isOpen={isOpen}
      onClose={closeModal}
      onConfirm={handleConfirm}
    />
  ) : null

  return {
    openModal,
    closeModal,
    Modal,
    isOpen
  }
}