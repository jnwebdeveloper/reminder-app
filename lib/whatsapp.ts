import type { TemplateParam } from "@/lib/db/schema";
import { requireEnv } from "@/lib/env";

/**
 * WhatsApp Cloud API (Meta). Messages the bot starts must use an approved
 * template; see README "WhatsApp setup" for the template this expects.
 */
export function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() &&
      process.env.WHATSAPP_TO?.trim(),
  );
}

/** Template parameters may not be empty or contain newlines, tabs or 4+ spaces in a row. */
function cleanParam(value: string | null | undefined, fallback = "-"): string {
  const v = (value ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim();
  return (v || fallback).slice(0, 1000);
}

type GraphError = { error?: { message?: string; code?: number; error_data?: { details?: string } } };

async function postMessage(body: Record<string, unknown>): Promise<void> {
  const version = process.env.WHATSAPP_API_VERSION?.trim() || "v24.0";
  const phoneId = requireEnv("WHATSAPP_PHONE_NUMBER_ID");
  const res = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${requireEnv("WHATSAPP_TOKEN")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: requireEnv("WHATSAPP_TO").replace(/[^\d]/g, ""), // digits only, with country code
      ...body,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as GraphError;
      const e = data.error;
      if (e) detail = `${e.code ?? res.status} ${e.message ?? ""} ${e.error_data?.details ?? ""}`.trim();
    } catch {
      /* keep HTTP status */
    }
    throw new Error(`WhatsApp send failed: ${detail}`);
  }
}

export type TemplateSpec = { name: string; language: string; params: TemplateParam[] };
export type TemplateValues = Record<TemplateParam, string | null>;

/** Used when a reminder has no template chosen (env WHATSAPP_TEMPLATE_NAME, default "reminder_alert"). */
export function defaultTemplate(): TemplateSpec {
  return {
    name: process.env.WHATSAPP_TEMPLATE_NAME?.trim() || "reminder_alert",
    language: process.env.WHATSAPP_TEMPLATE_LANG?.trim() || "en",
    params: ["title", "datetime", "notes"],
  };
}

/** Sends a template; params[i] decides which reminder field fills {{i+1}}. */
export async function sendWhatsAppTemplate(template: TemplateSpec, values: TemplateValues): Promise<void> {
  const parameters = template.params.map((p) => ({ type: "text", text: cleanParam(values[p]) }));
  await postMessage({
    type: "template",
    template: {
      name: template.name,
      language: { code: template.language },
      ...(parameters.length ? { components: [{ type: "body", parameters }] } : {}),
    },
  });
}
