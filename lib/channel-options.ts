import "server-only";
import { CHANNEL_OPTIONS } from "@/lib/db/schema";
import { notifiers } from "@/lib/notify";

/** Channel list for the reminder form (checked on the server, where the env vars are). */
export function getChannelOptions() {
  return CHANNEL_OPTIONS.map((channel) => ({
    channel,
    label: notifiers[channel].label,
    configured: notifiers[channel].isConfigured(),
  }));
}
