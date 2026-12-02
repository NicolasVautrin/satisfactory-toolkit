// Couloir N80 O178 -> N27 O167 -> N0 O151 -> S21 O144 -> S56 O148 -> S82 O153 -> S113 O160 du plan s-site1-cop-rf
// (utilisateur, 29/11/2026 : « Quartz de N144 pour S165 »). Lignes du plan par troncon (chemins, 29/11) :
//  - N80 -> N27 -> N0 : stators 597,7 (N108 -> S8 O1), SAM 543,8 (N142 -> S25 E16), quartz brut 616,8 (N144 -> S165 et S222) ;
//  - N0 -> S21 : quartz brut ; SAM 300 (S21 = gisement g416 -> N0 -> S25 E16) vers le nord ;
//  - S21 -> S56 -> S82 : quartz brut ;
//  - S82 -> S113 : uranium 600 (S52 O76 -> S165), quartz brut ; cuivre 552 (S109 / S113 -> S62 O101) vers le nord ;
//  - azote 372 m3/min (S118 / S119 -> N151 O243) de S82 a N80, vers le nord : rampe de tuyaux a 4 m de la pile (plus tard).
// Les stators et la SAM quittent le couloir a N0 vers l'est (S8 O1, S25 E16) ; l'uranium y entre a S82 par l'ouest, le
// cuivre en sort a S82 vers l'ouest. Aucun site sur le trajet : N27, N0, S21, S56, S82 sont des noeuds (gisements).
// Relief (base geo, 29/11) : basses terres de -21 a 34 m de N80 au pied de la falaise de N0 (rochers de 61-88 m au pied),
// falaise de 28 a 253 m, plateau de 195 a 282 m (aiguilles) de N0 a S21 puis jusqu'au-dessus de S56, vallee de S56
// (31 m), plateau de S82 (203-216 m) jusqu'a S113. D'ou deux piles a plat reliees par des colonnes d'ascenseurs :
//  - A (basse) : pied 90 m, de l'est de g304 (dans l'intervalle des 3e et 4e rangees de N108, a l'est du bout des bandes)
//    par N27 jusqu'au pied de la falaise de N0 ; etages e1 quartz brut, e3 SAM, e5 stators ;
//  - montee au pied de la falaise (colonnes d'ascenseurs bras contre bras, 93 -> 293 m) ;
//  - B (haute) : pied 290 m, du pied de la falaise par N0, S21, au-dessus de la vallee de S56, S82 jusqu'au nord de S113 ;
//    etages e1 quartz brut (tout du long), e3 stators et e5 SAM (jusqu'a N0), e7 SAM 300 (S21 -> N0), e3 uranium et e5
//    cuivre (S82 -> S113, a contre-sens pour le cuivre) ;
//  - descente au nord de S113 (293 -> 209 m) vers la tete du quartz du tronc de S113 (noeud-s113.js), par le nord.
// Quartz brut de N144 : gisement g124 (BP_ResourceNode588_UAID_40B076DF2F79CEDF01_1910960903, -20 m) dans la cavite de
// g122 sous le plateau de N108 (fond -15..-22 m, voute 30-56 m) : foreuse sortie a l'ouest, ligne a 21 m dans la cavite
// vers l'ouest (au-dessus de la ligne de g122, 13 m), au nord le long de x -1950 jusqu'a l'ouverture (y -1590), colonne
// jusqu'a 99 m a l'ouest des relais de g122, tete du quartz vers N80 de l'epine (n108-epine.js) par l'arriere (ouest).
// Phases : plan [--pose] (plans de pile, hologrammes « couloir-n80-s113 » et « quartz-g124 ») | bout-se | relais | quartz |
// g124 | courant (poses le 29/11/2026, le quartz arrive a S165) ;
// piles : node pile-convoyeurs.js layouts/pile-n80-s113-a.json|-b.json axe|colonnes|convoyeurs|verifie.
// Etat : couloir-n80-s113-state.json (non versionne). Etiquettes : module:couloir-n80-s113, circuit:couloir-n80-s113.
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'couloir-n80-s113-state.json'), dry: DRY, nom: 'couloir N80 -> S113', appel: call });
const TAG = 'module:couloir-n80-s113', CIRC = 'circuit:couloir-n80-s113';
const CAP = { E: 0, S: 90, O: 180, N: -90 };
const DIR = { E: { x: 1, y: 0 }, S: { x: 0, y: 1 }, O: { x: -1, y: 0 }, N: { x: 0, y: -1 } };

