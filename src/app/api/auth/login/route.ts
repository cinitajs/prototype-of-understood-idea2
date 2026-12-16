import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { loginUser } from "@/lib/backend/auth-service";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);
    const profile = await loginUser(parsed);
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}
