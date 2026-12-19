import Link from "next/link";
import { formatINR } from "@/lib/pricing";
import { statusLabels } from "@/lib/types";

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-black tracking-tight">{title}</h1>
      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function Card({ title, children, className = "", action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, change, hint }: { label: string; value: string; change?: number | null; hint?: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 sm:p-5">
      <p className="text-xs text-stone-500 sm:text-sm">{label}</p>
      <p className="mt-1 truncate text-xl font-black sm:text-2xl">{value}</p>
      {change !== undefined && change !== null && (
        <p className={`mt-1 text-xs font-semibold ${change >= 0 ? "text-green-700" : "text-red-600"}`}>
          {change >= 0 ? "▲" : "▼"} {Math.abs(change)}% vs previous period
        </p>
      )}
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

const tone: Record<string, string> = {
  paid: "bg-green-100 text-green-800",
  delivered: "bg-green-100 text-green-800",
  shipped: "bg-blue-100 text-blue-800",
  printing: "bg-purple-100 text-purple-800",
  confirmed: "bg-indigo-100 text-indigo-800",
  placed: "bg-amber-100 text-amber-800",
  quoted: "bg-blue-100 text-blue-800",
  new: "bg-amber-100 text-amber-800",
  checking: "bg-purple-100 text-purple-800",
  cod_pending: "bg-orange-100 text-orange-800",
  pending: "bg-stone-200 text-stone-700",
  pending_payment: "bg-stone-200 text-stone-700",
  cancelled: "bg-red-100 text-red-700",
  rejected: "bg-red-100 text-red-700",
  failed: "bg-red-100 text-red-700",
  refunded: "bg-red-100 text-red-700",
  returned: "bg-red-100 text-red-700",
};

export function Badge({ value }: { value: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${tone[value] ?? "bg-stone-100 text-stone-700"}`}>{statusLabels[value] ?? value}</span>;
}

export function NotConnected() {
  return (
    <Card>
      <p className="font-semibold">The store database isn&apos;t connected yet.</p>
      <p className="mt-1 text-sm text-stone-600">
        Add your Supabase keys to <code>.env.local</code> and run <code>supabase/setup.sql</code> (see README). Then this page fills in.
      </p>
    </Card>
  );
}

export function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-48 animate-pulse rounded bg-stone-200" />
      <div className="h-64 animate-pulse rounded-2xl bg-stone-200" />
    </div>
  );
}

/** Horizontal bars for "share of" breakdowns. */
export function BreakdownList({ rows, money = true, empty = "No data in this period." }: { rows: { key: string; count: number; value: number }[]; money?: boolean; empty?: string }) {
  if (!rows.length) return <p className="text-sm text-stone-500">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value)) || 1;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="text-sm">
          <div className="flex justify-between gap-2">
            <span className="truncate">{statusLabels[r.key] ?? r.key}</span>
            <span className="shrink-0 font-semibold">{money ? formatINR(r.value) : r.value} <span className="font-normal text-stone-500">· {r.count}</span></span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-stone-100">
            <div className="h-full rounded-full bg-orange-500" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Daily revenue columns. */
export function RevenueChart({ data }: { data: { date: string; revenue: number; orders: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const W = 720, H = 200, pad = 28;
  const bw = (W - pad) / data.length;
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));
  const labelEvery = Math.ceil(data.length / 8);
  return (
    <svg viewBox={`0 0 ${W} ${H + 24}`} className="w-full" role="img" aria-label="Revenue per day">
      {ticks.map((t) => {
        const y = H - (t / max) * (H - 10);
        return (
          <g key={t}>
            <line x1={pad} x2={W} y1={y} y2={y} stroke="#e7e5e4" />
            <text x={pad - 4} y={y + 4} textAnchor="end" fontSize="10" fill="#78716c">{t >= 1000 ? `${Math.round(t / 1000)}k` : t}</text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const h = (d.revenue / max) * (H - 10);
        return (
          <g key={d.date}>
            <rect x={pad + i * bw + bw * 0.15} y={H - h} width={Math.max(1, bw * 0.7)} height={h} rx="2" fill="#ea580c">
              <title>{`${d.date}: ${formatINR(d.revenue)} from ${d.orders} orders`}</title>
            </rect>
            {i % labelEvery === 0 && (
              <text x={pad + i * bw + bw / 2} y={H + 16} textAnchor="middle" fontSize="10" fill="#78716c">{d.date.slice(5)}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">{children}</p>;
}

export function ButtonLink({ href, children, variant = "primary" }: { href: string; children: React.ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <Link href={href} className={variant === "primary" ? "rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark" : "rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-stone-300 hover:ring-stone-500"}>
      {children}
    </Link>
  );
}

export const inputClass = "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-orange-200";
export const labelClass = "block text-sm font-medium text-stone-700";