// --- geometrie (uu) --------------------------------------------------------------------------------------------------------
const PAS = 5000; // portee maximale entre colonnes
const A = { nom: 'n80-s113-a', base: 9000, pts: [[-177009, -79747], [-171509, -79747], [-166731, -26566], [-163500, -8000]] };
const B = { nom: 'n80-s113-b', base: 29000, pts: [[-163500, -5000], [-150575, -23], [-145000, 20700], [-145000, 48000], [-148430, 56310], [-153387, 82252], [-159389, 88000]] };
const zE = (pile, e) => pile.base + 300 + 200 * (e - 1);
// colonnes : sommets de la polyligne et portees egales <= PAS sur chaque troncon ; index du sommet k dans les colonnes
function colonnes(pile) {
  const C = [{ x: pile.pts[0][0], y: pile.pts[0][1] }], som = [0];
  for (let k = 1; k < pile.pts.length; k++) {
    const [ax, ay] = pile.pts[k - 1], [bx, by] = pile.pts[k], n = Math.ceil(Math.hypot(bx - ax, by - ay) / PAS);
    for (let i = 1; i <= n; i++) C.push({ x: Math.round(ax + ((bx - ax) * i) / n), y: Math.round(ay + ((by - ay) * i) / n) });
    som.push(C.length - 1);
  }
  return { C, som };
}
const GA = colonnes(A), GB = colonnes(B);
const unit = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); return { x: dx / l, y: dy / l }; };
// sens de marche a une colonne (moyenne des troncons voisins)
function sensA(C, j) {
  const a = C[Math.max(0, j - 1)], b = C[Math.min(C.length - 1, j + 1)];
  return unit(a, b);
}
// relais lateral : a 10 m de l'axe du cote donne ('E'/'O'/'N'/'S' : normale dont la composante va de ce cote), decale de
// `le` m le long du sens de marche ; cap cardinal
function lateral(G, j, cote, le) {
  const d = sensA(G.C, j), n1 = { x: d.y, y: -d.x }, n2 = { x: -d.y, y: d.x }, w = DIR[cote];
  const n = n1.x * w.x + n1.y * w.y > n2.x * w.x + n2.y * w.y ? n1 : n2;
  return { x: Math.round(G.C[j].x + 1000 * n.x + 100 * le * d.x), y: Math.round(G.C[j].y + 1000 * n.y + 100 * le * d.y) };
}
const OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const iA = { fin: GA.C.length - 1 }, iB = { n0: GB.som[1], s21: GB.som[2], s82: GB.som[5], fin: GB.C.length - 1 };
// lignes : id, etage, entree, sortie, relais de depart [cote, decalage, cap] ('SE' : bout quartz-n80 de la branche sud-est
// de N108, refait sortie a l'est), relais d'arrivee [cote, decalage, cap]
const LIGNES_A = [
  ['rq', 1, 0, iA.fin, 'SE', ['E', 5, 'E']],
  ['sam', 3, 0, iA.fin, ['S', -5, 'N'], ['E', 10, 'E']],
  ['sta', 5, 0, iA.fin, ['S', -10, 'N'], ['E', 15, 'E']],
];
const LIGNES_B = [
  ['rq', 1, 0, iB.fin, ['N', -5, 'S'], ['E', 5, 'S']],
  ['sta', 3, 0, iB.n0, ['N', -10, 'S'], ['E', 5, 'E']],
  ['sam', 5, 0, iB.n0, ['N', -15, 'S'], ['E', 10, 'E']],
  ['sam300', 7, iB.s21, iB.n0, ['E', 5, 'O'], ['E', -5, 'E']],
  // tete uranium et bout cuivre de S82 : refaits a l'est de c22 le 29/11 (couloir-s52-s82.js b-raccords : S64 est a l'est)
  ['uranium', 3, iB.s82, iB.fin, ['E', -5, 'O'], ['O', 5, 'O']],
  ['cuivre', 5, iB.fin, iB.s82, ['O', 10, 'E'], ['E', -10, 'E']],
];

