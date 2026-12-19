/**
 * The store logo. Shows the logo image from Admin > Settings when one is set,
 * otherwise a text wordmark. This is the single slot to change when the final logo is ready.
 */
export function BrandMark({ name, logoUrl, dark = false, size = "md" }: { name: string; logoUrl?: string; dark?: boolean; size?: "md" | "lg" }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt={name} className={size === "lg" ? "h-12 w-auto" : "h-9 w-auto max-w-[180px]"} />;
  }
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden className={`grid place-items-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-700 font-black text-white shadow-sm [print-color-adjust:exact] ${size === "lg" ? "h-11 w-11 text-base" : "h-9 w-9 text-sm"}`}>
        {name.slice(0, 1).toUpperCase()}
      </span>
      <span className={dark ? "text-white" : undefined}>{name}</span>
    </span>
  );
}
