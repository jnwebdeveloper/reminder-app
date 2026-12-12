import { and, asc, eq, inArray, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { reminders, type Reminder } from "@/lib/db/schema";
import { sendNotification } from "@/lib/notify";
import { nextOccurrence } from "@/lib/time";

export const MAX_ATTEMPTS = 3;
const BATCH_SIZE = 25;
/** A row stuck in 'sending' this long (function crashed mid-send) is retried. */
const STALE_LOCK_MINUTES = 5;

export type SendSummary = { checked: number; sent: number; failed: number };

/**
 * Atomically claims due reminders by flipping them pending → sending in a single
 * UPDATE ... WHERE id IN (SELECT ... FOR UPDATE SKIP LOCKED) RETURNING.
 * Two overlapping cron calls can never claim the same row.
 */
async function claimDueReminders(): Promise<Reminder[]> {
  const db = getDb();
  const due = db
    .select({ id: reminders.id })
    .from(reminders)
    .where(
      or(
        and(eq(reminders.status, "pending"), lte(reminders.remindAt, sql`now()`)),
        and(
          eq(reminders.status, "sending"),
          lte(reminders.updatedAt, sql`now() - make_interval(mins => ${STALE_LOCK_MINUTES})`),
        ),
      ),
    )
    .orderBy(asc(reminders.remindAt))
    .limit(BATCH_SIZE)
    .for("update", { skipLocked: true });

  return db
    .update(reminders)
    .set({ status: "sending", updatedAt: sql`now()` })
    .where(inArray(reminders.id, due))
    .returning();
}

async function markSent(r: Reminder) {
  const db = getDb();
  const markQuery = db
    .update(reminders)
    .set({
      status: "sent",
      sentAt: sql`now()`,
      attemptCount: r.attemptCount + 1,
      lastError: null,
    })
    .where(and(eq(reminders.id, r.id), eq(reminders.status, "sending")));

  if (r.repeat === "none") {
    await markQuery;
    return;
  }

  // Mark sent + schedule the next occurrence in one transaction.
  await db.batch([
    markQuery,
    db.insert(reminders).values({
      title: r.title,
      notes: r.notes,
      repeat: r.repeat,
      remindAt: nextOccurrence(r.remindAt, r.repeat),
    }),
  ]);
}

async function markFailedAttempt(r: Reminder, error: unknown) {
  const attempts = r.attemptCount + 1;
  const message = error instanceof Error ? error.message : String(error);
  await getDb()
    .update(reminders)
    .set({
      attemptCount: attempts,
      lastError: message.slice(0, 1000),
      status: attempts >= MAX_ATTEMPTS ? "failed" : "pending",
    })
    .where(and(eq(reminders.id, r.id), eq(reminders.status, "sending")));
  return attempts >= MAX_ATTEMPTS;
}

export async function processDueReminders(): Promise<SendSummary> {
  const claimed = await claimDueReminders();
  const summary: SendSummary = { checked: claimed.length, sent: 0, failed: 0 };

  for (const r of claimed) {
    try {
      await sendNotification(r);
    } catch (err) {
      console.error(`[send-due] reminder ${r.id} failed`, err);
      await markFailedAttempt(r, err);
      summary.failed++;
      continue;
    }
    try {
      await markSent(r).catch(() => markSent(r)); // one retry for a transient DB error
      summary.sent++;
    } catch (err) {
      // The message went out but the row could not be marked. It stays 'sending' and
      // the stale-lock rule will resend it in ~5 minutes: a duplicate is better than
      // silently losing a reminder.
      console.error(`[send-due] reminder ${r.id} sent but not marked as sent`, err);
      summary.sent++;
    }
  }
  return summary;
}
