import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import crypto from 'crypto';

/**
 * Utilitários para autenticação de dois fatores (2FA)
 */

/**
 * Gera um secret para 2FA
 */
export function generateTwoFactorSecret(userEmail: string, appName: string = 'Monolito App') {
  const secret = speakeasy.generateSecret({
    name: userEmail,
    issuer: appName,
    length: 32
  });

  return {
    secret: secret.base32,
    otpauthUrl: secret.otpauth_url
  };
}

/**
 * Gera QR Code para configuração do 2FA
 */
export async function generateQRCode(otpauthUrl: string): Promise<string> {
  try {
    const qrCodeDataURL = await QRCode.toDataURL(otpauthUrl);
    return qrCodeDataURL;
  } catch (error) {
    throw new Error('Erro ao gerar QR Code');
  }
}

/**
 * Verifica um token 2FA
 */
export function verifyTwoFactorToken(token: string, secret: string, window: number = 2): boolean {
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token,
    window // Permite tokens de até 2 períodos antes/depois (60s cada)
  });
}

/**
 * Gera códigos de backup para 2FA
 */
export function generateBackupCodes(count: number = 10): string[] {
  const codes: string[] = [];
  
  for (let i = 0; i < count; i++) {
    // Gera código de 8 dígitos
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push(code);
  }
  
  return codes;
}

/**
 * Verifica se um código de backup é válido
 */
export function verifyBackupCode(code: string, backupCodes: string[]): boolean {
  return backupCodes.includes(code.toUpperCase());
}

/**
 * Remove um código de backup usado
 */
export function removeUsedBackupCode(code: string, backupCodes: string[]): string[] {
  return backupCodes.filter(c => c !== code.toUpperCase());
}

/**
 * Verifica se a conta está bloqueada por tentativas excessivas
 */
export function isAccountLocked(lockedUntil: Date | null): boolean {
  if (!lockedUntil) return false;
  return new Date() < lockedUntil;
}

/**
 * Calcula o tempo de bloqueio baseado no número de tentativas
 */
export function calculateLockoutTime(attempts: number): Date {
  // Bloqueio progressivo: 5min, 15min, 30min, 1h, 2h, 4h, 8h, 24h
  const lockoutMinutes = [5, 15, 30, 60, 120, 240, 480, 1440];
  const index = Math.min(attempts - 3, lockoutMinutes.length - 1);
  const minutes = lockoutMinutes[index] || 1440; // Máximo 24h
  
  const lockoutTime = new Date();
  lockoutTime.setMinutes(lockoutTime.getMinutes() + minutes);
  
  return lockoutTime;
}

/**
 * Valida formato do token 2FA
 */
export function isValidTokenFormat(token: string): boolean {
  // Token deve ter 6 dígitos
  return /^\d{6}$/.test(token);
}

/**
 * Valida formato do código de backup
 */
export function isValidBackupCodeFormat(code: string): boolean {
  // Código deve ter 8 caracteres hexadecimais
  return /^[A-Fa-f0-9]{8}$/.test(code);
}

/**
 * Constantes de configuração
 */
export const TWO_FACTOR_CONFIG = {
  MAX_LOGIN_ATTEMPTS: 5,
  TOKEN_WINDOW: 2, // Períodos de 30s antes/depois
  BACKUP_CODES_COUNT: 10,
  APP_NAME: 'Monolito App'
} as const;