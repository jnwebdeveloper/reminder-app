import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const REPEAT_OPTIONS = ["none", "daily", "weekly", "monthly"] as const;
export const CHANNEL_OPTIONS = ["telegram", "whatsapp"] as const;
export const STATUS_OPTIONS = ["pending", "sending", "sent", "failed"] as const;

export type Repeat = (typeof REPEAT_OPTIONS)[number];
/** What fills each {{n}} variable of a WhatsApp template body, in order. */
export const TEMPLATE_PARAM_OPTIONS = ["title", "datetime", "notes"] as const;
export type TemplateParam = (typeof TEMPLATE_PARAM_OPTIONS)[number];

export type Channel = (typeof CHANNEL_OPTIONS)[number];
export type Status = (typeof STATUS_OPTIONS)[number];

/**
 * WhatsApp message templates you have created and got approved in WhatsApp
 * Manager. The app only stores how to call them; Meta stores the text.
 */
export const whatsappTemplates = pgTable("whatsapp_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Friendly name shown in the app, e.g. "Reminder" */
  label: text("label").notNull(),
  /** Template name exactly as in WhatsApp Manager, e.g. "hello_world" */
  name: text("name").notNull(),
  /** Language code as in WhatsApp Manager, e.g. "en" or "en_US" */
  language: text("language").notNull(),
  /** One entry per body variable: params[0] fills {{1}}, params[1] fills {{2}}, ... */
  params: text("params", { enum: TEMPLATE_PARAM_OPTIONS }).array().notNull().default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type WhatsAppTemplate = typeof whatsappTemplates.$inferSelect;

export const reminders = pgTable(
  "reminders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    notes: text("notes"),
    remindAt: timestamp("remind_at", { withTimezone: true }).notNull(),
    repeat: text("repeat", { enum: REPEAT_OPTIONS }).notNull().default("none"),
    /** Where to deliver this reminder (one or both). */
    channels: text("channels", { enum: CHANNEL_OPTIONS })
      .array()
      .notNull()
      .default(sql`'{telegram}'::text[]`),
    /** Channels that already got this reminder, so a retry never re-sends to them. */
    deliveredChannels: text("delivered_channels", { enum: CHANNEL_OPTIONS })
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Template for the WhatsApp channel; null = the default from WHATSAPP_TEMPLATE_NAME. */
    whatsappTemplateId: uuid("whatsapp_template_id").references(() => whatsappTemplates.id, { onDelete: "set null" }),
    status: text("status", { enum: STATUS_OPTIONS }).notNull().default("pending"),
    attemptCount: integer("attempt_count").notNull().default(0),
    lastError: text("last_error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
  },
  (t) => [
    index("reminders_status_remind_at_idx").on(t.status, t.remindAt),
    check("reminders_repeat_check", sql`${t.repeat} in ('none', 'daily', 'weekly', 'monthly')`),
    check(
      "reminders_channels_check",
      sql`cardinality(${t.channels}) > 0 and ${t.channels} <@ array['telegram', 'whatsapp']::text[]`,
    ),
    check("reminders_status_check", sql`${t.status} in ('pending', 'sending', 'sent', 'failed')`),
  ],
);

export type Reminder = typeof reminders.$inferSelect;
export type NewReminder = typeof reminders.$inferInsert;
