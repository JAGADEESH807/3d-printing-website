/**
 * The store logo. Uses the AddiCraft logo in public/ (logo.svg on light, logo-dark.svg on dark)
 * unless Admin > Settings has a different logo link. Set the link to "text" for the plain text wordmark.
 */
const DEFAULT_LOGO = "/logo.svg";

const IMG_SIZES = {
  // Header: small enough to fit 320px phones (signed in, with account, cart and menu icons), larger from 390px up.
  md: "h-7 min-[360px]:h-9 min-[390px]:h-10 sm:h-11 lg:h-12 w-auto max-w-[240px]",
  // Footer.
  xl: "h-12 sm:h-14 w-auto max-w-[280px]",
  // Invoice.
  lg: "h-12 w-auto",
};

export function BrandMark({ name, logoUrl, dark = false, size = "md" }: { name: string; logoUrl?: string; dark?: boolean; size?: "md" | "lg" | "xl" }) {
  const url = logoUrl?.trim() || DEFAULT_LOGO;
  if (url !== "text") {
    const src = dark && url === DEFAULT_LOGO ? "/logo-dark.svg" : url;
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} className={IMG_SIZES[size]} />;
  }
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden className={`grid place-items-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-700 font-black text-white shadow-sm [print-color-adjust:exact] ${size === "md" ? "h-9 w-9 text-sm sm:h-11 sm:w-11 sm:text-base" : "h-11 w-11 text-base"}`}>
        {name.slice(0, 1).toUpperCase()}
      </span>
      <span className={dark ? "text-white" : undefined}>{name}</span>
    </span>
  );
}
