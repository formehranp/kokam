import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { env } from "@/lib/env";
import { prisma } from "@/server/db/prisma";
import { verifyAndConsumeOtp } from "@/server/modules/auth/otp.service";
import { verifyPassword } from "@/server/modules/auth/password.service";
import {
  checkRateLimit,
  clearFailedAuthAttempts,
  isAuthIdentifierLocked,
  recordFailedAuthAttempt,
} from "@/server/redis/rate-limit";
import {
  syncUserAuthStateToRedis,
  verifyLiveSessionState,
} from "@/server/redis/user-state";

const phoneOtpSchema = z.object({
  phone: z.string().min(10).max(20),
  code: z.string().min(5).max(6),
  purpose: z.enum(["LOGIN", "ADMIN_LOGIN"]).optional().default("LOGIN"),
});

const adminPasswordSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
});

const isProd = env.NODE_ENV === "production";

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: env.AUTH_SECRET,
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // ۷ روز
  },
  cookies: {
    sessionToken: {
      name: isProd ? "__Secure-kokam.session-token" : "kokam.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProd,
      },
    },
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      id: "phone-otp",
      name: "Phone OTP",
      credentials: {
        phone: { type: "text" },
        code: { type: "text" },
        purpose: { type: "text" },
      },
      async authorize(rawCredentials) {
        const parsed = phoneOtpSchema.safeParse(rawCredentials);
        if (!parsed.success) {
          return null;
        }

        const otpVerification = await verifyAndConsumeOtp({
          rawPhone: parsed.data.phone,
          rawCode: parsed.data.code,
          purpose: parsed.data.purpose,
        });

        if (!otpVerification.ok) {
          return null;
        }

        const normalizedPhone = otpVerification.normalizedPhone;
        let user = await prisma.user.findUnique({
          where: { phone: normalizedPhone },
        });

        if (parsed.data.purpose === "ADMIN_LOGIN") {
          // در ورود ادمین با OTP، حساب‌های مشتری عادی یا ناموجود مجاز نیستند
          if (!user || user.role === "CUSTOMER" || user.isBanned) {
            return null;
          }
          user = await prisma.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
          });
        } else {
          if (user?.isBanned) {
            return null;
          }
          user = await prisma.user.upsert({
            where: { phone: normalizedPhone },
            update: { lastLoginAt: new Date() },
            create: {
              phone: normalizedPhone,
              role: "CUSTOMER",
              lastLoginAt: new Date(),
            },
          });
        }

        await syncUserAuthStateToRedis({
          userId: user.id,
          role: user.role,
          isBanned: user.isBanned,
          sessionVersion: user.sessionVersion,
        }).catch(() => undefined);

        return {
          id: user.id,
          phone: user.phone,
          name: user.fullName,
          email: user.email,
          role: user.role,
          sessionVersion: user.sessionVersion,
        };
      },
    }),

    Credentials({
      id: "admin-password",
      name: "Admin Email & Password",
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
      },
      async authorize(rawCredentials, request) {
        const parsed = adminPasswordSchema.safeParse(rawCredentials);
        if (!parsed.success) {
          return null;
        }

        if (request instanceof Request) {
          const clientIp =
            request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
            request.headers.get("x-real-ip")?.trim() ??
            "127.0.0.1";
          const ipLimit = await checkRateLimit({
            namespace: "admin:pwd:ip",
            identifier: clientIp,
            limit: 20,
            windowMs: 15 * 60 * 1000,
          }).catch(() => ({ allowed: false }));
          if (!ipLimit.allowed) {
            return null;
          }
        }

        const emailLower = parsed.data.email.trim().toLowerCase();
        const lockKey = `admin-pwd:${emailLower}`;

        const lockState = await isAuthIdentifierLocked(lockKey).catch(() => ({
          locked: true,
          retryAfterSeconds: 60,
        }));
        if (lockState.locked) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: emailLower },
        });

        // همیشه Argon2id اجرا می‌شود تا حتی در نبود کاربر، زمان پاسخ یکسان بماند
        const passwordValid = await verifyPassword(
          parsed.data.password,
          user?.passwordHash,
        );

        if (
          !passwordValid ||
          !user ||
          user.role === "CUSTOMER" ||
          user.isBanned
        ) {
          await recordFailedAuthAttempt(lockKey).catch(() => undefined);
          return null;
        }

        await clearFailedAuthAttempts(lockKey).catch(() => undefined);

        const updated = await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        await syncUserAuthStateToRedis({
          userId: updated.id,
          role: updated.role,
          isBanned: updated.isBanned,
          sessionVersion: updated.sessionVersion,
        }).catch(() => undefined);

        return {
          id: updated.id,
          phone: updated.phone,
          name: updated.fullName,
          email: updated.email,
          role: updated.role,
          sessionVersion: updated.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.phone = user.phone;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion;
      }
      return token;
    },
    async session({ session, token }) {
      // سیاست Fail-Closed: اگر هم Redis و هم PostgreSQL در دسترس نباشند، نشست تایید نمی‌شود
      const liveCheck = await verifyLiveSessionState({
        userId: token.userId,
        sessionVersion: token.sessionVersion,
      }).catch(() => ({
        valid: false as const,
        liveRole: undefined,
      }));

      if (!liveCheck.valid || !liveCheck.liveRole) {
        session.user = {
          ...session.user,
          id: token.userId,
          phone: token.phone,
          role: "CUSTOMER",
          sessionVersion: token.sessionVersion,
          isRevoked: true,
        };
        return session;
      }

      session.user = {
        ...session.user,
        id: token.userId,
        phone: token.phone,
        role: liveCheck.liveRole,
        sessionVersion: token.sessionVersion,
        isRevoked: false,
      };
      return session;
    },
  },
});
