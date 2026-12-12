import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireEnv } from "@/lib/env";
import { getNextDueAt, invalidateReminders } from "@/lib/next-due";
import { processDueReminders } from "@/lib/reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req: NextRequest): boolean {
  const secret = requireEnv("CRON_SECRET");
  const header = req.headers.get("authorization");
  const provided = header?.startsWith("Bearer ") ? header.slice(7).trim() : req.nextUrl.searchParams.get("key");
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Called every minute by cron-job.org:
 *   GET /api/send-due?key=<CRON_SECRET>
 *   or GET /api/send-due with header "Authorization: Bearer <CRON_SECRET>"
 * Add &force=1 to skip the cached "next due" check and always query the database.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const force = req.nextUrl.searchParams.get("force") === "1";
  try {
    if (!force) {
      const nextDueAt = await getNextDueAt();
      if (!nextDueAt || new Date(nextDueAt).getTime() > Date.now()) {
        // Nothing due: answer without waking the Neon database.
        return NextResponse.json({ checked: 0, sent: 0, failed: 0, nextDueAt });
      }
    }

    const summary = await processDueReminders();
    invalidateReminders();
    return NextResponse.json(summary);
  } catch (err) {
    console.error("[send-due] error", err);
    return NextResponse.json(
      { checked: 0, sent: 0, failed: 0, error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}
