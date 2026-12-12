import { requireEnv } from "@/lib/env";

const API = "https://api.telegram.org";

type TelegramResponse<T> = { ok: true; result: T } | { ok: false; error_code: number; description: string };

async function call<T>(method: string, body?: Record<string, unknown>): Promise<T> {
  const token = requireEnv("TELEGRAM_BOT_TOKEN");
  const res = await fetch(`${API}/bot${token}/${method}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  let data: TelegramResponse<T>;
  try {
    data = (await res.json()) as TelegramResponse<T>;
  } catch {
    throw new Error(`Telegram ${method} failed: HTTP ${res.status}`);
  }
  if (!data.ok) {
    throw new Error(`Telegram ${method} failed: ${data.error_code} ${data.description}`);
  }
  return data.result;
}

/** Sends a plain-text message (no parse_mode, so user text never breaks formatting). */
export async function sendTelegramMessage(text: string, chatId = requireEnv("TELEGRAM_CHAT_ID")): Promise<void> {
  await call("sendMessage", {
    chat_id: chatId,
    text: text.slice(0, 4096), // Telegram's message length limit
    link_preview_options: { is_disabled: true },
  });
}

type Update = {
  update_id: number;
  message?: { chat: { id: number; type: string; username?: string; first_name?: string; title?: string }; text?: string };
};

/** Lists chats that recently messaged the bot (send /start to the bot first). */
export async function getRecentChats() {
  const updates = await call<Update[]>("getUpdates");
  const chats = new Map<number, { chatId: number; type: string; name: string; lastText?: string }>();
  for (const u of updates) {
    const chat = u.message?.chat;
    if (!chat) continue;
    chats.set(chat.id, {
      chatId: chat.id,
      type: chat.type,
      name: chat.title ?? chat.username ?? chat.first_name ?? "",
      lastText: u.message?.text,
    });
  }
  return [...chats.values()];
}
