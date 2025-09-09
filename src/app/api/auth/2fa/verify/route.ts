import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { 
  verifyTwoFactorToken, 
  verifyBackupCode, 
  removeUsedBackupCode,
  isValidTokenFormat,
  isValidBackupCodeFormat,
  isAccountLocked,
  calculateLockoutTime,
  TWO_FACTOR_CONFIG
} from '@/lib/two-factor';
import { logAuditActionWithRequest } from '@/lib/audit';
import { z } from 'zod';

// Schema para validação do request
const verifySchema = z.object({
  token: z.string().min(1, 'Token é obrigatório'),
  isBackupCode: z.boolean().optional().default(false)
});

const enableSchema = z.object({
  token: z.string().min(1, 'Token é obrigatório')
});

/**
 * POST /api/auth/2fa/verify
 * Verifica token 2FA durante login
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const validation = verifySchema.safeParse(body);
    
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validation.error.errors },
        { status: 400 }
      );
    }

    const { token, isBackupCode } = validation.data;

    // Buscar usuário
    const user = await prisma.user.findUnique({
      where: { id: session.user.id }
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Usuário não encontrado' },
        { status: 404 }
      );
    }

    // Verificar se 2FA está habilitado
    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      return NextResponse.json(
        { error: '2FA não está habilitado' },
        { status: 400 }
      );
    }

    // Verificar se conta está bloqueada
    if (isAccountLocked(user.lockedUntil)) {
      await logAuditActionWithRequest({
        request,
        userId: user.id,
        action: '2FA_VERIFY_BLOCKED',
        resource: 'user',
        resourceId: user.id,
        newValues: { reason: 'account_locked' }
      });

      return NextResponse.json(
        { error: 'Conta temporariamente bloqueada devido a muitas tentativas incorretas' },
        { status: 423 }
      );
    }

    let isValid = false;
    let updatedBackupCodes = user.backupCodes;

    if (isBackupCode) {
      // Verificar código de backup
      if (!isValidBackupCodeFormat(token)) {
        return NextResponse.json(
          { error: 'Formato de código de backup inválido' },
          { status: 400 }
        );
      }

      isValid = verifyBackupCode(token, user.backupCodes);
      if (isValid) {
        updatedBackupCodes = removeUsedBackupCode(token, user.backupCodes);
      }
    } else {
      // Verificar token TOTP
      if (!isValidTokenFormat(token)) {
        return NextResponse.json(
          { error: 'Formato de token inválido' },
          { status: 400 }
        );
      }

      isValid = verifyTwoFactorToken(token, user.twoFactorSecret, TWO_FACTOR_CONFIG.TOKEN_WINDOW);
    }

    if (isValid) {
      // Token válido - resetar tentativas e atualizar último login
      await prisma.user.update({
        where: { id: user.id },
        data: {
          loginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
          backupCodes: updatedBackupCodes
        }
      });

      await logAuditActionWithRequest({
        request,
        userId: user.id,
        action: '2FA_VERIFY_SUCCESS',
        resource: 'user',
        resourceId: user.id,
        newValues: { 
          method: isBackupCode ? 'backup_code' : 'totp',
          backupCodesRemaining: updatedBackupCodes.length
        }
      });

      return NextResponse.json({
        message: '2FA verificado com sucesso',
        backupCodesRemaining: updatedBackupCodes.length
      });
    } else {
      // Token inválido - incrementar tentativas
      const newAttempts = user.loginAttempts + 1;
      let lockedUntil = null;

      if (newAttempts >= TWO_FACTOR_CONFIG.MAX_LOGIN_ATTEMPTS) {
        lockedUntil = calculateLockoutTime(newAttempts);
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          loginAttempts: newAttempts,
          lockedUntil
        }
      });

      await logAuditActionWithRequest({
        request,
        userId: user.id,
        action: '2FA_VERIFY_FAILED',
        resource: 'user',
        resourceId: user.id,
        newValues: { 
          attempts: newAttempts,
          method: isBackupCode ? 'backup_code' : 'totp',
          locked: !!lockedUntil
        }
      });

      return NextResponse.json(
        { 
          error: 'Token inválido',
          attemptsRemaining: Math.max(0, TWO_FACTOR_CONFIG.MAX_LOGIN_ATTEMPTS - newAttempts)
        },
        { status: 400 }
      );
    }

  } catch (error) {
    console.error('Erro ao verificar 2FA:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/auth/2fa/verify
 * Habilita 2FA após verificação inicial
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const validation = enableSchema.safeParse(body);
    
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validation.error.errors },
        { status: 400 }
      );
    }

    const { token } = validation.data;

    // Buscar usuário
    const user = await prisma.user.findUnique({
      where: { id: session.user.id }
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Usuário não encontrado' },
        { status: 404 }
      );
    }

    // Verificar se 2FA já está habilitado
    if (user.twoFactorEnabled) {
      return NextResponse.json(
        { error: '2FA já está habilitado' },
        { status: 400 }
      );
    }

    // Verificar se secret existe
    if (!user.twoFactorSecret) {
      return NextResponse.json(
        { error: '2FA não foi configurado. Execute o setup primeiro.' },
        { status: 400 }
      );
    }

    // Validar formato do token
    if (!isValidTokenFormat(token)) {
      return NextResponse.json(
        { error: 'Formato de token inválido' },
        { status: 400 }
      );
    }

    // Verificar token
    const isValid = verifyTwoFactorToken(token, user.twoFactorSecret, TWO_FACTOR_CONFIG.TOKEN_WINDOW);

    if (!isValid) {
      await logAuditActionWithRequest({
        request,
        userId: user.id,
        action: '2FA_ENABLE_FAILED',
        resource: 'user',
        resourceId: user.id,
        newValues: { reason: 'invalid_token' }
      });

      return NextResponse.json(
        { error: 'Token inválido' },
        { status: 400 }
      );
    }

    // Habilitar 2FA
    await prisma.user.update({
      where: { id: user.id },
      data: {
        twoFactorEnabled: true,
        loginAttempts: 0,
        lockedUntil: null
      }
    });

    await logAuditActionWithRequest({
      request,
      userId: user.id,
      action: '2FA_ENABLED',
      resource: 'user',
      resourceId: user.id,
      newValues: { twoFactorEnabled: true }
    });

    return NextResponse.json({
      message: '2FA habilitado com sucesso'
    });

  } catch (error) {
    console.error('Erro ao habilitar 2FA:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}