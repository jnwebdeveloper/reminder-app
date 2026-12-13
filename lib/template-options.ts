import "server-only";
import { asc } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { whatsappTemplates } from "@/lib/db/schema";

/** Saved WhatsApp templates for the reminder form's dropdown. */
export function getTemplateOptions() {
  return getDb()
    .select({ id: whatsappTemplates.id, label: whatsappTemplates.label, name: whatsappTemplates.name })
    .from(whatsappTemplates)
    .orderBy(asc(whatsappTemplates.createdAt));
}
