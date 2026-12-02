// Bande B5 de la plaine du site nucleaire nord-est N192 : cristaux de quartz, petrochimie (caoutchouc, plastique) et piles
// d'oscillateurs isoles, d'apres l'hologramme « n192-b5 » accepte le 01/12/2026 (« go pour b5, pose la plaine ») ;
// n192-b5-plan.js donne les machines et leurs debits. Montage de S90 (s90.js : meme petrochimie, memes faconneuses).
// Repere de la bande (repere.js) : local = conventions de s90.js (bande le long de y, k0 en y 0, k croissant vers -y ; cote
// E = x +, cote W = x -), monde = centre (122 591 ; -241 223) (k0 de B5 au bord est de la plaine, plaine N192 : axe 180),
// axe -90 : k croissant vers l'ouest du monde, cote E du repere = nord du monde (vers B4), cote W = sud (mer libre).
//  - bas : k0-1 residu lourd (face E : petrole a l'est ; residu et resine a l'ouest), k2-4 cristaux de quartz (face E :
//    quartz brut et eau a l'est ; cristaux a l'ouest) ; melangeurs de carburant dilue en k7 et k9 (face W : residu et eau a
//    l'ouest ; carburant a l'est) ;
//  - haut : k0-1 plastique recycle (face E), k2 caoutchouc residuel (face W), k3-5 caoutchouc recycle (face W). Est :
//    caoutchouc vers le sud (fusionneurs des U puis du R, repartiteurs des P : le R en amont des P amorce la boucle, lecon
//    de S90 le 28/11), bout libre au sud (vers les faconneuses) ; carburant des P. Ouest : plastique (fusionneurs des P,
//    repartiteurs des U, bout libre au nord : 31,7 vers N94 E173), resine a +11 m (tete au sud), eau du R, carburant des U ;
//    traversee du carburant au droit de k6 ;
//  - au sud de k0 (mer libre au sud du bloc) : tri de la resine (repartiteur intelligent : tout vers le R, trop-plein vers
//    un broyeur ; la resine ne bloque jamais le residu), ascenseur vers la tete de la resine du haut ;
//  - eau : extracteur est (cristaux) et extracteur ouest (melangeurs a +9 m, puis eau du R a +37 m) ;
//  - faconneuses : 2 piles de 4 a +64 m au droit de k6 (arrivees : caoutchouc Input0, cristaux Input3, limiteurs IA
//    Input1 ; Input2 libre), oscillateurs vers le bloc par le couloir.
// Debits : petrole 40,5 (N194 E148), oscillateurs 14,4 ; caoutchouc net 90 (+ 10,9 de S207 E187 et S8 O1).
// Phases : raffineries | melangeurs | recettes | extracteurs | lignes | eau | fluides | resine | pompes | courant |
//   piles [etapes] | cadences | raccords | verifie   (--dry : a blanc). Etat : n192-b5-state.json (non versionne).
// Etiquettes : module:nuke-n192, circuit:nuke-n192-b5, role:<role>.
'use strict';

