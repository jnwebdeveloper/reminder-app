import { z } from "zod";
import { CHANNEL_OPTIONS, REPEAT_OPTIONS } from "@/lib/db/schema";
import { istInputToUtc } from "@/lib/time";

export const reminderInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(500, "Keep the title under 500 characters"),
  notes: z
    .string()
    .trim()
    .max(3000, "Keep notes under 3000 characters")
    .optional()
    .transform((v) => (v ? v : null)),
  remindAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, "Pick a date and time")
    .transform((v) => istInputToUtc(v))
    .refine((d) => !Number.isNaN(d.getTime()), "Invalid date")
    .refine((d) => d.getTime() > Date.now() - 60_000, "Pick a time in the future"),
  repeat: z.enum(REPEAT_OPTIONS).default("none"),
  channels: z
    .array(z.enum(CHANNEL_OPTIONS))
    .min(1, "Choose at least one: Telegram or WhatsApp")
    .transform((v) => [...new Set(v)]),
});

export type ReminderInput = z.output<typeof reminderInputSchema>;

export const idSchema = z.uuid();

export function parseReminderForm(formData: FormData) {
  return reminderInputSchema.safeParse({
    title: formData.get("title") ?? "",
    notes: formData.get("notes") ?? undefined,
    remindAt: formData.get("remindAt") ?? "",
    repeat: formData.get("repeat") ?? "none",
    channels: formData.getAll("channels"),
  });
}
