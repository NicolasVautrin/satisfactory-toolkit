// Plan d'implantation du bloc nucleaire du site S165 O195 (plan s-site1-cop-rf : 2 modules de combustible + 2 de
// retraitement = 14,4 barres d'uranium, 720 dechets, 1 champ de 29 centrales), pose en hologrammes a la taille reelle des
// machines (clearanceData) pour validation avant le montage (utilisateur, 27/11/2026 : « go » sur l'organisation : fabriques
// communes, radioactif par module).
//  - Coeur radioactif : celui du module nucleaire 1 valide (module-nuke1.js : « le plan comme il est me va bien », « garde
//    ton layout »), ses coordonnees d'origine (repere « ancien », module 1, DY = 0) tournees pour que son nord (arrivees,
//    tronc des dechets) aille au bout nord-nord-ouest du bloc (couloir d'entree) et son est vers la cote : u = -dy, v = dx
//    depuis le centre du bloc d'origine. Bloc et piles remontes de 17 m (melangeurs a 0 m au lieu de -17) : le ras de l'eau
//    reste aux extracteurs (regle du 22/11/2026). Le champ des centrales garde ses hauteurs (centrales a 0 m, 4
//    extracteurs dessous) ; il sera pose en dernier, son emplacement est reserve.
//  - Fabriques communes (regle du 27/10/2026, « toutes les fabriques qui ne concernent pas de matiere radioactive sont
//    communes ») au nord du bloc, entre le tronc des dechets et le couloir d'entree : bande des fluides a 0 m (20
//    raffineries de cuivre pur, 5 d'acide sulfurique, 6 de beton, dos a dos, extracteurs dessous), piles communes sans
//    fluide au-dessus (quickwire 2 x 10, silice 2 x 7). Recettes du jeu (gameData) : Fused Quickwire 90 /min, Pure Copper
//    Ingot 37,5, Cheap Silica 52,5, Wet Concrete 80, Sulfuric Acid 50 ; besoins du bloc : quickwire 1 800, silice 720,
//    beton 432 (cellules de plutonium), acide sulfurique 216 (melangeurs a 90 %).
// Usage : node nuke-s165-plan.js [--pose]       ecrit nuke-s165-plan-state.json (non versionne) ; --pose : hologrammes « modules » et « centrales »
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');
const C = require('../../../../data/clearanceData.json');

// repere de l'hologramme du bloc place par l'utilisateur (fantome.js lire, 27/11/2026) : u au cap 248 (nord-nord-ouest)
const FRAME = { x: -186319.6251195969, y: 201332.79810252093, z: 0, axis: 248 };
// centre du bloc d'origine (module 1, repere ancien, uu) : milieu des cellules et des piles
const O = { x: -86200, y: -254500 };
const UV = (x, y) => ({ u: -(y - O.y) / 100, v: (x - O.x) / 100 });
const DZ_BLOC = 17; // m : remontee du bloc et des piles
// boite d'une machine (union des boites de clearanceData), en m, repere de la machine
const boite = (cls) => {
  const bs = C[cls].boxes;
  const r = { x0: Math.min(...bs.map((b) => b.min.x)), x1: Math.max(...bs.map((b) => b.max.x)), y0: Math.min(...bs.map((b) => b.min.y)), y1: Math.max(...bs.map((b) => b.max.y)), z0: Math.min(...bs.map((b) => b.min.z)), z1: Math.max(...bs.map((b) => b.max.z)) };
  for (const k of Object.keys(r)) r[k] /= 100;
  return r;
};
// bloc d'hologramme d'une machine : position (repere ancien, uu), cap ancien (deg), altitude du pied (m), hauteur en plus
// (pile : etages x espacement)
function machine(cls, x, y, z, yawAncien, haut = 0, nom) {
  const b = boite(cls), p = UV(x, y), yaw = yawAncien + 90; // cap dans le repere u (u = cap 248 ; ancien +x = v = u + 90)
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = (yaw * Math.PI) / 180;
  return { nom, u: p.u + cx * Math.cos(a) - cy * Math.sin(a), v: p.v + cx * Math.sin(a) + cy * Math.cos(a), z: z + (b.z0 + b.z1 + haut) / 2,
    lu: (b.x1 - b.x0) / 2, lv: (b.y1 - b.y0) / 2, lz: (b.z1 - b.z0 + haut) / 2, yaw };
}
const PLAN = { modules: [], centrales: [] };
// --- champ des centrales (module-nuke1.js : ROWS, XK, PAS ; centrales a 0 m)
const PAS = 4450, XK = (k) => -98000 - PAS * (7 - k);
const ROWS = { R1: { y: -246500, yaw: 180, ks: [0, 1, 2, 3, 4, 5, 6, 7] }, R2: { y: -252515, yaw: 0, ks: [0, 1, 2, 3, 4, 5, 6, 7] },
  R3: { y: -256915, yaw: 180, ks: [0, 1, 2, 3, 4, 5, 6, 7] }, R4: { y: -262930, yaw: 0, ks: [3, 4, 5, 6, 7] } };