const fs = require('fs');
const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const R = repere({ centre: { x: 122591, y: -241223 }, axe: -90, origine: { x: 0, y: 0 } });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 'n192-b5-state.json'), dry: DRY, nom: 'bande B5 N192', appel: call });
const { st, save, A } = P;
const TAG = 'module:nuke-n192', CIRC = 'circuit:nuke-n192-b5';
Object.assign(REC, { refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C', blender: 'Recipe_Blender_C', sink: 'Recipe_ResourceSink_C' });

// --- debits (plan s-site1-cop-rf-n192f, noeud s112) ----------------------------------------------------------------
const PETROLE = 40.5, CAOUT_NET = 90, CRISTAUX = 144, OSC = 14.4;
const RESINE = PETROLE * 2 / 3;                    // residu lourd (alternative) : 30 petrole -> 40 residu + 20 resine
const FUEL = PETROLE * 4 / 3 * 2;                  // tout le residu -> carburant dilue (50 -> 100)
// boucle (s90.js) : caoutchouc recycle (30 plastique + 30 carburant -> 60), plastique recycle (30 caoutchouc + 30 -> 60)
const R_REC = (CAOUT_NET - RESINE / 2 + FUEL) / 1.5, Q_REC = 2 * FUEL - R_REC;
const TYPES = {
  H: { nom: 'residu', recette: 'Recipe_Alternate_HeavyOilResidue_C', face: 'E', cadence: PETROLE / (2 * 30) },
  Z: { nom: 'cristaux', recette: 'Recipe_Alternate_PureQuartzCrystal_C', face: 'E', cadence: CRISTAUX / (3 * 52.5) },
  RR: { nom: 'caoutchouc residuel', recette: 'Recipe_ResidualRubber_C', face: 'W', cadence: RESINE / (1 * 40) },
  Q: { nom: 'plastique', recette: 'Recipe_Alternate_Plastic_1_C', face: 'E', cadence: Q_REC / (2 * 60) },
  U: { nom: 'caoutchouc recycle', recette: 'Recipe_Alternate_RecycledRubber_C', face: 'W', cadence: R_REC / (3 * 60) },
};
const MELANGEUR = { recette: 'Recipe_Alternate_DilutedFuel_C', cadence: FUEL / (2 * 100) };

// --- geometrie (repere de la bande, uu) ------------------------------------------------------------------------
const XA = 0, XE = XA + 1400, XW = XA - 1400;
const yk = (k) => -1200 * k;
const FL = { bas: 0, haut: 3200 };
const LZ = { B: 100, F: 500, F2: 900, H: 1100 };
const BANDE = { bas: { 0: 'H', 1: 'H', 2: 'Z', 3: 'Z', 4: 'Z' }, haut: { 0: 'Q', 1: 'Q', 2: 'RR', 3: 'U', 4: 'U', 5: 'U' } };
const KM = [7, 9];                                 // melangeurs (bas, face W : cap -90 du repere)
const yawT = (t) => (TYPES[t].face === 'E' ? -90 : 90);
const offB = (t) => (TYPES[t].face === 'E' ? -200 : 200); // convoyeurs ; tuyaux a l'oppose
const ref = (f, k) => A(f + ' raffinerie ' + k);
const LX = { E: XE, W: XW };
const SIDE = { 90: { W: 2, E: 3 }, '-90': { E: 2, W: 3 } };
const LIGNES = [
  { cle: 'bas petrole', f: 'bas', cote: 'E', niveau: 'F', items: [0, 1] },
  { cle: 'bas eau cristaux', f: 'bas', cote: 'E', niveau: 'F', items: [2, 3, 4] },
  { cle: 'bas quartz', f: 'bas', cote: 'E', niveau: 'B', sens: 'S', items: [{ nom: 'tete', y: yk(4) - 1400 }, 4, 3, 2] },
  { cle: 'bas resine', f: 'bas', cote: 'W', niveau: 'B', sens: 'S', items: [1, 0] },
  { cle: 'bas cristaux', f: 'bas', cote: 'W', niveau: 'B', sens: 'N', items: [2, 3, 4] },
  { cle: 'bas residu', f: 'bas', cote: 'W', niveau: 'F', items: [0, 1] },
  { cle: 'haut caoutchouc', f: 'haut', cote: 'E', niveau: 'B', sens: 'S', items: [5, 4, 3, 2, 1, 0] },
  { cle: 'haut carburant Q', f: 'haut', cote: 'E', niveau: 'F', items: [0, 1, { nom: 'relais', y: yk(4) }, { nom: 'traversee', y: yk(6) }] },
  { cle: 'haut resine', f: 'haut', cote: 'W', niveau: 'H', sens: 'N', items: [{ nom: 'tete', y: yk(0) + 1400 }, 2] },
  { cle: 'haut plastique', f: 'haut', cote: 'W', niveau: 'B', sens: 'N', items: [0, 1, 3, 4, 5] },
  { cle: 'haut eau', f: 'haut', cote: 'W', niveau: 'F', items: [2] },
  { cle: 'haut carburant U', f: 'haut', cote: 'W', niveau: 'F', items: [3, 4, 5, { nom: 'traversee', y: yk(6) }] },
];
function elements(L) {
  return L.items.map((it) => {
    if (typeof it !== 'number') return { relais: true, nom: it.nom, y: it.y, key: L.cle + ' ' + it.nom };
    const t = BANDE[L.f][it], input = TYPES[t].face === L.cote;
    return { k: it, t, input, y: yk(it) + (L.niveau === 'F' ? -offB(t) : offB(t)), key: L.cle + ' ' + it };
  });
}
const el = (cle, k) => A(cle + ' ' + k);
const yF = (f, k) => yk(k) - offB(BANDE[f][k]);     // jonction d'une ligne de fluide devant la raffinerie k
// extracteurs (mer a -17 m) : cote est au droit de k3 (cristaux) ; cote ouest au nord des melangeurs (k10) : sa ligne a
// +9 m les dessert du nord au sud, puis l'eau du R descend le long de la bande a +41 m (au-dessus du carburant des U)
// sortie de l'extracteur est : vers la bande si possible (01/12/2026 : la seule molette vers la bande etait bloquee par un
// degagement dur), sinon une autre direction ; la colonne se place 12 m devant la sortie reelle (st.sortie)
const TOUS = [{ x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }];
const EXTR = { est: { x: 3000, y: yk(3), vers: TOUS }, ouest: { x: -3200, y: yk(10), vers: [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: -1, y: 0 }] } };
// resine : tri au sud de k0 sur la ligne ouest, broyeur a l'ouest du tri, montee 12 m plus au sud
const TRI = { x: XW, y: yk(0) + 2600, z: 100 }, BROYEUR = { x: XW - 2100, y: yk(0) + 2600, z: 0 }, MONTEE_R = { x: XW, y: yk(0) + 3800 };

// --- outils (s90.js) ------------------------------------------------------------------------------------------
function vers(j, q) {
  const dx = q.x - j.x, dy = q.y - j.y;
  if (Math.abs(dx) < 50 && Math.abs(dy) < 50) return q.z > j.z ? 'Connection2' : 'Connection3';
  if (j.axe === 'NS') { if (Math.abs(dx) > Math.abs(dy)) throw new Error('jonction debout NS ' + JSON.stringify(j) + ' : voisin le long de x'); return dy > 0 ? 'Connection0' : 'Connection1'; }
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'Connection1' : 'Connection0';
  if (j.axe === 'EO') throw new Error('jonction debout EO ' + JSON.stringify(j) + ' : voisin le long de y');
  return dy > 0 ? 'Connection2' : 'Connection3';
}
async function conduite(cle, debut, pts, fin) {
  const vert = (a, b) => b && Math.abs(a.x - b.x) < 50 && Math.abs(a.y - b.y) < 50;
  const J = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], prev = pts[i - 1], next = pts[i + 1];
    let axe = null;
    if (vert(p, prev) || vert(p, next)) { const h = [prev, next, p.voisin].find((q) => q && !vert(p, q)); axe = h ? (Math.abs(h.x - p.x) >= Math.abs(h.y - p.y) ? 'EO' : 'NS') : 'EO'; }
    const j = Object.assign({}, p, { axe });
    j.actor = axe ? await P.debout(cle + ' ' + i, { x: p.x, y: p.y, z: p.z }, axe) : await P.build(cle + ' ' + i, REC.junction, { x: p.x, y: p.y, z: p.z }, 0);
    J.push(j);
  }
  if (debut) await P.link(cle + ' > 0', REC.pipe, debut[0], debut[1], J[0].actor, debut[2] || vers(J[0], debut[3]));
  for (let i = 1; i < J.length; i++) await P.link(cle + ' ' + (i - 1) + ' > ' + i, REC.pipe, J[i - 1].actor, vers(J[i - 1], J[i]), J[i].actor, vers(J[i], J[i - 1]));
  if (fin) await P.link(cle + ' > fin', REC.pipe, J[J.length - 1].actor, fin[2] || vers(J[J.length - 1], fin[3]), fin[0], fin[1]);
  return J;
}
async function volume(p) {
  st.eau = st.eau || {};
  const k = Math.round(p.x) + ',' + Math.round(p.y);
  if (st.eau[k]) return st.eau[k];
  const r = await call('scan', 'FGWaterVolume', { x: p.x, y: p.y, z: -1700 }, 300000, 40, {});
  for (const it of r.items || []) {
    let bon = false;
    for (const sr of [0, 180, 90, 270]) {
      const t = await call('buildAim', REC.extractor, { x: p.x, y: p.y, z: 1000 }, { x: p.x, y: p.y, z: -1815 }, { dryRun: true, onActor: it.path, scrollRotation: sr });
      if (!(t.blocking && t.blocking.length)) { bon = true; break; }
    }
    if (!bon) continue;
    st.eau[k] = it.path; save();
    return it.path;
  }
  throw new Error('aucun volume d\'eau n\'accepte d\'extracteur en ' + k);
}
// connecteurs d'un melangeur (repere de la bande) : releves a la pose, gardes dans l'etat
async function connMelangeur(i) {
  st.conn = st.conn || {};
  if (st.conn[i]) return st.conn[i];
  const a = A('melangeur ' + i);
  if (!a || P.isPlan(a)) return null;
  const c = {};
  for (const x of await call('connections', a)) if (/Pipe/.test(x.name)) c[x.name] = { x: Math.round(x.location.x), y: Math.round(x.location.y), z: Math.round(x.location.z) };
  st.conn[i] = c; save();
  console.log(('melangeur ' + i + ' : connecteurs').padEnd(44), JSON.stringify(c));
  return c;
}

