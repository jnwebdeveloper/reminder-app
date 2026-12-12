import { inArray, min } from "drizzle-orm";
import { revalidateTag, unstable_cache } from "next/cache";
import { getDb } from "@/lib/db";
import { reminders } from "@/lib/db/schema";

export const REMINDERS_TAG = "reminders";

/**
 * Keeps Neon asleep. cron-job.org calls /api/send-due every minute; if every call
 * queried Postgres, the compute would never scale to zero and would burn through
 * the free plan's monthly compute allowance. Instead, the earliest pending
 * remind_at is kept in Vercel's Data Cache and only refreshed when reminders
 * change (revalidateTag) or once an hour as a safety net. Most cron calls then
 * finish without touching the database.
 */
export const getNextDueAt = unstable_cache(
  async (): Promise<string | null> => {
    const [row] = await getDb()
      .select({ next: min(reminders.remindAt) })
      .from(reminders)
      .where(inArray(reminders.status, ["pending", "sending"]));
    return row?.next ? new Date(row.next).toISOString() : null;
  },
  ["next-due-at-v1"],
  { tags: [REMINDERS_TAG], revalidate: 3600 },
);

export function invalidateReminders() {
  revalidateTag(REMINDERS_TAG);
}
