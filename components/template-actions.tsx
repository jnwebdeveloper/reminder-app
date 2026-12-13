"use client";

import { useActionState, useTransition } from "react";
import { deleteTemplate, sendTemplateTest, type TestState } from "@/app/templates/actions";

export function TemplateActions({ id, label }: { id: string; label: string }) {
  const [state, action, sending] = useActionState<TestState, FormData>(sendTemplateTest.bind(null, id), {});
  const [deleting, startTransition] = useTransition();
  return (
    <div className="mt-3 space-y-2">
      <div className="flex justify-end gap-2">
        <form action={action}>
          <button
            disabled={sending}
            className="rounded-lg px-3 py-2 text-sm font-medium text-sky-700 ring-1 ring-sky-200 active:bg-sky-50 disabled:opacity-50 dark:text-sky-300 dark:ring-sky-900"
          >
            {sending ? "Sending…" : "Send test"}
          </button>
        </form>
        <button
          type="button"
          disabled={deleting}
          onClick={() => {
            if (confirm(`Delete template "${label}"? Reminders using it will use the default template.`))
              startTransition(() => deleteTemplate(id));
          }}
          className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 ring-1 ring-red-200 active:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:ring-red-900"
        >
          {deleting ? "Deleting…" : "Delete"}
        </button>
      </div>
      {state.message && (
        <p className={`break-words text-sm ${state.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
          {state.message}
        </p>
      )}
    </div>
  );
}
