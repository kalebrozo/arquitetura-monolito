import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  if (!session) {
    redirect('/auth/signin')
  }

  // Por enquanto, permitir acesso a todos os usuários autenticados
  // Em produção, adicionar verificação de permissões

  return <AuthenticatedLayout>{children}</AuthenticatedLayout>
}