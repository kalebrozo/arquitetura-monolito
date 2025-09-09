import { auth } from '@/auth'

export async function getCurrentSession() {
  const session = await auth()
  
  if (!session || !session.user) {
    return null
  }
  
  return session.user as {
    id: string
    name?: string | null
    email?: string | null
    roles?: string[]
    isActive?: boolean
    [key: string]: any
  }
}

export async function requireAuth() {
  const user = await getAuthenticatedUser()
  
  if (!user) {
    throw new Error('Não autorizado')
  }
  
  return user
}