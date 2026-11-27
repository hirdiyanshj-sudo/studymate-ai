import { SignJWT, jwtVerify } from "jose";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { dbRepo } from "./db";
import type { StudentProfile, UserRole } from "@/types";

export const SESSION_COOKIE_NAME = "studymate_session";

// Ephemeral per-process fallback secret ONLY for local dev when AUTH_SECRET is unset
let ephemeralDevSecret: string | null = null;

function getSecretKey(): Uint8Array {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return new TextEncoder().encode(configured);
  }
  if (process.env.NODE_ENV === "production") {
    // Still avoid hardcoding a static literal secret
    if (!ephemeralDevSecret) {
      console.warn("[Security] AUTH_SECRET is not set; using ephemeral per-process secret.");
      ephemeralDevSecret = crypto.randomBytes(32).toString("hex");
    }
    return new TextEncoder().encode(ephemeralDevSecret);
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = "dev-local-" + crypto.createHash("sha256").update(process.cwd()).digest("hex");
  }
  return new TextEncoder().encode(ephemeralDevSecret);
}

export async function signSessionToken(payload: {
  userId: string;
  email: string;
  role?: UserRole;
}): Promise<string> {
  return new SignJWT({ ...payload, role: payload.role ?? "student" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: string; email: string; role: UserRole } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.userId === "string" && typeof payload.email === "string") {
      return {
        userId: payload.userId,
        email: payload.email,
        role: payload.role === "admin" ? "admin" : "student",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function setSessionCookie(
  res: NextResponse,
  userId: string,
  email: string,
  role: UserRole = "student"
): Promise<void> {
  const token = await signSessionToken({ userId, email, role });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getAuthenticatedUser(): Promise<{
  userId: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  profile: StudentProfile | null;
} | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const claims = await verifySessionToken(token);
  if (!claims) return null;

  const user = await dbRepo.findUserById(claims.userId);
  if (!user) return null;

  const profile = await dbRepo.getProfile(claims.userId);
  const role: UserRole = user.role === "admin" ? "admin" : "student";
  if (profile) {
    profile.role = role;
    profile.email_verified = Boolean(user.email_verified);
  }

  return {
    userId: claims.userId,
    email: claims.email,
    role,
    emailVerified: Boolean(user.email_verified),
    profile,
  };
}

export async function requireAuth(): Promise<{
  userId: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  profile: StudentProfile;
}> {
  const auth = await getAuthenticatedUser();
  if (!auth || !auth.profile) {
    throw new Error("UNAUTHORIZED");
  }
  return {
    userId: auth.userId,
    email: auth.email,
    role: auth.role,
    emailVerified: auth.emailVerified,
    profile: auth.profile,
  };
}

export async function requireAdmin(): Promise<{
  userId: string;
  email: string;
  profile: StudentProfile;
}> {
  const auth = await requireAuth();
  if (auth.role !== "admin") {
    throw new Error("FORBIDDEN");
  }
  return { userId: auth.userId, email: auth.email, profile: auth.profile };
}
