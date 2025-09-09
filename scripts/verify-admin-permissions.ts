import { PrismaClient } from '@prisma/client'
import { PERMISSIONS } from '../src/lib/permissions'

const prisma = new PrismaClient()

async function verifyAdminPermissions() {
  console.log('🔍 Verificando permissões do usuário admin...')
  
  try {
    // Buscar usuário admin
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
      console.error('❌ Usuário admin não encontrado!')
      return
    }

    console.log(`✅ Usuário admin encontrado: ${adminUser.name} (${adminUser.email})`)
    
    // Coletar todas as permissões do admin
    const adminPermissions = new Set<string>()
    adminUser.userRoles.forEach(userRole => {
      userRole.role.rolePermissions.forEach(rolePermission => {
        adminPermissions.add(rolePermission.permission.name)
      })
    })

    console.log(`\n📊 Total de permissões do admin: ${adminPermissions.size}`)
    
    // Verificar todas as permissões definidas no sistema
    const allSystemPermissions = Object.values(PERMISSIONS).flat()
    console.log(`📋 Total de permissões no sistema: ${allSystemPermissions.length}`)
    
    // Verificar permissões faltantes
    const missingPermissions = allSystemPermissions.filter(permission => 
      !adminPermissions.has(permission)
    )
    
    if (missingPermissions.length === 0) {
      console.log('\n✅ SUCESSO: O usuário admin possui TODAS as permissões do sistema!')
      console.log('\n📝 Permissões do admin:')
      Array.from(adminPermissions).sort().forEach(permission => {
        console.log(`   ✓ ${permission}`)
      })
    } else {
      console.log(`\n⚠️  ATENÇÃO: O usuário admin está faltando ${missingPermissions.length} permissão(ões):`)
      missingPermissions.forEach(permission => {
        console.log(`   ❌ ${permission}`)
      })
    }
    
    // Verificar permissões extras (que estão no banco mas não nas constantes)
    const extraPermissions = Array.from(adminPermissions).filter(permission => 
      !allSystemPermissions.includes(permission as any)
    )
    
    if (extraPermissions.length > 0) {
      console.log(`\n📌 Permissões extras no banco (não definidas nas constantes):`)
      extraPermissions.forEach(permission => {
        console.log(`   ⚡ ${permission}`)
      })
    }
    
    // Verificar roles do admin
    console.log(`\n👥 Roles do admin:`)
    adminUser.userRoles.forEach(userRole => {
      console.log(`   🎭 ${userRole.role.name} (${userRole.role.description})`)
    })
    
  } catch (error) {
    console.error('❌ Erro ao verificar permissões:', error)
  } finally {
    await prisma.$disconnect()
  }
}

verifyAdminPermissions()
  .catch(console.error)