// --- hologrammes -------------------------------------------------------------------------------------------------------------
// repere : N0 (point du plan), axe 0 (u vers l'est, v vers le sud, m)
const FRAME = { x: -150575, y: -23, z: 0, axis: 0 };
const UV = (p) => ({ u: (p.x - FRAME.x) / 100, v: (p.y - FRAME.y) / 100 });
function boites(pts, z0, z1, larg, decal) {
  const out = [];
  for (let k = 1; k < pts.length; k++) {
    const a = { x: pts[k - 1][0], y: pts[k - 1][1] }, b = { x: pts[k][0], y: pts[k][1] }, d = unit(a, b), L = Math.hypot(b.x - a.x, b.y - a.y) / 100;
    const o = decal || 0, m = UV({ x: (a.x + b.x) / 2 - o * 100 * d.y, y: (a.y + b.y) / 2 + o * 100 * d.x });
    out.push({ u: m.u, v: m.v, z: (z0 + z1) / 2, lu: L / 2, lv: larg / 2, lz: (z1 - z0) / 2, yaw: (Math.atan2(d.y, d.x) * 180) / Math.PI });
  }
  return out;
}
const colonneBoite = (p, z0, z1) => Object.assign(UV(p), { z: (z0 + z1) / 2, lu: 1.5, lv: 1.5, lz: (z1 - z0) / 2, yaw: 0 });
// montee : bout rq de A -> relais 8 m a l'est -> colonne jusqu'a l'etage 1 de B -> relais au droit de la tete rq de B
const MONTEE = () => { const b = lateral(GA, iA.fin, 'E', 5); return { x: b.x + 800, y: b.y }; };
// descente : bout rq de B (sortie au sud) -> relais 8 m au sud -> colonne jusqu'a 209 m -> relais sur l'axe du tronc de S113
// (x -159 389), 25 m au nord de la tete du quartz (y 92 299, 209 m), entree par le nord
const S113_X = -159389, S113_ZQ = 20900;
const DESCENTE = () => { const b = lateral(GB, iB.fin, 'E', 5); return { x: b.x, y: b.y + 800 }; };
// ligne de g124 (uu) : sortie de la foreuse a l'ouest, colonne jusqu'a 21 m, a l'ouest dans la cavite, au nord le long de
// x -195 000 jusqu'a l'ouverture, a l'ouest jusqu'a x -197 500, colonne jusqu'a 99 m, au nord jusqu'au droit de la tete du
// quartz vers N80 (y -161 447), entree par l'ouest
const G124 = { x: -171986, y: -144146, z: -2030 };
const Z_CAV = 2100, X_N = -195000, Y_OUV = -159000, X_COL = -197500;
const TRACE_G124 = (o) => [{ x: o.x - 800, y: o.y, z: o.z }, { x: o.x - 800, y: o.y, z: Z_CAV }, { x: X_N, y: o.y, z: Z_CAV }, { x: X_N, y: Y_OUV, z: Z_CAV },
  { x: X_COL, y: Y_OUV, z: Z_CAV }, { x: X_COL, y: Y_OUV, z: 9900 }, { x: X_COL, y: -161447, z: 9900 }];

function plans(refs) {
  const ref = (k) => refs[k] || 'couloir:n80-s113.' + k; // pas encore pose : l'axe le saute
  const ligne = (G, pile, [id, e, ent, sor], dep, arr) => ({ id, etage: e, entree: ent, sortie: sor, de: ref(pile + ' tete ' + id) + '.Output1', a: ref(pile + ' bout ' + id) + '.' + (arr || 'Input1') });
  const pa = { nom: A.nom, colonnes: GA.C.map((c) => ({ x: c.x, y: c.y, base: A.base })), lignes: LIGNES_A.map((l) => ligne(GA, 'A', l)) };
  pa.lignes[0].de = ref('SE bout rq') + '.Output1';
  const pb = { nom: B.nom, colonnes: GB.C.map((c) => ({ x: c.x, y: c.y, base: B.base })), lignes: LIGNES_B.map((l) => ligne(GB, 'B', l)) };
  return { pa, pb };
}

