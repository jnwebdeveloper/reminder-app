"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { reminders, type Channel } from "@/lib/db/schema";
import { invalidateReminders } from "@/lib/next-due";
import { configuredChannels, notifiers, sendNotification } from "@/lib/notify";
import { idSchema, parseReminderForm } from "@/lib/validation";
import { requireAuth } from "@/lib/session";

export type FormState = {
  error?: string;
  fieldErrors?: Partial<Record<"title" | "notes" | "remindAt" | "repeat" | "channels" | "whatsappTemplateId", string>>;
};

function toFormState(issues: { path: PropertyKey[]; message: string }[]): FormState {
  const fieldErrors: FormState["fieldErrors"] = {};
  for (const issue of issues) {
    const key = issue.path[0] as keyof NonNullable<FormState["fieldErrors"]>;
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { error: "Please fix the highlighted fields.", fieldErrors };
}

/** Rejects channels whose credentials aren't set, so a reminder can't silently fail later. */
function unconfiguredChannelError(channels: Channel[]): FormState | null {
  const missing = channels.filter((c) => !notifiers[c].isConfigured());
  if (missing.length === 0) return null;
  const names = missing.map((c) => notifiers[c].label).join(" and ");
  return {
    error: "Please fix the highlighted fields.",
    fieldErrors: { channels: `${names} isn't set up yet. Add its environment variables first.` },
  };
}

/** The template only matters when WhatsApp is one of the channels. */
function withTemplate<T extends { channels: Channel[]; whatsappTemplateId: string | null }>(data: T): T {
  return data.channels.includes("whatsapp") ? data : { ...data, whatsappTemplateId: null };
}

function afterChange() {
  invalidateReminders(); // refresh the cached "next due" time used by /api/send-due
  revalidatePath("/");
}

export async function createReminder(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = parseReminderForm(formData);
  if (!parsed.success) return toFormState(parsed.error.issues);
  const channelError = unconfiguredChannelError(parsed.data.channels);
  if (channelError) return channelError;

  await getDb().insert(reminders).values(withTemplate(parsed.data));
  afterChange();
  redirect("/?tab=upcoming");
}

export async function updateReminder(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAuth();
  if (!idSchema.safeParse(id).success) return { error: "Invalid reminder id" };
  const parsed = parseReminderForm(formData);
  if (!parsed.success) return toFormState(parsed.error.issues);
  const channelError = unconfiguredChannelError(parsed.data.channels);
  if (channelError) return channelError;

  // Only pending (or failed, to reschedule) reminders can be edited; never one being sent.
  const updated = await getDb()
    .update(reminders)
    .set({ ...withTemplate(parsed.data), status: "pending", attemptCount: 0, lastError: null, deliveredChannels: [] })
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
  const channels = configuredChannels();
  if (channels.length === 0) return { ok: false, message: "No channel is set up yet. Check your environment variables." };

  const { delivered, errors } = await sendNotification(
    { id: "test", title: "Test message from your Reminders app", notes: "If you can read this, it works.", remindAt: new Date() },
    channels,
  );
  const parts = [
    ...delivered.map((c) => `✓ ${notifiers[c].label}: sent`),
    ...errors.map((e) => `✗ ${notifiers[e.channel].label}: ${e.message}`),
  ];
  return { ok: errors.length === 0, message: parts.join("\n") };
}