const PHASES = {
  async raffineries() {
    etiquettes(TAG, CIRC, 'role:raffinerie');
    for (const [f, B] of Object.entries(BANDE)) for (const [k, t] of Object.entries(B)) await P.build(f + ' raffinerie ' + k, REC.refinery, { x: XA, y: yk(+k), z: FL[f] }, yawT(t));
  },
  async melangeurs() {
    etiquettes(TAG, CIRC, 'role:melangeur');
    for (const [i, k] of KM.entries()) await P.build('melangeur ' + i, REC.blender, { x: XA, y: yk(k), z: 0 }, -90);
    if (!DRY) for (const i of KM.keys()) await connMelangeur(i);
  },
  async recettes() {
    const L = [];
    for (const [f, B] of Object.entries(BANDE)) for (const [k, t] of Object.entries(B)) L.push([f + ' raffinerie ' + k, TYPES[t].recette, TYPES[t].cadence]);
    for (const i of KM.keys()) L.push(['melangeur ' + i, MELANGEUR.recette, MELANGEUR.cadence]);
    for (const [key, recette, cad] of L) {
      const a = st.actors[key];
      if (DRY) { console.log(('recette ' + key).padEnd(44), recette, Math.round(cad * 1000) / 10, '%'); continue; }
      if (!a || st.links['recette ' + key]) continue;
      const r = await call('setRecipe', a, recette);
      await call('setClock', a, cad);
      st.links['recette ' + key] = r.recipe || true; save();
      console.log(('recette ' + key).padEnd(44), r.recipe, Math.round(cad * 1000) / 10, '%');
    }
  },
  async extracteurs() {
    etiquettes(TAG, CIRC, 'role:eau');
    for (const [id, e] of Object.entries(EXTR)) {
      const key = 'extracteur ' + id;
      if (st.actors[key]) continue;
      const W = await volume(e);
      if (DRY) { P.report(key, await call('buildAim', REC.extractor, { x: e.x, y: e.y, z: 1000 }, { x: e.x, y: e.y, z: -1815 }, { dryRun: true, onActor: W })); continue; }
      let ok = null;
      for (const sr of [0, 90, 180, 270]) {
        const t = await call('buildAim', REC.extractor, { x: e.x, y: e.y, z: 1000 }, { x: e.x, y: e.y, z: -1815 }, { onActor: W, scrollRotation: sr });
        if (!t.built) { console.log(key.padEnd(44), 'molette', sr, 'NON construit', JSON.stringify(t.blocking || [])); continue; }
        const out = (await call('connections', t.actor)).find((c) => c.direction === 'output' || /Factory/.test(c.name));
        const bon = out && e.vers.find((v) => out.normal.x * v.x + out.normal.y * v.y > 0.9);
        if (bon) { ok = t.actor; st.sortie = st.sortie || {}; st.sortie[id] = bon; console.log(key.padEnd(44), 'construit', short(t.actor), 'molette', sr); break; }
        await call('dismantle', t.actor, true);
      }
      if (!ok) throw new Error(key + ' : aucune molette ne tourne la sortie vers la bande');
      st.actors[key] = ok; save();
      const m = await call('machine', ok);
      if ((m.powerShards || 0) < 3) await call('addShards', ok, 3 - (m.powerShards || 0));
      await call('setClock', ok, 2.5);
    }
  },
  async lignes() {
    etiquettes(TAG, CIRC, 'role:ligne');
    for (const L of LIGNES) {
      const E = elements(L), z = FL[L.f] + LZ[L.niveau];
      if (L.niveau === 'F') {
        for (const e of E) e.actor = await P.build(e.key, REC.junction, { x: LX[L.cote], y: e.y, z }, 0);
        // du sud au nord dans le repere (y decroissant) : nord (3) -> sud (2) du suivant
        for (let i = 1; i < E.length; i++) await P.link(E[i - 1].key + ' > ' + (E[i].k ?? E[i].nom), REC.pipe, E[i - 1].actor, 'Connection3', E[i].actor, 'Connection2');
        const br = L.cote === 'W' ? 'Connection1' : 'Connection0';
        for (const e of E) if (!e.relais) await P.link(e.key + ' > raffinerie', REC.pipe, e.actor, br, ref(L.f, e.k), e.input ? 'PipeInputFactory' : 'PipeOutputFactory');
        continue;
      }
      const yawL = L.sens === 'N' ? -90 : 90, n = SIDE[yawL][L.cote === 'W' ? 'E' : 'W'];
      for (const e of E) e.actor = await P.build(e.key, e.relais || !e.input ? REC.merger : REC.splitter, { x: LX[L.cote], y: e.y, z }, yawL);
      for (let i = 1; i < E.length; i++) await P.link(E[i - 1].key + ' > ' + (E[i].k ?? E[i].nom), REC.belt, E[i - 1].actor, 'Output1', E[i].actor, 'Input1');
      for (const e of E) {
        if (e.relais) continue;
        if (e.input) await P.link(e.key + ' > raffinerie', L.niveau === 'H' ? REC.lift : REC.belt, e.actor, 'Output' + n, ref(L.f, e.k), 'Input0', L.niveau === 'H' ? { snapTolerance: 400, endScroll: 180 } : undefined);
        else await P.link('raffinerie ' + L.f + ' ' + e.k + ' > ' + L.cle, REC.belt, ref(L.f, e.k), 'Output1', e.actor, 'Input' + n);
      }
    }
  },
  // eau : extracteur est -> bout nord de l'eau des cristaux (k4, par le nord, +5 m) ; extracteur ouest -> eau des
  // melangeurs (+9 m, devant leurs entrees) puis colonne -> eau du R (haut, k2, par le nord, +37 m)
  async eau() {
    etiquettes(TAG, CIRC, 'role:eau');
    const col = (id) => { const e = EXTR[id], v = (st.sortie && st.sortie[id]) || e.vers[0]; return { x: e.x + 1200 * v.x, y: e.y + 1200 * v.y }; };
    const ce = col('est'), ee = { x: EXTR.est.x, y: EXTR.est.y, z: -1460 }, j4 = { x: XE, y: yF('bas', 4) };
    await conduite('eau est', [A('extracteur est'), 'FGPipeConnectionFactory', null, ee], [{ x: ce.x, y: ce.y, z: -800, voisin: ee }, { x: ce.x, y: ce.y, z: 500, voisin: { x: ce.x, y: j4.y - 1200 } }, { x: ce.x, y: j4.y - 1200, z: 500 }, { x: XE, y: j4.y - 1200, z: 500 }],
      [el('bas eau cristaux', 4), 'Connection3', null, j4]);
    // ouest : colonne au nord des melangeurs ; jonction a +9 m -> ligne a +9 m (x W) vers le sud devant leurs entrees
    // d'eau (PipeInputFactory1, relevees a la pose) ; haut de colonne a +41 m -> eau du R
    const co = col('ouest'), eo = { x: EXTR.ouest.x, y: EXTR.ouest.y, z: -1460 };
    const J = await conduite('eau ouest', [A('extracteur ouest'), 'FGPipeConnectionFactory', null, eo],
      [{ x: co.x, y: co.y, z: -800, voisin: eo }, { x: co.x, y: co.y, z: 900, voisin: { x: XW, y: co.y } }, { x: co.x, y: co.y, z: 4100, voisin: { x: XW, y: co.y } }]);
    // eau du R : +41 m le long de x W (4 m au-dessus du carburant des U), descente au nord de k2, entree par le nord
    // descente entre k2 et k3 (au droit de k3 : jonction du carburant des U, meme place)
    const jR = { x: XW, y: yF('haut', 2) }, J2 = { x: co.x, y: co.y, z: 4100, axe: J[2].axe };
    await conduite('eau R', [J[2].actor, vers(J2, { x: XW, y: co.y }), null, J2], [{ x: XW, y: co.y, z: 4100 }, { x: XW, y: Math.round((co.y + jR.y - 600) / 2), z: 4100 }, { x: XW, y: jR.y - 600, z: 4100 }, { x: XW, y: jR.y - 600, z: 3700, voisin: jR }],
      [el('haut eau', 2), 'Connection3', null, jR]);
    const M = [];
    for (const i of KM.keys()) {
      const c = await connMelangeur(i), p = c && c.PipeInputFactory1;
      M.push(Object.assign(p ? { x: XW, y: p.y, z: 900 } : { x: XW, y: yk(KM[i]) - 200, z: 900 }, { i }));
    }
    const J1 = { x: co.x, y: co.y, z: 900, axe: J[1].axe };
    const L = await conduite('eau melangeurs', [J[1].actor, vers(J1, { x: XW, y: co.y }), null, J1], [{ x: XW, y: co.y, z: 900 }, ...M.slice().sort((a, b) => a.y - b.y)]);
    for (const j of L.filter((q) => q.i != null)) await P.link('eau melangeurs > melangeur ' + j.i, REC.pipe, j.actor, 'Connection1', A('melangeur ' + j.i), 'PipeInputFactory1');
  },
  // residu : bout nord de la ligne du bas (ouest, k1) -> le long de x W a +5 m -> devant l'entree de residu de chaque
  // melangeur ; carburant : sorties des melangeurs (est) -> ligne a +5 m a l'est -> colonne au droit de k6 -> traversee du
  // carburant des P (haut, est, +37 m) ; traversee est -> ouest (carburant des U)
  async fluides() {
    etiquettes(TAG, CIRC, 'role:fluide');
    const pts = [], fpts = [];
    for (const i of KM.keys()) {
      const c = await connMelangeur(i);
      pts.push({ x: XW, y: c && c.PipeInputFactory ? c.PipeInputFactory.y : yk(KM[i]) + 400, z: 500, i });
      fpts.push({ x: XE, y: c && c.PipeOutputFactory ? c.PipeOutputFactory.y : yk(KM[i]) - 400, z: 500, i });
    }
    // residu : relais au droit de k4 (k1 -> premier melangeur : 72 m, 56 au plus par tuyau)
    const R0 = await conduite('residu', [el('bas residu', 1), 'Connection3', null, { x: XW, y: yF('bas', 1), z: 500 }], [{ x: XW, y: yk(4), z: 500 }, ...pts.slice().sort((a, b) => b.y - a.y)]);
    for (const j of R0.filter((q) => q.i != null)) await P.link('residu > melangeur ' + j.i, REC.pipe, j.actor, 'Connection0', A('melangeur ' + j.i), 'PipeInputFactory');
    // carburant : du melangeur nord au melangeur sud, puis 12 m au sud de la sortie du sud, decalage de 6 m vers l'est et
    // colonne jusqu'a +37 m, entree est de la traversee (k6)
    const fs0 = fpts.slice().sort((a, b) => a.y - b.y), yc = fs0[fs0.length - 1].y + 1200;
    const F = await conduite('carburant', null, [...fs0, { x: XE, y: yc, z: 500 }, { x: XE + 600, y: yc, z: 500 }, { x: XE + 600, y: yc, z: 3700, voisin: { x: XE + 600, y: yk(6) } }, { x: XE + 600, y: yk(6), z: 3700 }],
      [el('haut carburant Q', 'traversee'), 'Connection1', null, { x: XE, y: yk(6) }]);
    for (const j of F.filter((q) => q.i != null)) await P.link('melangeur ' + j.i + ' > carburant', REC.pipe, A('melangeur ' + j.i), 'PipeOutputFactory', j.actor, 'Connection1');
    await P.link('carburant traversee', REC.pipe, el('haut carburant Q', 'traversee'), 'Connection0', el('haut carburant U', 'traversee'), 'Connection1');
  },
  // resine : bout sud de la ligne du bas (ouest, k0) -> tri (devant : vers le haut ; trop-plein, ouest : broyeur) ->
  // ascenseur -> tete de la resine du haut (par le sud)
  async resine() {
    etiquettes(TAG, CIRC, 'role:resine');
    const S = await P.build('resine tri', REC.smart, TRI, 90);
    const B = await P.build('resine broyeur', REC.sink, BROYEUR, -90);
    await P.link('resine bas > tri', REC.belt, el('bas resine', 0), 'Output1', S, 'Input1');
    await P.link('resine tri > broyeur', REC.belt, S, 'Output2', B, 'Input0');
    const T = require('./trajet-lib')({ P, call, REC });
    await T.trajet('resine montee', S, 'S', [{ x: MONTEE_R.x, y: MONTEE_R.y, z: 100 }, { x: MONTEE_R.x, y: MONTEE_R.y, z: 4300 }], el('haut resine', 'tete'), 'S');
    if (!DRY && !st.links['resine tri regles']) {
      await call('smartRules', S, [{ item: 'any', output: 0 }, { item: 'overflow', output: 1 }]);
      st.links['resine tri regles'] = true; save();
    }
  },
  async pompes() {
    etiquettes(TAG, CIRC, 'role:pompe');
    if (DRY) { console.log('pompes : posees sur les tuyaux construits (pose reelle)'); return; }
    st.pompesZ = st.pompesZ || {};
    for (const [id, zHaut] of [['est', 500], ['ouest', 3700]]) {
      const e = EXTR[id], v = st.sortie[id], xy = { x: e.x + 1200 * v.x, y: e.y + 1200 * v.y }, k1 = 'eau ' + id + ' pompe 0';
      let z0 = st.pompesZ[k1];
      if (!st.actors[k1]) z0 = await P.pompeHaut(k1, REC.pump2, st.links['eau ' + id + ' > 0'], -1500, -800, true);
      if (z0 == null) throw new Error(k1 + ' : aucun point accepte sur la sortie de l\'extracteur');
      await P.pompesColonne('eau ' + id, xy, z0, z0 + 5000, zHaut);
    }
    if (!st.actors['carburant pompe 0']) { const z = await P.pompeHaut('carburant pompe 0', REC.pump2, st.links['carburant ' + (KM.length + 1) + ' > ' + (KM.length + 2)], 600, 1100, true); if (z == null) throw new Error('carburant : pompe refusee'); }
  },
  // poteaux Mk3 : bas (k0-4, melangeurs), haut (k0-5) a 24 m a l'est de l'axe ; extracteurs ; raccord a la bande B4 (poteau
  // du reseau principal le plus proche, circuit du poteau d'arrivee du bloc)
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    const GR = { bas: [[0, 1, 2, 3], [4]], haut: [[0, 1, 2], [3, 4, 5]] };
    for (const [f, G] of Object.entries(GR)) for (const [g, ks] of G.entries()) {
      const Pp = await P.build('poteau ' + f + ' ' + g, REC.pole, { x: XA + 2400, y: Math.round(ks.reduce((a, k) => a + yk(k), 0) / ks.length), z: FL[f] }, 0);
      await P.cables(ks.map((k) => [Pp, ref(f, k)]), () => 'poteau ' + f + ' ' + g);
    }
    await P.cables([[A('poteau bas 0'), A('poteau bas 1')], [A('poteau haut 0'), A('poteau haut 1')], [A('poteau bas 0'), A('poteau haut 0')]], (a) => 'chaine ' + short(String(a)));
    const pompes = (p) => Object.keys(st.actors).filter((x) => x.startsWith(p) && / pompe /.test(x)).map((x) => st.actors[x]);
    const PM = await P.build('poteau melangeurs', REC.pole, { x: XA + 2400, y: yk(8), z: 0 }, 0);
    await P.cables([...KM.map((k, i) => [PM, A('melangeur ' + i)]), ...pompes('carburant').map((p) => [PM, p]), [PM, A('poteau bas 1')]], () => 'poteau melangeurs');
    const PE = await P.build('poteau eau est', REC.pole, { x: EXTR.est.x + 1200, y: EXTR.est.y + 1500, z: 0 }, 0);
    await P.cables([[PE, A('extracteur est')], ...pompes('eau est').map((p) => [PE, p]), [PE, A('poteau bas 0')]], () => 'poteau eau est');
    const PO = await P.build('poteau eau ouest', REC.pole, { x: EXTR.ouest.x - 1200, y: EXTR.ouest.y + 1500, z: 0 }, 0);
    await P.cables([[PO, A('extracteur ouest')], ...pompes('eau ouest').map((p) => [PO, p]), [PO, PM]], () => 'poteau eau ouest');
    // broyeur de la resine (bout sud) : son poteau, vers le poteau bas 0 (le poteau de l'extracteur ouest est a 131 m)
    const PR = await P.build('poteau resine', REC.pole, { x: -1000, y: yk(0) + 1800, z: 0 }, 0);
    await P.cables([[PR, A('resine broyeur')], [PR, A('poteau bas 0')]], () => 'poteau resine');
    if (DRY || Object.keys(st.wires).some((w) => w.startsWith('raccord reseau'))) return;
    const PRINCIPAL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145135876';
    const principal = (await call('power', PRINCIPAL)).circuitId, mine = new Set(Object.values(st.actors).map(String));
    const at = (await call('pose', A('poteau haut 0'))).location;
    for (const it of (await call('scan', 'FGBuildablePowerPole', at, 10000, 60, {})).items) {
      if (mine.has(it.path)) continue;
      const pw = await call('power', it.path);
      if (pw.circuitId === principal && pw.wires < pw.maxWires) { await P.cables([[it.path, A('poteau haut 0')]], () => 'raccord reseau'); return; }
    }
    throw new Error('courant : aucun poteau du reseau principal a 100 m du poteau haut 0');
  },
  // faconneuses : 2 piles de 4 a +64 m au droit de k6 (pile.js en l'air, plateforme convertie au monde ; cap 0 du monde =
  // +lx vers l'est du monde, soit vers k0)
  async piles() {
    const { execFileSync } = require('child_process');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'machines,raccords,branches,ascenseurs,arrivees,collecteur,recettes,courant').split(',');
    const OSCA = [{ entree: 'Input0', hauteur: -6, sens: '-lx', mode: 'ascenseur' }, { entree: 'Input3', hauteur: 6, sens: '-lx', mode: 'ascenseur' }, { entree: 'Input1', hauteur: -6, sens: '-lx', mode: 'ascenseur' }];
    const o = R.monde({ x: XA, y: yk(6) });
    const cfg = { nom: 'nuke-n192-oscillateurs', recette: 'Recipe_Alternate_CrystalOscillator_C', plateforme: { origine: { x: Math.round(o.x), y: Math.round(o.y) }, cap: ((90 + R.axe + 540) % 360) - 180, dessus: 6400 },
      dos: '-y', centre: [0, 0], piles: 2, etages: 4, pas: 22, espacement: 14, enLAir: true, arrivees: OSCA, collecteur: { sens: '+lx' }, reseau: st.actors['poteau haut 1'], libres: ['Input2'] };
    if (!cfg.reseau && !DRY) throw new Error('piles : poteau haut 1 absent (phase courant d\'abord)');
    const file = path.join(__dirname, cfg.nom + '-config-state.json');
    fs.writeFileSync(file, JSON.stringify(cfg, null, 1));
    const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:pile-oscillateurs'].join(',') });
    for (const s of etapes) {
      let out;
      try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile.js'), s, '--config', file].concat(DRY ? ['--dry'] : []), { encoding: 'utf8', maxBuffer: 64 << 20, env }); }
      catch (err) { out = String(err.stdout || '') + String(err.stderr || ''); console.log(('oscillateurs ' + s).padEnd(28), 'ECHEC', out.split('\n').filter((l) => l.trim()).slice(-3).join(' / ')); throw new Error('oscillateurs ' + s); }
      const bad = out.split('\n').filter((l) => /NON|ECHEC|BLOQUANT|REFUSE/.test(l));
      console.log(('oscillateurs ' + s).padEnd(28), bad.length ? bad.slice(0, 3).join(' / ') : 'ok');
    }
  },
  async cadences() {
    const f = path.join(__dirname, 'nuke-n192-oscillateurs-pile-state.json'), s = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
    const cad = OSC / (8 * 1.875);
    for (const [k, a] of Object.entries(s.machines || {})) { if (DRY || st.links['cadence osc ' + k]) continue; await call('setClock', a, cad); st.links['cadence osc ' + k] = cad; save(); }
    console.log('cadence oscillateurs'.padEnd(44), Math.round(cad * 10000) / 100, '%');
  },
  // caoutchouc : bout sud du haut (est) -> ascenseur -> tete de l'arrivee 0 des faconneuses ; cristaux : bout nord du bas
  // (ouest) -> colonne -> tete de l'arrivee 1 (Input3)
  async raccords() {
    etiquettes(TAG, CIRC, 'role:raccord');
    const T = require('./trajet-lib')({ P, call, REC });
    const f = path.join(__dirname, 'nuke-n192-oscillateurs-pile-state.json'), ps = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { parts: {} };
    const tete = (k) => ps.parts[k];
    console.log('tetes des faconneuses :', Object.keys(ps.parts || {}).filter((k) => k.startsWith('arrivee')).join(', '));
    // tetes relevees (repere de la bande) : arrivee 0 (caoutchouc) pile 1 (1 305 ; -5 500 ; 58 m), arrivee 1 (cristaux)
    // pile 1 (1 305 ; -6 700 ; 54 m), arrivee 2 (limiteurs) pile 1 (2 005 ; -5 900 ; 58 m), entrees libres au sud ; lignes
    // des arrivees vers le nord ; collecteur pile 1 (-2 000 ; -6 100 ; 65 m), sortie au sud
    // caoutchouc : bout sud (33 m) -> 12 m au sud -> ascenseur a 58 m -> nord le long de x E (hors des raffineries) -> tete
    await T.trajet('caoutchouc', el('haut caoutchouc', 0), 'S', [{ x: XE, y: 1000, z: 3300 }, { x: XE, y: 1000, z: 5800 }, { x: XE, y: -4300, z: 5800 }], tete('arrivee 0 pile 1'), 'S');
    // cristaux : bout nord (ouest, 1 m) -> traversee de la bande au sol entre k5 et k6 (bas libre) -> ascenseur a 54 m a
    // x 27 m (est des lignes) -> sud jusqu'a y -59 m -> ouest sous les lignes des arrivees 2 et 0 (58 m) -> tete par le sud
    await T.trajet('cristaux', el('bas cristaux', 4), 'N', [{ x: XW, y: -6900, z: 100 }, { x: 2700, y: -6900, z: 100 }, { x: 2700, y: -6900, z: 5400 }, { x: 2700, y: -5900, z: 5400 }, { x: 1305, y: -5900, z: 5400 }], tete('arrivee 1 pile 1'), 'S');
  },
  async verifie() {
    for (const [key, a] of Object.entries(st.actors)) {
      const free = (await call('connections', a)).filter((c) => !c.connected).map((c) => c.name);
      if (free.length) console.log(key.padEnd(44), 'libres :', free.join(' '));
    }
  },
};

