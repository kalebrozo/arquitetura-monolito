declare module "next-auth" {
  interface Session {
    user: {
      id: string
      email: string
      name?: string | null
      avatar?: string | null
      roles: string[]
      permissions: string[]
    }
  }

  interface User {
    id: string
    email: string
    name?: string | null
    avatar?: string | null
    roles: string[]
    permissions: string[]
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    roles: string[]
    permissions: string[]
  }
}