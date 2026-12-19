"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Body } from "@/lib/designer/engine";

interface Scene3D {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  model: THREE.Group;
  render: () => void;
  fit: (size: number) => void;
}

/** Live 3D preview of the keychain. Drag to rotate, scroll or pinch to zoom, right-drag to pan. */
export function DesignerViewer({ bodies, hexOf, busy }: { bodies: Body[]; hexOf: (id: string) => string; busy: boolean }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene3D | null>(null);
  const fittedRef = useRef(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- WebGL unavailable is only known here
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-label", "3D preview of your keychain");
    renderer.domElement.setAttribute("role", "img");

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8f86, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-30, 80, 60);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xffffff, 0.8);
    rim.position.set(40, 20, -60);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 2000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 30;
    controls.maxDistance = 400;

    // Print files are Z-up; three.js is Y-up. The keychain lies flat, seen slightly from the front.
    const model = new THREE.Group();
    model.rotation.x = -Math.PI / 2;
    scene.add(model);

    const render = () => renderer.render(scene, camera);
    const fit = (size: number) => {
      const d = Math.max(60, size * 1.9);
      camera.position.set(0, d * 0.78, d * 0.62);
      controls.target.set(0, 0, 0);
      controls.update();
      render();
    };

    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();
    fit(60);

    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      if (controls.update()) render();
    };
    loop();
    controls.addEventListener("change", render);
    sceneRef.current = { renderer, scene, camera, controls, model, render, fit };

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls.dispose();
      model.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;
    for (const child of [...s.model.children]) {
      const m = child as THREE.Mesh;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      s.model.remove(m);
    }
    const box = new THREE.Box3();
    for (const b of bodies) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(b.mesh.positions, 3));
      geometry.setIndex(new THREE.BufferAttribute(b.mesh.indices, 1));
      // Flat shading: un-index so each face gets its own normal.
      const flat = geometry.toNonIndexed();
      geometry.dispose();
      flat.computeVertexNormals();
      const hex = hexOf(b.colour);
      const silk = /silk/i.test(b.colour);
      const mesh = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ color: hex, roughness: silk ? 0.3 : 0.62, metalness: silk ? 0.35 : 0.02 }));
      s.model.add(mesh);
      flat.computeBoundingBox();
      box.union(flat.boundingBox!);
    }
    // Centre the model on the screen.
    if (!box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      for (const child of s.model.children) child.position.set(-c.x, -c.y, -c.z);
      const size = Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
      // Re-frame only when the size changes a lot, so the customer's view stays put while typing.
      if (!fittedRef.current || Math.abs(size - fittedRef.current) / fittedRef.current > 0.35) {
        fittedRef.current = size;
        s.fit(size);
      }
    }
    s.render();
  }, [bodies, hexOf]);

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full touch-none" />
      {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-stone-600">Your browser can&apos;t show 3D previews. You can still design and order.</p>}
      {busy && <div className="pointer-events-none absolute right-3 top-3 h-5 w-5 animate-spin rounded-full border-2 border-stone-300 border-t-brand" aria-hidden />}
      <button
        type="button"
        onClick={() => {
          fittedRef.current = 0;
          const s = sceneRef.current;
          if (s) {
            const b = new THREE.Box3().setFromObject(s.model);
            s.fit(Math.max(b.max.x - b.min.x, b.max.z - b.min.z));
            fittedRef.current = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
          }
        }}
        className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold shadow ring-1 ring-stone-200 hover:bg-white"
      >
        Reset view
      </button>
      <p className="pointer-events-none absolute bottom-3 left-3 hidden text-xs text-stone-500 sm:block">Drag to turn · scroll to zoom · right-drag to move</p>
    </div>
  );
}
