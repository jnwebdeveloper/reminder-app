"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions";
import type { Channel, Repeat } from "@/lib/db/schema";
import { cardClass, inputClass, primaryButton, secondaryButton } from "./ui";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  defaults: {
    title?: string;
    notes?: string | null;
    remindAt: string;
    repeat?: Repeat;
    channels?: Channel[];
    whatsappTemplateId?: string | null;
  };
  /** Saved WhatsApp templates to choose from. */
  templates: { id: string; label: string; name: string }[];
  /** Every channel, with whether its credentials are set on the server. */
  channelOptions: { channel: Channel; label: string; configured: boolean }[];
};

const channelIcons: Record<Channel, string> = { telegram: "✈️", whatsapp: "💬" };

const repeatLabels: Record<Repeat, string> = {
  none: "Don't repeat",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-sm text-red-600 dark:text-red-400">{message}</p> : null;
}

export function ReminderForm({ action, submitLabel, defaults, channelOptions, templates }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const whatsappReady = channelOptions.some((o) => o.channel === "whatsapp" && o.configured);
  const [whatsappOn, setWhatsappOn] = useState(whatsappReady && (defaults.channels ?? ["telegram"]).includes("whatsapp"));
  const defaultTemplateId =
    defaults.whatsappTemplateId ?? templates.find((t) => t.name !== "hello_world")?.id ?? templates[0]?.id ?? "";
  const fe = state.fieldErrors ?? {};

  return (
    <form action={formAction} className={`${cardClass} space-y-5`}>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">What should I remind you about?</span>
        <input
          name="title"
          required
          maxLength={500}
          defaultValue={defaults.title}
          placeholder="Pay the water bill"
          className={inputClass}
        />
        <FieldError message={fe.title} />
      </label>

      <label className="block">
        <span className="mb-1 block text-sm font-medium">When (IST)</span>
        <input
          type="datetime-local"
          name="remindAt"
          required
          defaultValue={defaults.remindAt}
          className={inputClass}
        />
        <FieldError message={fe.remindAt} />
      </label>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Repeat</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(repeatLabels) as Repeat[]).map((r) => (
            <label
              key={r}
              className="flex cursor-pointer items-center justify-center rounded-xl px-3 py-2.5 text-sm ring-1 ring-slate-300 has-[:checked]:bg-sky-600 has-[:checked]:font-semibold has-[:checked]:text-white has-[:checked]:ring-sky-600 dark:ring-slate-600"
            >
              <input
                type="radio"
                name="repeat"
                value={r}
                defaultChecked={(defaults.repeat ?? "none") === r}
                className="sr-only"
              />
              {repeatLabels[r]}
            </label>
          ))}
        </div>
        <FieldError message={fe.repeat} />
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Send to</legend>
        <div className="grid grid-cols-2 gap-2">
          {channelOptions.map(({ channel, label, configured }) => (
            <label
              key={channel}
              className={`flex items-center gap-2 rounded-xl px-3 py-3 text-sm ring-1 ring-slate-300 has-[:checked]:bg-sky-50 has-[:checked]:font-semibold has-[:checked]:ring-2 has-[:checked]:ring-sky-600 dark:ring-slate-600 dark:has-[:checked]:bg-sky-950 ${
                configured ? "cursor-pointer" : "cursor-not-allowed opacity-50"
              }`}
            >
              <input
                type="checkbox"
                name="channels"
                value={channel}
                disabled={!configured}
                defaultChecked={configured && (defaults.channels ?? ["telegram"]).includes(channel)}
                onChange={channel === "whatsapp" ? (e) => setWhatsappOn(e.target.checked) : undefined}
                className="size-5 accent-sky-600"
              />
              <span>
                {channelIcons[channel]} {label}
                {!configured && <span className="block text-xs font-normal">Not set up</span>}
              </span>
            </label>
          ))}
        </div>
        <FieldError message={fe.channels} />
      </fieldset>

      {whatsappOn && (
        <label className="block">
          <span className="mb-1 block text-sm font-medium">WhatsApp template</span>
          {templates.length > 0 ? (
            <select name="whatsappTemplateId" defaultValue={defaultTemplateId} className={inputClass}>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label} ({t.name})
                </option>
              ))}
            </select>
          ) : (
            <p className="text-sm text-slate-500">
              No templates saved; the default <code>reminder_alert</code> is used.{" "}
              <Link href="/templates" className="text-sky-700 underline dark:text-sky-300">
                Add templates
              </Link>
            </p>
          )}
          <FieldError message={fe.whatsappTemplateId} />
        </label>
      )}

      <label className="block">
        <span className="mb-1 block text-sm font-medium">
          Notes <span className="font-normal text-slate-500">(optional)</span>
        </span>
        <textarea
          name="notes"
          rows={3}
          maxLength={3000}
          defaultValue={defaults.notes ?? ""}
          placeholder="Consumer no. 12345, pay via UPI"
          className={inputClass}
        />
        <FieldError message={fe.notes} />
      </label>

      {state.error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {state.error}
        </p>
      )}

      <div className="flex gap-3">
        <Link href="/" className={`${secondaryButton} flex-1 py-3 text-base`}>
          Cancel
        </Link>
        <button type="submit" disabled={pending} className={`${primaryButton} flex-[2]`}>
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
