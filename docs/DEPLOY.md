# Guia de Deploy e CI/CD

Este documento descreve como configurar e usar o sistema de CI/CD e deploy da aplicação.

## Visão Geral

O projeto está configurado com:
- **CI/CD**: GitHub Actions
- **Deploy**: Vercel (recomendado) ou Docker
- **Ambientes**: Staging (develop) e Production (main)
- **Testes**: Automatizados em cada push/PR
- **Segurança**: Auditoria de dependências e scan de vulnerabilidades

## Configuração Inicial

### 1. GitHub Actions

O workflow está configurado em `.github/workflows/ci-cd.yml` e executa:

- **Testes**: Executa todos os testes unitários e de integração
- **Build**: Compila a aplicação
- **Deploy**: Deploy automático para staging/production
- **Segurança**: Auditoria de dependências

### 2. Variáveis de Ambiente

Configure as seguintes secrets no GitHub:

```bash
# Vercel
VERCEL_TOKEN=seu_token_vercel
VERCEL_ORG_ID=seu_org_id
VERCEL_PROJECT_ID=seu_project_id

# Segurança (opcional)
SNYK_TOKEN=seu_token_snyk
```

### 3. Banco de Dados

Para production, configure:

```bash
DATABASE_URL=postgresql://user:password@host:port/database
NEXTAUTH_SECRET=sua_chave_secreta_forte
NEXTAUTH_URL=https://seu-dominio.com
```

## Deploy com Vercel

### Configuração Automática

1. Conecte seu repositório ao Vercel
2. Configure as variáveis de ambiente no dashboard
3. O deploy acontece automaticamente:
   - `develop` → staging
   - `main` → production

### Deploy Manual

```bash
# Staging
npm run deploy:staging

# Production
npm run deploy:production
```

## Deploy com Docker

### Build Local

```bash
# Build da imagem
npm run docker:build

# Executar container
npm run docker:run
```

### Docker Compose (Desenvolvimento)

```bash
# Iniciar todos os serviços
npm run docker:dev

# Parar serviços
npm run docker:down
```

### Deploy em Produção

```bash
# Build para produção
docker build -t monolito:latest .

# Executar com variáveis de ambiente
docker run -p 3000:3000 \
  -e DATABASE_URL="postgresql://..." \
  -e NEXTAUTH_SECRET="..." \
  -e NEXTAUTH_URL="https://..." \
  monolito:latest
```

## Fluxo de Trabalho

### Desenvolvimento

1. Crie uma branch a partir de `develop`
2. Faça suas alterações
3. Execute testes localmente: `npm test`
4. Faça commit e push
5. Abra um Pull Request para `develop`

### Staging

1. Merge do PR para `develop`
2. Deploy automático para staging
3. Testes de aceitação no ambiente de staging

### Production

1. Merge de `develop` para `main`
2. Deploy automático para production
3. Monitoramento pós-deploy

## Monitoramento

### Logs

```bash
# Vercel
vercel logs

# Docker
docker logs container_name
```

### Métricas

- **Vercel**: Dashboard nativo com métricas de performance
- **Docker**: Use ferramentas como Prometheus + Grafana

## Troubleshooting

### Falha no Build

1. Verifique os logs do GitHub Actions
2. Execute o build localmente: `npm run build`
3. Verifique dependências: `npm audit`

### Falha no Deploy

1. Verifique variáveis de ambiente
2. Confirme conectividade com banco de dados
3. Verifique logs da aplicação

### Problemas de Banco

```bash
# Reset do banco (desenvolvimento)
npm run db:reset

# Aplicar migrações
npm run db:migrate

# Verificar status
npx prisma migrate status
```

## Segurança

### Auditoria de Dependências

```bash
# Verificar vulnerabilidades
npm audit

# Corrigir automaticamente
npm audit fix
```

### Scan de Segurança

O pipeline inclui scan automático com Snyk. Configure o token para ativar.

## Scripts Úteis

```bash
# Verificação de tipos
npm run type-check

# Testes com coverage
npm run test:coverage

# Setup completo do projeto
npm run setup

# Studio do Prisma
npm run db:studio
```

## Ambientes

### Desenvolvimento
- URL: http://localhost:3000
- Banco: PostgreSQL local (Docker)
- Hot reload ativo

### Staging
- URL: https://monolito-staging.vercel.app
- Banco: PostgreSQL (Vercel/Supabase)
- Deploy automático do branch `develop`

### Production
- URL: https://monolito.vercel.app
- Banco: PostgreSQL (produção)
- Deploy automático do branch `main`

## Próximos Passos

1. Configurar monitoramento avançado (Sentry, LogRocket)
2. Implementar testes E2E (Playwright/Cypress)
3. Configurar cache Redis
4. Implementar CDN para assets estáticos
5. Configurar backup automático do banco