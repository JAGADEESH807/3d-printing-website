import * as THREE from "three";

export interface ModelInfo {
  /** Volume in cubic centimetres (assumes the file is in millimetres). */
  volumeCm3: number;
  /** Size of the bounding box in millimetres. */
  sizeMm: { x: number; y: number; z: number };
  triangles: number;
}

export const ACCEPTED_EXTENSIONS = [".stl", ".obj", ".3mf"] as const;
export const MAX_FILE_MB = 50;

export function fileExtension(name: string) {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i).toLowerCase();
}

/** Loads an STL, OBJ or 3MF file into a single merged object. */
export async function loadModel(file: File): Promise<THREE.Object3D> {
  return parseModel(await file.arrayBuffer(), fileExtension(file.name));
}

/** Downloads and parses a model from a URL (STL, OBJ, 3MF or GLB). */
export async function loadModelFromUrl(url: string): Promise<THREE.Object3D> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Couldn't load the 3D model.");
  return parseModel(await res.arrayBuffer(), fileExtension(new URL(url, window.location.href).pathname));
}

export async function parseModel(buffer: ArrayBuffer, ext: string): Promise<THREE.Object3D> {
  if (ext === ".stl") {
    const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js");
    const geometry = new STLLoader().parse(buffer);
    return new THREE.Mesh(geometry);
  }
  if (ext === ".obj") {
    const { OBJLoader } = await import("three/examples/jsm/loaders/OBJLoader.js");
    return new OBJLoader().parse(new TextDecoder().decode(buffer));
  }
  if (ext === ".3mf") {
    const { ThreeMFLoader } = await import("three/examples/jsm/loaders/3MFLoader.js");
    return new ThreeMFLoader().parse(buffer);
  }
  if (ext === ".glb") {
    const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
    const gltf = await new GLTFLoader().parseAsync(buffer, "");
    return gltf.scene;
  }
  throw new Error("Please upload an STL, OBJ or 3MF file.");
}

/** Signed-tetrahedron volume of every mesh in the object, in mm³. */
function meshVolume(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4) {
  const pos = geometry.getAttribute("position");
  if (!pos) return 0;
  const index = geometry.getIndex();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let volume = 0;
  const count = index ? index.count : pos.count;
  for (let i = 0; i < count; i += 3) {
    const ia = index ? index.getX(i) : i;
    const ib = index ? index.getX(i + 1) : i + 1;
    const ic = index ? index.getX(i + 2) : i + 2;
    a.fromBufferAttribute(pos, ia).applyMatrix4(matrix);
    b.fromBufferAttribute(pos, ib).applyMatrix4(matrix);
    c.fromBufferAttribute(pos, ic).applyMatrix4(matrix);
    volume += a.dot(b.clone().cross(c)) / 6;
  }
  return volume;
}

export function analyseModel(object: THREE.Object3D): ModelInfo {
  object.updateMatrixWorld(true);
  let volumeMm3 = 0;
  let triangles = 0;
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry as THREE.BufferGeometry;
    volumeMm3 += meshVolume(geometry, mesh.matrixWorld);
    const index = geometry.getIndex();
    triangles += (index ? index.count : geometry.getAttribute("position").count) / 3;
  });
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  return {
    volumeCm3: Math.abs(volumeMm3) / 1000,
    sizeMm: { x: size.x, y: size.y, z: size.z },
    triangles: Math.round(triangles),
  };
}

/** True if the part fits the build volume in any of its 3 axis orientations. */
export function fitsBuildVolume(
  size: { x: number; y: number; z: number },
  build: { x: number; y: number; z: number },
) {
  const part = [size.x, size.y, size.z].sort((p, q) => p - q);
  const bed = [build.x, build.y, build.z].sort((p, q) => p - q);
  return part.every((v, i) => v <= bed[i]);
}
