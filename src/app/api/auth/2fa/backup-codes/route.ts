import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { 
  generateBackupCodes,
  verifyTwoFactorToken,
  isValidTokenFormat,
  TWO_FACTOR_CONFIG
} from '@/lib/two-factor';
import { logAuditActionWithRequest } from '@/lib/audit';
import { z } from 'zod';

// Schema para validação do request
const regenerateSchema = z.object({
  token: z.string().min(1, 'Token é obrigatório')
});

/**
 * GET /api/auth/2fa/backup-codes
 * Retorna códigos de backup existentes (apenas quantidade)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    // Buscar usuário
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        twoFactorEnabled: true,
        backupCodes: true
      }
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

    return NextResponse.json({
      backupCodesCount: user.backupCodes.length,
      hasBackupCodes: user.backupCodes.length > 0
    });

  } catch (error) {
    console.error('Erro ao buscar códigos de backup:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/auth/2fa/backup-codes
 * Regenera códigos de backup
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
    const validation = regenerateSchema.safeParse(body);
    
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

    // Verificar se 2FA está habilitado
    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      return NextResponse.json(
        { error: '2FA não está habilitado' },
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

    // Verificar token TOTP
    const isTokenValid = verifyTwoFactorToken(token, user.twoFactorSecret, TWO_FACTOR_CONFIG.TOKEN_WINDOW);

    if (!isTokenValid) {
      await logAuditActionWithRequest({
        request,
        userId: user.id,
        action: 'BACKUP_CODES_REGENERATE_FAILED',
        resource: 'user',
        resourceId: user.id,
        newValues: { reason: 'invalid_token' }
      });

      return NextResponse.json(
        { error: 'Token inválido' },
        { status: 400 }
      );
    }

    // Gerar novos códigos de backup
    const newBackupCodes = generateBackupCodes();

    // Atualizar usuário com novos códigos
    await prisma.user.update({
      where: { id: user.id },
      data: {
        backupCodes: newBackupCodes
      }
    });

    await logAuditActionWithRequest({
      request,
      userId: user.id,
      action: 'BACKUP_CODES_REGENERATED',
      resource: 'user',
      resourceId: user.id,
      newValues: { 
        previousCodesCount: user.backupCodes.length,
        newCodesCount: newBackupCodes.length
      }
    });

    return NextResponse.json({
      message: 'Códigos de backup regenerados com sucesso',
      backupCodes: newBackupCodes,
      warning: 'Salve estes códigos em local seguro. Eles não serão mostrados novamente.'
    });

  } catch (error) {
    console.error('Erro ao regenerar códigos de backup:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}