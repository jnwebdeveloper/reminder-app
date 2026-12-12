"use client";

import { useActionState } from "react";
import { sendTestMessage, type TestState } from "@/app/actions";
import { secondaryButton } from "./ui";

export function TestMessageButton() {
  const [state, action, pending] = useActionState<TestState, FormData>(sendTestMessage, {});
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <button type="submit" disabled={pending} className={secondaryButton}>
        {pending ? "Sending…" : "📨 Send test message (all channels)"}
      </button>
      {state.message && (
        <p className={`whitespace-pre-line text-sm ${state.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
