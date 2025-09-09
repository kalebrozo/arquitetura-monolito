import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function updateAdminPermissions() {
  console.log('🔄 Atualizando permissões do usuário admin...')
  
  try {
    // Buscar usuário admin
    const adminUser = await prisma.user.findUnique({
      where: { email: 'admin@monolito.com' }
    })

    if (!adminUser) {
      console.error('❌ Usuário admin não encontrado!')
      return
    }

    // Buscar role admin
    const adminRole = await prisma.role.findUnique({
      where: { name: 'admin' }
    })

    if (!adminRole) {
      console.error('❌ Role admin não encontrada!')
      return
    }

    console.log(`✅ Usuário admin encontrado: ${adminUser.name} (${adminUser.email})`)
    console.log(`✅ Role admin encontrada: ${adminRole.name}`)
    
    // Buscar todas as permissões do sistema
    const allPermissions = await prisma.permission.findMany()
    console.log(`📋 Total de permissões no sistema: ${allPermissions.length}`)
    
    // Buscar permissões já associadas à role admin
    const existingRolePermissions = await prisma.rolePermission.findMany({
      where: { roleId: adminRole.id },
      include: { permission: true }
    })
    
    const existingPermissionIds = new Set(existingRolePermissions.map(rp => rp.permissionId))
    console.log(`📊 Permissões já associadas: ${existingPermissionIds.size}`)
    
    // Identificar permissões faltantes
    const missingPermissions = allPermissions.filter(permission => 
      !existingPermissionIds.has(permission.id)
    )
    
    if (missingPermissions.length === 0) {
      console.log('✅ O usuário admin já possui todas as permissões!')
      return
    }
    
    console.log(`🔧 Adicionando ${missingPermissions.length} permissão(ões) faltante(s):`)
    
    // Adicionar permissões faltantes
    for (const permission of missingPermissions) {
      await prisma.rolePermission.create({
        data: {
          roleId: adminRole.id,
          permissionId: permission.id
        }
      })
      console.log(`   ✓ Adicionada: ${permission.name}`)
    }
    
    // Verificação final
    const finalRolePermissions = await prisma.rolePermission.findMany({
      where: { roleId: adminRole.id },
      include: { permission: true }
    })
    
    console.log(`\n✅ SUCESSO: Usuário admin agora possui ${finalRolePermissions.length} permissão(ões)!`)
    console.log('\n📝 Todas as permissões do admin:')
    
    finalRolePermissions
      .sort((a, b) => a.permission.name.localeCompare(b.permission.name))
      .forEach(rp => {
        console.log(`   ✓ ${rp.permission.name} - ${rp.permission.description}`)
      })
    
  } catch (error) {
    console.error('❌ Erro ao atualizar permissões:', error)
  } finally {
    await prisma.$disconnect()
  }
}

updateAdminPermissions()
  .catch(console.error)