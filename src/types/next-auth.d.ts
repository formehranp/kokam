import "next-auth";
import "next-auth/jwt";
import type { UserRole } from "@/generated/prisma/enums";

declare module "next-auth" {
  interface User {
    id: string;
    phone: string;
    role: UserRole;
    sessionVersion: number;
  }

  interface Session {
    user: {
      id: string;
      phone: string;
      name?: string | null;
      email?: string | null;
      role: UserRole;
      sessionVersion: number;
      isRevoked?: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId: string;
    phone: string;
    role: UserRole;
    sessionVersion: number;
  }
}
