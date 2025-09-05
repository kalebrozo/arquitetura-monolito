# Setup Inicial - Guia de Implementação

## 1. Comandos de Inicialização

### 1.1 Criar Projeto Next.js
```bash
# Criar projeto Next.js com TypeScript
npx create-next-app@latest monolito --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"

cd monolito
```

### 1.2 Instalar Dependências Principais
```bash
# Dependências de produção
npm install next-auth@beta prisma @prisma/client bcryptjs zod winston
npm install @auth/prisma-adapter @hookform/resolvers react-hook-form
npm install @radix-ui/react-slot @radix-ui/react-dialog @radix-ui/react-dropdown-menu
npm install @radix-ui/react-label @radix-ui/react-select @radix-ui/react-toast
npm install class-variance-authority clsx tailwind-merge lucide-react
npm install date-fns recharts

# Dependências de desenvolvimento
npm install -D @types/bcryptjs @types/node prisma tsx
npm install -D jest @testing-library/react @testing-library/jest-dom
npm install -D eslint-config-prettier prettier
```

### 1.3 Configurar shadcn/ui
```bash
# Inicializar shadcn/ui
npx shadcn-ui@latest init

# Instalar componentes básicos
npx shadcn-ui@latest add button
npx shadcn-ui@latest add input
npx shadcn-ui@latest add label
npx shadcn-ui@latest add card
npx shadcn-ui@latest add form
npx shadcn-ui@latest add dialog
npx shadcn-ui@latest add dropdown-menu
npx shadcn-ui@latest add table
npx shadcn-ui@latest add toast
npx shadcn-ui@latest add select
npx shadcn-ui@latest add badge
npx shadcn-ui@latest add avatar
npx shadcn-ui@latest add separator
```

## 2. Estrutura de Pastas Completa

