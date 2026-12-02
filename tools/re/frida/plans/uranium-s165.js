// Uranium de S113 a la racine de l'arbre de l'uranium du bloc S165 (ligne Uranium:S52O76>S165O195 ; utilisateur,
// 29/11/2026 : « pose l'uranium sans demarrer la foreuse », puis devant le conflit entre le couloir valide et le terrain :
// « amene moi sur place sur un observateur et pose des hologram pour illustrer le probleme »).
// Depart : bout uranium du tronc de S113 (bout sud, (-159 389 ; 165 299 ; 205 m), sortie a l'est ; sol a 10 m dessous).
// Arrivee : racine de l'arbre (separateur intelligent, (-188 847 ; 195 343 ; 117 m), cap 68 : entree arriere au nord-nord-
// ouest, cote du tronc ; l'arbre occupe le sud de la racine de 110 a 152 m, le nord est libre au-dessus de 100 m).
// Passage RETENU (utilisateur, 29/11/2026 : « pourquoi tu n'utilise pas le couloir existant ? ») : l'uranium est une ligne
// du couloir de S165, a l'etage 25 (sommet de la pile) du tronc puis de l'entree (nuke-s165-couloir.js) ; phases s113
// (descente du bout de S113 a la tete au nord de c0) et racine (ascenseur du relais uranium dans la racine) ; hologramme
// « uranium-couloir » (holo-couloir).
// Passages ecartes, montres le 29/11 (phases holo et obstacles, hologrammes retires) : « uranium-dessous » (couloir du
// 27/11, uranium seul sous le tronc : la place y est prise par l'acide nitrique a 25 m, les arrivees de la plaine a
// 17-27 m, le relief a 25 m et les poteaux des 30 m) ; « uranium-dessus » et « uranium-diagonale » (ligne seule a 117 m).
// Phases : holo-couloir | s113 | racine [--dry] | holo | obstacles [--pose]. Etiquettes : module:nuke-s165,
// circuit:uranium-s165, ligne:Uranium:S52O76>S165O195.
'use strict';

const { call } = require('./client');
const { repere } = require('./repere');

