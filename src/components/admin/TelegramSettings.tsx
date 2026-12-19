"use client";

import { useActionState } from "react";
import { findTelegramChat, saveNotifications, sendTestNotification } from "@/app/admin/notify-actions";
import { ActionForm } from "./ActionForm";
import { inputClass, labelClass } from "./ui";

export interface TelegramView {
  hasToken: boolean;
  tokenHint: string;
  linkCode: string;
  tokenFromEnv: boolean;
  chatIds: string;
  chatIdsFromEnv: boolean;
  events: { key: string; label: string; on: boolean }[];
}

function SmallAction({ action, label }: { action: (prev: { ok: boolean; message: string }) => Promise<{ ok: boolean; message: string }>; label: string }) {
  const [state, run, pending] = useActionState(action, { ok: false, message: "" });
  return (
    <form action={run} className="flex flex-wrap items-center gap-3">
      <button disabled={pending} className="rounded-full bg-white px-5 py-2 text-sm font-semibold ring-1 ring-stone-300 hover:ring-stone-500 disabled:opacity-50">
        {pending ? "Working…" : label}
      </button>
      {state.message && <p role="status" className={`text-sm ${state.ok ? "text-green-700" : "text-red-600"}`}>{state.message}</p>}
    </form>
  );
}

export function TelegramSettings({ view }: { view: TelegramView }) {
  return (
    <div className="space-y-6">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-600">
        <li>In Telegram, open <b>@BotFather</b>, send <code>/newbot</code>, pick a name (for example AddiCraft Orders) and a username ending in <code>bot</code>.</li>
        <li>Copy the token BotFather gives you and paste it below, then save.</li>
        <li>
          Open your new bot in Telegram, press <b>Start</b>, then send it this code:{" "}
          {view.linkCode ? <code className="rounded bg-stone-900 px-2 py-0.5 font-bold tracking-widest text-white">{view.linkCode}</code> : <i>(appears after you save the token)</i>}
          . Then click <b>Find my chat</b> here. Only chats that send this code are saved, so strangers who find your bot get nothing.
        </li>
        <li>Click <b>Send test message</b>. To notify a group too, add the bot to the group, send the code there, and click Find my chat again.</li>
      </ol>

      <ActionForm action={saveNotifications} submitLabel="Save notifications">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Bot token
            <input
              type="password"
              name="telegramToken"
              autoComplete="off"
              disabled={view.tokenFromEnv}
              placeholder={view.tokenFromEnv ? "Set in .env.local" : view.hasToken ? `Saved (ends ${view.tokenHint}). Paste a new one to replace it.` : "123456789:ABC…"}
              className={`${inputClass} mt-1`}
            />
            {view.hasToken && !view.tokenFromEnv && (
              <span className="mt-2 flex items-center gap-2 text-xs font-normal text-stone-600">
                <input type="checkbox" name="removeToken" /> Remove the saved token (turns notifications off)
              </span>
            )}
          </label>
          <label className={labelClass}>
            Chat IDs
            <input name="telegramChatIds" defaultValue={view.chatIds} disabled={view.chatIdsFromEnv} placeholder="Filled in by Find my chat" className={`${inputClass} mt-1`} />
            <span className="mt-1 block text-xs font-normal text-stone-500">Separate several with commas. Groups have IDs starting with a minus sign.</span>
          </label>
        </div>
        <fieldset className="mt-5">
          <legend className="text-sm font-semibold">Send me a message for</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {view.events.map((e) => (
              <label key={e.key} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`ev_${e.key}`} defaultChecked={e.on} className="h-4 w-4" /> {e.label}
              </label>
            ))}
          </div>
        </fieldset>
      </ActionForm>

      <div className="flex flex-col gap-3 border-t border-stone-200 pt-5">
        <SmallAction action={findTelegramChat} label="Find my chat" />
        <SmallAction action={sendTestNotification} label="Send test message" />
      </div>
    </div>
  );
}