```
monolito/
├── .env.local                 # Variáveis de ambiente locais
├── .env.example              # Exemplo de variáveis de ambiente
├── .gitignore
├── .eslintrc.json
├── .prettierrc
├── next.config.js
├── package.json
├── tailwind.config.ts
├── tsconfig.json
├── README.md
├── PLANO_IMPLEMENTACAO.md
├── DETALHES_TECNICOS.md
├── SETUP_INICIAL.md
│
├── docker/
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── docker-compose.prod.yml
│   └── postgres/
│       └── init.sql
│
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/
│
├── src/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── loading.tsx
│   │   ├── error.tsx
│   │   ├── not-found.tsx
│   │   │
│   │   ├── (auth)/
│   │   │   ├── layout.tsx
│   │   │   ├── signin/
│   │   │   │   └── page.tsx
│   │   │   ├── signup/
│   │   │   │   └── page.tsx
│   │   │   ├── forgot-password/
│   │   │   │   └── page.tsx
│   │   │   └── verify-email/
│   │   │       └── page.tsx
│   │   │
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx
│   │   │   ├── dashboard/
│   │   │   │   └── page.tsx
│   │   │   ├── users/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── new/
│   │   │   │       └── page.tsx
│   │   │   ├── roles/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── new/
│   │   │   │       └── page.tsx
│   │   │   ├── permissions/
│   │   │   │   └── page.tsx
│   │   │   ├── audit/
│   │   │   │   └── page.tsx
│   │   │   ├── settings/
│   │   │   │   └── page.tsx
│   │   │   └── profile/
│   │   │       └── page.tsx
│   │   │
│   │   └── api/
│   │       ├── auth/
│   │       │   └── [...nextauth]/
│   │       │       └── route.ts
│   │       ├── users/
│   │       │   ├── route.ts
│   │       │   └── [id]/
│   │       │       └── route.ts
│   │       ├── roles/
│   │       │   ├── route.ts
│   │       │   └── [id]/
│   │       │       └── route.ts
│   │       ├── permissions/
│   │       │   └── route.ts
│   │       ├── audit/
│   │       │   └── route.ts
│   │       └── health/
│   │           └── route.ts
│   │
│   ├── components/
│   │   ├── ui/                 # shadcn/ui components
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   ├── label.tsx
│   │   │   ├── card.tsx
│   │   │   ├── form.tsx
│   │   │   ├── dialog.tsx
│   │   │   ├── dropdown-menu.tsx
│   │   │   ├── table.tsx
│   │   │   ├── toast.tsx
│   │   │   ├── select.tsx
│   │   │   ├── badge.tsx
│   │   │   ├── avatar.tsx
│   │   │   └── separator.tsx
│   │   │
│   │   ├── auth/
│   │   │   ├── SignInForm.tsx
│   │   │   ├── SignUpForm.tsx
│   │   │   ├── ForgotPasswordForm.tsx
│   │   │   ├── PermissionGuard.tsx
│   │   │   └── RoleGuard.tsx
│   │   │
│   │   ├── layout/
│   │   │   ├── Header.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Navigation.tsx
│   │   │   ├── UserMenu.tsx
│   │   │   ├── DashboardLayout.tsx
│   │   │   └── AuthLayout.tsx
│   │   │
│   │   ├── forms/
│   │   │   ├── UserForm.tsx
│   │   │   ├── RoleForm.tsx
│   │   │   ├── PermissionForm.tsx
│   │   │   └── ProfileForm.tsx
│   │   │
│   │   ├── tables/
│   │   │   ├── UsersTable.tsx
│   │   │   ├── RolesTable.tsx
│   │   │   ├── AuditTable.tsx
│   │   │   └── DataTable.tsx
│   │   │
│   │   ├── charts/
│   │   │   ├── DashboardChart.tsx
│   │   │   └── AuditChart.tsx
│   │   │
│   │   └── common/
│   │       ├── LoadingSpinner.tsx
│   │       ├── ErrorBoundary.tsx
│   │       ├── Pagination.tsx
│   │       ├── SearchInput.tsx
│   │       └── ConfirmDialog.tsx
│   │
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── usePermissions.ts
│   │   ├── useUsers.ts
│   │   ├── useRoles.ts
│   │   ├── useAudit.ts
│   │   ├── useLocalStorage.ts
│   │   └── useDebounce.ts
│   │
│   ├── lib/
│   │   ├── auth.ts             # Configuração NextAuth
│   │   ├── db.ts               # Cliente Prisma
│   │   ├── logger.ts           # Sistema de logs
│   │   ├── utils.ts            # Utilitários gerais
│   │   ├── constants.ts        # Constantes da aplicação
│   │   │
│   │   ├── auth/
│   │   │   ├── permissions.ts  # Sistema de permissões
│   │   │   ├── roles.ts        # Sistema de roles
│   │   │   └── middleware.ts   # Middleware de auth
│   │   │
│   │   ├── validations/
│   │   │   ├── auth.ts         # Validações de auth
│   │   │   ├── user.ts         # Validações de usuário
│   │   │   ├── role.ts         # Validações de role
│   │   │   └── common.ts       # Validações comuns
│   │   │
│   │   ├── audit/
│   │   │   ├── interceptor.ts  # Interceptador de auditoria
│   │   │   └── types.ts        # Tipos de auditoria
│   │   │
│   │   └── api/
│   │       ├── client.ts       # Cliente API
│   │       ├── types.ts        # Tipos da API
│   │       └── endpoints.ts    # Endpoints da API
│   │
│   ├── types/
│   │   ├── auth.ts             # Tipos de autenticação
│   │   ├── user.ts             # Tipos de usuário
│   │   ├── role.ts             # Tipos de role
│   │   ├── audit.ts            # Tipos de auditoria
│   │   ├── api.ts              # Tipos da API
│   │   └── global.d.ts         # Tipos globais
│   │
│   └── middleware.ts           # Middleware Next.js
│
├── tests/
│   ├── __mocks__/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── pages/
│   ├── setup.ts
│   └── jest.config.js
│
├── docs/
│   ├── api.md
│   ├── deployment.md
│   └── contributing.md
│
├── scripts/
│   ├── setup.sh
│   ├── seed.ts
│   ├── migrate.ts
│   └── build.sh
│
└── logs/                       # Diretório de logs (criado automaticamente)
    ├── error.log
    └── combined.log
```

