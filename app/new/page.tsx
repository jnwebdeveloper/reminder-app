import { createReminder } from "@/app/actions";
import { ReminderForm } from "@/components/reminder-form";
import { getChannelOptions } from "@/lib/channel-options";
import { getTemplateOptions } from "@/lib/template-options";
import { defaultReminderInput } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { title: "New reminder" };

export default async function NewReminderPage() {
  const templates = await getTemplateOptions();
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">New reminder</h1>
      <ReminderForm action={createReminder} submitLabel="Save reminder" defaults={{ remindAt: defaultReminderInput() }}
        channelOptions={getChannelOptions()}
        templates={templates}
      />
    </main>
  );
}
