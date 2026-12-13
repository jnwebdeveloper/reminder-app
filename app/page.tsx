import { asc, desc, eq, inArray, type SQL } from "drizzle-orm";
import Link from "next/link";
import { DeleteButton } from "@/components/delete-button";
import { StatusBadge } from "@/components/status-badge";
import { TestMessageButton } from "@/components/test-message-button";
import { cardClass, primaryButton } from "@/components/ui";
import { getDb } from "@/lib/db";
import { reminders } from "@/lib/db/schema";
import { MAX_ATTEMPTS } from "@/lib/reminders";
import { formatIst } from "@/lib/time";
import { logout } from "./login/actions";

export const dynamic = "force-dynamic";

const TABS = {
  upcoming: { label: "Upcoming", empty: "No upcoming reminders." },
  sent: { label: "Sent", empty: "Nothing sent yet." },
  all: { label: "All", empty: "No reminders yet." },
} as const;
type Tab = keyof typeof TABS;

const repeatText = { none: "", daily: "Repeats daily", weekly: "Repeats weekly", monthly: "Repeats monthly" };

async function loadReminders(tab: Tab) {
  const db = getDb();
  let where: SQL | undefined;
  let order: SQL[];
  if (tab === "upcoming") {
    where = inArray(reminders.status, ["pending", "sending"]);
    order = [asc(reminders.remindAt)];
  } else if (tab === "sent") {
    where = eq(reminders.status, "sent");
    order = [desc(reminders.sentAt)];
  } else {
    where = undefined;
    order = [desc(reminders.remindAt)];
  }
  return db.select().from(reminders).where(where).orderBy(...order).limit(200);
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: rawTab } = await searchParams;
  const tab: Tab = rawTab && rawTab in TABS ? (rawTab as Tab) : "upcoming";
  const items = await loadReminders(tab);

  return (
    <main className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">⏰ Reminders</h1>
        <div className="flex items-center gap-4">
          <Link href="/templates" className="text-sm text-sky-700 dark:text-sky-300">
            Templates
          </Link>
          <form action={logout}>
            <button className="text-sm text-slate-500 underline-offset-2 hover:underline dark:text-slate-400">Log out</button>
          </form>
        </div>
      </header>

      <Link href="/new" className={`${primaryButton} w-full`}>
        + New reminder
      </Link>

      <nav className="grid grid-cols-3 rounded-xl bg-slate-200/70 p-1 text-sm dark:bg-slate-800">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <Link
            key={t}
            href={`/?tab=${t}`}
            className={`rounded-lg py-2 text-center font-medium ${
              tab === t ? "bg-white shadow-sm dark:bg-slate-700" : "text-slate-600 dark:text-slate-400"
            }`}
          >
            {TABS[t].label}
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <p className="py-10 text-center text-slate-500 dark:text-slate-400">{TABS[tab].empty}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((r) => (
            <li key={r.id} className={cardClass}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{r.title}</p>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">🗓 {formatIst(r.remindAt)}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {r.channels
                      .map((c) => `${c === "telegram" ? "✈️ Telegram" : "💬 WhatsApp"}${r.status !== "sent" && r.deliveredChannels.includes(c) ? " ✓" : ""}`)
                      .join(" · ")}
                  </p>
                  {r.repeat !== "none" && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">🔁 {repeatText[r.repeat]}</p>
                  )}
                  {r.notes && (
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-500 dark:text-slate-400">
                      {r.notes}
                    </p>
                  )}
                  {r.status === "sent" && r.sentAt && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Sent {formatIst(r.sentAt)}</p>
                  )}
                  {r.lastError && r.status !== "sent" && (
                    <p className="mt-1 break-words text-xs text-red-600 dark:text-red-400">
                      Attempt {r.attemptCount}/{MAX_ATTEMPTS} failed: {r.lastError}
                    </p>
                  )}
                </div>
                <StatusBadge status={r.status} />
              </div>
              {r.status !== "sending" && (
                <div className="mt-3 flex justify-end gap-2">
                  {(r.status === "pending" || r.status === "failed") && (
                    <Link
                      href={`/reminders/${r.id}/edit`}
                      className="rounded-lg px-3 py-2 text-sm font-medium text-sky-700 ring-1 ring-sky-200 active:bg-sky-50 dark:text-sky-300 dark:ring-sky-900"
                    >
                      {r.status === "failed" ? "Reschedule" : "Edit"}
                    </Link>
                  )}
                  <DeleteButton id={r.id} title={r.title} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <footer className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <TestMessageButton />
      </footer>
    </main>
  );
}
