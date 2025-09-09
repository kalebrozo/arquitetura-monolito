import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { 
  verifyTwoFactorToken, 
  verifyBackupCode,
  isValidTokenFormat,
  isValidBackupCodeFormat,
  TWO_FACTOR_CONFIG
} from '@/lib/two-factor';
import { logAuditActionWithRequest } from '@/lib/audit';
import { z } from 'zod';

// Schema para validação do request
const disableSchema = z.object({
  token: z.string().min(1, 'Token é obrigatório'),
  isBackupCode: z.boolean().optional().default(false),
  password: z.string().min(1, 'Senha é obrigatória')
});

/**
 * POST /api/auth/2fa/disable
 * Desabilita 2FA para o usuário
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
    const validation = disableSchema.safeParse(body);
    
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validation.error.errors },
        { status: 400 }
      );
    }

    const { token, isBackupCode, password } = validation.data;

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
    if (!user.twoFactorEnabled) {
      return NextResponse.json(
        { error: '2FA não está habilitado' },
        { status: 400 }
      );
    }

    // Verificar senha (adicional segurança)
    const bcrypt = require('bcryptjs');
    const isPasswordValid = await bcrypt.compare(password, user.password);
    
    if (!isPasswordValid) {
      await logAuditActionWithRequest(
        request,
        {
          userId: user.id,
          action: '2FA_DISABLE_FAILED',
          resource: 'user',
          resourceId: user.id,
          newValues: { reason: 'invalid_password' }
        }
      );

      return NextResponse.json(
        { error: 'Senha incorreta' },
        { status: 400 }
      );
    }

    // Verificar token 2FA
    let isTokenValid = false;

    if (isBackupCode) {
      if (!isValidBackupCodeFormat(token)) {
        return NextResponse.json(
          { error: 'Formato de código de backup inválido' },
          { status: 400 }
        );
      }
      isTokenValid = verifyBackupCode(token, user.backupCodes);
    } else {
      if (!isValidTokenFormat(token)) {
        return NextResponse.json(
          { error: 'Formato de token inválido' },
          { status: 400 }
        );
      }
      isTokenValid = verifyTwoFactorToken(token, user.twoFactorSecret!, TWO_FACTOR_CONFIG.TOKEN_WINDOW);
    }

    if (!isTokenValid) {
      await logAuditActionWithRequest(
        request,
        {
          userId: user.id,
          action: '2FA_DISABLE_FAILED',
          resource: 'user',
          resourceId: user.id,
          newValues: { 
            reason: 'invalid_token',
            method: isBackupCode ? 'backup_code' : 'totp'
          }
        }
      );

      return NextResponse.json(
        { error: 'Token inválido' },
        { status: 400 }
      );
    }

    // Desabilitar 2FA
    await prisma.user.update({
      where: { id: user.id },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null,
        backupCodes: [],
        loginAttempts: 0,
        lockedUntil: null
      }
    });

    await logAuditActionWithRequest(
      request,
      {
        userId: user.id,
        action: '2FA_DISABLED',
        resource: 'user',
        resourceId: user.id,
        newValues: { 
          twoFactorEnabled: false,
          method: isBackupCode ? 'backup_code' : 'totp'
        }
      }
    );

    return NextResponse.json({
      message: '2FA desabilitado com sucesso'
    });

  } catch (error) {
    console.error('Erro ao desabilitar 2FA:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}