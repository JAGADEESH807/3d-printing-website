"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { youtubeId } from "@/lib/utils";
import { ProductImage } from "./ProductImage";

// three.js is large: only load it when a shopper opens the 3D view.
const ProductModel = dynamic(() => import("./ProductModel").then((m) => m.ProductModel), {
  ssr: false,
  loading: () => <p className="grid h-full animate-pulse place-items-center text-sm text-stone-500">Loading 3D view…</p>,
});

type Slide = { kind: "image"; src: string } | { kind: "video"; src: string } | { kind: "model"; src: string };

export function ProductGallery({ images, name, videoUrl, modelUrl }: { images: string[]; name: string; videoUrl?: string | null; modelUrl?: string | null }) {
  const slides: Slide[] = [
    ...(images.length ? images : [""]).map((src) => ({ kind: "image" as const, src })),
    ...(videoUrl ? [{ kind: "video" as const, src: videoUrl }] : []),
    ...(modelUrl ? [{ kind: "model" as const, src: modelUrl }] : []),
  ];
  const [active, setActive] = useState(0);
  const slide = slides[Math.min(active, slides.length - 1)];

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-stone-100">
        {slide.kind === "image" && <ProductImage src={slide.src} alt={name} className="h-full w-full" sizes="(max-width: 768px) 100vw, 50vw" priority />}
        {slide.kind === "video" && <ProductVideo src={slide.src} name={name} />}
        {slide.kind === "model" && <ProductModel src={slide.src} name={name} />}
      </div>
      {slides.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {slides.map((s, i) => (
            <button
              key={s.kind + s.src + i}
              type="button"
              onClick={() => setActive(i)}
              aria-label={s.kind === "image" ? `Show photo ${i + 1}` : s.kind === "video" ? "Play video" : "View in 3D"}
              aria-pressed={i === active}
              className={`relative w-20 shrink-0 overflow-hidden rounded-xl ring-2 ${i === active ? "ring-brand" : "ring-transparent"}`}
            >
              {s.kind === "image" ? (
                <ProductImage src={s.src} alt="" className="aspect-square" sizes="80px" />
              ) : (
                <span className="grid aspect-square place-items-center bg-stone-900 text-white">
                  {s.kind === "video" ? <PlayIcon /> : <CubeIcon />}
                  <span className="absolute bottom-1 text-[11px] font-semibold">{s.kind === "video" ? "Video" : "3D view"}</span>
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductVideo({ src, name }: { src: string; name: string }) {
  const yt = youtubeId(src);
  if (yt) {
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0&playsinline=1`}
        title={`${name} video`}
        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="h-full w-full border-0"
      />
    );
  }
  return <video src={src} controls playsInline preload="metadata" className="h-full w-full bg-black object-contain" aria-label={`${name} video`} />;
}

function PlayIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="-mt-3">
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
    </svg>
  );
}

function CubeIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden className="-mt-3">
      <path d="M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3l8-4.5Z" />
      <path d="M4 7.3 12 12l8-4.7M12 12v9.2" />
    </svg>
  );
}
