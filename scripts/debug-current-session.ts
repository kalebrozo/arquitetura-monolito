import { auth } from '../src/auth'

async function debugCurrentSession() {
  console.log('🔍 Verificando sessão atual...')
  
  try {
    const session = await auth()
    
    if (!session) {
      console.log('❌ Nenhuma sessão ativa encontrada')
      return
    }
    
    console.log('✅ Sessão ativa encontrada:')
    console.log('📧 Email:', session.user?.email)
    console.log('👤 Nome:', session.user?.name)
    console.log('🆔 ID:', session.user?.id)
    console.log('🎭 Roles:', session.user?.roles || [])
    console.log('🔑 Permissões:', session.user?.permissions || [])
    
    const hasAdminAccess = session.user?.permissions?.includes('admin.access')
    console.log('🔐 Tem admin.access?', hasAdminAccess ? '✅ SIM' : '❌ NÃO')
    
  } catch (error) {
    console.error('❌ Erro ao verificar sessão:', error)
  }
}

debugCurrentSession()
  .catch(console.error)