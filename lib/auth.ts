import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { rateLimit, getClientIp } from '@/lib/rate-limit';

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Senha', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;
        // Limite de tentativas: bloqueia força bruta por e-mail e por IP.
        const ip = getClientIp(req as any);
        const emailKey = String(credentials.email).trim().toLowerCase();
        const byEmail = rateLimit(`login:email:${emailKey}`, 10, 15 * 60 * 1000);
        const byIp = rateLimit(`login:ip:${ip}`, 50, 15 * 60 * 1000);
        if (!byEmail.allowed || !byIp.allowed) {
          throw new Error('Muitas tentativas de login. Aguarde alguns minutos e tente novamente.');
        }
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });
        if (!user) return null;
        if ((user as any).active === false) return null;
        const isValid = await bcrypt.compare(credentials.password, user.password);
        if (!isValid) return null;
        return { id: user.id, name: user.name, email: user.email, role: user.role, permissions: (user as any).permissions ?? [] };
      },
    }),
    // Login com Google — só ativa quando as credenciais estão configuradas no ambiente.
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [GoogleProvider({
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          allowDangerousEmailAccountLinking: true,
        })]
      : []),
  ],
  session: { strategy: 'jwt' },
  callbacks: {
    // Primeiro acesso via Google cria o cliente no nosso banco (CUSTOMER); se já existe, vincula por e-mail.
    async signIn({ user, account }) {
      if (account?.provider !== 'google') return true;
      const email = user.email?.toLowerCase();
      if (!email) return false;
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) return (existing as any).active !== false; // conta desativada não entra
      const randomHash = await bcrypt.hash(crypto.randomUUID() + crypto.randomUUID(), 10);
      await prisma.user.create({
        data: { email, name: user.name || 'Cliente', password: randomHash, role: 'CUSTOMER', active: true },
      });
      return true;
    },
    async jwt({ token, user, account }) {
      if (account?.provider === 'google') {
        // Carrega o usuário do nosso banco (criado/vinculado por e-mail no signIn).
        const email = String(token.email || user?.email || '').toLowerCase();
        const dbu = email ? await prisma.user.findUnique({ where: { email } }) : null;
        if (dbu) {
          token.id = dbu.id;
          token.role = (dbu as any).role;
          token.permissions = (dbu as any).permissions ?? [];
        }
      } else if (user) {
        token.id = (user as any).id;
        token.role = (user as any).role;
        token.permissions = (user as any).permissions ?? [];
      }
      return token;
    },
    async session({ session, token }) {
      if (session?.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).permissions = (token as any).permissions ?? [];
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
  },
  secret: process.env.NEXTAUTH_SECRET,
};
