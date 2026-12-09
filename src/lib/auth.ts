import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import GoogleProvider from 'next-auth/providers/google'
import { PrismaAdapter } from '@next-auth/prisma-adapter'
import bcrypt from 'bcryptjs'
import { prisma } from './db'
import { guardNextAuthUrl } from './site-url'

guardNextAuthUrl()

const SESSION_RECHECK_MS = 60_000

const googleClientId = process.env.GOOGLE_CLIENT_ID
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  pages: {
    signIn: '/login',
    newUser: '/dashboard',
  },
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email and password are required')
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email.toLowerCase() },
        })

        if (!user || !user.hashedPassword) {
          throw new Error('Invalid email or password')
        }

        if (user.status !== 'ACTIVE') {
          throw new Error('Account is suspended')
        }

        const isValid = await bcrypt.compare(
          credentials.password,
          user.hashedPassword
        )

        if (!isValid) {
          throw new Error('Invalid email or password')
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
        }
      },
    }),
    ...(googleClientId && googleClientSecret
      ? [
          GoogleProvider({
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === 'google') {
        const googleProfile = profile as { email_verified?: boolean } | undefined
        if (googleProfile?.email_verified === false) return false
      }

      if (user.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: user.email.toLowerCase() },
          select: { status: true },
        })

        if (dbUser?.status === 'SUSPENDED' || dbUser?.status === 'DELETED') {
          return false
        }
      }

      return true
    },
    async jwt({ token, user }) {
      const now = Date.now()
      if (user) {
        token.id = user.id
        token.role = (user as { role?: string }).role ?? 'MEMBER'
        token.authAt = now
        token.checkedAt = now
        token.revoked = false
        return token
      }
      if (token.revoked || !token.id) return token

      // Suspension, role changes, password resets and "sign out everywhere"
      // reach sessions that are already open within a minute.
      if (!token.role || !token.checkedAt || now - token.checkedAt > SESSION_RECHECK_MS) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, status: true, sessionsValidAfter: true },
        })
        const signedInAt = token.authAt ?? 0
        if (!dbUser || dbUser.status !== 'ACTIVE' || (dbUser.sessionsValidAfter && dbUser.sessionsValidAfter.getTime() > signedInAt)) {
          return { revoked: true, id: '', role: '' }
        }
        token.role = dbUser.role
        token.checkedAt = now
      }

      return token
    },
    async session({ session, token }) {
      if (token.revoked || !token.id) {
        return { expires: session.expires } as typeof session
      }
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as string
      }
      return session
    },
  },
}
