import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { joinClassByCode } from "@/lib/backend/classes-service";
import { joinClassSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const student = await requireApiProfile("student");
    const body = await req.json();
    const { join_code } = joinClassSchema.parse(body);
    const classroom = await joinClassByCode(student, join_code);
    return NextResponse.json({ classroom });
  } catch (err) {
    return handleApiError(err);
  }
}