const PHASES = {
  async plan() {
    const { pa, pb } = plans(P.st.actors ? Object.fromEntries(Object.entries(P.st.actors).map(([k, v]) => [k, short(String(v))])) : {});
    for (const [G, pile, Ls] of [[GA, A, LIGNES_A], [GB, B, LIGNES_B]]) {
      let L = 0; for (let k = 1; k < pile.pts.length; k++) L += Math.hypot(pile.pts[k][0] - pile.pts[k - 1][0], pile.pts[k][1] - pile.pts[k - 1][1]) / 100;
      console.log('pile', pile.nom, Math.round(L), 'm,', G.C.length, 'colonnes, pied', pile.base / 100, 'm, sommets aux colonnes', G.som.join(' '), '|', Ls.map((l) => l[0] + ' e' + l[1] + ' c' + l[2] + '->c' + l[3]).join(', '));
    }
    console.log('montee', JSON.stringify(MONTEE()), '| descente', JSON.stringify(DESCENTE()));
    if (!DRY) {
      fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-' + A.nom + '.json'), JSON.stringify(pa, null, 1) + '\n');
      fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-' + B.nom + '.json'), JSON.stringify(pb, null, 1) + '\n');
      console.log('plans de pile : layouts/pile-' + A.nom + '.json, layouts/pile-' + B.nom + '.json');
    }
    // hologrammes : piles (etages occupes), colonnes de montee et de descente, rampe d'azote a 4 m, ligne de g124
    const zA = [zE(A, 1) / 100 - 1, zE(A, 5) / 100 + 1], zB = [zE(B, 1) / 100 - 1, zE(B, 7) / 100 + 1];
    const blocs = [...boites(A.pts, zA[0], zA[1], 2), ...boites(B.pts, zB[0], zB[1], 2),
      ...boites(A.pts, zA[0], zA[0] + 2, 1.2, 4), ...boites(B.pts.slice(0, 6), zB[0], zB[0] + 2, 1.2, 4),
      colonneBoite(MONTEE(), zA[0], zB[1]), colonneBoite(DESCENTE(), S113_ZQ / 100 - 1, zB[1])];
    const g = TRACE_G124({ x: G124.x - 800, y: G124.y, z: G124.z + 130 }), gb = [];
    for (let k = 1; k < g.length; k++) {
      const a = g[k - 1], b = g[k];
      if (a.x === b.x && a.y === b.y) gb.push(colonneBoite(a, Math.min(a.z, b.z) / 100, Math.max(a.z, b.z) / 100));
      else gb.push(...boites([[a.x, a.y], [b.x, b.y]], a.z / 100 - 1, a.z / 100 + 1, 2));
    }
    gb.push(...boites([[X_COL, -161447], [-194909, -161447]], 98, 100, 2));
    fs.writeFileSync(path.join(__dirname, 'couloir-n80-s113-holo-state.json'),JSON.stringify({ date: new Date().toISOString(), frame: FRAME, blocs, g124: gb }, null, 1));
    if (process.argv.includes('--pose')) {
      const r = await call('ghost', blocs, { name: 'couloir-n80-s113', center: [0, 0], frame: FRAME });
      console.log('hologramme couloir-n80-s113 :', r.blocks, 'blocs, fige');
      const r2 = await call('ghost', gb, { name: 'quartz-g124', center: [0, 0], frame: FRAME });
      console.log('hologramme quartz-g124 :', r2.blocks, 'blocs, fige');
    }
  },
  // bout quartz-n80 de la branche sud-est de N108 refait : sa sortie au nord tombait sur la colonne d'ascenseurs de g304 ;
  // le nouveau est sur l'axe de la pile sud-est (y -79 747, 10 m a l'est de sa derniere colonne), sortie a l'est vers la
  // pile A. Demonte le dernier troncon de la ligne et l'ancien bout (mes pieces), pose le nouveau et met a jour les etats
  // de n108-branches.js et de la pile sud-est ; le troncon se repose par pile-convoyeurs.js (--ligne quartz-n80).
  async 'bout-se'() {
    const BR = path.join(__dirname, 'n108-branches-state.json'), PS = path.join(__dirname, 'pile-n108-sudest-state.json'), PJ = path.join(__dirname, 'layouts', 'pile-n108-sudest.json');
    const br = JSON.parse(fs.readFileSync(BR, 'utf8')), ps = JSON.parse(fs.readFileSync(PS, 'utf8')), pj = JSON.parse(fs.readFileSync(PJ, 'utf8'));
    const old = br.actors['bout quartz-n80'], segs = ps.lignes['quartz-n80'], lj = pj.lignes.find((l) => l.id === 'quartz-n80');
    if (P.st.actors['SE bout rq'] && old === P.st.actors['SE bout rq']) { console.log('bout sud-est deja refait :', short(old)); return; }
    const pose = await call('pose', old);
    console.log('ancien bout', short(old), JSON.stringify(pose.location), 'cap', Math.round(pose.rotation.yaw));
    const last = segs[segs.length - 1], cs = await call('connections', last);
    const fin = cs.find((c) => c.name === 'ConveyorAny1');
    const versAncien = fin && fin.connected && String(fin.to || '').includes(short(old));
    console.log('dernier troncon', short(last), 'ConveyorAny1 ->', fin && fin.to);
    if (DRY) return;
    if (versAncien) {
      const r = await call('dismantle', last, true);
      console.log('troncon demonte', short(last), JSON.stringify(r).slice(0, 100));
      segs.pop(); fs.writeFileSync(PS, JSON.stringify(ps, null, 1));
    }
    const r = await call('dismantle', old, true);
    console.log('ancien bout demonte', JSON.stringify(r).slice(0, 100));
    etiquettes('module:n108', 'circuit:n108-branches', 'role:sud-est');
    const nb = await P.build('SE bout rq', REC.merger, { x: -180509, y: -79747, z: 9900 }, CAP.E);
    br.actors['bout quartz-n80'] = nb; fs.writeFileSync(BR, JSON.stringify(br, null, 1) + '\n');
    lj.a = short(String(nb)) + '.Input1'; fs.writeFileSync(PJ, JSON.stringify(pj, null, 1) + '\n');
    console.log('nouveau bout', short(nb), '; a reposer : node pile-convoyeurs.js layouts/pile-n108-sudest.json convoyeurs --ligne quartz-n80');
  },
  // relais des deux piles (tetes et bouts lateraux) et plans de pile avec les vrais raccords
  async relais() {
    etiquettes(TAG, CIRC, 'role:couloir');
    if (!P.st.actors['SE bout rq'] && !DRY) throw new Error('bout sud-est pas encore refait (phase bout-se)');
    for (const [G, pile, nom, Ls] of [[GA, A, 'A', LIGNES_A], [GB, B, 'B', LIGNES_B]]) {
      for (const [id, e, ent, sor, dep, arr] of Ls) {
        const z = zE(pile, e);
        if (Array.isArray(dep)) { const p = lateral(G, ent, dep[0], dep[1]); await P.build(nom + ' tete ' + id, REC.merger, { x: p.x, y: p.y, z }, CAP[dep[2]]); }
        const p = lateral(G, sor, arr[0], arr[1]);
        await P.build(nom + ' bout ' + id, REC.merger, { x: p.x, y: p.y, z }, CAP[arr[2]]);
      }
    }
    const refs = Object.fromEntries(Object.entries(P.st.actors).map(([k, v]) => [k, short(String(v))]));
    const { pa, pb } = plans(refs);
    if (DRY) { console.log(JSON.stringify([...pa.lignes, ...pb.lignes], null, 1)); return; }
    fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-' + A.nom + '.json'), JSON.stringify(pa, null, 1) + '\n');
    fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-' + B.nom + '.json'), JSON.stringify(pb, null, 1) + '\n');
    console.log('plans de pile : layouts/pile-' + A.nom + '.json, layouts/pile-' + B.nom + '.json (raccords reels)');
  },
  // quartz : montee (bout rq de A -> relais 8 m a l'est -> colonne jusqu'a 293 m, bras a l'ouest -> relais au nord de la
  // tete rq de B -> tete par le nord) et descente (bout rq de B, sortie au sud -> relais 8 m au sud -> colonne jusqu'a
  // 209 m, bras a l'ouest -> relais sur l'axe du tronc de S113 -> tete du quartz de S113 par le nord)
  async quartz() {
    const T = require('./trajet-lib')({ P, call, REC });
    etiquettes(TAG, CIRC, 'role:couloir');
    const m = MONTEE(), tb = lateral(GB, 0, 'N', -5), zA1 = zE(A, 1), zB1 = zE(B, 1);
    await T.trajet('montee rq', P.A('A bout rq'), 'E', [{ x: m.x, y: m.y, z: zA1 }, { x: m.x, y: m.y, z: zB1 }, { x: tb.x, y: m.y, z: zB1 }], P.A('B tete rq'), 'N');
    const d = DESCENTE(), S = require('./noeud-s113-state.json').actors;
    if (!S['tete quartz']) throw new Error('tete du quartz de S113 absente (noeud-s113-state.json)');
    await T.trajet('descente rq', P.A('B bout rq'), 'S', [{ x: d.x, y: d.y, z: zB1 }, { x: d.x, y: d.y, z: S113_ZQ }, { x: S113_X, y: d.y, z: S113_ZQ }], S['tete quartz'], 'N');
  },
};

