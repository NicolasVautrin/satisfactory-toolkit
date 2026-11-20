// Lecture minimale d'un fichier GLB (glTF binaire) pour la base geographique (geo.js) : triangles de tous les maillages
// de la scene, transformes par la hierarchie des noeuds (matrice ou translation / rotation / echelle), en coordonnees
// glTF. Positions en flottants 32 bits ; indices 8, 16 ou 32 bits, ou triangles non indexes. Pas de dependance.
'use strict';
const fs = require('fs');

const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function lireGlb(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(file + ' : pas un GLB');
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4);
    const data = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8')); else if (type === 0x004e4942) bin = data;
    off += 8 + len;
  }
  const accessor = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = COMP[a.componentType], n = NCOMP[a.type];
    const base = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || n * T.BYTES_PER_ELEMENT;
    const out = new (T === Float32Array ? Float32Array : Uint32Array)(a.count * n);
    const dv = new DataView(bin.buffer, bin.byteOffset);
    const rd = { 5126: (p) => dv.getFloat32(p, true), 5125: (p) => dv.getUint32(p, true), 5123: (p) => dv.getUint16(p, true), 5121: (p) => dv.getUint8(p) }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = rd(base + k * stride + c * T.BYTES_PER_ELEMENT);
    return out;
  };
  const pos = [], idx = [];
  let nv = 0;
  const visit = (ni, parent) => {
    const node = json.nodes[ni], M = mul(parent, local(node));
    if (node.mesh !== undefined) {
      for (const pr of json.meshes[node.mesh].primitives) {
        if (pr.mode !== undefined && pr.mode !== 4) continue; // triangles seulement
        const P = accessor(pr.attributes.POSITION), n = P.length / 3;
        for (let k = 0; k < n; k++) { const x = P[3 * k], y = P[3 * k + 1], z = P[3 * k + 2]; pos.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]); }
        const I = pr.indices !== undefined ? accessor(pr.indices) : Uint32Array.from({ length: n }, (_, k) => k);
        for (let k = 0; k < I.length; k++) idx.push(I[k] + nv);
        nv += n;
      }
    }
    for (const c of node.children || []) visit(c, M);
  };
  const scene = json.scenes ? json.scenes[json.scene || 0] : { nodes: json.nodes.map((_, i) => i) };
  for (const ni of scene.nodes) visit(ni, IDENT);
  return { positions: Float32Array.from(pos), indices: Uint32Array.from(idx) };
}
const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function local(node) {
  if (node.matrix) return node.matrix;
  const [tx, ty, tz] = node.translation || [0, 0, 0], [qx, qy, qz, qw] = node.rotation || [0, 0, 0, 1], [sx, sy, sz] = node.scale || [1, 1, 1];
  const xx = qx * qx, yy = qy * qy, zz = qz * qz, xy = qx * qy, xz = qx * qz, yz = qy * qz, wx = qw * qx, wy = qw * qy, wz = qw * qz;
  return [(1 - 2 * (yy + zz)) * sx, 2 * (xy + wz) * sx, 2 * (xz - wy) * sx, 0, 2 * (xy - wz) * sy, (1 - 2 * (xx + zz)) * sy, 2 * (yz + wx) * sy, 0,
    2 * (xz + wy) * sz, 2 * (yz - wx) * sz, (1 - 2 * (xx + yy)) * sz, 0, tx, ty, tz, 1];
}
function mul(a, b) { // matrices colonne par colonne (glTF)
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}

module.exports = { lireGlb };
