import { strToU8, zipSync } from "fflate";
import type { Body, MeshData } from "./engine";

/** Binary STL, millimetres. */
export function toStl(mesh: MeshData, name = "keychain"): Uint8Array {
  const tris = mesh.indices.length / 3;
  const buf = new ArrayBuffer(84 + tris * 50);
  const view = new DataView(buf);
  const header = `AddiCraft ${name}`.slice(0, 79);
  for (let i = 0; i < header.length; i++) view.setUint8(i, header.charCodeAt(i) & 0x7f);
  view.setUint32(80, tris, true);
  const p = mesh.positions;
  let o = 84;
  for (let t = 0; t < tris; t++) {
    const a = mesh.indices[t * 3] * 3;
    const b = mesh.indices[t * 3 + 1] * 3;
    const c = mesh.indices[t * 3 + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    for (const v of [nx, ny, nz, p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]]) {
      view.setFloat32(o, v, true);
      o += 4;
    }
    view.setUint16(o, 0, true);
    o += 2;
  }
  return new Uint8Array(buf);
}

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n: number) => (Math.round(n * 10000) / 10000).toString();

function meshXml(m: MeshData) {
  const v: string[] = [];
  for (let i = 0; i < m.positions.length; i += 3) v.push(`<vertex x="${num(m.positions[i])}" y="${num(m.positions[i + 1])}" z="${num(m.positions[i + 2])}"/>`);
  const t: string[] = [];
  for (let i = 0; i < m.indices.length; i += 3) t.push(`<triangle v1="${m.indices[i]}" v2="${m.indices[i + 1]}" v3="${m.indices[i + 2]}"/>`);
  return `<mesh><vertices>${v.join("")}</vertices><triangles>${t.join("")}</triangles></mesh>`;
}

/**
 * 3MF (core spec + base materials). Each coloured body is its own mesh object,
 * grouped under one parent object so slicers load it as one part with
 * sub-parts, each tagged with its display colour. Units are millimetres and
 * the model sits on the bed (Z = 0), centred on the plate.
 */
export function to3mf(
  bodies: Body[],
  colourHex: (id: string) => { name: string; hex: string },
  meta: { title: string; designId?: string; colourChangeAt?: number | null; bed?: { x: number; y: number } },
): Uint8Array {
  const bed = meta.bed ?? { x: 256, y: 256 };
  const materials = bodies.map((b) => colourHex(b.colour));
  const baseMaterials = materials
    .map((m) => `<base name="${esc(m.name)}" displaycolor="${m.hex.toUpperCase()}FF"/>`)
    .join("");
  const objects = bodies
    .map((b, i) => `<object id="${i + 2}" name="${esc(b.name)}" type="model" pid="1" pindex="${i}">${meshXml(b.mesh)}</object>`)
    .join("");
  const parentId = bodies.length + 2;
  const components = bodies.map((_, i) => `<component objectid="${i + 2}"/>`).join("");
  const notes = [
    meta.designId ? `<metadata name="addicraft:design">${esc(meta.designId)}</metadata>` : "",
    meta.colourChangeAt != null ? `<metadata name="addicraft:colour-change-mm">${meta.colourChangeAt}</metadata>` : "",
  ].join("");
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:addicraft="https://addicraft.in/3mf/2026">
<metadata name="Title">${esc(meta.title)}</metadata><metadata name="Application">AddiCraft keychain designer</metadata>${notes}
<resources><basematerials id="1">${baseMaterials}</basematerials>${objects}<object id="${parentId}" name="${esc(meta.title)}" type="model"><components>${components}</components></object></resources>
<build><item objectid="${parentId}" transform="1 0 0 0 1 0 0 0 1 ${num(bed.x / 2)} ${num(bed.y / 2)} 0"/></build>
</model>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`;
  return zipSync(
    { "[Content_Types].xml": strToU8(contentTypes), "_rels/.rels": strToU8(rels), "3D/3dmodel.model": strToU8(model) },
    { level: 6 },
  );
}

/** SHA-256 hex of a file, for the stored checksum. */
export async function sha256(data: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", data as BufferSource);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
