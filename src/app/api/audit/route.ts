import { NextResponse } from "next/server";
import { db, costSummary } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ audit: db.audit, cost: costSummary() });
}