// --- petrole de N194 E148 (Oil:N194E148>N254E135, 40,5 ; « go pour les arrivees exterieures », 01/12/2026) -----------
// extracteur Mk1 a 250 % sur BP_ResourceNode30_103 (normal, -16 m, sous la mer), sortie au nord ; conduite a 30 m (niveau
// des extracteurs libre au-dessus de l'eau), par la mer libre au sud du bloc (aucune piece entre y -2 380 et -1 940 m) :
// jonction 20 m au nord de la sortie, montee a 30 m (pompe Mk2 au pied), nord le long de x 1 485 m, ouest 7 m au sud du
// corridor ouest de l'hologramme (y -2 297 m), nord le long de x 1 245 m (sous les poteaux de la pile sud, a 64 m),
// descente a 5 m au droit de la tete, entree est (Connection2) de la jonction « bas petrole 0 ». Points en monde, convertis
// dans le repere de la bande.
const NODE_PETROLE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.BP_ResourceNode30_103';
const WL = (x, y, z) => { const l = R.local({ x, y, z }); return { x: Math.round(l.x), y: Math.round(l.y), z }; };
PHASES.petrole = async () => {
  etiquettes(TAG, 'circuit:nuke-n192-petrole', 'role:arrivee', 'ligne:Oil:N194E148>N254E135');
  const client = require('./client');
  if (!st.actors.puits) {
    const at = (await client.call('pose', NODE_PETROLE)).location;
    const r = await client.call('buildAim', 'Recipe_OilPump_C', { x: at.x, y: at.y, z: at.z + 1000 }, at, { dryRun: DRY, onActor: NODE_PETROLE, scrollRotation: -90 });
    P.report('puits', r);
    if (!r.built) { if (!DRY) throw new Error('puits non construit'); return; }
    st.actors.puits = r.actor; save();
    await client.call('addShards', r.actor, 3);
    await client.call('setClock', r.actor, 2.5);
  }
  const out = (await client.call('connections', st.actors.puits)).find((c) => /Pipe|Factory/.test(c.name) || c.direction === 'output');
  console.log('sortie du puits'.padEnd(44), out.name, JSON.stringify(out.location), JSON.stringify(out.normal));
  // jonction du pied de la montee 20 m devant la sortie (molette -90 : sortie a l'est, constate a la pose), puis nord
  const ox = Math.round(out.location.x + 2000 * out.normal.x), oz = Math.round(out.location.z), y0 = Math.round(out.location.y + 2000 * out.normal.y), Z = 3000;
  const pts = [Object.assign(WL(ox, y0, oz), { voisin: WL(out.location.x, out.location.y, oz) }), WL(ox, y0, Z)];
  for (let k = 1; k <= 7; k++) pts.push(WL(ox, Math.round(y0 + ((-229700 - y0) * k) / 7), Z));
  for (let k = 1; k <= 5; k++) pts.push(WL(Math.round(ox + ((124500 - ox) * k) / 5), -229700, Z));
  for (let k = 1; k <= 3; k++) pts.push(WL(124500, Math.round(-229700 + ((-242623 + 229700) * k) / 3), Z));
  pts.push(Object.assign(WL(124500, -242623, 500), { voisin: WL(122891, -242623, 500) }));
  const fin = [el('bas petrole', 0), 'Connection2', null, WL(122891, -242623, 500)];
  await conduite('petrole', [st.actors.puits, out.name, null, WL(out.location.x, out.location.y, out.location.z)], pts, fin);
  if (!DRY && !st.actors['petrole pompe 0']) {
    const z = await P.pompeHaut('petrole pompe 0', REC.pump2, st.links['petrole 0 > 1'], oz + 300, oz + 900, true);
    if (z == null) throw new Error('petrole pompe 0 : aucun point accepte au pied de la montee');
  }
  // courant : poteau Mk3 entre le puits et la pompe, raccorde au poteau du circuit principal le plus proche (90 m)
  etiquettes(TAG, 'circuit:nuke-n192-petrole', 'role:courant');
  const PP = await P.build('poteau puits', REC.pole, WL(ox + 800, y0 + 800, oz + 600), 0, { ignore: ['FGCDInvalidFloor'] });
  if (DRY) return;
  const PRINCIPAL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145135876';
  const principal = (await client.call('power', PRINCIPAL)).circuitId;
  const items = (await client.call('scan', 'FGBuildablePowerPole', { x: ox, y: y0, z: oz }, 9000, 40, {})).items.filter((it) => it.path !== PP);
  let Q = null;
  for (const it of items) { const pw = await client.call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) { Q = it.path; break; } }
  if (!Q) throw new Error('aucun poteau du circuit principal (' + principal + ') a moins de 90 m du puits');
  await P.cables([[PP, st.actors.puits], [PP, A('petrole pompe 0')], [PP, Q]], (a) => 'petrole ' + short(String(a)));
  const pw = await client.call('power', st.actors.puits);
  console.log('puits'.padEnd(44), 'circuit', pw.circuitId, pw.hasPower ? 'alimente' : 'SANS COURANT');
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node n192-b5.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
