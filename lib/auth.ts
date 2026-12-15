import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { compare } from 'bcryptjs'
import { ObjectId } from 'mongodb'
import type { JWT } from 'next-auth/jwt'
import clientPromise from './mongodb'
import { recordActivity } from './db/activity'

// Extend the session type to include user.id
type Role = 'admin' | 'user'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      email?: string | null
      name?: string | null
      image?: string | null
      role: Role
      mustChangePassword: boolean
    }
  }
  interface User {
    role?: Role
    mustChangePassword?: boolean
    sessionVersion?: number
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string
    role?: Role
    mustChangePassword?: boolean
    sessionVersion?: number
    checkedAt?: number
  }
}

const REFRESH_MS = 5 * 60 * 1000

/**
 * Re-reads role and flags from the DB. Returns null when the user is gone or an
 * admin reset bumped sessionVersion past the token's, which ends that session.
 */
export async function refreshTokenFromDb(token: JWT): Promise<JWT | null> {
  if (!token.id || !ObjectId.isValid(token.id)) return null
  const client = await clientPromise
  const user = await client
    .db(process.env.MONGODB_DB)
    .collection('users')
    .findOne({ _id: new ObjectId(token.id) }, { projection: { role: 1, mustChangePassword: 1, sessionVersion: 1 } })
  if (!user) return null
  if ((user.sessionVersion ?? 0) > (token.sessionVersion ?? 0)) return null
  return {
    ...token,
    role: user.role === 'admin' ? 'admin' : 'user',
    mustChangePassword: user.mustChangePassword === true,
    checkedAt: Date.now(),
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      id: 'credentials',
      name: 'Email and Password',
      credentials: {
        email: { label: 'Email', type: 'email', placeholder: 'email@example.com' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email and password are required')
        }

        const client = await clientPromise
        const usersCollection = client.db(process.env.MONGODB_DB).collection('users')

        const user = await usersCollection.findOne({ email: credentials.email.toLowerCase() })

        if (!user) {
          throw new Error('No user found with this email')
        }

        if (!user.passwordHash) {
          throw new Error('Please sign in with the method you used to create your account')
        }

        const isValid = await compare(credentials.password, user.passwordHash)

        if (!isValid) {
          throw new Error('Invalid password')
        }

        return {
          id: user._id.toString(),
          email: user.email,
          name: user.name || user.fullName || null,
          image: user.image || user.avatarUrl || null,
          role: user.role === 'admin' ? 'admin' : 'user',
          mustChangePassword: user.mustChangePassword === true,
          sessionVersion: user.sessionVersion ?? 0,
        }
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id
        token.role = user.role ?? 'user'
        token.mustChangePassword = user.mustChangePassword ?? false
        token.sessionVersion = user.sessionVersion ?? 0
        token.checkedAt = Date.now()
        return token
      }
      // Values always come from the DB, never from data the client sends with update().
      if (trigger === 'update' || Date.now() - (token.checkedAt ?? 0) > REFRESH_MS) {
        let fresh: JWT | null
        try {
          fresh = await refreshTokenFromDb(token)
        } catch (error) {
          // A DB blip must not end everyone's session; check again on the next request.
          console.error('Session refresh failed, keeping current session:', error)
          return token
        }
        // Throwing makes NextAuth clear the session cookie: the user is signed out.
        if (!fresh) throw new Error('SESSION_REVOKED')
        return fresh
      }
      return token
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string
        session.user.role = token.role ?? 'user'
        session.user.mustChangePassword = token.mustChangePassword ?? false
      }
      return session
    },
  },
  events: {
    async signIn({ user }) {
      // Update last login timestamp — look up by _id, not email
      if (!user.id) return
      const client = await clientPromise
      const usersCollection = client.db(process.env.MONGODB_DB).collection('users')
      await usersCollection.updateOne(
        { _id: new ObjectId(user.id) },
        { $set: { lastLoginAt: new Date() } }
      )
      await recordActivity(user.id, 'login')
    },
  },
  debug: process.env.NODE_ENV === 'development',
}
