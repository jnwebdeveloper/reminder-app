"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { whatsappTemplates } from "@/lib/db/schema";
import { requireAuth } from "@/lib/session";
import { idSchema, parseTemplateForm } from "@/lib/validation";
import { isWhatsAppConfigured, sendWhatsAppTemplate } from "@/lib/whatsapp";
import { formatIst } from "@/lib/time";

export type TemplateFormState = { error?: string; ok?: boolean; key?: number };

export async function createTemplate(_prev: TemplateFormState, formData: FormData): Promise<TemplateFormState> {
  await requireAuth();
  const parsed = parseTemplateForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  await getDb().insert(whatsappTemplates).values(parsed.data);
  revalidatePath("/templates");
  return { ok: true, key: Date.now() }; // key resets the form
}

export async function deleteTemplate(id: string): Promise<void> {
  await requireAuth();
  if (!idSchema.safeParse(id).success) return;
  // Reminders using it fall back to the default template (FK is ON DELETE SET NULL).
  await getDb().delete(whatsappTemplates).where(eq(whatsappTemplates.id, id));
  revalidatePath("/templates");
}

export type TestState = { ok?: boolean; message?: string };

export async function sendTemplateTest(id: string, _prev: TestState, _formData: FormData): Promise<TestState> {
  await requireAuth();
  if (!isWhatsAppConfigured()) return { ok: false, message: "WhatsApp isn't set up. Check the WHATSAPP_* variables." };
  const [t] = await getDb().select().from(whatsappTemplates).where(eq(whatsappTemplates.id, id)).limit(1);
  if (!t) return { ok: false, message: "Template not found" };
  try {
    await sendWhatsAppTemplate(t, {
      title: "Test reminder",
      datetime: formatIst(new Date()),
      notes: "Sent from the Templates page",
    });
    return { ok: true, message: "Sent. Check WhatsApp." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Failed" };
  }
}