## 3. Arquivos de Configuração

### 3.1 .env.example
```env
# Database
DATABASE_URL="postgresql://postgres:password@localhost:5432/monolito_dev"

# NextAuth
NEXTAUTH_SECRET="your-super-secret-key-here"
NEXTAUTH_URL="http://localhost:3000"

# Email (opcional)
EMAIL_SERVER_HOST="smtp.gmail.com"
EMAIL_SERVER_PORT=587
EMAIL_SERVER_USER="your-email@gmail.com"
EMAIL_SERVER_PASSWORD="your-app-password"
EMAIL_FROM="noreply@monolito.com"

# Logs
LOG_LEVEL="info"

# App
APP_NAME="Monolito"
APP_URL="http://localhost:3000"
```

### 3.2 docker-compose.yml
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    container_name: monolito_postgres
    environment:
      POSTGRES_DB: monolito_dev
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./docker/postgres/init.sql:/docker-entrypoint-initdb.d/init.sql
    networks:
      - monolito_network

  app:
    build:
      context: .
      dockerfile: docker/Dockerfile
    container_name: monolito_app
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://postgres:password@postgres:5432/monolito_dev
      NEXTAUTH_SECRET: your-super-secret-key-here
      NEXTAUTH_URL: http://localhost:3000
    depends_on:
      - postgres
    networks:
      - monolito_network
    volumes:
      - .:/app
      - /app/node_modules
    command: npm run dev

volumes:
  postgres_data:

networks:
  monolito_network:
    driver: bridge
```

### 3.3 Dockerfile
```dockerfile
# docker/Dockerfile
FROM node:18-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install dependencies based on the preferred package manager
COPY package.json package-lock.json* ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build the application
RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

# Set the correct permission for prerender cache
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Automatically leverage output traces to reduce image size
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

CMD ["node", "server.js"]
```

### 3.4 next.config.js
```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client', 'bcryptjs']
  },
  images: {
    domains: ['localhost'],
  },
  // Enable standalone output for Docker
  output: 'standalone',
}

module.exports = nextConfig
```

### 3.5 .prettierrc
```json
{
  "semi": false,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "es5",
  "printWidth": 80,
  "bracketSpacing": true,
  "arrowParens": "avoid"
}
```

### 3.6 jest.config.js
```javascript
const nextJest = require('next/jest')

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files
  dir: './',
})

// Add any custom config to be passed to Jest
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testEnvironment: 'jest-environment-jsdom',
  moduleNameMapping: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  collectCoverageFrom: [
    'src/**/*.{js,jsx,ts,tsx}',
    '!src/**/*.d.ts',
    '!src/app/layout.tsx',
    '!src/app/globals.css',
  ],
}

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
module.exports = createJestConfig(customJestConfig)
```

## 4. Scripts de Setup

### 4.1 package.json (scripts section)
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "lint:fix": "next lint --fix",
    "format": "prettier --write .",
    "type-check": "tsc --noEmit",
    
    "db:generate": "prisma generate",
    "db:push": "prisma db push",
    "db:migrate": "prisma migrate dev",
    "db:migrate:prod": "prisma migrate deploy",
    "db:seed": "tsx prisma/seed.ts",
    "db:studio": "prisma studio",
    "db:reset": "prisma migrate reset",
    
    "docker:up": "docker-compose up -d",
    "docker:down": "docker-compose down",
    "docker:logs": "docker-compose logs -f",
    "docker:build": "docker-compose build",
    
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:ci": "jest --ci --coverage --watchAll=false",
    
    "setup": "npm install && npm run db:generate && npm run db:push && npm run db:seed",
    "setup:docker": "docker-compose up -d && sleep 10 && npm run db:push && npm run db:seed"
  }
}
```

