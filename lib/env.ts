const KNOWN = [
  "DATABASE_URL",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_CHAT_ID",
  "CRON_SECRET",
  "APP_PASSWORD",
  "SESSION_SECRET",
] as const;

export type EnvName = (typeof KNOWN)[number];

export function requireEnv(name: EnvName): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Missing environment variable ${name}. See .env.example.`);
  }
  return value.trim();
}
