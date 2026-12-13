import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { updateReminder } from "@/app/actions";
import { ReminderForm } from "@/components/reminder-form";
import { getChannelOptions } from "@/lib/channel-options";
import { getDb } from "@/lib/db";
import { getTemplateOptions } from "@/lib/template-options";
import { reminders } from "@/lib/db/schema";
import { utcToIstInput } from "@/lib/time";
import { idSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit reminder" };

export default async function EditReminderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const [reminder] = await getDb().select().from(reminders).where(eq(reminders.id, id)).limit(1);
  if (!reminder) notFound();

  const templates = await getTemplateOptions();
  const editable = reminder.status === "pending" || reminder.status === "failed";

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">{reminder.status === "failed" ? "Reschedule reminder" : "Edit reminder"}</h1>
      {editable ? (
        <ReminderForm
          action={updateReminder.bind(null, reminder.id)}
          submitLabel="Save changes"
          defaults={{
            title: reminder.title,
            notes: reminder.notes,
            remindAt: utcToIstInput(reminder.remindAt),
            repeat: reminder.repeat,
            channels: reminder.channels,
            whatsappTemplateId: reminder.whatsappTemplateId,
          }}
          channelOptions={getChannelOptions()}
          templates={templates}
        />
      ) : (
        <p className="text-slate-500">This reminder has already been {reminder.status} and can&apos;t be edited.</p>
      )}
    </main>
  );
}
