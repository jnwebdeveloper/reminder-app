import { NextResponse } from "next/server";
import { getRecentChats } from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Helper to find your TELEGRAM_CHAT_ID. Requires the login cookie (middleware).
 * 1. Send /start to your bot in Telegram.
 * 2. Log in to the app, then open /api/telegram/chat-id.
 */
export async function GET() {
  try {
    const chats = await getRecentChats();
    return NextResponse.json({
      chats,
      hint: chats.length
        ? "Copy the chatId of your private chat into TELEGRAM_CHAT_ID."
        : "No messages found. Send /start to your bot in Telegram, then reload this page.",
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed" }, { status: 500 });
  }
}
