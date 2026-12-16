import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { createClassRoom, listClassesForUser } from "@/lib/backend/classes-service";
import { classSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await requireApiProfile();
    const classes = await listClassesForUser(user);
    return NextResponse.json({ classes });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const teacher = await requireApiProfile("teacher");
    const body = await req.json();
    const parsed = classSchema.parse(body);
    const classroom = await createClassRoom(teacher, parsed);
    return NextResponse.json({ classroom }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
