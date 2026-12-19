import { statusLabels } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const flow = ["placed", "confirmed", "printing", "shipped", "delivered"];

export function OrderTimeline({ status, events }: { status: string; events: { status: string; note: string | null; createdAt: string }[] }) {
  if (status === "cancelled" || status === "returned") {
    return <p className="mt-3 text-sm font-medium text-red-700">{statusLabels[status]}</p>;
  }
  const reached = flow.indexOf(status);
  return (
    <ol className="mt-4 space-y-4">
      {flow.map((s, i) => {
        const done = reached >= i;
        const event = [...events].reverse().find((e) => e.status === s);
        return (
          <li key={s} className="flex gap-3">
            <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${done ? "bg-green-600 text-white" : "bg-stone-200 text-stone-500"}`}>
              {done ? "✓" : i + 1}
            </span>
            <div className="text-sm">
              <p className={done ? "font-semibold" : "text-stone-500"}>{statusLabels[s]}</p>
              {event && <p className="text-xs text-stone-500">{formatDate(event.createdAt, true)}{event.note ? ` · ${event.note}` : ""}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
