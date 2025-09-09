import { PrismaClient } from '@prisma/client'
import { PERMISSIONS } from '../src/lib/permissions'
import { hasPermission } from '../src/lib/auth-helpers'

const prisma = new PrismaClient({
  log: [] // Desabilita logs do Prisma
})

async function testAdminAccess() {
  try {
    // Buscar usuário admin
    const adminUser = await prisma.user.findUnique({
      where: { email: 'admin@monolito.com' }
    })

    if (!adminUser) {
      console.log('❌ Usuário admin não encontrado!')
      return
    }

    console.log('🧪 Testando acesso do usuário admin...')
    console.log(`👤 Usuário: ${adminUser.name} (${adminUser.email})\n`)
    
    const allPermissions = Object.values(PERMISSIONS)
    let successCount = 0
    let failCount = 0
    
    // Testar cada permissão
    for (const permission of allPermissions) {
      try {
        const hasAccess = await hasPermission(adminUser, permission)
        if (hasAccess) {
          successCount++
        } else {
          failCount++
          console.log(`❌ SEM ACESSO: ${permission}`)
        }
      } catch (error) {
        failCount++
        console.log(`🚫 ERRO: ${permission} - ${error}`)
      }
    }
    
    // Resumo final
    console.log(`\n📊 RESULTADO FINAL:`)
    console.log(`   ✅ Permissões com acesso: ${successCount}/${allPermissions.length}`)
    console.log(`   ❌ Permissões sem acesso: ${failCount}/${allPermissions.length}`)
    
    if (successCount === allPermissions.length) {
      console.log(`\n🎉 SUCESSO TOTAL! O usuário admin tem acesso a TODAS as ${allPermissions.length} permissões do sistema!`)
    } else {
      console.log(`\n⚠️  ATENÇÃO: ${failCount} permissões não estão acessíveis ao admin.`)
    }
    
    // Teste de permissões críticas
    console.log(`\n🔐 TESTE DE PERMISSÕES CRÍTICAS:`)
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
      console.log(`   ${hasAccess ? '✅' : '❌'} ${test.name}: ${hasAccess ? 'AUTORIZADO' : 'NEGADO'}`)
    }
    
  } catch (error) {
    console.error('❌ Erro durante os testes:', error)
  } finally {
    await prisma.$disconnect()
  }
}

testAdminAccess().catch(console.error)