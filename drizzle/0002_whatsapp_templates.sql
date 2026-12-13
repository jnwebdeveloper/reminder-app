CREATE TABLE "whatsapp_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"label" text NOT NULL,
	"name" text NOT NULL,
	"language" text NOT NULL,
	"params" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reminders" ADD COLUMN "whatsapp_template_id" uuid;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_whatsapp_template_id_whatsapp_templates_id_fk" FOREIGN KEY ("whatsapp_template_id") REFERENCES "public"."whatsapp_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
INSERT INTO "whatsapp_templates" ("label", "name", "language", "params") VALUES
  ('Hello World (Meta sample)', 'hello_world', 'en_US', '{}'),
  ('Reminder', 'reminder_alert', 'en', '{title,datetime,notes}');
