"use client";

import { useEffect, useState } from "react";
import type * as THREE from "three";
import { fileExtension, loadModelFromUrl } from "@/lib/model";
import { ModelViewer } from "./ModelViewer";

export function ProductModel({ src, name }: { src: string; name: string }) {
  const [object, setObject] = useState<THREE.Object3D | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    loadModelFromUrl(src)
      .then((o) => live && setObject(o))
      .catch(() => live && setError("Couldn't load the 3D view. Please try again later."));
    return () => {
      live = false;
    };
  }, [src]);
  if (error) return <p className="grid h-full place-items-center p-6 text-center text-sm text-stone-600">{error}</p>;
  if (!object) return <p className="grid h-full animate-pulse place-items-center text-sm text-stone-500">Loading 3D view…</p>;
  let zUp = true;
  try {
    zUp = fileExtension(new URL(src, window.location.href).pathname) !== ".glb";
  } catch {}
  return (
    <>
      <ModelViewer object={object} zUp={zUp} autoRotate className="h-full w-full" label={`3D view of ${name}. Drag to rotate, pinch or scroll to zoom.`} />
      <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-stone-700 shadow">Drag to rotate · pinch to zoom</p>
    </>
  );
}
