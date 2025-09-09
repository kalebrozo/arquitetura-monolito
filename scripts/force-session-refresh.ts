import { PrismaClient } from '@prisma/client'
import { auth } from '../src/auth'

const prisma = new PrismaClient()

async function forceSessionRefresh() {
  console.log('🔄 Forçando atualização da sessão...')
  
  try {
    // Limpar todas as sessões existentes para forçar novo login
    const deletedSessions = await prisma.session.deleteMany({})
    console.log(`🗑️  ${deletedSessions.count} sessões removidas`)
    
    // Limpar accounts se necessário
    const deletedAccounts = await prisma.account.deleteMany({})
    console.log(`🗑️  ${deletedAccounts.count} accounts removidas`)
    
    console.log('✅ Sessões limpas! Faça login novamente para carregar as novas permissões.')
    
  } catch (error) {
    console.error('❌ Erro ao limpar sessões:', error)
  } finally {
    await prisma.$disconnect()
  }
}

forceSessionRefresh()
  .catch(console.error)