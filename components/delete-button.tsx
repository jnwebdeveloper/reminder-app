"use client";

import { useTransition } from "react";
import { deleteReminder } from "@/app/actions";

export function DeleteButton({ id, title }: { id: string; title: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm(`Delete "${title}"?`)) startTransition(() => deleteReminder(id));
      }}
      className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 ring-1 ring-red-200 active:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:ring-red-900 dark:active:bg-red-950"
    >
      {pending ? "Deleting…" : "Delete"}
    </button>
  );
}
