import Image from "next/image";

/** Product photo, or the illustrated placeholder until real photos are added. */
export function ProductImage({
  src,
  alt,
  className = "",
  sizes = "(max-width: 768px) 50vw, 25vw",
  priority = false,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const url = src || "/placeholders/generic.svg";
  return (
    <div className={`relative overflow-hidden bg-stone-100 ${className}`}>
      <Image
        src={url}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        unoptimized={url.endsWith(".svg") || url.startsWith("http://localhost")}
        className="object-cover transition duration-700 ease-out group-hover:scale-110"
      />
    </div>
  );
}
