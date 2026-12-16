import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { toggleExplanationHelpful } from "@/lib/backend/student-services";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiProfile();
    const { id } = await params;
    const result = await toggleExplanationHelpful(user, id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
