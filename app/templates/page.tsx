import { asc } from "drizzle-orm";
import Link from "next/link";
import { TemplateActions } from "@/components/template-actions";
import { TemplateForm } from "@/components/template-form";
import { cardClass } from "@/components/ui";
import { getDb } from "@/lib/db";
import { whatsappTemplates } from "@/lib/db/schema";
import { isWhatsAppConfigured } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const metadata = { title: "WhatsApp templates" };

const paramText = { title: "title", datetime: "date & time", notes: "notes" } as const;

export default async function TemplatesPage() {
  const templates = await getDb().select().from(whatsappTemplates).orderBy(asc(whatsappTemplates.createdAt));

  return (
    <main className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">💬 WhatsApp templates</h1>
        <Link href="/" className="text-sm text-sky-700 dark:text-sky-300">
          ← Reminders
        </Link>
      </header>

      <p className="text-sm text-slate-600 dark:text-slate-300">
        Create and get templates approved in <strong>WhatsApp Manager → Message templates</strong>, then add them here
        with the same name and language. Only templates with status <strong>Active</strong> can be sent.
      </p>
      {!isWhatsAppConfigured() && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          WhatsApp isn&apos;t set up yet: add the WHATSAPP_* environment variables.
        </p>
      )}

      {templates.length === 0 ? (
        <p className="py-6 text-center text-slate-500">No templates yet.</p>
      ) : (
        <ul className="space-y-3">
          {templates.map((t) => (
            <li key={t.id} className={cardClass}>
              <p className="font-semibold">{t.label}</p>
              <p className="font-mono text-sm text-slate-600 dark:text-slate-300">
                {t.name} · {t.language}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.params.length === 0
                  ? "No variables"
                  : t.params.map((p, i) => `{{${i + 1}}} ${paramText[p]}`).join(" · ")}
              </p>
              <TemplateActions id={t.id} label={t.label} />
            </li>
          ))}
        </ul>
      )}

      <TemplateForm />
    </main>
  );
}