// --- g124 ------------------------------------------------------------------------------------------------------------------
// foreuse Mk3 a 250 % sortie a l'ouest (node foreuses.js 588_UAID_40B076DF2F79CEDF01_1910960903@180 --nom n80-s113) ; ligne
// TRACE_G124 depuis la vraie sortie jusqu'a la tete du quartz vers N80 de l'epine, entree par l'arriere (ouest)
const G124_NOEUD = '588_UAID_40B076DF2F79CEDF01_1910960903';
const FOREUSE = () => { const f = path.join(__dirname, 'foreuses-n80-s113-state.json'); return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8'))[G124_NOEUD] || {}).foreuse : undefined; };
PHASES.g124 = async () => {
  const T = require('./trajet-lib')({ P, call, REC });
  const F = FOREUSE();
  if (!F && !DRY) throw new Error('foreuse de g124 absente (node foreuses.js ' + G124_NOEUD + '@180 --nom n80-s113)');
  etiquettes(TAG, CIRC, 'role:quartz-g124');
  if (F) await call('tags', F, [...new Set([...(((await call('tags', F)).tags) || []), TAG, CIRC, 'role:quartz-g124'])]);
  const o = F ? (await call('connections', F)).find((c) => c.direction === 'output').location : { x: G124.x - 800, y: G124.y, z: G124.z + 130 };
  const p = { x: Math.round(o.x), y: Math.round(o.y), z: Math.round(o.z) };
  console.log('sortie foreuse :', p.x, p.y, (p.z / 100).toFixed(1), 'm');
  const tete = require('./n108-epine-state.json').actors['tete quartz-n80'];
  await T.trajet('quartz g124', F, 'O', TRACE_G124(p), tete, 'O');
};
// courant de la foreuse : poteau Mk1 du plateau au-dessus de la cavite (2143041480, (-193 732 ; -145 505 ; 74 m), reseau de
// la foreuse de g122, 2 cables) -> poteaux Mk3 en l'air dans la cavite, pied a 25 m (toit 43-55 m, fond -14..-21 m, releves
// TRACER_AGENT=geo le 29/11), 5 a 10 m au sud de la ligne (21 m), cables de 55 m -> foreuse
const MK1_PLATEAU = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2143041480';
const POTEAUX_G124 = [[-192000, -143646], [-186500, -143146], [-181000, -143146], [-175500, -143146]];
PHASES.courant = async () => {
  const F = FOREUSE();
  if (!F && !DRY) throw new Error('foreuse de g124 absente');
  etiquettes(TAG, CIRC, 'role:courant-g124');
  const Q = [];
  for (const [i, [x, y]] of POTEAUX_G124.entries()) Q.push(await P.build('poteau g124 ' + i, REC.pole, { x, y, z: 2500 }, 0));
  const ch = [MK1_PLATEAU, ...Q, F];
  await P.cables(ch.slice(1).map((b, i) => [ch[i], b]), (a) => 'chaine g124 ' + short(String(a)));
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node couloir-n80-s113.js <' + Object.keys(PHASES).join('|') + '> [--dry] [--pose]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
