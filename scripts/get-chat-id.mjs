// Usage: send /start to your bot in Telegram, then run `npm run chat-id`
// (reads TELEGRAM_BOT_TOKEN from .env.local).
const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is not set in .env.local");
  process.exit(1);
}

const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
const data = await res.json();
if (!data.ok) {
  console.error(`Telegram error: ${data.error_code} ${data.description}`);
  process.exit(1);
}

const chats = new Map();
for (const u of data.result) {
  const chat = u.message?.chat;
  if (chat) chats.set(chat.id, chat);
}

if (chats.size === 0) {
  console.log("No messages yet. Open your bot in Telegram, send /start, then run this again.");
  process.exit(0);
}

for (const chat of chats.values()) {
  const name = chat.title ?? chat.username ?? [chat.first_name, chat.last_name].filter(Boolean).join(" ");
  console.log(`${chat.type.padEnd(8)} ${name.padEnd(24)} TELEGRAM_CHAT_ID=${chat.id}`);
}
