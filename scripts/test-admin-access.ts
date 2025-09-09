import { PrismaClient } from '@prisma/client'
import { PERMISSIONS } from '../src/lib/permissions'
import { hasPermission } from '../src/lib/auth-helpers'

const prisma = new PrismaClient()

interface TestResult {
  permission: string
  hasAccess: boolean
  error?: string
}

async function testAdminAccess() {
  console.log('🧪 Testando acesso do usuário admin a todas as funcionalidades...')
  
  try {
    // Buscar usuário admin
    const adminUser = await prisma.user.findUnique({
      where: { email: 'admin@monolito.com' }
    })

    if (!adminUser) {
      console.error('❌ Usuário admin não encontrado!')
      return
    }

    console.log(`✅ Testando acesso para: ${adminUser.name} (${adminUser.email})`)
    
    const testResults: TestResult[] = []
    const allPermissions = Object.values(PERMISSIONS)
    
    console.log(`\n🔍 Testando ${allPermissions.length} permissões...`)
    
    // Testar cada permissão
    for (const permission of allPermissions) {
      try {
        const hasAccess = await hasPermission(adminUser, permission)
        testResults.push({
          permission,
          hasAccess
        })
        
        if (hasAccess) {
          console.log(`   ✅ ${permission}`)
        } else {
          console.log(`   ❌ ${permission}`)
        }
      } catch (error) {
        testResults.push({
          permission,
          hasAccess: false,
          error: error instanceof Error ? error.message : 'Erro desconhecido'
        })
        console.log(`   🚫 ${permission} - ERRO: ${error}`)
      }
    }
    
    // Resumo dos resultados
    const successfulTests = testResults.filter(r => r.hasAccess)
    const failedTests = testResults.filter(r => !r.hasAccess)
    const errorTests = testResults.filter(r => r.error)
    
    console.log(`\n📊 RESUMO DOS TESTES:`)
    console.log(`   ✅ Sucessos: ${successfulTests.length}/${testResults.length}`)
    console.log(`   ❌ Falhas: ${failedTests.length}/${testResults.length}`)
    console.log(`   🚫 Erros: ${errorTests.length}/${testResults.length}`)
    
    if (failedTests.length > 0) {
      console.log(`\n⚠️  PERMISSÕES SEM ACESSO:`)
      failedTests.forEach(test => {
        console.log(`   ❌ ${test.permission}${test.error ? ` - ${test.error}` : ''}`)
      })
    }
    
    if (successfulTests.length === testResults.length) {
      console.log(`\n🎉 SUCESSO TOTAL: O usuário admin tem acesso a TODAS as funcionalidades!`)
    } else {
      console.log(`\n⚠️  ATENÇÃO: Algumas funcionalidades podem não estar acessíveis ao admin.`)
    }
    
    // Teste adicional: verificar se admin pode acessar rotas críticas
    console.log(`\n🔐 TESTANDO ACESSO A FUNCIONALIDADES CRÍTICAS:`)
    
    const criticalPermissions = [
      PERMISSIONS.ADMIN_ACCESS,
      PERMISSIONS.SYSTEM_METRICS,
      PERMISSIONS.SECURITY_MANAGE,
      PERMISSIONS.USERS_DELETE,
      PERMISSIONS.ROLES_DELETE,
      PERMISSIONS.PERMISSIONS_DELETE
    ]
    
    for (const permission of criticalPermissions) {
      const hasAccess = await hasPermission(adminUser, permission)
      console.log(`   ${hasAccess ? '✅' : '❌'} ${permission} - ${hasAccess ? 'AUTORIZADO' : 'NEGADO'}`)
    }
    
  } catch (error) {
    console.error('❌ Erro durante os testes:', error)
  } finally {
    await prisma.$disconnect()
  }
}

testAdminAccess()
  .catch(console.error)