const R = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, origine: { x: -86200, y: -254500 }, dz: 1700 });
const BOUT = { x: -159389, y: 165299, z: 20500 };
const COL = { x: BOUT.x + 800, y: BOUT.y }; // relais 8 m a l'est du bout, colonne d'ascenseurs
const Z_HAUT = 11700, Z_BAS = 2700;
const L = (x, y) => R.monde({ x, y }); // repere local du bloc -> monde
const APPROCHE = L(-86300, -262000); // 10 m au nord de la racine (local), entree par l'arriere
const TRACES = {
  'uranium-dessous': { z: Z_BAS, pts: [COL, L(-46200, -271400), L(-86350, -271400), L(-86350, -262600)], fin: L(-86350, -262600) },
  'uranium-dessus': { z: Z_HAUT, pts: [COL, L(-46200, -272000), L(-86300, -272000), APPROCHE], fin: null },
  'uranium-diagonale': { z: Z_HAUT, pts: [COL, APPROCHE], fin: null },
};
const FRAME = { x: BOUT.x, y: BOUT.y, z: 0, axis: 0 };
const UV = (p) => ({ u: (p.x - FRAME.x) / 100, v: (p.y - FRAME.y) / 100 });
const colonne = (p, z0, z1) => Object.assign(UV(p), { z: (z0 + z1) / 200, lu: 1.5, lv: 1.5, lz: Math.abs(z1 - z0) / 200, yaw: 0 });
function blocs(t) {
  const out = [colonne(COL, BOUT.z, t.z)];
  for (let k = 1; k < t.pts.length; k++) {
    const a = t.pts[k - 1], b = t.pts[k], dx = b.x - a.x, dy = b.y - a.y, m = UV({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    out.push({ u: m.u, v: m.v, z: t.z / 100, lu: Math.hypot(dx, dy) / 200, lv: 1, lz: 1, yaw: (Math.atan2(dy, dx) * 180) / Math.PI });
  }
  if (t.fin) out.push(colonne(t.fin, t.z, Z_HAUT)); // remontee jusqu'a la racine
  return out;
}

// obstacles du passage du dessous : pieces de la base a moins de 4 m (a plat) du trace, entre 23 et 31 m (ligne a 27 m,
// relais de +/- 1,3 m, 2 m de marge) ; courbes (convoyeurs, tuyaux) prises point par point ; un bloc de 2 m par obstacle
function obstacles() {
  const db = require('./usine-db.js').open({ readonly: true });
  const t = TRACES['uranium-dessous'], seg = [];
  for (let k = 1; k < t.pts.length; k++) seg.push([t.pts[k - 1], t.pts[k]]);
  const near = (p) => seg.some(([a, b]) => { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy, s = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)); return Math.hypot(p.x - a.x - s * dx, p.y - a.y - s * dy) < 400; });
  const xs = t.pts.map((p) => p.x), ys = t.pts.map((p) => p.y);
  const rows = db.prepare("select p.path, p.classe, p.x, p.y, p.z, p.cap, c.points from piece p left join courbe c on c.piece = p.path where p.retire_t is null and p.classe not like '%PowerLine%' and p.x between ? and ? and p.y between ? and ?")
    .all(Math.min(...xs) - 1000, Math.max(...xs) + 1000, Math.min(...ys) - 1000, Math.max(...ys) + 1000);
  const out = [], vu = new Set();
  for (const r of rows) {
    let P = [{ x: r.x, y: r.y, z: r.z }];
    if (r.points) { const a = (r.cap || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); P = JSON.parse(r.points).map((q) => ({ x: r.x + q[0] * c - q[1] * s, y: r.y + q[0] * s + q[1] * c, z: r.z + q[2] })); }
    for (const q of P) {
      if (q.z < 2300 || q.z > 3100 || !near(q)) continue;
      const k = Math.round(q.x / 400) + ',' + Math.round(q.y / 400);
      if (vu.has(k)) continue; vu.add(k);
      out.push(Object.assign(UV(q), { z: q.z / 100, lu: 1, lv: 1, lz: 1, yaw: 0, quoi: r.classe.replace(/^Build_|_C$/g, '') + ' ' + Math.round(q.z / 100) + ' m' }));
    }
  }
  return out;
}

const PHASES = {
  async obstacles() {
    const O = obstacles(), parQuoi = {};
    for (const o of O) { const k = o.quoi.replace(/ \d+ m$/, ''); parQuoi[k] = (parQuoi[k] || 0) + 1; }
    console.log(O.length, 'obstacles :', JSON.stringify(parQuoi));
    if (process.argv.includes('--pose')) {
      const r = await call('ghost', O.map(({ quoi, ...b }) => b), { name: 'uranium-obstacles', center: [0, 0], frame: FRAME });
      console.log('hologramme uranium-obstacles :', r.blocks, 'blocs');
    }
  },
  async holo() {
    for (const [nom, t] of Object.entries(TRACES)) {
      let L2 = Math.abs(BOUT.z - t.z) / 100 + (t.fin ? Math.abs(Z_HAUT - t.z) / 100 : 0);
      for (let k = 1; k < t.pts.length; k++) L2 += Math.hypot(t.pts[k].x - t.pts[k - 1].x, t.pts[k].y - t.pts[k - 1].y) / 100;
      const r = await call('ghost', blocs(t), { name: nom, center: [0, 0], frame: FRAME });
      console.log('hologramme', nom.padEnd(18), r.blocks, 'blocs,', Math.round(L2), 'm de ligne', r.collisions !== undefined ? '| collisions ' + JSON.stringify(r.collisions).slice(0, 300) : JSON.stringify(r).slice(0, 300));
    }
  },
};

