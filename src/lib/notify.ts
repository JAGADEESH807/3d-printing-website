import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { readSettings } from "@/lib/db/catalog";
import { getServerSupabase } from "@/lib/supabase/server";

/**
 * Telegram notifications to the store owner.
 * Bot token: TELEGRAM_BOT_TOKEN in .env.local, or saved in Admin > Settings > Notifications.
 * Chat IDs:  TELEGRAM_CHAT_ID in .env.local (comma separated), or saved in the admin.
 * Sending never throws and never slows down the customer's request.
 */

export const NOTIFY_EVENTS = [
  { key: "order_new", label: "New orders" },
  { key: "payment", label: "Payments received" },
  { key: "quote_new", label: "New custom print quote requests" },
  { key: "quote_file", label: "Customer uploaded a quote file" },
  { key: "account_new", label: "New customer accounts" },
  { key: "review_new", label: "New reviews waiting for approval" },
  { key: "low_stock", label: "Low or out of stock after an order" },
] as const;
export type NotifyEvent = (typeof NOTIFY_EVENTS)[number]["key"];

export interface NotificationConfig {
  token: string;
  tokenFromEnv: boolean;
  chatIds: string[];
  chatIdsFromEnv: boolean;
  events: Record<NotifyEvent, boolean>;
}

const API_BASE = process.env.TELEGRAM_API_BASE || "https://api.telegram.org";

const splitIds = (s: string | null | undefined) =>
  (s ?? "")
    .split(/[\s,]+/)
    .map((x) => x.trim())
    .filter((x) => /^-?\d{3,20}$/.test(x) || /^@[A-Za-z0-9_]{4,}$/.test(x));

export async function readNotificationConfig(): Promise<NotificationConfig> {
  const supabase = getServerSupabase();
  const { data } = supabase
    ? await supabase.from("notification_settings").select("telegram_token, telegram_chat_ids, events").eq("id", 1).maybeSingle()
    : { data: null };
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  const envChats = splitIds(process.env.TELEGRAM_CHAT_ID);
  const saved = (data?.events ?? {}) as Partial<Record<NotifyEvent, boolean>>;
  const events = Object.fromEntries(NOTIFY_EVENTS.map((e) => [e.key, saved[e.key] ?? true])) as Record<NotifyEvent, boolean>;
  return {
    token: envToken || data?.telegram_token || "",
    tokenFromEnv: Boolean(envToken),
    chatIds: envChats.length ? envChats : splitIds(data?.telegram_chat_ids),
    chatIdsFromEnv: envChats.length > 0,
    events,
  };
}

/**
 * One-time-style code the owner sends to the bot so "Find my chat" saves only their chat,
 * never a stranger who found the bot. Derived from the token, so only someone who knows the token
 * (or can see the admin page) knows it.
 */
export function telegramLinkCode(token: string) {
  return createHash("sha256").update(`addicraft-telegram-link:${token}`).digest("hex").slice(0, 8).toUpperCase();
}

/** Calls a Telegram Bot API method. Returns the parsed reply, or { ok: false, description } on any failure. */
export async function telegramApi(token: string, method: string, body?: Record<string, unknown>) {
  try {
    const res = await fetch(`${API_BASE}/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    return (await res.json()) as { ok: boolean; result?: unknown; description?: string };
  } catch (e) {
    return { ok: false, description: e instanceof Error ? e.message : "Network error" };
  }
}

export async function sendTelegram(token: string, chatIds: string[], html: string) {
  const results = await Promise.all(
    chatIds.map((chat_id) => telegramApi(token, "sendMessage", { chat_id, text: html.slice(0, 4000), parse_mode: "HTML", disable_web_page_preview: true })),
  );
  return results;
}

/** Escapes text for Telegram HTML messages. */
export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const rupees = (n: unknown) => `₹${Number(n ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** Link into the admin panel, when the store has a real web address. */
export async function adminLink(path: string, label: string) {
  try {
    const { business } = await readSettings();
    const base = (business.url || "").replace(/\/$/, "");
    if (!/^https?:\/\//.test(base) || /example\.com/.test(base)) return "";
    return `\n<a href="${esc(base + path)}">${esc(label)}</a>`;
  } catch {
    return "";
  }
}

async function deliver(event: NotifyEvent, build: () => Promise<string> | string) {
  try {
    const config = await readNotificationConfig();
    if (!config.token || !config.chatIds.length || !config.events[event]) return;
    const text = await build();
    const results = await sendTelegram(config.token, config.chatIds, text);
    for (const r of results) if (!r.ok) console.warn(`Telegram notification (${event}) failed: ${r.description}`);
  } catch (e) {
    console.warn(`Telegram notification (${event}) failed`, e);
  }
}

/** Sends a notification after the response is sent (or right away outside a request). */
export function notify(event: NotifyEvent, build: () => Promise<string> | string) {
  try {
    after(() => deliver(event, build));
  } catch {
    void deliver(event, build);
  }
}
