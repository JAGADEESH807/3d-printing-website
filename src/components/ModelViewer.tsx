"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

/** Interactive 3D preview of an uploaded model. Drag to rotate, scroll to zoom. */
export function ModelViewer({
  object,
  colour = "#f97316",
  zUp = true,
  autoRotate = false,
  className = "h-80 w-full overflow-hidden rounded-xl sm:h-96",
  label = "3D preview of your model",
}: {
  object: THREE.Object3D;
  colour?: string;
  /** 3D printing files (STL, OBJ, 3MF) are Z-up; GLB is Y-up. */
  zUp?: boolean;
  autoRotate?: boolean;
  className?: string;
  label?: string;
}) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth;
    const height = mount.clientHeight;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f5f5f4");

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 10000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(1, 2, 1.5);
    scene.add(sun);

    // Clone so the original stays untouched, and give every mesh one material.
    const model = object.clone(true);
    const material = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });
    model.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      // Many STL exporters write empty normals, which renders the model black.
      mesh.geometry.computeVertexNormals();
      mesh.material = material;
    });
    // 3D printing files are usually Z-up; three.js is Y-up.
    if (zUp) model.rotation.x = -Math.PI / 2;

    // Centre the model on the origin and sit it on the grid.
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    model.position.sub(centre);
    model.position.y += size.y / 2;
    scene.add(model);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const grid = new THREE.GridHelper(maxDim * 2, 20, 0xbbbbbb, 0xdddddd);
    scene.add(grid);

    camera.position.set(maxDim * 1.4, maxDim * 1.1, maxDim * 1.6);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, size.y / 2, 0);
    controls.enableDamping = true;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.5;
    // Stop spinning once the shopper takes control.
    controls.addEventListener("start", () => (controls.autoRotate = false));
    controls.update();

    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      material.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [object, colour, zUp, autoRotate]);

  return <div ref={mountRef} className={className} role="img" aria-label={label} />;
}
