import type { Mesh } from './mesh.ts';

/**
 * Read the triangles out of a binary glTF, for building colliders. Handles what the Kenney kits
 * use: one buffer, float positions, 16 or 32-bit indices, and a translation on the node.
 * Rendering uses three's GLTFLoader; this exists so the core never imports three.
 */
export function readGlbMesh(bytes: Uint8Array): Mesh {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Not a GLB file');
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength))) as GltfJson;
  const binStart = 20 + jsonLength + 8;

  const positions: number[] = [];
  const indices: number[] = [];
  for (const node of json.nodes ?? []) {
    if (node.mesh === undefined) continue;
    const t = node.translation ?? [0, 0, 0];
    for (const prim of json.meshes[node.mesh].primitives) {
      if (prim.mode !== undefined && prim.mode !== 4) continue;
      const base = positions.length / 3;
      const pa = json.accessors[prim.attributes.POSITION];
      const pv = json.bufferViews[pa.bufferView];
      const stride = pv.byteStride ?? 12;
      const pOff = binStart + (pv.byteOffset ?? 0) + (pa.byteOffset ?? 0);
      for (let i = 0; i < pa.count; i++) {
        const o = pOff + i * stride;
        positions.push(view.getFloat32(o, true) + t[0], view.getFloat32(o + 4, true) + t[1], view.getFloat32(o + 8, true) + t[2]);
      }
      if (prim.indices === undefined) {
        for (let i = 0; i < pa.count; i++) indices.push(base + i);
        continue;
      }
      const ia = json.accessors[prim.indices];
      const iv = json.bufferViews[ia.bufferView];
      const iOff = binStart + (iv.byteOffset ?? 0) + (ia.byteOffset ?? 0);
      for (let i = 0; i < ia.count; i++) {
        const idx =
          ia.componentType === 5125
            ? view.getUint32(iOff + i * 4, true)
            : ia.componentType === 5123
              ? view.getUint16(iOff + i * 2, true)
              : view.getUint8(iOff + i);
        indices.push(base + idx);
      }
    }
  }
  return { positions, indices };
}

interface GltfJson {
  nodes?: { mesh?: number; translation?: [number, number, number]; name?: string }[];
  meshes: { primitives: { attributes: { POSITION: number }; indices?: number; mode?: number }[] }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number }[];
  bufferViews: { byteOffset?: number; byteStride?: number }[];
}
