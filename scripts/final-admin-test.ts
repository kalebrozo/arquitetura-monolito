// Desabilitar logs do Prisma completamente
process.env.DEBUG = ''
process.env.PRISMA_LOG_LEVEL = 'silent'

import { PrismaClient } from '@prisma/client'
import { PERMISSIONS } from '../src/lib/permissions'
import { hasPermission } from '../src/lib/auth-helpers'

// Configurar Prisma sem logs
const originalConsoleLog = console.log
const originalConsoleError = console.error

const prisma = new PrismaClient({
  log: [],
  errorFormat: 'minimal'
})

async function testAdminAccess() {
  // Silenciar logs do Prisma temporariamente
  console.log = (...args) => {
    const message = args.join(' ')
    if (!message.includes('prisma:query') && !message.includes('SELECT')) {
      originalConsoleLog(...args)
    }
  }
  
  try {
    const adminUser = await prisma.user.findUnique({
      where: { email: 'admin@monolito.com' }
    })

    if (!adminUser) {
      originalConsoleLog('❌ Usuário admin não encontrado!')
      return
    }

    originalConsoleLog('🧪 Testando acesso do usuário admin...')
    originalConsoleLog(`👤 Usuário: ${adminUser.name} (${adminUser.email})\n`)
    
    const allPermissions = Object.values(PERMISSIONS)
    let successCount = 0
    let failCount = 0
    const failedPermissions: string[] = []
    
    // Testar cada permissão
    for (const permission of allPermissions) {
      try {
        const hasAccess = await hasPermission(adminUser, permission)
        if (hasAccess) {
          successCount++
        } else {
          failCount++
          failedPermissions.push(permission)
        }
      } catch (error) {
        failCount++
        failedPermissions.push(`${permission} (ERRO: ${error})`)
      }
    }
    
    // Mostrar permissões que falharam
    if (failedPermissions.length > 0) {
      originalConsoleLog('❌ PERMISSÕES SEM ACESSO:')
      failedPermissions.forEach(perm => originalConsoleLog(`   ❌ ${perm}`))
      originalConsoleLog('')
    }
    
    // Resumo final
    originalConsoleLog('📊 RESULTADO FINAL:')
    originalConsoleLog(`   ✅ Permissões com acesso: ${successCount}/${allPermissions.length}`)
    originalConsoleLog(`   ❌ Permissões sem acesso: ${failCount}/${allPermissions.length}`)
    
    if (successCount === allPermissions.length) {
      originalConsoleLog(`\n🎉 SUCESSO TOTAL! O usuário admin tem acesso a TODAS as ${allPermissions.length} permissões do sistema!`)
    } else {
      originalConsoleLog(`\n⚠️  ATENÇÃO: ${failCount} permissões não estão acessíveis ao admin.`)
    }
    
    // Teste de permissões críticas
    originalConsoleLog('\n🔐 TESTE DE PERMISSÕES CRÍTICAS:')
    const criticalTests = [
      { name: 'Acesso Admin', permission: PERMISSIONS.ADMIN_ACCESS },
      { name: 'Métricas Sistema', permission: PERMISSIONS.SYSTEM_METRICS },
      { name: 'Gerenciar Segurança', permission: PERMISSIONS.SECURITY_MANAGE },
      { name: 'Deletar Usuários', permission: PERMISSIONS.USERS_DELETE },
      { name: 'Deletar Roles', permission: PERMISSIONS.ROLES_DELETE },
      { name: 'Deletar Permissões', permission: PERMISSIONS.PERMISSIONS_DELETE }
    ]
    
    for (const test of criticalTests) {
      const hasAccess = await hasPermission(adminUser, test.permission)
      originalConsoleLog(`   ${hasAccess ? '✅' : '❌'} ${test.name}: ${hasAccess ? 'AUTORIZADO' : 'NEGADO'}`)
    }
    
  } catch (error) {
    originalConsoleError('❌ Erro durante os testes:', error)
  } finally {
    // Restaurar console original
    console.log = originalConsoleLog
    console.error = originalConsoleError
    await prisma.$disconnect()
  }
}

testAdminAccess().catch(console.error)