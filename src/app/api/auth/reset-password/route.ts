import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import {
  confirmPasswordReset,
  requestPasswordReset,
} from "@/lib/backend/auth-service";
import {
  resetPasswordConfirmSchema,
  resetPasswordRequestSchema,
} from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (body.password) {
      const parsed = resetPasswordConfirmSchema.parse(body);
      await confirmPasswordReset(parsed);
      return NextResponse.json({
        message: "Password updated successfully. You can now sign in.",
      });
    }
    const parsed = resetPasswordRequestSchema.parse(body);
    const result = await requestPasswordReset(parsed.email);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