// --- passage par le couloir existant (utilisateur, 29/11/2026 : « pourquoi tu n'utilise pas le couloir existant ? ») ------
// ligne d'uranium a l'etage 25 (+64 m, 81 m monde, sommet de la pile) du tronc de S165 de c0 a c11, puis de l'entree de c0 a
// c2 (nuke-s165-couloir.js : TRONC / ENTREE / RELAIS uranium) ; tete au nord de c0 ; depart : bout uranium du tronc de S113
// -> relais 8 m a l'est -> colonne jusqu'a 81 m -> au sud puis a l'est -> relais 8 m au nord de la tete -> son entree
// arriere ; arrivee : relais uranium (a l'est de la racine) -> relais a l'aplomb de l'entree arriere de la racine ->
// ascenseur de 36 m dans cette entree
const path = require('path');
const { etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');
const DRY = process.argv.includes('--dry');
const K = 'Uranium:S52O76>S165O195';
const Z_E25 = 8100, TETE = L(-46200, -273000);
const COUL = () => require('./nuke-s165-couloir-state.json').actors;
const RACINE = () => require('./nuke-s165-state.json').actors['uranium racine'];
const DESCENTE = [{ x: COL.x, y: COL.y, z: BOUT.z }, { x: COL.x, y: COL.y, z: Z_E25 }, { x: COL.x, y: Math.round(TETE.y - 800), z: Z_E25 }, { x: Math.round(TETE.x), y: Math.round(TETE.y - 800), z: Z_E25 }];
PHASES['holo-couloir'] = async () => {
  const seg = (a, b, z) => { const dx = b.x - a.x, dy = b.y - a.y, m = UV({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); return { u: m.u, v: m.v, z: z / 100, lu: Math.hypot(dx, dy) / 200, lv: 1, lz: 1, yaw: (Math.atan2(dy, dx) * 180) / Math.PI }; };
  const B = [colonne(COL, BOUT.z, Z_E25), seg(DESCENTE[1], DESCENTE[2], Z_E25), seg(DESCENTE[2], DESCENTE[3], Z_E25), seg(DESCENTE[3], TETE, Z_E25),
    seg(TETE, L(-46200, -272000), Z_E25), seg(L(-46200, -272000), L(-84300, -272000), Z_E25), seg(L(-84300, -272000), L(-86950, -270600), Z_E25),
    seg(L(-86950, -270600), L(-86950, -263400), Z_E25), seg(L(-86950, -263400), L(-86300, -261100), Z_E25),
    colonne(L(-86300, -261400), Z_E25, Z_HAUT)];
  const r = await call('ghost', B, { name: 'uranium-couloir', center: [0, 0], frame: FRAME });
  console.log('hologramme uranium-couloir :', r.blocks, 'blocs');
};
// arrivee, dans le repere du bloc (relais alignes sur la racine)
PHASES.racine = async () => {
  const P = poseur({ fichier: path.join(__dirname, 'uranium-s165-state.json'), dry: DRY, nom: 'uranium S165 (bloc)', appel: R.call });
  const T = require('./trajet-lib')({ P, call: R.call, REC });
  etiquettes('module:nuke-s165', 'circuit:uranium-s165', 'role:uranium-racine', 'ligne:' + K);
  await T.lien('uranium racine', COUL()['relais uranium'], 'N', RACINE(), 'N', true);
  if (DRY) await P.controle();
};
// depart, dans le repere du monde (bout du tronc de S113)
PHASES.s113 = async () => {
  const P = poseur({ fichier: path.join(__dirname, 'uranium-s165-s113-state.json'), dry: DRY, nom: 'uranium S113 -> S165', appel: call });
  const T = require('./trajet-lib')({ P, call, REC });
  etiquettes('module:nuke-s165', 'circuit:uranium-s165', 'role:uranium-s113', 'ligne:' + K);
  await T.trajet('uranium S165', require('./noeud-s113-state.json').actors['bout uranium'], 'E', DESCENTE, COUL()['tete uranium'], 'N');
  if (DRY) await P.controle();
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node uranium-s165.js <' + Object.keys(PHASES).join('|') + '>'); process.exit(2); }
PHASES[ph]().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
