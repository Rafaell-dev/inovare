import type { DefaultSession } from "next-auth";
import type { UserRole } from "@prisma/client";
import "@auth/core/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      mustChangePassword: boolean;
      passwordExpired: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    role?: UserRole;
    sessionVersion?: number;
    mustChangePassword?: boolean;
    passwordExpired?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: UserRole;
    sv?: number;
    mustChangePassword?: boolean;
    passwordExpired?: boolean;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    role?: UserRole;
    sv?: number;
    mustChangePassword?: boolean;
    passwordExpired?: boolean;
  }
}
