"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { reminders } from "@/lib/db/schema";
import { invalidateReminders } from "@/lib/next-due";
import { sendTelegramMessage } from "@/lib/telegram";
import { formatIst } from "@/lib/time";
import { idSchema, parseReminderForm } from "@/lib/validation";
import { requireAuth } from "@/lib/session";

export type FormState = {
  error?: string;
  fieldErrors?: Partial<Record<"title" | "notes" | "remindAt" | "repeat", string>>;
};

function toFormState(issues: { path: PropertyKey[]; message: string }[]): FormState {
  const fieldErrors: FormState["fieldErrors"] = {};
  for (const issue of issues) {
    const key = issue.path[0] as keyof NonNullable<FormState["fieldErrors"]>;
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { error: "Please fix the highlighted fields.", fieldErrors };
}

function afterChange() {
  invalidateReminders(); // refresh the cached "next due" time used by /api/send-due
  revalidatePath("/");
}

export async function createReminder(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = parseReminderForm(formData);
  if (!parsed.success) return toFormState(parsed.error.issues);

  await getDb().insert(reminders).values(parsed.data);
  afterChange();
  redirect("/?tab=upcoming");
}

export async function updateReminder(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAuth();
  if (!idSchema.safeParse(id).success) return { error: "Invalid reminder id" };
  const parsed = parseReminderForm(formData);
  if (!parsed.success) return toFormState(parsed.error.issues);

  // Only pending (or failed, to reschedule) reminders can be edited; never one being sent.
  const updated = await getDb()
    .update(reminders)
    .set({ ...parsed.data, status: "pending", attemptCount: 0, lastError: null })
    .where(and(eq(reminders.id, id), inArray(reminders.status, ["pending", "failed"])))
    .returning({ id: reminders.id });

  if (updated.length === 0) return { error: "This reminder can no longer be edited (it may have just been sent)." };
  afterChange();
  redirect("/?tab=upcoming");
}

export async function deleteReminder(id: string): Promise<void> {
  await requireAuth();
  if (!idSchema.safeParse(id).success) return;
  // Don't delete a row while the cron job is in the middle of sending it.
  await getDb()
    .delete(reminders)
    .where(and(eq(reminders.id, id), inArray(reminders.status, ["pending", "sent", "failed"])));
  afterChange();
}

export type TestState = { ok?: boolean; message?: string };

export async function sendTestMessage(_prev: TestState, _formData: FormData): Promise<TestState> {
  await requireAuth();
  try {
    await sendTelegramMessage(`✅ Test message from your Reminders app\n🗓 ${formatIst(new Date())}`);
    return { ok: true, message: "Test message sent. Check Telegram." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Failed to send" };
  }
}
