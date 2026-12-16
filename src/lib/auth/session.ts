import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getLocalDb } from "@/lib/local-db/sqlite";
import { getBackendMode, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/domain";

const LOCAL_COOKIE_NAME = "understood_session";
const SECRET_FILE = path.join(process.cwd(), ".data", ".session_secret");

function getSessionSecret(): string {
  if (process.env.UNDERSTOOD_SESSION_SECRET?.trim()) {
    return process.env.UNDERSTOOD_SESSION_SECRET.trim();
  }
  fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
  if (fs.existsSync(SECRET_FILE)) {
    return fs.readFileSync(SECRET_FILE, "utf8").trim();
  }
  const generated = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(SECRET_FILE, generated, "utf8");
  return generated;
}

export function signSessionToken(userId: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  const payload = `${userId}.${exp}`;
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!userId || !Number.isFinite(exp) || Date.now() > exp) {
    return null;
  }
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`${userId}.${expStr}`)
    .digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return userId;
}

export async function setLocalSessionCookie(userId: string) {
  const cookieStore = await cookies();
  const token = signSessionToken(userId);
  cookieStore.set(LOCAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearLocalSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(LOCAL_COOKIE_NAME);
}

export async function getCurrentProfile(): Promise<{
  profile: Profile | null;
  mode: "supabase" | "local_sqlite";
}> {
  const mode = getBackendMode();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { profile: null, mode };
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { profile: null, mode };

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (!profile) return { profile: null, mode };
    return { profile: profile as Profile, mode };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_COOKIE_NAME)?.value;
  if (!token) return { profile: null, mode };

  const userId = verifySessionToken(token);
  if (!userId) return { profile: null, mode };

  const db = getLocalDb();
  const row = db
    .prepare(
      "SELECT id, full_name, email, role, student_identifier, subject, avatar_url, is_demo, created_at FROM profiles WHERE id = ?"
    )
    .get(userId) as
    | (Omit<Profile, "is_demo"> & { is_demo: number })
    | undefined;

  if (!row) return { profile: null, mode };
  return {
    profile: { ...row, is_demo: Boolean(row.is_demo) },
    mode,
  };
}

export async function requireProfile(requiredRole?: UserRole): Promise<Profile> {
  const { profile } = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }
  if (requiredRole && profile.role !== requiredRole) {
    redirect(profile.role === "teacher" ? "/teacher/dashboard" : "/student/dashboard");
  }
  return profile;
}

export class ServiceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function requireApiProfile(requiredRole?: UserRole): Promise<Profile> {
  const { profile } = await getCurrentProfile();
  if (!profile) {
    throw new ServiceError("Authentication required.", 401);
  }
  if (requiredRole && profile.role !== requiredRole) {
    throw new ServiceError("You do not have permission to perform this action.", 403);
  }
  return profile;
}
