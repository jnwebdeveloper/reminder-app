import type { Channel, Reminder } from "@/lib/db/schema";
import { hasEnv } from "@/lib/env";
import { sendTelegramMessage } from "@/lib/telegram";
import { formatIst } from "@/lib/time";
import { defaultTemplate, isWhatsAppConfigured, sendWhatsAppTemplate, type TemplateSpec } from "@/lib/whatsapp";

/**
 * The only place that knows how messages are delivered. Each channel is a
 * Notifier; a reminder lists the channels it should go to. To add another
 * channel (SMS, email…), add it to CHANNEL_OPTIONS in the schema and here.
 */
export type NotifiableReminder = Pick<Reminder, "id" | "title" | "notes" | "remindAt"> & {
  /** WhatsApp template to use; null/undefined = defaultTemplate(). */
  whatsappTemplate?: TemplateSpec | null;
};

export interface Notifier {
  label: string;
  isConfigured(): boolean;
  send(reminder: NotifiableReminder): Promise<void>;
}

export function formatReminderText(r: NotifiableReminder): string {
  const lines = [`⏰ Reminder: ${r.title}`, `🗓 ${formatIst(r.remindAt)}`];
  if (r.notes?.trim()) lines.push(`📝 ${r.notes.trim()}`);
  return lines.join("\n");
}

export const notifiers: Record<Channel, Notifier> = {
  telegram: {
    label: "Telegram",
    isConfigured: () => hasEnv("TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"),
    send: (r) => sendTelegramMessage(formatReminderText(r)),
  },
  whatsapp: {
    label: "WhatsApp",
    isConfigured: isWhatsAppConfigured,
    send: (r) =>
      sendWhatsAppTemplate(r.whatsappTemplate ?? defaultTemplate(), {
        title: r.title,
        datetime: formatIst(r.remindAt),
        notes: r.notes,
      }),
  },
};

export function configuredChannels(): Channel[] {
  return (Object.keys(notifiers) as Channel[]).filter((c) => notifiers[c].isConfigured());
}

export type DeliveryResult = { delivered: Channel[]; errors: { channel: Channel; message: string }[] };

/**
 * Sends to each channel independently. One channel failing does not stop the
 * others, and the caller records which ones succeeded so retries skip them.
 */
export async function sendNotification(reminder: NotifiableReminder, channels: Channel[]): Promise<DeliveryResult> {
  const result: DeliveryResult = { delivered: [], errors: [] };
  await Promise.all(
    channels.map(async (channel) => {
      try {
        await notifiers[channel].send(reminder);
        result.delivered.push(channel);
      } catch (err) {
        result.errors.push({ channel, message: err instanceof Error ? err.message : String(err) });
      }
    }),
  );
  return result;
}
