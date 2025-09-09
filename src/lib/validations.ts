import { z } from 'zod'

// Schema robusto para validação de senha
export const passwordSchema = z.string()
  .min(8, 'Senha deve ter pelo menos 8 caracteres')
  .max(128, 'Senha não pode ter mais de 128 caracteres')
  .regex(/^(?=.*[a-z])/, 'Senha deve conter pelo menos uma letra minúscula')
  .regex(/^(?=.*[A-Z])/, 'Senha deve conter pelo menos uma letra maiúscula')
  .regex(/^(?=.*\d)/, 'Senha deve conter pelo menos um número')
  .regex(/^(?=.*[@$!%*?&])/, 'Senha deve conter pelo menos um símbolo (@$!%*?&)')
  .regex(/^[A-Za-z\d@$!%*?&]+$/, 'Senha contém caracteres não permitidos')
  .refine((password) => {
    // Verificar se não contém sequências comuns
    const commonSequences = ['123456', 'abcdef', 'qwerty', 'password'];
    return !commonSequences.some(seq => password.toLowerCase().includes(seq));
  }, 'Senha não pode conter sequências comuns')
  .refine((password) => {
    // Verificar se não tem mais de 2 caracteres repetidos consecutivos
    return !/(..).*\1/.test(password);
  }, 'Senha não pode ter caracteres repetidos consecutivos');

// Schema para criação de senha (obrigatória)
export const createPasswordSchema = passwordSchema;

// Schema para atualização de senha (opcional)
export const updatePasswordSchema = passwordSchema.optional();

// Schema para validação de usuário
export const userSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  email: z.string().email('Email inválido'),
  password: updatePasswordSchema,
  roleId: z.string().uuid('ID da role deve ser um UUID válido').optional(),
  isActive: z.boolean().optional().default(true)
})

// Schema para criação de usuário (senha obrigatória)
export const createUserSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  email: z.string().email('Email inválido'),
  password: createPasswordSchema,
  roleId: z.string().uuid('ID da role deve ser um UUID válido').optional(),
  isActive: z.boolean().optional().default(true)
})

// Schema para validação de role
export const roleSchema = z.object({
  name: z.string().min(1, 'Nome da role é obrigatório'),
  description: z.string().optional(),
  permissions: z.array(z.string()).optional().default([])
})

// Schema para validação de permissão
export const permissionSchema = z.object({
  name: z.string().min(1, 'Nome da permissão é obrigatório'),
  description: z.string().optional(),
  resource: z.string().min(1, 'Recurso é obrigatório'),
  action: z.string().min(1, 'Ação é obrigatória')
})

// Tipos derivados dos schemas
export type UserInput = z.infer<typeof userSchema>
export type CreateUserInput = z.infer<typeof createUserSchema>
export type RoleInput = z.infer<typeof roleSchema>
export type PermissionInput = z.infer<typeof permissionSchema>