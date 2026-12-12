"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/app/actions";
import type { Repeat } from "@/lib/db/schema";
import { cardClass, inputClass, primaryButton, secondaryButton } from "./ui";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  defaults: { title?: string; notes?: string | null; remindAt: string; repeat?: Repeat };
};

const repeatLabels: Record<Repeat, string> = {
  none: "Don't repeat",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-sm text-red-600 dark:text-red-400">{message}</p> : null;
}

export function ReminderForm({ action, submitLabel, defaults }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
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
