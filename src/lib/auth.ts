import { cache } from "react";
import { getServerSession, type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { rateLimit } from "./rate-limit";
import { logAudit, extractClientInfo } from "./audit-log";
import {
  FIRST_ADMIN_BOOTSTRAP_KEY,
  isInstallationAuthenticationEnabled,
} from "./installation-mode";

async function isAuthenticationAvailable(): Promise<boolean> {
  return isInstallationAuthenticationEnabled(async () => {
    const marker = await prisma.installationBootstrap.findUnique({
      where: { key: FIRST_ADMIN_BOOTSTRAP_KEY },
      select: { key: true },
    });
    return marker !== null;
  });
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 2 * 60 * 60, // 2 horas de sessão
    updateAge: 30 * 60, // atualiza a sessão a cada 30 minutos se o usuário estiver ativo
  },
  jwt: {
    maxAge: 2 * 60 * 60, // 2 horas de validade do token JWT
  },
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: "/login",
  },
  providers: [
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Senha", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;
        if (!(await isAuthenticationAvailable())) return null;

        const emailClean = credentials.email.toLowerCase().trim();
        const clientInfo = extractClientInfo(req);

        // 1. Rate Limiting por email para evitar ataques de força bruta (5 tentativas a cada 15 min)
        const rl = rateLimit(`login:${emailClean}`, {
          max: 5,
          windowMs: 15 * 60 * 1000,
          blockDurationMs: 15 * 60 * 1000,
        });

        if (!rl.success) {
          logAudit({
            timestamp: new Date().toISOString(),
            action: "AUTH_LOGIN_FAILED",
            userEmail: emailClean,
            role: "VISITANTE",
            ip: clientInfo.ip,
            device: clientInfo.device,
            location: clientInfo.location,
            userAgent: clientInfo.userAgent,
            details: { reason: "Bloqueio temporário por excesso de tentativas (Rate Limit)" },
          });

          throw new Error(
            `Conta temporariamente bloqueada por excesso de tentativas. Tente novamente em ${rl.retryAfterSeconds || 900} segundos.`
          );
        }

        const user = await prisma.user.findUnique({
          where: { email: emailClean },
        });

        if (!user) {
          logAudit({
            timestamp: new Date().toISOString(),
            action: "AUTH_LOGIN_FAILED",
            userEmail: emailClean,
            role: "VISITANTE",
            ip: clientInfo.ip,
            device: clientInfo.device,
            location: clientInfo.location,
            userAgent: clientInfo.userAgent,
            details: { reason: "E-mail não cadastrado no sistema" },
          });
          return null;
        }

        if (!user.isActive) {
          logAudit({
            timestamp: new Date().toISOString(),
            action: "AUTH_LOGIN_FAILED",
            userId: user.id,
            userEmail: user.email,
            userName: user.name,
            role: user.role as any,
            ip: clientInfo.ip,
            device: clientInfo.device,
            location: clientInfo.location,
            userAgent: clientInfo.userAgent,
            details: { reason: "Conta desativada pelo administrador" },
          });
          throw new Error("Conta desativada. Contacte o administrador.");
        }

        const senhaValida = await bcrypt.compare(credentials.password, user.password);
        if (!senhaValida) {
          logAudit({
            timestamp: new Date().toISOString(),
            action: "AUTH_LOGIN_FAILED",
            userId: user.id,
            userEmail: user.email,
            userName: user.name,
            role: user.role as any,
            ip: clientInfo.ip,
            device: clientInfo.device,
            location: clientInfo.location,
            userAgent: clientInfo.userAgent,
            details: { reason: "Senha incorreta fornecida" },
          });
          return null;
        }

        // Login efetuado com sucesso
        logAudit({
          timestamp: new Date().toISOString(),
          action: "AUTH_LOGIN_SUCCESS",
          userId: user.id,
          userEmail: user.email,
          userName: user.name,
          role: user.role as any,
          ip: clientInfo.ip,
          device: clientInfo.device,
          location: clientInfo.location,
          userAgent: clientInfo.userAgent,
          details: { method: "Credenciais (E-mail + Senha)" },
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
        };
      },
    }),
  ],
  events: {
    async signOut({ token }) {
      if (token) {
        logAudit({
          timestamp: new Date().toISOString(),
          action: "AUTH_LOGOUT",
          userId: token.id as string,
          userEmail: token.email || undefined,
          userName: token.name || undefined,
          role: (token.role as any) || "USER",
          details: { event: "Sessão encerrada pelo utilizador" },
        });
      }
    },
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!(await isAuthenticationAvailable())) return false;

      if (account?.provider === "google") {
        if (!user?.email) return false;
        const emailClean = user.email.toLowerCase().trim();

        let dbUser = await prisma.user.findUnique({
          where: { email: emailClean },
        });

        if (!dbUser) {
          // Cria novo leitor automaticamente com Role USER
          const randomPassword = await bcrypt.hash(
            Math.random().toString(36) + Date.now().toString(),
            10
          );
          dbUser = await prisma.user.create({
            data: {
              name: user.name || "Leitor",
              email: emailClean,
              password: randomPassword,
              role: "USER",
            },
          });

          logAudit({
            timestamp: new Date().toISOString(),
            action: "AUTH_LOGIN_SUCCESS",
            userId: dbUser.id,
            userEmail: dbUser.email,
            userName: dbUser.name,
            role: "USER",
            details: { method: "Google OAuth (Novo registo de Leitor)" },
          });
        } else {
          // Se a conta existir mas estiver desativada, bloqueia autenticação Google
          if (!dbUser.isActive) {
            logAudit({
              timestamp: new Date().toISOString(),
              action: "AUTH_LOGIN_FAILED",
              userId: dbUser.id,
              userEmail: dbUser.email,
              userName: dbUser.name,
              role: dbUser.role as any,
              details: { reason: "Conta desativada tentou autenticar via Google OAuth" },
            });
            return "/login?error=AccountDisabled";
          }

          // Se for ADMIN tentando usar login Google de leitores, bloqueia
          if (dbUser.role === "ADMIN") {
            logAudit({
              timestamp: new Date().toISOString(),
              action: "AUTH_LOGIN_FAILED",
              userId: dbUser.id,
              userEmail: dbUser.email,
              userName: dbUser.name,
              role: "ADMIN",
              details: { reason: "Administrador bloqueado de autenticar pelo login de leitores via Google OAuth" },
            });
            return "/login?error=AdminBlockedFromReaderLogin";
          }

          logAudit({
            timestamp: new Date().toISOString(),
            action: "AUTH_LOGIN_SUCCESS",
            userId: dbUser.id,
            userEmail: dbUser.email,
            userName: dbUser.name,
            role: dbUser.role as any,
            details: { method: "Google OAuth (Login de Leitor)" },
          });
        }

        user.id = dbUser.id;
        (user as any).role = dbUser.role;
        (user as any).isActive = dbUser.isActive;
        return true;
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.isActive = (user as any).isActive ?? true;
      }

      // Sincroniza papel e estado ativo com a BD para invalidar sessões de contas desativadas
      if (token.id || token.email) {
        const dbUser = await prisma.user.findUnique({
          where: token.id
            ? { id: String(token.id) }
            : { email: String(token.email).toLowerCase().trim() },
          select: { id: true, role: true, isActive: true },
        });

        if (!dbUser || !dbUser.isActive) {
          token.isActive = false;
          if (!dbUser) {
            delete token.role;
          }
        } else {
          token.id = dbUser.id;
          token.role = dbUser.role;
          token.isActive = true;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (!(await isAuthenticationAvailable()) || !token?.id || token.isActive === false) {
        return null as any;
      }
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).isActive = true;
      }
      return session;
    },
    async redirect({ url, baseUrl }) {
      // Permite redirecionamentos relativos (ex: /biblioteca)
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      // Permite redirecionamento para o mesmo domínio
      if (new URL(url).origin === baseUrl) return url;
      return baseUrl;
    },
  },
};

export const getCachedSession = cache(() => getServerSession(authOptions));