for (const [r, R] of Object.entries(ROWS)) for (const k of R.ks) PLAN.centrales.push(machine('Build_GeneratorNuclear_C', XK(k), R.y, 0, R.yaw, 0, r + ' ' + k));
// --- cellules du bloc (ACC, ACC_Y ; accelerateur a 0 m et melangeurs a -17 m d'origine, + 17 m)
const ACC = { A: -91400, B: -84400 }, ACC_Y = [-247000, -250400, -253800, -257200];
for (const [c, x] of Object.entries(ACC)) for (const [i, y] of ACC_Y.entries()) {
  PLAN.modules.push(machine('Build_HadronCollider_C', x, y, 0 + DZ_BLOC, 0, 0, c + i + ' accelerateur'));
  for (const s of [-1, 1]) PLAN.modules.push(machine('Build_Blender_C', x + 1000 * s, y, -17 + DZ_BLOC, 0, 0, c + i + ' melangeur ' + (s < 0 ? 'O' : 'E')));
}
// --- piles radioactives (CFG_U, CFG_PU : plateforme (0, YCEL), pied a +64 m d'origine, + 17 m) ; une boite par pile
const TOP = 64 + DZ_BLOC, YCEL = -255000, YPU = -245000;
const pile = (nom, cls, cx, cy, piles, etages, pas, esp, yaw) => {
  for (let k = 0; k < piles; k++) PLAN.modules.push(machine(cls, cx + (k - (piles - 1) / 2) * pas * 100, cy, TOP, yaw, (etages - 1) * esp, nom + ' pile ' + k + ' (' + etages + ' etages)'));
};
for (const [g, x] of Object.entries({ U1: -90000, U2: -83000 })) {
  pile(g + 'c cellules d\'uranium', 'Build_ManufacturerMk1_C', x, YCEL, 2, 6, 24, 14, 180); // dos au nord (-y)
  pile(g + 'b barres d\'uranium', 'Build_ManufacturerMk1_C', x + 200, YCEL + 3700, 2, 6, 24, 14, 180);
}
pile('PuC cellules de plutonium', 'Build_AssemblerMk1_C', -88200, YPU, 3, 8, 16, 10, 0); // dos au sud (+y)
pile('PuB barres de plutonium', 'Build_ManufacturerMk1_C', -81000, YPU, 2, 8, 24, 14, 0);
// --- fabriques communes au nord du bloc (repere ancien : y < -265 000, tronc des dechets YK)
const Y_RA = -267700, Y_RB = -270100, X0 = -95000, PASR = 1100; // deux rangees de raffineries dos a dos, pas de 11 m
const RAF = [...Array(20).fill('cuivre pur'), ...Array(5).fill('acide sulfurique'), ...Array(6).fill('beton')];
RAF.forEach((n, i) => { const row = i < 16 ? 0 : 1, k = row ? i - 16 : i; PLAN.modules.push(machine('Build_OilRefinery_C', X0 + k * PASR, row ? Y_RB : Y_RA, 0, row ? 0 : 180, 0, 'raffinerie ' + (i + 1) + ' ' + n)); });
// piles sans fluide au-dessus des raffineries (pied a +40 m) : quickwire 2 x 10 a l'ouest, silice 2 x 7 a l'est
const Y_P = (Y_RA + Y_RB) / 2;
for (const k of [0, 1]) PLAN.modules.push(machine('Build_AssemblerMk1_C', X0 + 2000 + k * 1600, Y_P, 40, 90, 9 * 10, 'quickwire pile ' + k + ' (10 etages)'));
// silice a l'est du couloir d'entree (v -7,5 m, 30 a 54 m) : a X0 + 9 000, la premiere pile le frolait (0,3 m)
for (const k of [0, 1]) PLAN.modules.push(machine('Build_AssemblerMk1_C', X0 + 11000 + k * 1600, Y_P, 40, 90, 6 * 10, 'silice pile ' + k + ' (7 etages)'));
// mat au centre du bloc
PLAN.modules.push({ nom: 'mat', u: 0, v: 0, z: 100, lu: 1.5, lv: 1.5, lz: 100, yaw: 0 });

const emprise = (L) => { const e = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, z1: -Infinity }; for (const p of L) { const r = Math.hypot(p.lu, p.lv); e.u0 = Math.min(e.u0, p.u - r); e.u1 = Math.max(e.u1, p.u + r); e.v0 = Math.min(e.v0, p.v - r); e.v1 = Math.max(e.v1, p.v + r); e.z1 = Math.max(e.z1, p.z + p.lz); } return e; };
// bloc et champ repris tels quels par le second nucleaire S222 O139 (s222-plan.js, 29/11/2026 : meme montage)
module.exports = { FRAME, PLAN };
if (require.main === module) (async () => {
  fs.writeFileSync(path.join(__dirname, 'nuke-s165-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, origine: O, dzBloc: DZ_BLOC, plan: PLAN }, null, 1));
  for (const [n, L] of Object.entries(PLAN)) { const e = emprise(L); console.log(n.padEnd(10), L.length, 'blocs | u', Math.round(e.u0), '..', Math.round(e.u1), 'm, v', Math.round(e.v0), '..', Math.round(e.v1), 'm, sommet', Math.round(e.z1), 'm'); }
  if (process.argv.includes('--pose')) {
    for (const [n, L] of Object.entries(PLAN)) {
      const r = await call('ghost', L.map(({ nom, ...p }) => p), { name: n, center: [0, 0], frame: FRAME });
      console.log('hologramme', n, ':', r.blocks, 'blocs, fige');
    }
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
