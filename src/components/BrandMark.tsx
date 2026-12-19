/**
 * The store logo. Uses the AddiCraft logo in public/ (logo.svg on light, logo-dark.svg on dark)
 * unless Admin > Settings has a different logo link. Set the link to "text" for the plain text wordmark.
 */
const DEFAULT_LOGO = "/logo.svg";

export function BrandMark({ name, logoUrl, dark = false, size = "md" }: { name: string; logoUrl?: string; dark?: boolean; size?: "md" | "lg" }) {
  const url = logoUrl?.trim() || DEFAULT_LOGO;
  if (url !== "text") {
    const src = dark && url === DEFAULT_LOGO ? "/logo-dark.svg" : url;
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} className={size === "lg" ? "h-12 w-auto" : "h-9 w-auto max-w-[180px]"} />;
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
