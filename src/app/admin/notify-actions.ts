"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { NOTIFY_EVENTS, readNotificationConfig, sendTelegram, telegramApi, telegramLinkCode } from "@/lib/notify";
import { getServerSupabase } from "@/lib/supabase/server";
import type { ActionState } from "./actions";

const TOKEN_RE = /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/;

function db() {
  const supabase = getServerSupabase();
  if (!supabase) throw new Error("Database not connected");
  return supabase;
}

/** Saves the bot token (only when a new one is typed), chat IDs and which events to send. */
export async function saveNotifications(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const token = String(f.get("telegramToken") ?? "").trim();
  const removeToken = f.get("removeToken") === "on";
  const chatIds = String(f.get("telegramChatIds") ?? "").trim().slice(0, 300);
  if (token && !TOKEN_RE.test(token)) return { ok: false, message: "That doesn't look like a bot token. It looks like 123456789:ABC… and comes from @BotFather." };
  if (token) {
    const me = await telegramApi(token, "getMe");
    if (!me.ok) return { ok: false, message: `Telegram didn't accept that token (${me.description ?? "unknown error"}).` };
  }
  const events = Object.fromEntries(NOTIFY_EVENTS.map((e) => [e.key, f.get(`ev_${e.key}`) === "on"]));
  const row: Record<string, unknown> = { id: 1, telegram_chat_ids: chatIds || null, events, updated_at: new Date().toISOString() };
  if (token) row.telegram_token = token;
  if (removeToken) row.telegram_token = null;
  const { error } = await db().from("notification_settings").upsert(row);
  if (error) return { ok: false, message: error.message };
  refresh();
  return { ok: true, message: "Notification settings saved." };
}

/** Looks at the bot's recent messages for the link code and saves only the chats that sent it. */
export async function findTelegramChat(): Promise<ActionState> {
  await requireAdmin();
  const config = await readNotificationConfig();
  if (!config.token) return { ok: false, message: "Save the bot token first." };
  const res = await telegramApi(config.token, "getUpdates", { limit: 50, allowed_updates: ["message"] });
  if (!res.ok) return { ok: false, message: `Telegram error: ${res.description ?? "unknown"}` };
  type Chat = { id: number; type: string; first_name?: string; title?: string; username?: string };
  const code = telegramLinkCode(config.token);
  const chats = new Map<number, Chat>();
  for (const u of (res.result as { message?: { chat: Chat; text?: string } }[]) ?? []) {
    // Only chats that sent the link code: anyone can find a bot and press Start.
    if (u.message?.chat && (u.message.text ?? "").toUpperCase().includes(code)) chats.set(u.message.chat.id, u.message.chat);
  }
  if (!chats.size) return { ok: false, message: `No message with your code yet. Send ${code} to your bot in Telegram, then try again.` };
  const ids = [...new Set([...config.chatIds, ...[...chats.keys()].map(String)])];
  if (!config.chatIdsFromEnv) {
    const { error } = await db().from("notification_settings").upsert({ id: 1, telegram_chat_ids: ids.join(", "), updated_at: new Date().toISOString() });
    if (error) return { ok: false, message: error.message };
  }
  refresh();
  const names = [...chats.values()].map((c) => `${c.title ?? c.first_name ?? c.username ?? "chat"} (${c.id})`).join(", ");
  return { ok: true, message: `Found ${names}. Saved. Now send a test message.` };
}

export async function sendTestNotification(): Promise<ActionState> {
  await requireAdmin();
  const config = await readNotificationConfig();
  if (!config.token) return { ok: false, message: "Save the bot token first." };
  if (!config.chatIds.length) return { ok: false, message: "Add a chat ID first (or use Find my chat)." };
  const results = await sendTelegram(config.token, config.chatIds, "✅ <b>Test notification</b>\nYour store will send new orders, payments and quote requests here.");
  const failed = results.filter((r) => !r.ok);
  if (failed.length) return { ok: false, message: `Telegram error: ${failed[0].description ?? "unknown"}` };
  return { ok: true, message: `Test message sent to ${results.length} chat${results.length > 1 ? "s" : ""}. Check Telegram.` };
}
