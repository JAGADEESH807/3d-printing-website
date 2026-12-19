"use client";

import { useEffect, useRef, useState } from "react";
import type * as THREE_NS from "three";
import { HeroArt } from "./HeroArt";

const FILAMENTS = [
  { name: "Orange PLA", hex: "#f97316" },
  { name: "Blue PETG", hex: "#2563eb" },
  { name: "Green PLA", hex: "#16a34a" },
  { name: "White PLA", hex: "#f5f5f4" },
  { name: "Black ABS", hex: "#292524" },
];

const PRINT_SECONDS = 14;
const HOLD_SECONDS = 2.5;
const HEIGHT = 2.4;

/** Radius of the twisted vase at height fraction t (0 to 1) and angle a. */
function vaseRadius(t: number, a: number) {
  const base = 0.46 + 0.3 * Math.sin(t * Math.PI * 0.95 + 0.15) + 0.06 * t;
  return base * (1 + 0.075 * Math.sin(7 * a + t * 5));
}

type Api = { setColour: (hex: string) => void };

/**
 * The home page hero: a live three.js scene of a vase being printed layer by layer.
 * Drag to spin it, tap a filament to recolour it. Falls back to the flat illustration
 * while loading, without WebGL, or before JavaScript runs.
 */
export function HeroPrinter() {
  const mountRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const apiRef = useRef<Api | null>(null);
  const [ready, setReady] = useState(false);
  const [colour, setColour] = useState(FILAMENTS[0].hex);

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    import("three").then((THREE) => {
      const mount = mountRef.current;
      if (disposed || !mount) return;
      try {
        const started = startScene(THREE, mount, pctRef);
        cleanup = started.dispose;
        apiRef.current = started.api;
        setReady(true);
      } catch {
        // No WebGL: keep the illustration.
      }
    });
    return () => {
      disposed = true;
      cleanup?.();
      apiRef.current = null;
    };
  }, []);

  const pick = (hex: string) => {
    setColour(hex);
    apiRef.current?.setColour(hex);
  };

  return (
    <div className="relative mx-auto w-full max-w-[34rem]">
      <div className="absolute -inset-6 rounded-[3rem] bg-gradient-to-br from-orange-300/60 via-orange-400/30 to-amber-200/40 blur-3xl" aria-hidden />
      <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-[radial-gradient(ellipse_at_50%_35%,#44403c,#1c1917_70%)] shadow-2xl shadow-stone-900/30 ring-1 ring-white/10 sm:rounded-[2.5rem]">
        <div className="bg-grid-dark mask-fade absolute inset-0" aria-hidden />
        <div className={`absolute inset-0 p-8 transition-opacity duration-700 ${ready ? "pointer-events-none opacity-0" : "opacity-100"}`}>
          <HeroArt bare />
        </div>
        <div
          ref={mountRef}
          className={`absolute inset-0 cursor-grab touch-pan-y transition-opacity duration-700 active:cursor-grabbing ${ready ? "opacity-100" : "opacity-0"}`}
          role="img"
          aria-label="A 3D printer printing a twisted vase, layer by layer. Drag to spin it."
        />
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white ring-1 ring-white/15 backdrop-blur-md sm:left-5 sm:top-5 sm:text-xs">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-green-400" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" />
          </span>
          <span className="font-mono">PRINTING <span ref={pctRef}>0</span>%</span>
        </div>
        {ready && (
          <p className="pointer-events-none absolute right-3 top-3 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-medium text-stone-200 ring-1 ring-white/15 backdrop-blur-md sm:right-5 sm:top-5 sm:text-xs">
            ↔ Drag to spin
          </p>
        )}
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-2xl bg-white/10 p-2 pl-3 ring-1 ring-white/15 backdrop-blur-md sm:inset-x-5 sm:bottom-5 sm:pl-4">
          <p className="text-[11px] font-semibold text-stone-200 sm:text-xs">Try a filament</p>
          <div className="flex gap-1.5 sm:gap-2" role="group" aria-label="Filament colour">
            {FILAMENTS.map((f) => (
              <button
                key={f.hex}
                type="button"
                onClick={() => pick(f.hex)}
                aria-pressed={colour === f.hex}
                aria-label={f.name}
                title={f.name}
                className={`h-7 w-7 rounded-full ring-2 transition hover:scale-110 sm:h-8 sm:w-8 ${colour === f.hex ? "scale-110 ring-white" : "ring-white/20"}`}
                style={{ background: f.hex }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function startScene(THREE: typeof THREE_NS, mount: HTMLDivElement, pctRef: React.RefObject<HTMLSpanElement | null>) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.localClippingEnabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 2.9, 7.4);
  camera.lookAt(0, 1.05, 0);

  scene.add(new THREE.HemisphereLight(0xfff7ed, 0x1c1917, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xfdba74, 1.6);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
  const hot = new THREE.PointLight(0xfb923c, 6, 2.2, 1.6);
  scene.add(hot);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(x: T) => {
    disposables.push(x);
    return x;
  };

  // Build plate
  const world = new THREE.Group();
  scene.add(world);
  const plate = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.75, 1.75, 0.12, 64)),
    track(new THREE.MeshStandardMaterial({ color: 0x3f3a36, roughness: 0.6, metalness: 0.3 })),
  );
  plate.position.y = -0.06;
  world.add(plate);
  const grid = new THREE.PolarGridHelper(1.7, 12, 6, 64, 0x6b625c, 0x57514c);
  grid.position.y = 0.002;
  world.add(grid);

  // Layer lines, as a repeating stripe texture.
  const layers = 110;
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 32;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, "#c4c4c4");
  g.addColorStop(0.5, "#ffffff");
  g.addColorStop(1, "#c4c4c4");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 32);
  const stripes = track(new THREE.CanvasTexture(canvas));
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
  stripes.repeat.set(1, layers);
  stripes.anisotropy = 4;

  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const vaseMat = track(
    new THREE.MeshStandardMaterial({
      color: FILAMENTS[0].hex,
      map: stripes,
      bumpMap: stripes,
      bumpScale: 0.35,
      roughness: 0.45,
      metalness: 0.05,
      side: THREE.DoubleSide,
      clippingPlanes: [clip],
    }),
  );

  // Twisted vase
  const rings = 140;
  const seg = 128;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const r = vaseRadius(t, a);
      pos.push(Math.cos(a) * r, t * HEIGHT, Math.sin(a) * r);
      uv.push(j / seg, t);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = a + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const vaseGeo = track(new THREE.BufferGeometry());
  vaseGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  vaseGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  vaseGeo.setIndex(idx);
  vaseGeo.computeVertexNormals();
  const vase = new THREE.Mesh(vaseGeo, vaseMat);
  world.add(vase);
  const bottom = new THREE.Mesh(track(new THREE.CircleGeometry(vaseRadius(0, 0) * 0.98, 64)), vaseMat);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.004;
  world.add(bottom);

  // Print head: carriage, heat sink, brass nozzle.
  const metal = track(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.4, metalness: 0.7 }));
  const dark = track(new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.5, metalness: 0.4 }));
  const brass = track(new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.3, metalness: 0.9 }));
  const head = new THREE.Group();
  const block = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.34, 0.36)), dark);
  block.position.y = 0.42;
  head.add(block);
  const fan = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 24)), metal);
  fan.rotation.x = Math.PI / 2;
  fan.position.set(0, 0.42, 0.19);
  head.add(fan);
  const sink = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 16)), metal);
  sink.position.y = 0.17;
  head.add(sink);
  const nozzle = new THREE.Mesh(track(new THREE.ConeGeometry(0.06, 0.12, 16)), brass);
  nozzle.rotation.x = Math.PI;
  nozzle.position.y = 0.04;
  head.add(nozzle);
  const filamentMat = track(new THREE.MeshStandardMaterial({ color: FILAMENTS[0].hex, roughness: 0.5 }));
  const strand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 3, 8)), filamentMat);
  strand.position.y = 2.1;
  head.add(strand);
  scene.add(head);

  // Gantry: an X rod that rides up with the print, on two Z rails.
  const gantry = new THREE.Group();
  const rodGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 4, 12));
  for (const dz of [-0.09, 0.09]) {
    const rod = new THREE.Mesh(rodGeo, metal);
    rod.rotation.z = Math.PI / 2;
    rod.position.z = dz;
    gantry.add(rod);
  }
  scene.add(gantry);
  const railGeo = track(new THREE.BoxGeometry(0.12, 4.2, 0.12));
  for (const x of [-2, 2]) {
    const rail = new THREE.Mesh(railGeo, dark);
    rail.position.set(x, 1.6, 0);
    scene.add(rail);
  }

  // Sizing
  const resize = () => {
    const w = mount.clientWidth || 1;
    const h = mount.clientHeight || 1;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(mount);

  // Drag to spin, with a little inertia. Vertical swipes still scroll the page.
  let spin = 0;
  let velocity = 0;
  let dragging = false;
  let lastX = 0;
  const el = renderer.domElement;
  const down = (e: PointerEvent) => {
    dragging = true;
    lastX = e.clientX;
    velocity = 0;
  };
  const move = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    spin += dx * 0.01;
    velocity = dx * 0.01;
  };
  const up = () => {
    dragging = false;
  };
  el.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);

  // Only animate while on screen.
  let visible = true;
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
  });
  io.observe(mount);

  let elapsed = reduce ? PRINT_SECONDS : 0;
  let angle = 0;
  let last = performance.now();
  let lastPct = -1;
  let frame = 0;
  const tip = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible || document.hidden) return;

    if (!reduce) elapsed += dt;
    if (elapsed > PRINT_SECONDS + HOLD_SECONDS) elapsed = 0;
    const p = Math.min(1, elapsed / PRINT_SECONDS);
    const h = p * HEIGHT;
    clip.constant = h + 0.0001;
    bottom.visible = p > 0.005;

    const printing = p < 1;
    angle += dt * (printing ? 9 : 0);
    if (!dragging) {
      velocity *= 0.94;
      spin += velocity + (reduce ? 0 : dt * 0.25);
    }
    world.rotation.y = spin;

    // The head follows the outline of the current layer; it lives outside the spinning
    // group so it stays square to the camera, as does the gantry.
    const r = vaseRadius(p, angle);
    const tipY = printing ? h + 0.02 : HEIGHT + 0.6;
    tip.set(printing ? Math.cos(angle) * r : 0, tipY, printing ? Math.sin(angle) * r : 0).applyAxisAngle(UP, spin);
    head.position.copy(tip);
    hot.position.copy(tip);
    hot.intensity = printing ? 6 : 0;
    gantry.position.set(0, tip.y + 0.42, tip.z);

    const pct = Math.round(p * 100);
    if (pct !== lastPct && pctRef.current) {
      pctRef.current.textContent = String(pct);
      lastPct = pct;
    }
    renderer.render(scene, camera);
  };
  frame = requestAnimationFrame(loop);

  return {
    api: {
      setColour(hex: string) {
        vaseMat.color.set(hex);
        filamentMat.color.set(hex);
      },
    },
    dispose() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      disposables.forEach((d) => d.dispose());
      grid.dispose();
      renderer.dispose();
      el.remove();
    },
  };
}
