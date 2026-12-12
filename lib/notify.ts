import type { Reminder } from "@/lib/db/schema";
import { sendTelegramMessage } from "@/lib/telegram";
import { formatIst } from "@/lib/time";

/**
 * The only thing the rest of the app knows about delivery.
 * To add WhatsApp later: write a `whatsappNotifier` (Meta Cloud API, utility
 * template with the title/date/notes as parameters), add it to `notifiers`, and
 * pick it with a NOTIFY_CHANNELS env var. Nothing else changes.
 */
export type NotifiableReminder = Pick<Reminder, "id" | "title" | "notes" | "remindAt">;

export interface Notifier {
  name: string;
  send(reminder: NotifiableReminder): Promise<void>;
}

export function formatReminderText(r: NotifiableReminder): string {
  const lines = [`⏰ Reminder: ${r.title}`, `🗓 ${formatIst(r.remindAt)}`];
  if (r.notes?.trim()) lines.push(`📝 ${r.notes.trim()}`);
  return lines.join("\n");
}

const telegramNotifier: Notifier = {
  name: "telegram",
  send: (r) => sendTelegramMessage(formatReminderText(r)),
};

const notifiers: Record<string, Notifier> = {
  telegram: telegramNotifier,
};

function activeNotifiers(): Notifier[] {
  const names = (process.env.NOTIFY_CHANNELS ?? "telegram")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const list = names.map((n) => notifiers[n]).filter((n): n is Notifier => Boolean(n));
  return list.length ? list : [telegramNotifier];
}

/** Throws if any channel fails, so the caller can record the error and retry. */
export async function sendNotification(reminder: NotifiableReminder): Promise<void> {
  for (const notifier of activeNotifiers()) {
    await notifier.send(reminder);
  }
}