### 4.2 Script de Setup Automático
```bash
#!/bin/bash
# scripts/setup.sh

echo "🚀 Iniciando setup do projeto Monolito..."

# Verificar se o Node.js está instalado
if ! command -v node &> /dev/null; then
    echo "❌ Node.js não encontrado. Por favor, instale o Node.js 18+"
    exit 1
fi

# Verificar se o Docker está instalado
if ! command -v docker &> /dev/null; then
    echo "❌ Docker não encontrado. Por favor, instale o Docker"
    exit 1
fi

# Instalar dependências
echo "📦 Instalando dependências..."
npm install

# Copiar arquivo de ambiente
if [ ! -f .env.local ]; then
    echo "📝 Criando arquivo .env.local..."
    cp .env.example .env.local
    echo "⚠️  Por favor, configure as variáveis de ambiente em .env.local"
fi

# Subir banco de dados
echo "🐘 Iniciando PostgreSQL..."
docker-compose up -d postgres

# Aguardar banco estar pronto
echo "⏳ Aguardando banco de dados..."
sleep 10

# Gerar cliente Prisma
echo "🔧 Gerando cliente Prisma..."
npm run db:generate

# Executar migrations
echo "🗄️  Executando migrations..."
npm run db:push

# Executar seed
echo "🌱 Executando seed..."
npm run db:seed

echo "✅ Setup concluído!"
echo "🎯 Execute 'npm run dev' para iniciar o servidor de desenvolvimento"
echo "🔑 Usuário admin: admin@monolito.com / admin123"
```

## 5. Comandos de Desenvolvimento

### 5.1 Setup Inicial Completo
```bash
# 1. Clonar/criar projeto
git clone <repo> monolito
# ou
mkdir monolito && cd monolito

# 2. Executar setup automático
chmod +x scripts/setup.sh
./scripts/setup.sh

# 3. Iniciar desenvolvimento
npm run dev
```

### 5.2 Comandos Úteis do Dia a Dia
```bash
# Desenvolvimento
npm run dev                    # Iniciar servidor de desenvolvimento
npm run build                  # Build de produção
npm run start                  # Iniciar servidor de produção

# Banco de dados
npm run db:studio             # Abrir Prisma Studio
npm run db:migrate             # Criar nova migration
npm run db:seed               # Executar seed
npm run db:reset              # Reset completo do banco

# Docker
npm run docker:up             # Subir containers
npm run docker:down           # Parar containers
npm run docker:logs           # Ver logs dos containers

# Testes
npm run test                  # Executar testes
npm run test:watch            # Executar testes em modo watch
npm run test:coverage         # Executar testes com coverage

# Qualidade de código
npm run lint                  # Verificar lint
npm run lint:fix              # Corrigir problemas de lint
npm run format                # Formatar código
npm run type-check            # Verificar tipos TypeScript
```

### 5.3 Fluxo de Desenvolvimento
```bash
# 1. Criar nova feature
git checkout -b feature/nova-funcionalidade

# 2. Desenvolver
npm run dev

# 3. Testar
npm run test
npm run lint
npm run type-check

# 4. Build
npm run build

# 5. Commit
git add .
git commit -m "feat: adicionar nova funcionalidade"

# 6. Push
git push origin feature/nova-funcionalidade
```

## 6. Verificação do Setup

### 6.1 Checklist de Verificação
- [ ] Node.js 18+ instalado
- [ ] Docker e Docker Compose instalados
- [ ] Dependências npm instaladas
- [ ] Arquivo .env.local configurado
- [ ] PostgreSQL rodando no Docker
- [ ] Prisma client gerado
- [ ] Migrations executadas
- [ ] Seed executado
- [ ] Servidor de desenvolvimento iniciando sem erros
- [ ] Login com usuário admin funcionando

### 6.2 URLs de Verificação
- Aplicação: http://localhost:3000
- Prisma Studio: http://localhost:5555 (após `npm run db:studio`)
- API Health: http://localhost:3000/api/health
- Login: http://localhost:3000/auth/signin

---

Com este setup, você terá uma base sólida para começar o desenvolvimento do sistema monolítico com todas as funcionalidades planejadas.