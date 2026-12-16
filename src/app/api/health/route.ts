import { NextResponse } from "next/server";
import { getBackendMode } from "@/lib/supabase/config";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    mode: getBackendMode(),
    timestamp: new Date().toISOString(),
  });
}
