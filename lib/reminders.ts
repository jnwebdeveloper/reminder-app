import { and, asc, eq, inArray, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { reminders, whatsappTemplates, type Channel, type Reminder } from "@/lib/db/schema";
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

async function markSent(r: Reminder, delivered: Channel[]) {
  const db = getDb();
  const markQuery = db
    .update(reminders)
    .set({
      status: "sent",
      sentAt: sql`now()`,
      attemptCount: r.attemptCount + 1,
      lastError: null,
      deliveredChannels: delivered,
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
      channels: r.channels,
      whatsappTemplateId: r.whatsappTemplateId,
      remindAt: nextOccurrence(r.remindAt, r.repeat),
    }),
  ]);
}

async function markFailedAttempt(r: Reminder, message: string, delivered: Channel[]) {
  const attempts = r.attemptCount + 1;
  await getDb()
    .update(reminders)
    .set({
      attemptCount: attempts,
      lastError: message.slice(0, 1000),
      deliveredChannels: delivered,
      status: attempts >= MAX_ATTEMPTS ? "failed" : "pending",
    })
    .where(and(eq(reminders.id, r.id), eq(reminders.status, "sending")));
  return attempts >= MAX_ATTEMPTS;
}

export async function processDueReminders(): Promise<SendSummary> {
  const claimed = await claimDueReminders();
  const summary: SendSummary = { checked: claimed.length, sent: 0, failed: 0 };

  // Load the WhatsApp templates these reminders use (one query, only if needed).
  const templateIds = [...new Set(claimed.map((r) => r.whatsappTemplateId).filter((id): id is string => !!id))];
  const templates = templateIds.length
    ? await getDb().select().from(whatsappTemplates).where(inArray(whatsappTemplates.id, templateIds))
    : [];
  const templateById = new Map(templates.map((t) => [t.id, t]));

  for (const r of claimed) {
    // Only channels that haven't received it yet (matters on retries).
    const remaining = r.channels.filter((c) => !r.deliveredChannels.includes(c));
    let result;
    try {
      const whatsappTemplate = r.whatsappTemplateId ? templateById.get(r.whatsappTemplateId) : null;
      result = await sendNotification({ ...r, whatsappTemplate }, remaining);
    } catch (err) {
      result = { delivered: [], errors: [{ channel: remaining[0], message: String(err) }] };
    }
    const delivered = [...r.deliveredChannels, ...result.delivered];

    if (result.errors.length > 0) {
      const message = result.errors.map((e) => `${e.channel}: ${e.message}`).join(" | ");
      console.error(`[send-due] reminder ${r.id} failed`, message);
      await markFailedAttempt(r, message, delivered);
      summary.failed++;
      continue;
    }
    try {
      await markSent(r, delivered).catch(() => markSent(r, delivered)); // one retry for a transient DB error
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
