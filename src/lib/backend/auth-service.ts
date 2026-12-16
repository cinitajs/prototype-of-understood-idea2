import crypto from "node:crypto";
import {
  clearLocalSessionCookie,
  ServiceError,
  setLocalSessionCookie,
} from "@/lib/auth/session";
import { getLocalDb, hashPassword, verifyPassword } from "@/lib/local-db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/domain";
import type {
  loginSchema,
  profileUpdateSchema,
  registerSchema,
} from "@/lib/validation";
import type { z } from "zod";

export async function registerUser(
  input: z.infer<typeof registerSchema>
): Promise<{ profile: Profile; needsEmailConfirmation?: boolean }> {
  const email = input.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase client unavailable.", 500);

    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        data: {
          full_name: input.full_name,
          role: input.role,
          student_identifier: input.role === "student" ? input.student_identifier || null : null,
          subject: input.role === "teacher" ? input.subject || null : null,
        },
      },
    });

    if (error) {
      throw new ServiceError(error.message, 400);
    }
    if (!data.user) {
      throw new ServiceError("Registration failed. Please try again.", 400);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    return {
      profile: (profile as Profile) ?? {
        id: data.user.id,
        full_name: input.full_name,
        email,
        role: input.role,
        student_identifier: input.student_identifier || null,
        subject: input.subject || null,
        is_demo: false,
        created_at: new Date().toISOString(),
      },
      needsEmailConfirmation: !data.session,
    };
  }

  const db = getLocalDb();
  const existing = db
    .prepare("SELECT id FROM profiles WHERE lower(email) = ?")
    .get(email);
  if (existing) {
    throw new ServiceError("An account with this email already exists.", 409);
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = hashPassword(input.password);

  db.prepare(
    `INSERT INTO profiles (id, full_name, email, role, student_identifier, subject, avatar_url, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL, 0, ?)`
  ).run(
    userId,
    input.full_name,
    email,
    input.role,
    input.role === "student" ? input.student_identifier || null : null,
    input.role === "teacher" ? input.subject || null : null,
    now
  );

  db.prepare(
    `INSERT INTO local_auth_credentials (user_id, password_hash, updated_at)
     VALUES (?, ?, ?)`
  ).run(userId, passwordHash, now);

  await setLocalSessionCookie(userId);

  return {
    profile: {
      id: userId,
      full_name: input.full_name,
      email,
      role: input.role,
      student_identifier: input.role === "student" ? input.student_identifier || null : null,
      subject: input.role === "teacher" ? input.subject || null : null,
      avatar_url: null,
      is_demo: false,
      created_at: now,
    },
  };
}

export async function loginUser(
  input: z.infer<typeof loginSchema>
): Promise<Profile> {
  const email = input.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase client unavailable.", 500);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });
    if (error || !data.user) {
      throw new ServiceError(error?.message || "Invalid email or password.", 401);
    }

    const { data: profile, error: profError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    if (profError || !profile) {
      throw new ServiceError("User profile could not be loaded.", 500);
    }
    return profile as Profile;
  }

  const db = getLocalDb();
  const row = db
    .prepare(
      `SELECT p.*, c.password_hash
       FROM profiles p
       JOIN local_auth_credentials c ON c.user_id = p.id
       WHERE lower(p.email) = ?`
    )
    .get(email) as
    | (Omit<Profile, "is_demo"> & { is_demo: number; password_hash: string })
    | undefined;

  if (!row || !verifyPassword(input.password, row.password_hash)) {
    throw new ServiceError("Invalid email or password.", 401);
  }

  await setLocalSessionCookie(row.id);

  const { password_hash: _, ...rest } = row;
  void _;
  return { ...rest, is_demo: Boolean(row.is_demo) };
}

export async function logoutUser() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase?.auth.signOut();
    return;
  }
  await clearLocalSessionCookie();
}

export async function requestPasswordReset(
  emailInput: string
): Promise<{ resetToken?: string; message: string }> {
  const email = emailInput.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase client unavailable.", 500);

    const redirectTo = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) {
      throw new ServiceError(error.message, 400);
    }
    return {
      message: "If an account exists for that email, a password reset link has been sent.",
    };
  }

  const db = getLocalDb();
  const user = db
    .prepare("SELECT id FROM profiles WHERE lower(email) = ?")
    .get(email) as { id: string } | undefined;

  if (!user) {
    return {
      message: "If an account exists for that email, a password reset token has been generated.",
    };
  }

  const token = crypto.randomBytes(24).toString("hex");
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 30).toISOString();

  db.prepare(
    `INSERT INTO local_password_resets (token, user_id, expires_at, used, created_at)
     VALUES (?, ?, ?, 0, ?)`
  ).run(token, user.id, expiresAt, now);

  return {
    resetToken: token,
    message: "Local mode: use the generated reset token below to complete your password reset.",
  };
}

export async function confirmPasswordReset(params: {
  token?: string;
  password: string;
}) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase client unavailable.", 500);
    const { error } = await supabase.auth.updateUser({ password: params.password });
    if (error) throw new ServiceError(error.message, 400);
    return;
  }

  if (!params.token) {
    throw new ServiceError("Reset token is required.", 400);
  }

  const db = getLocalDb();
  const row = db
    .prepare(
      "SELECT token, user_id, expires_at, used FROM local_password_resets WHERE token = ?"
    )
    .get(params.token) as
    | { token: string; user_id: string; expires_at: string; used: number }
    | undefined;

  if (!row || row.used || new Date(row.expires_at).getTime() < Date.now()) {
    throw new ServiceError("Invalid or expired password reset token.", 400);
  }

  const now = new Date().toISOString();
  db.prepare(
    "UPDATE local_auth_credentials SET password_hash = ?, updated_at = ? WHERE user_id = ?"
  ).run(hashPassword(params.password), now, row.user_id);

  db.prepare("UPDATE local_password_resets SET used = 1 WHERE token = ?").run(params.token);
}

export async function updateOwnProfile(
  userId: string,
  role: "student" | "teacher",
  input: z.infer<typeof profileUpdateSchema>
): Promise<Profile> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase client unavailable.", 500);
    const { data, error } = await supabase
      .from("profiles")
      .update({
        full_name: input.full_name,
        student_identifier: role === "student" ? input.student_identifier ?? null : null,
        subject: role === "teacher" ? input.subject ?? null : null,
      })
      .eq("id", userId)
      .select("*")
      .single();

    if (error || !data) {
      throw new ServiceError(error?.message || "Could not update profile.", 400);
    }
    return data as Profile;
  }

  const db = getLocalDb();
  db.prepare(
    `UPDATE profiles
     SET full_name = ?, student_identifier = ?, subject = ?
     WHERE id = ?`
  ).run(
    input.full_name,
    role === "student" ? input.student_identifier ?? null : null,
    role === "teacher" ? input.subject ?? null : null,
    userId
  );

  const row = db.prepare("SELECT * FROM profiles WHERE id = ?").get(userId) as Omit<
    Profile,
    "is_demo"
  > & { is_demo: number };
  return { ...row, is_demo: Boolean(row.is_demo) };
}
