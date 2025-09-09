import { PrismaClient } from '@prisma/client'
import { signIn, getServerSession } from 'next-auth'
import { authOptions } from '../src/auth'

const prisma = new PrismaClient()

async function testAdminSession() {
  console.log('🔍 Testando sessão do usuário admin...')
  
  try {
    // Buscar o usuário admin diretamente do banco
    const adminUser = await prisma.user.findUnique({
      where: { email: 'admin@monolito.com' },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: {
                    permission: true
                  }
                }
              }
            }
          }
        }
      }
    })
    
    if (!adminUser) {
      console.log('❌ Usuário admin não encontrado!')
      return
    }
    
    console.log('✅ Usuário admin encontrado:')
    console.log(`   ID: ${adminUser.id}`)
    console.log(`   Email: ${adminUser.email}`)
    console.log(`   Nome: ${adminUser.name}`)
    
    // Extrair roles
    const roles = adminUser.userRoles.map(ur => ur.role.name)
    console.log(`\n📋 Roles do admin: ${roles.join(', ')}`)
    
    // Extrair permissões
    const permissions = adminUser.userRoles.flatMap(ur => 
      ur.role.rolePermissions.map(rp => rp.permission.name)
    )
    const uniquePermissions = [...new Set(permissions)]
    
    console.log(`\n🔑 Permissões do admin (${uniquePermissions.length} total):`)
    uniquePermissions.sort().forEach(permission => {
      console.log(`   - ${permission}`)
    })
    
    // Verificar permissões específicas que estavam causando erro
    const criticalPermissions = ['users.read', 'dashboard.read']
    console.log('\n🎯 Verificando permissões críticas:')
    
    criticalPermissions.forEach(permission => {
      const hasPermission = uniquePermissions.includes(permission)
      console.log(`   ${hasPermission ? '✅' : '❌'} ${permission}: ${hasPermission ? 'AUTORIZADA' : 'NÃO ENCONTRADA'}`)
    })
    
    console.log('\n📊 Resumo:')
    console.log(`   - Total de roles: ${roles.length}`)
    console.log(`   - Total de permissões: ${uniquePermissions.length}`)
    console.log(`   - Permissões críticas: ${criticalPermissions.filter(p => uniquePermissions.includes(p)).length}/${criticalPermissions.length}`)
    
  } catch (error) {
    console.error('❌ Erro ao testar sessão do admin:', error)
  } finally {
    await prisma.$disconnect()
  }
}

testAdminSession()
  .then(() => {
    console.log('\n✅ Teste de sessão concluído!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('❌ Erro no teste:', error)
    process.exit(1)
  })