import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Iniciando seed do banco de dados...')

  // Criar permissões
  const permissions = [
    // Usuários
    { name: 'users.create', description: 'Criar usuários', resource: 'users', action: 'create' },
    { name: 'users.read', description: 'Visualizar usuários', resource: 'users', action: 'read' },
    { name: 'users.update', description: 'Atualizar usuários', resource: 'users', action: 'update' },
    { name: 'users.delete', description: 'Deletar usuários', resource: 'users', action: 'delete' },
    
    // Roles
    { name: 'roles.create', description: 'Criar roles', resource: 'roles', action: 'create' },
    { name: 'roles.read', description: 'Visualizar roles', resource: 'roles', action: 'read' },
    { name: 'roles.update', description: 'Atualizar roles', resource: 'roles', action: 'update' },
    { name: 'roles.delete', description: 'Deletar roles', resource: 'roles', action: 'delete' },
    
    // Permissões
    { name: 'permissions.create', description: 'Criar permissões', resource: 'permissions', action: 'create' },
    { name: 'permissions.read', description: 'Visualizar permissões', resource: 'permissions', action: 'read' },
    { name: 'permissions.update', description: 'Atualizar permissões', resource: 'permissions', action: 'update' },
    { name: 'permissions.delete', description: 'Deletar permissões', resource: 'permissions', action: 'delete' },
    
    // Dashboard
    { name: 'dashboard.read', description: 'Acessar dashboard', resource: 'dashboard', action: 'read' },
    { name: 'dashboard.manage', description: 'Gerenciar dashboard', resource: 'dashboard', action: 'manage' },
    
    // Auditoria
    { name: 'audit.read', description: 'Visualizar logs de auditoria', resource: 'audit', action: 'read' },
    { name: 'audit.create', description: 'Criar logs de auditoria', resource: 'audit', action: 'create' },
    { name: 'audit.delete', description: 'Deletar logs de auditoria', resource: 'audit', action: 'delete' },
    
    // Sistema
    { name: 'system.metrics', description: 'Visualizar métricas do sistema', resource: 'system', action: 'read' },
    { name: 'system.health', description: 'Verificar saúde do sistema', resource: 'system', action: 'read' },
    { name: 'system.config', description: 'Configurar sistema', resource: 'system', action: 'update' },
    { name: 'system.backup', description: 'Realizar backup do sistema', resource: 'system', action: 'create' },
    { name: 'system.restore', description: 'Restaurar backup do sistema', resource: 'system', action: 'update' },
    
    // Administração
    { name: 'admin.access', description: 'Acesso administrativo completo', resource: 'admin', action: 'manage' },
    { name: 'admin.settings', description: 'Gerenciar configurações administrativas', resource: 'admin', action: 'update' },
    { name: 'admin.logs', description: 'Visualizar logs administrativos', resource: 'admin', action: 'read' },
    
    // Segurança
    { name: 'security.read', description: 'Visualizar configurações de segurança', resource: 'security', action: 'read' },
    { name: 'security.manage', description: 'Gerenciar configurações de segurança', resource: 'security', action: 'manage' },
    { name: 'security.alerts', description: 'Gerenciar alertas de segurança', resource: 'security', action: 'manage' },
    { name: 'security.sessions', description: 'Gerenciar sessões de usuários', resource: 'security', action: 'manage' },
    
    // Relatórios
    { name: 'reports.read', description: 'Visualizar relatórios', resource: 'reports', action: 'read' },
    { name: 'reports.create', description: 'Criar relatórios', resource: 'reports', action: 'create' },
    { name: 'reports.export', description: 'Exportar relatórios', resource: 'reports', action: 'export' },
  ]

  console.log('📝 Criando permissões...')
  for (const permission of permissions) {
    await prisma.permission.upsert({
      where: { name: permission.name },
      update: {},
      create: permission,
    })
  }

  // Criar roles
  const adminRole = await prisma.role.upsert({
    where: { name: 'admin' },
    update: {},
    create: {
      name: 'admin',
      description: 'Administrador do sistema com acesso total',
    },
  })

  const userRole = await prisma.role.upsert({
    where: { name: 'user' },
    update: {},
    create: {
      name: 'user',
      description: 'Usuário padrão do sistema',
    },
  })

  const moderatorRole = await prisma.role.upsert({
    where: { name: 'moderator' },
    update: {},
    create: {
      name: 'moderator',
      description: 'Moderador com permissões limitadas',
    },
  })

  console.log('👥 Criando roles...')

  // Associar todas as permissões ao admin
  const allPermissions = await prisma.permission.findMany()
  for (const permission of allPermissions) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: adminRole.id,
          permissionId: permission.id,
        },
      },
      update: {},
      create: {
        roleId: adminRole.id,
        permissionId: permission.id,
      },
    })
  }

  // Associar permissões básicas ao user
  const userPermissions = await prisma.permission.findMany({
    where: {
      name: {
        in: ['dashboard.read', 'users.read']
      }
    }
  })

  for (const permission of userPermissions) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: userRole.id,
          permissionId: permission.id,
        },
      },
      update: {},
      create: {
        roleId: userRole.id,
        permissionId: permission.id,
      },
    })
  }

  // Associar permissões de moderador
  const moderatorPermissions = await prisma.permission.findMany({
    where: {
      name: {
        in: ['dashboard.read', 'users.read', 'users.update', 'roles.read']
      }
    }
  })

  for (const permission of moderatorPermissions) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: moderatorRole.id,
          permissionId: permission.id,
        },
      },
      update: {},
      create: {
        roleId: moderatorRole.id,
        permissionId: permission.id,
      },
    })
  }

  console.log('🔐 Associando permissões às roles...')

  // Criar usuário admin
  const hashedPassword = await bcrypt.hash('admin123', 12)
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@monolito.com' },
    update: {},
    create: {
      email: 'admin@monolito.com',
      name: 'Administrador',
      password: hashedPassword,
    },
  })

  // Associar role admin ao usuário admin
  await prisma.userRole.upsert({
    where: {
      userId_roleId: {
        userId: adminUser.id,
        roleId: adminRole.id,
      },
    },
    update: {},
    create: {
      userId: adminUser.id,
      roleId: adminRole.id,
    },
  })

  // Criar usuário teste
  const testUserPassword = await bcrypt.hash('user123', 12)
  const testUser = await prisma.user.upsert({
    where: { email: 'user@monolito.com' },
    update: {},
    create: {
      email: 'user@monolito.com',
      name: 'Usuário Teste',
      password: testUserPassword,
    },
  })

  // Associar role user ao usuário teste
  await prisma.userRole.upsert({
    where: {
      userId_roleId: {
        userId: testUser.id,
        roleId: userRole.id,
      },
    },
    update: {},
    create: {
      userId: testUser.id,
      roleId: userRole.id,
    },
  })

  console.log('👤 Criando usuários...')

  console.log('✅ Seed concluído!')
  console.log('📧 Usuários criados:')
  console.log('   Admin: admin@monolito.com / admin123')
  console.log('   User:  user@monolito.com / user123')
}

main()
  .catch((e) => {
    console.error('❌ Erro durante o seed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })