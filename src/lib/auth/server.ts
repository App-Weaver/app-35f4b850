import { createNeonAuth, type NeonAuth } from "@neondatabase/auth/next/server";
import { headers } from "next/headers";
import { verifyHubToken } from "@/lib/auth/hub-token";
import { getSql } from "@/lib/db";

let cachedAuth: NeonAuth | null = null;

export function isNeonAuthConfigured(): boolean {
  const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET?.trim() ?? "";
  return Boolean(process.env.NEON_AUTH_BASE_URL?.trim()) && cookieSecret.length >= 32;
}

export function getNeonAuth(): NeonAuth | null {
  if (cachedAuth) {
    return cachedAuth;
  }

  if (!isNeonAuthConfigured()) {
    return null;
  }

  cachedAuth = createNeonAuth({
    baseUrl: process.env.NEON_AUTH_BASE_URL!.trim(),
    cookies: {
      secret: process.env.NEON_AUTH_COOKIE_SECRET!.trim(),
    },
  });

  return cachedAuth;
}

export type VerifiedSession = {
  linkedUserIds?: string[];
  user: {
    id: string;
    email: string;
    name: string;
    image?: string | null;
    emailVerified?: boolean;
    createdAt?: string | Date;
    updatedAt?: string | Date;
  };
  session: {
    id: string;
    expiresAt?: string | Date;
    createdAt?: string | Date;
    ipAddress?: string | null;
    userAgent?: string | null;
  };
};

async function getHubSession(token: string): Promise<VerifiedSession | null> {
  const session = await verifyHubToken(token);
  if (!session?.user.emailVerified || !session.user.email) return session;

  const sql = getSql();
  if (!sql) return session;
  try {
    const [linked] = await sql`
      SELECT id FROM neon_auth."user"
      WHERE LOWER(email) = ${session.user.email.toLowerCase()} AND "emailVerified" = TRUE
      LIMIT 1
    `;
    if (typeof linked?.id !== "string" || !linked.id) return session;
    return {
      ...session,
      user: { ...session.user, id: linked.id },
      linkedUserIds: [session.user.id],
    };
  } catch {
    return session;
  }
}

export async function getServerSession(): Promise<VerifiedSession | null> {
  const authorization = (await headers()).get("authorization");
  const bearer = authorization?.match(/^Bearer\s+(\S+)$/i);
  if (bearer) return getHubSession(bearer[1]);

  const auth = getNeonAuth();
  if (!auth) {
    return null;
  }

  try {
    const result = await auth.getSession();
    const data = result?.data;
    if (!data?.user || !data?.session) {
      return null;
    }

    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name ?? "",
        image: data.user.image ?? null,
        emailVerified: Boolean(data.user.emailVerified),
        createdAt: data.user.createdAt,
        updatedAt: data.user.updatedAt,
      },
      session: {
        id: data.session.id,
        expiresAt: data.session.expiresAt,
        createdAt: data.session.createdAt,
        ipAddress: data.session.ipAddress ?? null,
        userAgent: data.session.userAgent ?? null,
      },
    };
  } catch {
    return null;
  }
}
