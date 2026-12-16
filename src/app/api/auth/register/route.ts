import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { registerUser } from "@/lib/backend/auth-service";
import { registerSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.parse(body);
    const result = await registerUser(parsed);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
