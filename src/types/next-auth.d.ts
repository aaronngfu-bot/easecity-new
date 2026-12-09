import 'next-auth'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      role: string
      name?: string | null
      email?: string | null
      image?: string | null
    }
  }

  interface User {
    role?: string
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string
    role: string
    /** When this sign-in happened (ms); compared with User.sessionsValidAfter. */
    authAt?: number
    /** Last time status / role / revocation were re-read from the database (ms). */
    checkedAt?: number
    revoked?: boolean
  }
}
