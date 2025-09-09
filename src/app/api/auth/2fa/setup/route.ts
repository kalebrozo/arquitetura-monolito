import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { 
  generateTwoFactorSecret, 
  generateQRCode, 
  generateBackupCodes,
  TWO_FACTOR_CONFIG 
} from '@/lib/two-factor';
import { logAuditActionWithRequest } from '@/lib/audit';

/**
 * POST /api/auth/2fa/setup
 * Configura 2FA para o usuário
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

    // Verificar se o usuário existe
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
        { error: '2FA já está habilitado para este usuário' },
        { status: 400 }
      );
    }

    // Gerar secret e QR code
    const { secret, otpauthUrl } = generateTwoFactorSecret(
      user.email, 
      TWO_FACTOR_CONFIG.APP_NAME
    );
    
    const qrCodeDataURL = await generateQRCode(otpauthUrl);
    
    // Gerar códigos de backup
    const backupCodes = generateBackupCodes(TWO_FACTOR_CONFIG.BACKUP_CODES_COUNT);

    // Salvar secret temporariamente (não habilitar ainda)
    await prisma.user.update({
      where: { id: user.id },
      data: {
        twoFactorSecret: secret,
        backupCodes: backupCodes
      }
    });

    // Log de auditoria
    await logAuditActionWithRequest(
      request,
      {
        userId: user.id,
        action: '2FA_SETUP_INITIATED',
        resource: 'user',
        resourceId: user.id,
        newValues: { twoFactorSetup: true }
      }
    );

    return NextResponse.json({
      message: '2FA configurado com sucesso',
      qrCode: qrCodeDataURL,
      backupCodes,
      secret // Para desenvolvimento/teste - remover em produção
    });

  } catch (error) {
    console.error('Erro ao configurar 2FA:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/auth/2fa/setup
 * Verifica status do 2FA do usuário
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

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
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

    return NextResponse.json({
      twoFactorEnabled: user.twoFactorEnabled,
      hasBackupCodes: user.backupCodes.length > 0,
      backupCodesCount: user.backupCodes.length
    });

  } catch (error) {
    console.error('Erro ao verificar status 2FA:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}