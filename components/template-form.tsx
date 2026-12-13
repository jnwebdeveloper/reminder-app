"use client";

import { useActionState, useState } from "react";
import { createTemplate, type TemplateFormState } from "@/app/templates/actions";
import type { TemplateParam } from "@/lib/db/schema";
import { cardClass, inputClass, primaryButton, secondaryButton } from "./ui";

const paramLabels: Record<TemplateParam, string> = {
  title: "Reminder title",
  datetime: "Date & time (IST)",
  notes: "Notes",
};

function Fields({ state }: { state: TemplateFormState }) {
  const [params, setParams] = useState<TemplateParam[]>([]);
  return (
    <>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Display name</span>
        <input name="label" required maxLength={100} placeholder="Reminder" className={inputClass} />
      </label>
      <div className="grid grid-cols-3 gap-3">
        <label className="col-span-2 block">
          <span className="mb-1 block text-sm font-medium">Template name in Meta</span>
          <input
            name="name"
            required
            placeholder="hello_world"
            autoCapitalize="none"
            autoCorrect="off"
            className={`${inputClass} font-mono`}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Language</span>
          <input name="language" required defaultValue="en" placeholder="en_US" className={`${inputClass} font-mono`} />
        </label>
      </div>

      <fieldset>
        <legend className="mb-1 text-sm font-medium">Body variables</legend>
        <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
          One per {"{{n}}"} in the template body, in order. Leave empty if the template has none (like hello_world).
        </p>
        <div className="space-y-2">
          {params.map((p, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-12 shrink-0 font-mono text-sm">{`{{${i + 1}}}`}</span>
              <select
                name="params"
                value={p}
                onChange={(e) => setParams(params.map((x, j) => (j === i ? (e.target.value as TemplateParam) : x)))}
                className={inputClass}
              >
                {(Object.keys(paramLabels) as TemplateParam[]).map((k) => (
                  <option key={k} value={k}>
                    {paramLabels[k]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setParams(params.filter((_, j) => j !== i))}
                className="rounded-lg px-2 py-2 text-red-600"
                aria-label={`Remove variable ${i + 1}`}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        {params.length < 10 && (
          <button
            type="button"
            onClick={() => setParams([...params, (["title", "datetime", "notes"] as const)[Math.min(params.length, 2)]])}
            className={`${secondaryButton} mt-2`}
          >
            + Add variable
          </button>
        )}
      </fieldset>

      {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
    </>
  );
}

export function TemplateForm() {
  const [state, action, pending] = useActionState<TemplateFormState, FormData>(createTemplate, {});
  return (
    <form action={action} className={`${cardClass} space-y-4`}>
      <h2 className="font-semibold">Add a template</h2>
      {/* key remounts the fields after a successful save, clearing them */}
      <Fields key={state.key ?? 0} state={state} />
      <button type="submit" disabled={pending} className={`${primaryButton} w-full`}>
        {pending ? "Saving…" : "Save template"}
      </button>
    </form>
  );
}
