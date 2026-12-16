import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ServiceError } from "@/lib/auth/session";

export function handleApiError(err: unknown) {
  if (err instanceof ServiceError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const first = err.errors[0];
    return NextResponse.json(
      { error: first?.message || "Invalid input provided.", details: err.errors },
      { status: 400 }
    );
  }
  console.error("[UNDERSTOOD API Error]:", err);
  return NextResponse.json(
    { error: "An unexpected server error occurred." },
    { status: 500 }
  );
}
