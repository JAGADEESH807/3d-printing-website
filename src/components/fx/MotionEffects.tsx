"use client";

import { useEffect } from "react";

/**
 * Small site-wide effects, done with plain DOM so pages can stay server components:
 * - [data-reveal] fades and slides in when scrolled into view (optional [data-delay] in ms).
 * - .spotlight cards get --mx/--my so their glow follows the pointer.
 * - [data-count] numbers count up from 0 when they come into view.
 */
export function MotionEffects() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.setAttribute("data-motion", "");

    // No DOM attributes are changed: the reveal runs as a Web Animation, so React's
    // hydration (which can finish after this runs, for streamed pages) never sees a difference.
    const seen = new WeakSet<Element>();
    const show = (el: HTMLElement) => {
      const delay = Number(el.dataset.delay) || 0;
      if (el.hasAttribute("data-reveal") && !reduce) {
        const from = el.dataset.reveal === "scale" ? "scale(0.96)" : "translateY(22px)";
        el.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: "none" }], {
          duration: 700,
          delay,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "forwards",
        });
      }
      // Counting changes text, so only once React has hydrated the element.
      if (el.dataset.count && isHydrated(el)) setTimeout(() => countUp(el, reduce), delay);
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          show(e.target as HTMLElement);
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );

    const scan = () => {
      document.querySelectorAll<HTMLElement>("[data-reveal], [data-count]").forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        io.observe(el);
      });
    };
    scan();

    // Client-rendered lists (shop filters, cart) add elements later.
    let queued = 0;
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        scan();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    const onMove = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.<HTMLElement>(".spotlight");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(queued);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return null;
}

function isHydrated(el: Element) {
  return Object.keys(el).some((k) => k.startsWith("__reactFiber"));
}

function countUp(el: HTMLElement, reduce: boolean) {
  const target = Number(el.dataset.count);
  if (!Number.isFinite(target)) return;
  const prefix = el.dataset.prefix ?? "";
  const suffix = el.dataset.suffix ?? "";
  const fmt = (n: number) => `${prefix}${Math.round(n).toLocaleString("en-IN")}${suffix}`;
  if (reduce) {
    el.textContent = fmt(target);
    return;
  }
  const start = performance.now();
  const dur = 1200;
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    el.textContent = fmt(target * (1 - Math.pow(1 - t, 3)));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
