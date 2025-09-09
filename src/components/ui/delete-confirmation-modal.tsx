'use client'

import { useState, useEffect } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface DeleteConfirmationModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  itemName?: string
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

          {itemName && (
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
            <div className="rounded-md bg-red-50 dark:bg-red-900/10 p-3 border border-red-200 dark:border-red-800">
              <p className="text-sm font-medium text-red-800 dark:text-red-400 mb-2">
                ⚠️ Consequências desta ação:
              </p>
              <ul className="text-sm text-red-700 dark:text-red-300 space-y-1">
                {consequences.map((consequence, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="text-red-500 mt-0.5">•</span>
                    <span>{consequence}</span>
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