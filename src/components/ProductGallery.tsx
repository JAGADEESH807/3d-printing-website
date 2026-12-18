"use client";

import { useState } from "react";
import { ProductImage } from "./ProductImage";

export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [active, setActive] = useState(0);
  const list = images.length ? images : [""];
  return (
    <div>
      <ProductImage src={list[active]} alt={name} className="aspect-square rounded-3xl" sizes="(max-width: 768px) 100vw, 50vw" priority />
      {list.length > 1 && (
        <div className="mt-3 flex gap-2">
          {list.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              className={`w-20 overflow-hidden rounded-xl ring-2 ${i === active ? "ring-brand" : "ring-transparent"}`}
            >
              <ProductImage src={src} alt="" className="aspect-square" sizes="80px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
