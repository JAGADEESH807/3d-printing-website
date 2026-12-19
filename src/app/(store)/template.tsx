/** Re-mounts on every page change, so each page fades in. */
export default function StoreTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-fade-up">{children}</div>;
}
