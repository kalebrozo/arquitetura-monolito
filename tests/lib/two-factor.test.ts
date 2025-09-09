import { 
  generateTwoFactorSecret,
  generateQRCode,
  verifyTwoFactorToken,
  generateBackupCodes,
  verifyBackupCode,
  TWO_FACTOR_CONFIG
} from '@/lib/two-factor'
import { prisma } from '@/lib/prisma'
import speakeasy from 'speakeasy'
import QRCode from 'qrcode'

// Mock das dependências
jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn()
    },
    twoFactorToken: {
      create: jest.fn(),
      findFirst: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn()
    },
    twoFactorBackupCode: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn()
    }
  }
}))

// Mock removido - usando implementação real do two-factor.ts

// Mock de notifications removido - não existe no projeto

jest.mock('speakeasy', () => ({
  generateSecret: jest.fn(),
  totp: {
    verify: jest.fn(),
    generate: jest.fn()
  }
}))

jest.mock('qrcode', () => ({
  toDataURL: jest.fn()
}))

describe('Two Factor Authentication', () => {
  let mockPrisma: any
  let mockSpeakeasy: any
  let mockQRCode: any
  beforeEach(() => {
    mockPrisma = prisma as any
    mockSpeakeasy = speakeasy as any
    mockQRCode = QRCode as any
    
    jest.clearAllMocks()
  })

  describe('TOTP Setup', () => {
    it('should generate TOTP secret', () => {
      const userEmail = 'user@example.com'
      
      const mockSecret = {
        base32: 'JBSWY3DPEHPK3PXP',
        otpauth_url: 'otpauth://totp/Test%20App:user@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Test%20App'
      }
      
      mockSpeakeasy.generateSecret.mockReturnValue(mockSecret)
      
      const result = generateTwoFactorSecret(userEmail, 'Test App')
      
      expect(result.secret).toBe(mockSecret.base32)
      expect(result.otpauthUrl).toBe(mockSecret.otpauth_url)
      expect(mockSpeakeasy.generateSecret).toHaveBeenCalledWith({
        name: userEmail,
        issuer: 'Test App',
        length: 32
      })
    })

    it('should generate backup codes', () => {
      const backupCodes = generateBackupCodes(10)
      
      expect(backupCodes).toHaveLength(10)
      backupCodes.forEach(code => {
        expect(code).toMatch(/^[A-Z0-9]{8}$/)
      })
    })
  })

  describe('TOTP Verification', () => {
    it('should verify valid TOTP token', () => {
      const token = '123456'
      const secret = 'JBSWY3DPEHPK3PXP'
      
      mockSpeakeasy.totp.verify.mockReturnValue(true)
      
      const result = verifyTwoFactorToken(token, secret)
      
      expect(result).toBe(true)
      expect(mockSpeakeasy.totp.verify).toHaveBeenCalledWith({
          secret,
          encoding: 'base32',
          token,
          window: 2
        })
    })

    it('should reject invalid TOTP token', () => {
      const token = '000000'
      const secret = 'JBSWY3DPEHPK3PXP'
      
      mockSpeakeasy.totp.verify.mockReturnValue(false)
      
      const result = verifyTwoFactorToken(token, secret)
      
      expect(result).toBe(false)
    })

    it('should reject token for user without 2FA enabled', async () => {
      const userId = 'user123'
      const token = '123456'
      
      mockPrisma.user.findUnique.mockResolvedValue({
        id: userId,
        twoFactorSecret: null,
        twoFactorEnabled: false
      })
      
      const result = await verifyTwoFactorToken(userId, token)
      
      expect(result).toBe(false)
    })
  })

  describe('Backup Codes', () => {
    it('should verify valid backup code', () => {
      const code = 'ABCD1234'
      const backupCodes = ['ABCD1234', 'DEF67890', 'GHI11111']
      
      const result = verifyBackupCode(code, backupCodes)
      
      expect(result).toBe(true)
    })

    it('should reject invalid backup code', () => {
      const code = 'INVALID1'
      const backupCodes = ['ABCD1234', 'DEF67890', 'GHI11111']
      
      const result = verifyBackupCode(code, backupCodes)
      
      expect(result).toBe(false)
    })

    it('should reject used backup code', () => {
      const code = 'USED1234'
      const backupCodes = ['ABCD1234', 'DEF67890', 'GHI11111']
      
      const result = verifyBackupCode(code, backupCodes)
      
      expect(result).toBe(false)
    })
  })

  describe('Configuration', () => {
    it('should have correct TOTP configuration', () => {
      expect(TWO_FACTOR_CONFIG.TOKEN_WINDOW).toBe(2)
      expect(TWO_FACTOR_CONFIG.MAX_LOGIN_ATTEMPTS).toBe(5)
      expect(TWO_FACTOR_CONFIG.BACKUP_CODES_COUNT).toBe(10)
      expect(TWO_FACTOR_CONFIG.APP_NAME).toBe('Monolito App')
    })

    it('should generate QR code URL', async () => {
      const otpauthUrl = 'otpauth://totp/Test%20App:user@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Test%20App'
      
      mockQRCode.toDataURL.mockResolvedValue('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...')
      
      const result = await generateQRCode(otpauthUrl)
      
      expect(result).toContain('data:image/png;base64')
      expect(mockQRCode.toDataURL).toHaveBeenCalledWith(otpauthUrl)
    })
  })
})