// Site S90 O198 du plan s-site1-cop-rf (oscillateurs 28,8 /min, toles alclad 360 vers S113 O160 ; plastique 48,9 vers
// S89 O182 ; caoutchouc 4,1 vers S63 O232), au point du plan sur la mer, implantation de l'hologramme « s90 » (s90-plan.js ;
// utilisateur, 28/11/2026 : « positionne un hologram », « go »). Repere du monde (u nord = -y, v est = +x, origine au point
// du plan (-197 589 ; 89 599)) ; mer a -17 m.
// Machines comptees sur les recettes du jeu aux debits du site (petrole 117,08 du puits g387, bauxite 360, minerai de
// cuivre 48 ; caoutchouc 20,5 et limiteurs IA 28,8 de S113, cristaux de quartz 360 de S63 dont 72 en transit vers S89) :
//  - alclad : alumine baclee 2 (90 %), ferraille par electrode 3 (80 %), cuivre pur 4 (80 %), 12 fonderies de lingots purs
//    et 12 assembleuses (100 %) ; coke : residu lourd 4 (97,6 %, tout le petrole), coke de petrole 2 (60 % : 144) ;
//  - caoutchouc : caoutchouc residuel 2 (97,6 %, toute la resine), 3 melangeurs de carburant dilue (72,1 %), plastique
//    recycle 4 (79,5 %), caoutchouc recycle 5 (80,5 %) : 185,2 caoutchouc net (+ 20,5 de S113 = 201,6 pour les
//    oscillateurs + 4,1 vers S63) et 70 plastique (48,9 vers S89) ; 16 faconneuses d'oscillateurs isoles (96 %).
// Bande de raffineries au pas de 12 m le long du nord-sud (axe x -212 589, k0 au sud en y 100 599, k15 au nord), deux etages
// a 0 et 32 m ; lignes 14 m de part et d'autre de l'axe (convoyeurs +1 m, fluides +5 m, seconde ligne de convoyeurs +11 m
// avec ascenseurs directs vers les entrees, comme au module alu). Raffinerie face a l'est (cap -90) : entrees a l'est,
// sorties a l'ouest ; face a l'ouest (cap 90) : l'inverse. Convoyeurs a y -2 m (face est) / +2 m (face ouest), tuyaux a
// l'oppose.
//  - bas : k0-3 residu lourd (face est : petrole a l'est ; residu et resine a l'ouest), k4-5 coke (face ouest : residu a
//    l'ouest, coke a l'est), k6-8 ferraille (face est : coke et alumine a l'est ; ferraille et eau rendue a l'ouest),
//    k9-12 cuivre (face ouest : minerai +11 m et eau a l'ouest, lingots a l'est), k13-14 alumine (face ouest : bauxite
//    +11 m et eau a l'ouest, alumine a l'est). Est : coke (k4 -> k8, vers le nord), lingots de cuivre (bout libre au nord),
//    petrole (tete libre au sud), alumine (k6 a k14). Ouest : resine (bout sud), ferraille (bout libre au nord), residu
//    (k0-5, prolonge au sud vers les melangeurs), eau rendue (k6-8 -> pompe Mk2 -> tampon sureleve -> eau, regle de
//    l'utilisateur pour un fluide rendu dans un reseau d'extracteurs), eau (k9-14, extracteur nord), minerai de cuivre
//    (+11 m, tete libre au sud), bauxite (+11 m, vers le nord, tete libre entre k12 et k13, entree par l'ouest) ;
//  - haut : k0-3 plastique (face est), k4-5 caoutchouc residuel (face ouest), k6-10 caoutchouc recycle (face ouest). Est :
//    caoutchouc vers le sud (fusionneurs des U puis des R, repartiteurs des P, bout libre au sud vers les faconneuses : les
//    R en amont des P amorcent la boucle ; R en aval, le 28/11, le plastique n'avait jamais de caoutchouc et la boucle
//    restait a l'arret), carburant des P (prolonge au nord, traverse la bande au droit de k11, libre a cet etage). Ouest :
//    plastique (fusionneurs des P, repartiteurs des U, bout libre au nord), resine a +11 m (tete au sud, ascenseurs vers
//    les R, le plastique passe devant a +1 m), eau des R a +5 m (extracteur sud, le long de la ligne a +37 m), carburant
//    des U.
//  - bout sud (y 101 600 a 109 000) : 3 melangeurs a 0 m en y 106 599 (cap 180 : entrees au sud, carburant au nord) ; residu
//    (+5 m, y 109 000) et eau (+9 m, y 108 200) au sud, carburant (+5 m, y 105 200) au nord puis colonne vers le carburant
//    des P ; extracteur sud (y 107 000) : colonne qui sert les melangeurs (+9 m) puis l'eau des R (+37 m) ; resine : bout
//    sud de la ligne du bas -> repartiteur intelligent (trop-plein vers un broyeur, la resine ne bloque jamais le residu,
//    donc jamais le coke) -> ascenseur vers la tete de la resine du haut.
// Piles a +64 m au-dessus de la bande (pile.js en l'air, cap 90 : +lx vers le NORD, releve sur les piles posees) :
// fonderies 2 x 6 (u 26, dos a l'ouest), assembleuses 2 x 6 (u -22, dos a l'est), faconneuses 2 x 8 (u -79, dos a l'est).
// Pose le 28/11/2026 (bande, melangeurs, eau, carburant, tampon, resine, courant, piles, raccords internes).
// Phases : raffineries | melangeurs | recettes | extracteurs | lignes | eau | fluides | tampon | resine | pompes | courant |
//   bande | piles [etapes] [--pile nom] | cadences | raccords [noms] | petrole | trace <cuivre|bauxite> | pose
//   <cuivre|bauxite> | couloir | verifie   (--dry : a blanc). Etat : s90-state.json (non versionne). Etiquettes :
//   module:s90, circuit:s90. Gisements poses le 28/11/2026 : petrole g387, cuivre g360, bauxite g316 (foreuses :
//   foreuses.js --nom s90) ; couloir S90 <-> S113 pose le 28/11/2026 (phase couloir, pile-convoyeurs.js
//   layouts/pile-s90-s113.json, raccords osc113, alclad113, limiteurs113, caoutchouc113).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const P = poseur({ fichier: path.join(__dirname, 's90-state.json'), dry: DRY, nom: 'site S90 O198', appel: call });
const { st, save, A } = P;
const TAG = 'module:s90', CIRC = 'circuit:s90';
Object.assign(REC, { refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C', blender: 'Recipe_Blender_C', tank: 'Recipe_IndustrialTank_C', sink: 'Recipe_ResourceSink_C' });

// --- debits (plan s-site1-cop-rf, lignes de S90) -----------------------------------------------------------------
const PETROLE = 117.0845, COKE = 144, ALCLAD = 360;
const RESINE = PETROLE * 2 / 3;                                 // residu lourd (alternative) : 30 petrole -> 40 residu + 20 resine
const FUEL = (PETROLE - COKE / 4) * 4 / 3 * 2;                  // residu hors coke -> carburant dilue (50 -> 100)
const CAOUT_NET = 201.6 + 4.0958 - 20.4791;                     // oscillateurs + S63 - arrivee de S113
// boucle : caoutchouc recycle R (30 plastique + 30 carburant -> 60), plastique recycle Q (30 caoutchouc + 30 -> 60)
const R_REC = (CAOUT_NET - RESINE / 2 + FUEL) / 1.5, Q_REC = 2 * FUEL - R_REC;
const TYPES = {
  H: { nom: 'residu', recette: 'Recipe_Alternate_HeavyOilResidue_C', face: 'E', cadence: PETROLE / (4 * 30) },
  C: { nom: 'coke', recette: 'Recipe_PetroleumCoke_C', face: 'W', cadence: COKE / (2 * 120) },
  E: { nom: 'ferraille', recette: 'Recipe_Alternate_ElectroAluminumScrap_C', face: 'E', cadence: (2 * ALCLAD) / (3 * 300) },
  A: { nom: 'alumine', recette: 'Recipe_Alternate_SloppyAlumina_C', face: 'W', cadence: (2 * ALCLAD) * 0.6 / (2 * 240) },
  Cu: { nom: 'cuivre', recette: 'Recipe_Alternate_PureCopperIngot_C', face: 'W', cadence: (ALCLAD / 3) / (4 * 37.5) },
  RR: { nom: 'caoutchouc residuel', recette: 'Recipe_ResidualRubber_C', face: 'W', cadence: RESINE / 2 / (2 * 20) },
  Q: { nom: 'plastique', recette: 'Recipe_Alternate_Plastic_1_C', face: 'E', cadence: Q_REC / (4 * 60) },
  U: { nom: 'caoutchouc recycle', recette: 'Recipe_Alternate_RecycledRubber_C', face: 'W', cadence: R_REC / (5 * 60) },
};
const MELANGEUR = { recette: 'Recipe_Alternate_DilutedFuel_C', cadence: FUEL / 2 / (3 * 50) };

// --- geometrie (monde) ----------------------------------------------------------------------------------------
const XA = -212589, XE = XA + 1400, XW = XA - 1400;            // axe de la bande (v -150) et lignes a 14 m
const yk = (k) => 100599 - 1200 * k;                           // k0 au sud (u -110), k15 au nord (u 70)
const FL = { bas: 0, haut: 3200 };
const LZ = { B: 100, F: 500, H: 1100 };
const BANDE = {
  bas: { 0: 'H', 1: 'H', 2: 'H', 3: 'H', 4: 'C', 5: 'C', 6: 'E', 7: 'E', 8: 'E', 9: 'Cu', 10: 'Cu', 11: 'Cu', 12: 'Cu', 13: 'A', 14: 'A' },
  haut: { 0: 'Q', 1: 'Q', 2: 'Q', 3: 'Q', 4: 'RR', 5: 'RR', 6: 'U', 7: 'U', 8: 'U', 9: 'U', 10: 'U' },
};
const yawT = (t) => (TYPES[t].face === 'E' ? -90 : 90);
const offB = (t) => (TYPES[t].face === 'E' ? -200 : 200);       // convoyeurs ; tuyaux a l'oppose
const ref = (f, k) => A(f + ' raffinerie ' + k);
const LX = { E: XE, W: XW };
const SIDE = { 90: { W: 2, E: 3 }, '-90': { E: 2, W: 3 } };
// lignes : cote, niveau (B convoyeur +1, F fluide +5, H convoyeur +11 avec ascenseurs), sens du flux (convoyeurs),
// elements dans le sens du flux (convoyeurs) ou du sud au nord (fluides) : numero de raffinerie ou { nom, y } (relais)
const LIGNES = [
  { cle: 'bas coke', f: 'bas', cote: 'E', niveau: 'B', sens: 'N', items: [4, 5, 6, 7, 8] },
  { cle: 'bas lingots cuivre', f: 'bas', cote: 'E', niveau: 'B', sens: 'N', items: [9, 10, 11, 12] },
  { cle: 'bas petrole', f: 'bas', cote: 'E', niveau: 'F', items: [0, 1, 2, 3] },
  { cle: 'bas alumine', f: 'bas', cote: 'E', niveau: 'F', items: [6, 7, 8, { nom: 'relais', y: 87999 }, 13, 14] },
  { cle: 'bas resine', f: 'bas', cote: 'W', niveau: 'B', sens: 'S', items: [3, 2, 1, 0] },
  { cle: 'bas ferraille', f: 'bas', cote: 'W', niveau: 'B', sens: 'N', items: [6, 7, 8] },
  { cle: 'bas residu', f: 'bas', cote: 'W', niveau: 'F', items: [0, 1, 2, 3, 4, 5] },
  { cle: 'bas eau rendue', f: 'bas', cote: 'W', niveau: 'F', items: [6, 7, 8] },
  { cle: 'bas eau', f: 'bas', cote: 'W', niveau: 'F', items: [9, 10, 11, 12, 13, 14] },
  { cle: 'bas minerai cuivre', f: 'bas', cote: 'W', niveau: 'H', sens: 'N', items: [{ nom: 'tete', y: 101599 }, { nom: 'relais 0', y: 97999 }, { nom: 'relais 1', y: 93999 }, 9, 10, 11, 12] },
  // bauxite vers le nord, tete entre k12 et k13 (arrivee par l'ouest) : depuis un repartiteur au cap 90, l'ascenseur vers
  // l'entree monte de 4 m au lieu de descendre (refuse par le garde face a face, 28/11/2026) ; au cap -90 il descend
  { cle: 'bas bauxite', f: 'bas', cote: 'W', niveau: 'H', sens: 'N', items: [{ nom: 'tete', y: 85799 }, 13, 14] },
  { cle: 'haut caoutchouc', f: 'haut', cote: 'E', niveau: 'B', sens: 'S', items: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0] },
  { cle: 'haut carburant Q', f: 'haut', cote: 'E', niveau: 'F', items: [0, 1, 2, 3, { nom: 'relais 0', y: 93599 }, { nom: 'relais', y: 90999 }, { nom: 'traversee', y: 87399 }] },
  // resine a +11 m (le plastique passe a +1 m devant les R) : tete au sud, ascenseurs directs vers les entrees des R
  { cle: 'haut resine', f: 'haut', cote: 'W', niveau: 'H', sens: 'N', items: [{ nom: 'tete', y: 101599 }, { nom: 'relais', y: 98799 }, 4, 5] },
  { cle: 'haut plastique', f: 'haut', cote: 'W', niveau: 'B', sens: 'N', items: [0, 1, 2, 3, 6, 7, 8, 9, 10] },
  { cle: 'haut eau', f: 'haut', cote: 'W', niveau: 'F', items: [4, 5] },
  { cle: 'haut carburant U', f: 'haut', cote: 'W', niveau: 'F', items: [6, 7, 8, 9, 10, { nom: 'traversee', y: 87399 }] },
];
function elements(L) {
  return L.items.map((it) => {
    if (typeof it !== 'number') return { relais: true, nom: it.nom, y: it.y, key: L.cle + ' ' + it.nom };
    const t = BANDE[L.f][it], input = TYPES[t].face === L.cote;
    return { k: it, t, input, y: yk(it) + (L.niveau === 'F' ? -offB(t) : offB(t)), key: L.cle + ' ' + it };
  });
}
const el = (cle, k) => A(cle + ' ' + k);                         // element k (ou nom de relais) d'une ligne

// bout sud : melangeurs (cap 180 : entrees au sud a y +7 m, tuyaux a x +2 / +6 m ; carburant au nord a x +6 m, y -7,4 m)
const XB = [-214589, -212589, -210589], YB = 106599;
const Y_FUEL = 105199, Y_EAU_S = 108199, Y_RES_S = 108999, X_RES_O = -217589;
// extracteurs (emplacements de la base, mer a -17 m) et sens voulu de leur sortie ; colonne 12 m devant
const EXTR = {
  nord: { x: -215000, y: 87000, vers: [{ x: 0, y: 1 }, { x: 0, y: -1 }] },
  sud: { x: -215000, y: 107000, vers: [{ x: 0, y: 1 }] },
};
// tampon de l'eau rendue : pompe Mk2 a plat (flux vers l'ouest), tampon industriel a l'ouest de la ligne, base a +18 m :
// 12 m au moins au-dessus de la ligne servie (+5 m ; regle de l'utilisateur, 28/11/2026). Pose d'abord a +5 m, il s'est
// rempli face a l'extracteur nord (2 400 / 2 400) : sortie d'eau des ferrailles bloquee, toute la chaine arretee.
const POMPE_T = { x: -214689, y: 91199, z: 500 }, TAMPON = { x: -215589, y: 90399, z: 1800 };
// resine : repartiteur intelligent au bout sud, broyeur a l'ouest (entree a l'est), ascenseur vers le haut
const TRI = { x: XW, y: 103199, z: 100 }, BROYEUR = { x: XW - 2100, y: 103199, z: 0 }, MONTEE_R = { x: XW, y: 104399 };

// --- outils ---------------------------------------------------------------------------------------------------
// connecteur d'une jonction vers un voisin : a plat 0 ouest, 1 est, 2 sud, 3 nord ; debout EO 0 ouest, 1 est, 2 haut,
// 3 bas ; debout NS 0 sud, 1 nord, 2 haut, 3 bas
function vers(j, q) {
  const dx = q.x - j.x, dy = q.y - j.y;
  if (Math.abs(dx) < 50 && Math.abs(dy) < 50) return q.z > j.z ? 'Connection2' : 'Connection3';
  if (j.axe === 'NS') { if (Math.abs(dx) > Math.abs(dy)) throw new Error('jonction debout NS ' + JSON.stringify(j) + ' : voisin le long de x'); return dy > 0 ? 'Connection0' : 'Connection1'; }
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'Connection1' : 'Connection0';
  if (j.axe === 'EO') throw new Error('jonction debout EO ' + JSON.stringify(j) + ' : voisin le long de y');
  return dy > 0 ? 'Connection2' : 'Connection3';
}
// conduite : jonctions aux points (debout si un voisin est a la verticale), tuyaux de proche en proche ; debut / fin :
// [acteur, connecteur] ; renvoie les jonctions
async function conduite(cle, debut, pts, fin) {
  const vert = (a, b) => b && Math.abs(a.x - b.x) < 50 && Math.abs(a.y - b.y) < 50;
  const J = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], prev = pts[i - 1], next = pts[i + 1];
    let axe = null;
    if (vert(p, prev) || vert(p, next)) {
      const h = [prev, next, p.voisin].find((q) => q && !vert(p, q));
      axe = h ? (Math.abs(h.x - p.x) >= Math.abs(h.y - p.y) ? 'EO' : 'NS') : 'EO';
    }
    const j = Object.assign({}, p, { axe });
    j.actor = axe ? await P.debout(cle + ' ' + i, { x: p.x, y: p.y, z: p.z }, axe) : await P.build(cle + ' ' + i, REC.junction, { x: p.x, y: p.y, z: p.z }, 0);
    J.push(j);
  }
  if (debut) await P.link(cle + ' > 0', REC.pipe, debut[0], debut[1], J[0].actor, debut[2] || vers(J[0], debut[3]));
  for (let i = 1; i < J.length; i++) await P.link(cle + ' ' + (i - 1) + ' > ' + i, REC.pipe, J[i - 1].actor, vers(J[i - 1], J[i]), J[i].actor, vers(J[i], J[i - 1]));
  if (fin) await P.link(cle + ' > fin', REC.pipe, J[J.length - 1].actor, fin[2] || vers(J[J.length - 1], fin[3]), fin[0], fin[1]);
  return J;
}
// volume d'eau sous un point : premier volume proche qui accepte l'extracteur a blanc (garde dans l'etat)
async function volume(p) {
  st.eau = st.eau || {};
  const k = Math.round(p.x) + ',' + Math.round(p.y);
  if (st.eau[k]) return st.eau[k];
  const r = await call('scan', 'FGWaterVolume', { x: p.x, y: p.y, z: -1700 }, 300000, 40, {});
  for (const it of r.items || []) {
    // le fond peut refuser une molette et accepter l'autre (FGCDResourceIsTooShallow) : une molette suffit
    let bon = false;
    for (const sr of [0, 180, 90, 270]) {
      const t = await call('buildAim', REC.extractor, { x: p.x, y: p.y, z: 1000 }, { x: p.x, y: p.y, z: -1815 }, { dryRun: true, onActor: it.path, scrollRotation: sr });
      if (!(t.blocking && t.blocking.length)) { bon = true; break; }
    }
    if (!bon) continue;
    st.eau[k] = it.path; save();
    console.log('volume d\'eau', k, ':', short(it.path));
    return it.path;
  }
  throw new Error('aucun volume d\'eau n\'accepte d\'extracteur en ' + k);
}
// poteau alimente le plus proche (fils libres) a moins de 90 m, hors pieces de ce site
async function reseauProche(a) {
  if (!a || P.isPlan(a)) return null;
  const mine = new Set(Object.values(st.actors));
  const at = (await call('pose', a)).location;
  const items = (await call('scan', 'FGBuildablePowerPole', at, 9000, 60, {})).items.filter((i) => !mine.has(i.path));
  for (const it of items) {
    const p = await call('power', it.path);
    if (p.circuitId >= 0 && p.wires < p.maxWires) { console.log('reseau'.padEnd(44), short(it.path), 'a', Math.round(it.distance / 100), 'm, circuit', p.circuitId); return it.path; }
  }
  throw new Error('aucun poteau alimente a moins de 90 m de ' + short(a));
}

const PHASES = {
  async raffineries() {
    etiquettes(TAG, CIRC, 'role:raffinerie');
    for (const [f, B] of Object.entries(BANDE)) for (const [k, t] of Object.entries(BANDE[f])) await P.build(f + ' raffinerie ' + k, REC.refinery, { x: XA, y: yk(+k), z: FL[f] }, yawT(t));
  },
  async melangeurs() {
    etiquettes(TAG, CIRC, 'role:melangeur');
    for (const [i, x] of XB.entries()) await P.build('melangeur ' + i, REC.blender, { x, y: YB, z: 0 }, 180);
  },
  async recettes() {
    const L = [];
    for (const [f, B] of Object.entries(BANDE)) for (const [k, t] of Object.entries(B)) L.push([f + ' raffinerie ' + k, TYPES[t].recette, TYPES[t].cadence]);
    for (const i of XB.keys()) L.push(['melangeur ' + i, MELANGEUR.recette, MELANGEUR.cadence]);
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
        if (bon) { ok = t.actor; st.sortie = st.sortie || {}; st.sortie[id] = bon; console.log(key.padEnd(44), 'construit', short(t.actor), 'molette', sr, 'sortie', JSON.stringify(bon)); break; }
        if (out) console.log(key.padEnd(44), 'molette', sr, 'sortie vers (' + Math.round(out.normal.x * 100) / 100 + ', ' + Math.round(out.normal.y * 100) / 100 + '), retire');
        await call('dismantle', t.actor, true);
      }
      if (!ok) throw new Error(key + ' : aucune molette ne tourne la sortie dans un sens voulu');
      st.actors[key] = ok; save();
      const m = await call('machine', ok);
      if ((m.powerShards || 0) < 3) await call('addShards', ok, 3 - (m.powerShards || 0));
      await call('setClock', ok, 2.5);
    }
  },
  // lignes de la bande et branches vers les raffineries
  async lignes() {
    etiquettes(TAG, CIRC, 'role:ligne');
    for (const L of LIGNES) {
      const E = elements(L), z = FL[L.f] + LZ[L.niveau];
      if (L.niveau === 'F') {
        for (const e of E) e.actor = await P.build(e.key, REC.junction, { x: LX[L.cote], y: e.y, z }, 0);
        // du sud au nord : nord (3) -> sud (2) du suivant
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
  // eau : extracteur nord -> eau du bas (jonction du cuivre la plus proche, par l'ouest) ; extracteur sud -> melangeurs
  // (+9 m) puis eau des R (+37 m)
  async eau() {
    etiquettes(TAG, CIRC, 'role:eau');
    const col = (id) => { const e = EXTR[id], v = (st.sortie && st.sortie[id]) || e.vers[0]; return { x: e.x + 1200 * v.x, y: e.y + 1200 * v.y }; };
    // nord
    // cuivre k9-12 (face ouest) : tuyaux a y -2 m
    const cn = col('nord'), en = { x: EXTR.nord.x, y: EXTR.nord.y, z: -1460 };
    const cible = [9, 10, 11, 12].map((k) => ({ k, y: yk(k) - 200 })).sort((a, b) => Math.abs(a.y - cn.y) - Math.abs(b.y - cn.y))[0];
    const top = { x: cn.x, y: cn.y, z: 500, voisin: { x: XW, y: cible.y } };
    await conduite('eau nord', [A('extracteur nord'), 'FGPipeConnectionFactory', null, en], [{ x: cn.x, y: cn.y, z: -800, voisin: en }, top], [el('bas eau', cible.k), 'Connection0', null, { x: XW, y: cible.y }]);
    // sud : colonne -> jonctions de l'eau des melangeurs (+9 m) ; colonne -> relais (+37 m) -> eau des R (k0, par le sud)
    const cs = col('sud'), es = { x: EXTR.sud.x, y: EXTR.sud.y, z: -1460 };
    const J = await conduite('eau sud', [A('extracteur sud'), 'FGPipeConnectionFactory', null, es],
      [{ x: cs.x, y: cs.y, z: -800, voisin: es }, { x: cs.x, y: cs.y, z: 900, voisin: { x: XB[0] + 600, y: Y_EAU_S } }, { x: cs.x, y: cs.y, z: 3700, voisin: { x: cs.x, y: 103199 } }, { x: cs.x, y: 103199, z: 3700 }]);
    // eau des R (k4-5) : du relais, le long de la ligne ouest du haut a +37 m (au-dessus du plastique, sous la resine)
    await conduite('eau R', [J[3].actor, 'Connection3', null, { x: cs.x, y: 103199, z: 3700 }], [{ x: XW, y: 99999, z: 3700 }], [el('haut eau', 4), 'Connection2', null, { x: XW, y: yk(4) - 200 }]);
    const M = await conduite('eau melangeurs', [J[1].actor, 'Connection1', 'Connection0'], XB.map((x) => ({ x: x + 600, y: Y_EAU_S, z: 900 })));
    for (const [i, j] of M.entries()) await P.link('eau melangeurs > melangeur ' + i, REC.pipe, j.actor, 'Connection3', A('melangeur ' + i), 'PipeInputFactory1');
  },
  // residu : bout sud de la ligne du bas -> ouest -> sud -> jonctions devant les melangeurs ; carburant : sorties des
  // melangeurs -> colonne -> carburant des P (k2, par le sud) ; traversee du carburant au droit de k11 (haut, +37 m)
  async fluides() {
    etiquettes(TAG, CIRC, 'role:fluide');
    const R = await conduite('residu sud', [el('bas residu', 0), 'Connection2', null, { x: XW, y: yk(0) + 200, z: 500 }], [{ x: XW, y: 101599, z: 500 }, { x: X_RES_O, y: 101599, z: 500 }, { x: X_RES_O, y: 105299, z: 500 }, { x: X_RES_O, y: Y_RES_S, z: 500 }, ...XB.map((x) => ({ x: x + 200, y: Y_RES_S, z: 500 }))]);
    for (const i of XB.keys()) await P.link('residu > melangeur ' + i, REC.pipe, R[4 + i].actor, 'Connection3', A('melangeur ' + i), 'PipeInputFactory');
    const F = await conduite('carburant sud', null, [...XB.map((x) => ({ x: x + 600, y: Y_FUEL, z: 500 })), { x: XB[2] + 600, y: 101999, z: 500 }, { x: XB[2] + 600, y: 101999, z: 3700, voisin: { x: XE, y: yk(2) + 200 } }],
      [el('haut carburant Q', 0), 'Connection2', null, { x: XE, y: yk(0) + 200 }]);
    for (const i of XB.keys()) await P.link('melangeur ' + i + ' > carburant', REC.pipe, A('melangeur ' + i), 'PipeOutputFactory', F[i].actor, 'Connection2');
    await P.link('carburant traversee', REC.pipe, el('haut carburant Q', 'traversee'), 'Connection0', el('haut carburant U', 'traversee'), 'Connection1');
  },
  // eau rendue des raffineries de ferraille : k8 (ouest) -> pompe Mk2 -> tampon sureleve (+5 m) -> eau du bas (k9, ouest)
  async tampon() {
    etiquettes(TAG, CIRC, 'role:eau-rendue');
    const PO = await P.build('eau rendue pompe', REC.pump2, POMPE_T, 180);
    const T = await P.build('eau rendue tampon', REC.tank, TAMPON, 0);
    await P.link('eau rendue > pompe', REC.pipe, el('bas eau rendue', 8), 'Connection0', PO, 'Connection0');
    if (DRY) { console.log('tampon : connecteurs lus a la pose reelle'); return; }
    const tc = (await call('connections', T)).filter((c) => /Pipe|Connection/.test(c.name)).sort((a, b) => b.location.y - a.location.y).map((c) => c.name);
    await P.link('eau rendue pompe > tampon', REC.pipe, PO, 'Connection1', T, tc[0]);
    await P.link('eau rendue tampon > eau', REC.pipe, T, tc[tc.length - 1], el('bas eau', 9), 'Connection0');
  },
  // resine : bout sud de la ligne du bas -> tri (centre : vers le haut ; trop-plein, ouest : broyeur) -> ascenseur ->
  // tete de la resine du haut (repartiteur k0, par le sud)
  async resine() {
    etiquettes(TAG, CIRC, 'role:resine');
    const S = await P.build('resine tri', REC.smart, TRI, 90);
    const B = await P.build('resine broyeur', REC.sink, BROYEUR, -90);
    await P.link('resine bas > tri', REC.belt, el('bas resine', 0), 'Output1', S, 'Input1');
    await P.link('resine tri > broyeur', REC.belt, S, 'Output2', B, 'Input0');
    const T = require('./trajet-lib')({ P, call, REC });
    await T.trajet('resine montee', S, 'S', [{ x: MONTEE_R.x, y: MONTEE_R.y, z: 100 }, { x: MONTEE_R.x, y: MONTEE_R.y, z: 4300 }], el('haut resine', 'tete'), 'S');
    if (!DRY && !st.links['resine tri regles']) {
      const r = await call('smartRules', S, [{ item: 'any', output: 0 }, { item: 'overflow', output: 1 }]);
      st.links['resine tri regles'] = true; save();
      console.log('resine tri : regles'.padEnd(44), JSON.stringify(r).slice(0, 160));
    }
  },
  // pompes Mk2 : sortie de chaque extracteur (au plus bas, a portee de sa poussee), puis colonne ; colonne du carburant
  // (partie verticale, au plus bas : les melangeurs poussent 10 m)
  async pompes() {
    etiquettes(TAG, CIRC, 'role:pompe');
    if (DRY) { console.log('pompes : posees sur les tuyaux construits (pose reelle)'); return; }
    st.pompesZ = st.pompesZ || {};
    for (const [id, zHaut] of [['nord', 500], ['sud', 3700]]) {
      const e = EXTR[id], v = st.sortie[id], xy = { x: e.x + 1200 * v.x, y: e.y + 1200 * v.y };
      const k1 = 'eau ' + id + ' pompe 0';
      let z0 = st.pompesZ[k1];
      if (!st.actors[k1]) z0 = await P.pompeHaut(k1, REC.pump2, st.links['eau ' + id + ' > 0'], -1500, -800, true);
      if (z0 == null) throw new Error(k1 + ' : aucun point accepte sur la sortie de l\'extracteur');
      await P.pompesColonne('eau ' + id, xy, z0, z0 + 5000, zHaut);
    }
    const kc = 'carburant pompe 0';
    if (!st.actors[kc]) {
      const z = await P.pompeHaut(kc, REC.pump2, st.links['carburant sud 3 > 4'], 600, 1100, true);
      if (z == null) throw new Error(kc + ' : aucun point accepte sur la colonne');
    }
  },
  // poteaux Mk3 : un pour 4 raffineries par etage, 24 m a l'est de l'axe, en chaine ; relais vers le Mk3 « relais 1 » de
  // la ligne de l'observatoire (circuit 58) ; melangeurs, eau nord (extracteur, pompes, tampon), eau sud (extracteur,
  // pompes, broyeur)
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    const GR = { bas: [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14]], haut: [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10]] };
    for (const [f, G] of Object.entries(GR)) for (const [g, ks] of G.entries()) {
      const Pp = await P.build('poteau ' + f + ' ' + g, REC.pole, { x: XA + 2400, y: Math.round(ks.reduce((a, k) => a + yk(k), 0) / ks.length), z: FL[f] }, 0);
      await P.cables(ks.map((k) => [Pp, ref(f, k)]), () => 'poteau ' + f + ' ' + g);
    }
    const chaine = [];
    for (const [f, G] of Object.entries(GR)) for (let g = 1; g < G.length; g++) chaine.push([A('poteau ' + f + ' ' + (g - 1)), A('poteau ' + f + ' ' + g)]);
    chaine.push([A('poteau bas 0'), A('poteau haut 0')]);
    await P.cables(chaine, (a) => 'chaine ' + short(String(a)));
    const R0 = await P.build('poteau reseau', REC.pole, { x: -205300, y: 95000, z: 0 }, 0);
    const RELAIS1 = require('./courant-s90-state.json').actors['relais 1'];
    await P.cables([[A('poteau bas 1'), R0], [R0, RELAIS1]], (a) => 'reseau ' + short(String(a)));
    const pompes = (p) => Object.keys(st.actors).filter((x) => x.startsWith(p) && / pompe /.test(x)).map((x) => st.actors[x]);
    const PM = await P.build('poteau melangeurs', REC.pole, { x: -208189, y: YB, z: 0 }, 0);
    await P.cables([...XB.map((x, i) => [PM, A('melangeur ' + i)]), ...pompes('carburant').map((p) => [PM, p]), [PM, A('poteau bas 0')]], () => 'poteau melangeurs');
    const PN = await P.build('poteau eau nord', REC.pole, { x: -217000, y: 88400, z: 0 }, 0);
    await P.cables([[PN, A('extracteur nord')], [PN, A('eau rendue pompe')], ...pompes('eau nord').map((p) => [PN, p]), [PN, A('poteau bas 2')]], () => 'poteau eau nord');
    const PS = await P.build('poteau eau sud', REC.pole, { x: -216300, y: 105500, z: 0 }, 0);
    await P.cables([[PS, A('extracteur sud')], [PS, A('resine broyeur')], ...pompes('eau sud').map((p) => [PS, p]), [PS, PM]], () => 'poteau eau sud');
  },
  // piles sans fluide au-dessus de la bande (+64 m), pile.js en l'air, cap 90 (+lx vers le nord)
  async piles() {
    const { execFileSync } = require('child_process');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'machines,raccords,branches,ascenseurs,arrivees,collecteur,recettes,courant').split(',');
    const seule = opt('pile');
    for (const [nom, recette, y, dos, piles, etages, pas, espacement, arrivees, sensCol, , reseau, extra] of PILES) {
      if (seule && nom !== seule) continue;
      const res = st.actors[reseau];
      if (!res && !DRY) throw new Error(nom + ' : poteau du reseau ' + reseau + ' introuvable');
      const cfg = Object.assign({ nom: 's90-' + nom, recette, plateforme: { origine: { x: XA, y }, cap: 90, dessus: 6400 }, dos, centre: [0, 0], piles, etages, pas, espacement,
        enLAir: true, arrivees, collecteur: { sens: sensCol }, reseau: res }, extra || {});
      const file = path.join(__dirname, cfg.nom + '-config-state.json');
      fs.writeFileSync(file, JSON.stringify(cfg, null, 1));
      const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:pile-' + nom].join(',') });
      for (const s of etapes) {
        let out;
        try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile.js'), s, '--config', file].concat(DRY ? ['--dry'] : []), { encoding: 'utf8', maxBuffer: 64 << 20, env }); }
        catch (err) { out = String(err.stdout || '') + String(err.stderr || ''); console.log((nom + ' ' + s).padEnd(28), 'ECHEC', out.split('\n').filter((l) => l.trim()).slice(-3).join(' / ')); throw new Error(nom + ' ' + s); }
        const bad = out.split('\n').filter((l) => /NON|ECHEC|BLOQUANT|REFUSE/.test(l));
        console.log((nom + ' ' + s).padEnd(28), bad.length ? bad.slice(0, 3).join(' / ') : 'ok');
      }
    }
  },
  // cadences des machines des piles (pile.js pose a 100 %)
  async cadences() {
    for (const [nom, , , , , , , , , , cad] of PILES) {
      const s = pileState(nom);
      for (const [k, a] of Object.entries(s.machines || {})) {
        if (DRY) continue;
        if (st.links['cadence ' + nom + ' ' + k]) continue;
        await call('setClock', a, cad);
        st.links['cadence ' + nom + ' ' + k] = cad; save();
      }
      console.log(('cadence ' + nom).padEnd(44), Math.round(cad * 10000) / 100, '%');
    }
  },
  async verifie() {
    for (const [key, a] of Object.entries(st.actors)) {
      const free = (await call('connections', a)).filter((c) => !c.connected).map((c) => c.name);
      if (free.length) console.log(key.padEnd(44), 'libres :', free.join(' '));
    }
  },
};
// piles : nom, recette, y du centre, dos (cap 90 : '-y' = arrivees a l'est, 'y' = a l'ouest), piles, etages, pas (m),
// espacement (m), arrivees, sens du collecteur, cadence, poteau du reseau, options de pile.js
// fonderies : ferraille montee au bout nord, cote ouest ; lingots vers les assembleuses (sud). Assembleuses : lingots
// d'aluminium (fonderies) et de cuivre (bout nord de la bande, cote est). Faconneuses (oscillateurs isoles, montage des
// piles d'oscillateurs du nucleaire, oscillateurs.js) : caoutchouc (bout sud du haut, cote est), cristaux, limiteurs IA.
const UNE = [{ entree: 'Input0', hauteur: 2, sens: '+lx' }], DEUX = [...UNE, { entree: 'Input1', hauteur: 6, sens: '+lx' }];
const OSC = [{ entree: 'Input0', hauteur: -6, sens: '-lx', mode: 'ascenseur' }, { entree: 'Input3', hauteur: 6, sens: '-lx', mode: 'ascenseur' }, { entree: 'Input1', hauteur: -6, sens: '-lx', mode: 'ascenseur' }];
const PILES = [
  ['fonderies', 'Recipe_PureAluminumIngot_C', 86999, 'y', 2, 6, 12, 10, UNE, '+lx', (2 * ALCLAD / 2) / (12 * 30), 'poteau haut 2'],
  ['assembleuses', 'Recipe_AluminumSheet_C', 91799, '-y', 2, 6, 16, 10, DEUX, '+lx', ALCLAD / (12 * 30), 'poteau haut 1'],
  ['faconneuses', 'Recipe_Alternate_CrystalOscillator_C', 97499, '-y', 2, 8, 22, 14, OSC, '+lx', 28.8 / (16 * 1.875), 'poteau haut 0',
    { libres: ['Input2'], poteaux: [[-3, 24], [19, 24], [-3, 28, 70], [19, 28, 70]] }],
];
const pileState = (nom) => { const f = path.join(__dirname, 's90-' + nom + '-pile-state.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; };

// --- raccords internes (trajet-lib.js : relais entre les points ; point a la verticale du precedent = ascenseur vertical)
// Releve des piles (pile.js, cap 90 : +lx vers le nord) : fonderies, arrivee a l'ouest (x -214 889, 66 m) vers le nord, tete
// au sud (pile 0, y 87 599), collecteur a l'est (x -211 189, 65 m) vers le nord ; assembleuses, arrivees a l'est (x -209 989,
// 66 / 70 m) vers le sud, tete au nord (pile 0, y 91 199 / 90 799), collecteur a l'ouest vers le sud ; faconneuses, arrivees
// a l'est (x -211 284 a 58 et 54 m, -210 584 a 58 m) vers le nord, tetes au sud (pile 1), collecteur a l'ouest vers le sud.
//  - ferraille : bout nord de la ligne du bas (ouest) -> colonne en (-214 889 ; 88 999) entre le tampon et l'extracteur
//    nord, deux ascenseurs -> tete des fonderies par le sud ;
//  - lingots d'aluminium : sortie nord du collecteur des fonderies -> nord des piles (y 84 599) -> le long de x -209 989
//    a 66 m -> tete de l'arrivee 0 des assembleuses ;
//  - lingots de cuivre : bout nord de la ligne du bas (est) -> colonne en (-208 789 ; 85 799) -> 70 m, au-dessus des
//    lingots d'aluminium -> tete de l'arrivee 1 des assembleuses ;
//  - caoutchouc : bout sud de la ligne du haut (est) -> ascenseur au sud de k0 -> tete de l'arrivee 0 des faconneuses.
// Restent libres pour les liaisons du site : tetes du petrole (bas est, k0 par le sud), du minerai de cuivre (bas ouest,
// +11 m, y 101 599), de la bauxite (bas ouest, +11 m, y 85 799, par l'ouest), des arrivees 1 et 2 des faconneuses (cristaux
// de quartz, limiteurs IA) ; sorties des collecteurs des assembleuses (toles alclad) et des faconneuses (oscillateurs), bout
// nord du plastique (haut ouest), bout de l'arrivee 0 des faconneuses (caoutchouc en surplus, vers S63).
const W = (x, y, zm) => ({ x, y, z: Math.round(zm * 100) });
const tete = (nom, k) => pileState(nom).parts[k];
async function sortieCol(nom) {
  const s = pileState(nom);
  for (const k of Object.keys(s.parts || {}).filter((x) => x.startsWith('collecteur'))) if ((await call('connections', s.parts[k])).some((c) => c.direction === 'output' && !c.connected)) return s.parts[k];
  throw new Error(nom + ' : aucune sortie libre au collecteur');
}
const fait = (k) => !!st.links[k + ' > fin'];
const RACCORDS = {
  async ferraille(T) {
    await T.trajet('ferraille', el('bas ferraille', 8), 'N', [W(XW, 88999, 1), W(-214889, 88999, 1), W(-214889, 88999, 34), W(-214889, 89599, 34), W(-214889, 89599, 66)], tete('fonderies', 'arrivee 0 pile 0'), 'S');
  },
  async alu(T) {
    if (!fait('lingots alu')) await T.trajet('lingots alu', await sortieCol('fonderies'), 'N', [W(-211189, 84599, 65), W(-209989, 84599, 66), W(-209989, 87599, 66)], tete('assembleuses', 'arrivee 0 pile 0'), 'N');
  },
  async cuivre(T) {
    await T.trajet('lingots cuivre', el('bas lingots cuivre', 12), 'N', [W(XE, 85799, 1), W(-208789, 85799, 1), W(-208789, 85799, 40), W(-208789, 86399, 40), W(-208789, 86399, 70), W(-209989, 86399, 70)], tete('assembleuses', 'arrivee 1 pile 0'), 'N');
  },
  async caoutchouc(T) {
    await T.trajet('caoutchouc', el('haut caoutchouc', 0), 'S', [W(XE, 101799, 33), W(XE, 101799, 58)], tete('faconneuses', 'arrivee 0 pile 1'), 'S');
  },
  // couloir S113 (pile pile-s90-s113.json) : colonnes d'ascenseurs bras contre bras entre 58-65 m et les etages de la pile ;
  // oscillateurs le long de x -214 589 (203 m) puis de y 107 799 jusqu'a leur relais par l'ouest ; alclad le long de
  // x -214 289 (207 m, 4 m au-dessus), meme approche ; limiteurs de 211 m le long de x -210 389, colonne au sud de la tete
  // de l'arrivee 2 des faconneuses ; caoutchouc de 215 m, colonne en (-209 689 ; 104 799), entree est de 'caoutchouc 1'
  async osc113(T) {
    if (!fait('osc S113')) await T.trajet('osc S113', await sortieCol('faconneuses'), 'S', [W(-214589, 99799, 65), W(-214589, 99799, 203), W(-214589, 107799, 203)], A('couloir S90 osc'), 'O');
  },
  async alclad113(T) {
    if (!fait('alclad S113')) await T.trajet('alclad S113', await sortieCol('assembleuses'), 'S', [W(-214289, 93599, 65), W(-214289, 93599, 207), W(-214289, 107799, 207)], A('couloir S90 alclad'), 'O');
  },
  async limiteurs113(T) {
    await T.trajet('limiteurs S113', A('couloir S90 limiteurs'), 'N', [W(-210389, 104299, 211), W(-210389, 100799, 211), W(-210389, 100799, 58)], tete('faconneuses', 'arrivee 2 pile 1'), 'S');
  },
  async caoutchouc113(T) {
    await T.trajet('caoutchouc S113', A('couloir S90 caoutchouc'), 'N', [W(-210889, 104799, 215), W(-209689, 104799, 215), W(-209689, 104799, 58), W(-209689, 101799, 58)], A('caoutchouc 1'), 'E');
  },
};
PHASES.raccords = async () => {
  const noms = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : Object.keys(RACCORDS);
  etiquettes(TAG, CIRC, 'role:raccord');
  const T = require('./trajet-lib')({ P, call, REC });
  for (const n of noms) {
    if (!RACCORDS[n]) throw new Error('raccord inconnu : ' + n + ' (' + Object.keys(RACCORDS).join(', ') + ')');
    console.log('--- ' + n);
    await RACCORDS[n](T);
  }
};

// --- gisements du site --------------------------------------------------------------------------------------------
// Petrole : puits g387 (BP_ResourceNode86, normal, 300 m3/min a 250 % ; le plan en prend 117) sur la plage a 335 m au
// nord-ouest. Extracteur au cap -90 (sortie a l'est, 7,6 m, +1,75 m) ; tuyau a -10 m au-dessus de la mer le long de
// y 78 058 jusqu'a x -211 189 (14 m a l'est de l'axe, 33 m au nord du bout de la bande), colonne jusqu'a +9 m (pompe Mk2
// au pied : la poussee du puits ne monte que de 10 m), puis vers le sud a +9 m au-dessus de la ligne d'alumine (+5 m)
// jusqu'au connecteur nord de la jonction du petrole de k3. Courant : poteau du puits et relais vers le poteau eau nord.
// Pompe de l'extracteur nord ramenee en Mk1 (utilisateur, 29/11/2026 : « le principe c'est que la sortie du tampon soit
// prioritaire sur l'extracteur d'eau car pousse plus fort ») : la Mk2 au pied de la colonne (-13 m, 50 m de refoulement,
// eau poussee jusqu'a ~39 m) mettait tout le reseau de l'eau du bas sous une pression plus forte que celle du tampon (+20 m)
// et que la sortie d'eau des raffineries de ferraille (10 m) : eau rendue bloquee, chaine de l'alclad arretee. La Mk2 est
// demontee, le tuyau refait a sa place ; une Mk1 (20 m de refoulement) posee vers -7 m sur la colonne, a portee de la
// poussee de l'extracteur (-15 + 10 m), monte l'eau a ~13 m : au-dessus des raffineries (+5 m), sous le tampon.
PHASES['pompe-nord-mk1'] = async () => {
  etiquettes(TAG, CIRC, 'role:pompe');
  const k2 = 'eau nord pompe 0', mk2 = st.actors[k2];
  if (mk2 && /PipelinePumpMk2/.test(mk2)) {
    const cs = await call('connections', mk2), cin = cs.find((c) => c.name === 'Connection0'), cout = cs.find((c) => c.name === 'Connection1');
    const bas = cin.to.slice(0, cin.to.lastIndexOf('.')), haut = cout.to.slice(0, cout.to.lastIndexOf('.'));
    const nb = cin.to.split('.').pop(), nh = cout.to.split('.').pop();
    console.log('Mk2', short(mk2), ': dessous', short(bas) + '.' + nb, '| dessus', short(haut) + '.' + nh);
    if (DRY) return;
    // le jeu ressoude les deux moities du tuyau quand on demonte la pompe (constate le 29/11/2026 : un tuyau neuf de la
    // sortie de l'extracteur a la jonction de -8 m) : aucun raccord a poser
    await call('dismantle', mk2, true);
    delete st.actors[k2]; save();
  }
  const k1 = 'eau nord pompe mk1';
  if (!st.actors[k1]) {
    // centre de la pompe (4 m de long, entree 2 m dessous) entre -5,5 et -3,5 m : entree a portee de l'extracteur (-5 m),
    // pompe degagee de la jonction de -8 m ; eau montee a ~16 m au plus
    const z = await P.pompeHaut(k1, REC.pump1, st.links['eau nord 0 > 1'], -550, -350, true);
    if (z == null) throw new Error(k1 + ' : aucun point accepte entre -5,5 et -3,5 m sur ' + short(String(st.links['eau nord 0 > 1'])));
  }
  await P.cables([[A('poteau eau nord'), A(k1)]], () => 'poteau eau nord');
};
const PUITS = { node: 'BP_ResourceNode86', x: -229054, y: 78058, cap: -90 };
PHASES.petrole = async () => {
  etiquettes(TAG, CIRC, 'role:petrole');
  const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
  const node = PREFIX + PUITS.node, at = (await call('pose', node)).location;
  if (!st.actors.puits) {
    const r = await call('buildAim', 'Recipe_OilPump_C', { x: at.x, y: at.y, z: at.z + 1000 }, at, { dryRun: DRY, scrollRotation: PUITS.cap, onActor: node });
    P.report('puits', r);
    if (r.built) {
      st.actors.puits = r.actor; save();
      await call('addShards', r.actor, 3);
      await call('setClock', r.actor, 2.5);
    }
  }
  const out = st.actors.puits ? (await call('connections', st.actors.puits)).find((c) => /Pipe|Factory/.test(c.name)) : { location: { x: at.x + 760, y: at.y, z: at.z + 175 }, name: 'FGPipeConnectionFactory' };
  if (st.actors.puits) console.log('sortie du puits'.padEnd(44), out.name, JSON.stringify(out.location), JSON.stringify(out.normal));
  const Y = PUITS.y;
  const pts = [W(-226054, Y, -10), W(-221054, Y, -10), W(-216054, Y, -10), W(XE, Y, -10), Object.assign(W(XE, Y, 9), { voisin: { x: XE, y: 83000 } }),
    W(XE, 83000, 9), W(XE, 88000, 9), W(XE, 93000, 9), W(XE, 95299, 9)];
  await conduite('petrole', [st.actors.puits, out.name, null, out.location], pts, [el('bas petrole', 3), 'Connection3', null, { x: XE, y: yk(3) + 200 }]);
  if (!DRY && !st.actors['petrole pompe 0']) {
    const z = await P.pompeHaut('petrole pompe 0', REC.pump2, st.links['petrole 3 > 4'], -950, -550, true);
    if (z == null) throw new Error('petrole pompe 0 : aucun point accepte au pied de la colonne');
  }
  etiquettes(TAG, CIRC, 'role:courant');
  const PP = await P.build('poteau puits', REC.pole, { x: -227054, y: Y + 1500, z: -1500 }, 0);
  const PR = await P.build('poteau puits relais', REC.pole, { x: -222000, y: 84000, z: 0 }, 0);
  await P.cables([[PP, st.actors.puits], [PP, PR], [PR, A('poteau eau nord')], [A('poteau bas 3'), A('petrole pompe 0')]], (a) => 'petrole ' + short(String(a)));
};

// Bauxite g316 (BP_ResourceNode596, pure, 238 m, derriere une crete de 270 m) et cuivre g360 (BP_ResourceNode83_UAID...,
// impur, 163 m, sur l'arche de S113) : foreuses Mk3 a 250 % (foreuses.js --nom s90 : 596@135, sortie au sud-ouest ;
// 83_UAID...@180, sortie a l'ouest), lignes en l'air tracees par routeur-air.js (A* sur une grille de 4 m et 2 m, relief et
// rochers de la base geographique : TRACER_AGENT=geo ; batiments lus en jeu) : relais aux virages et aux bouts des
// ascenseurs, convoyeurs droits a plat, ascenseurs verticaux. Premier relais R0 8 m devant la sortie (cale sur la grille
// du but) ; arrivee : cuivre par l'est de la tete du minerai (bas ouest, +11 m, y 101 599), bauxite par l'ouest de la
// tete de la bauxite (y 85 799). Courant : cuivre sur le Mk1 alimente a 11 m (circuit 58), bauxite par une chaine de Mk3.
const FOREUSES = () => require('./foreuses-s90-state.json');
const TRACES = {
  // la foreuse est dans un creux : relief a 165 m 12 m a l'ouest de sa sortie (164,5 m), 184 m a 64 m ; R0 12 m devant, a
  // 169 m (convoyeur de 4,5 m de montee sur 12 m)
  cuivre: { gisement: '83_UAID_40B076DF2F79FBE101_1618730935', dep: { x: -161616, y: 112799, z: 16900, cap: 2 }, deDir: 'O',
    box: { x0: -161616 - 400 * 136, y0: 112799 - 400 * 40, x1: -157616, y1: 112799 + 400 * 14, z0: -100, z1: 21900 },
    but: { x0: -212789, x1: -211989, y0: 101599, y1: 101599, z: 1100, sortie: 2, col: { x: XW + 100, y: 101599, d: { x: -1, y: 0 } } },
    vers: () => el('bas minerai cuivre', 'tete'), versDir: 'E',
    // trace a la main (le routeur n'aboutissait pas en 10 min sur cette boite) le long de y 112 799, sur les coupes de la
    // base geographique : plateau jusqu'a 198 m (pointe a 80 m a l'ouest de la foreuse), falaise a 180 m a l'ouest, plage
    // a -8 / -3 m au-dela de x -183 000 : ascenseur de 33 m a 28 m de la foreuse, plateau a 202 m, descente de 4
    // ascenseurs de 47,75 m (ecarts de 8 m vers l'ouest) a x -184 016, mer a 11 m jusqu'a x -207 389 (8 m a l'est du poteau
    // des melangeurs), vers le nord jusqu'a y 101 599, entree est de la tete
    // descente : une colonne de 4 ascenseurs bras contre bras sous le relais du plateau (trajet-lib colonne() ; la premiere
    // version, en escalier relais / ascenseur / convoyeur de 8 m, refaite le 28/11/2026 a la demande de l'utilisateur)
    points: [W(-162416, 112799, 169), W(-162416, 112799, 202), W(-184016, 112799, 202), W(-184016, 112799, 11), W(-186416, 112799, 11),
      W(-207389, 112799, 11), W(-207389, 101599, 11), W(-210789, 101599, 11)] },
  bauxite: { gisement: '596', dep: { x: -178499, y: 46199, z: 23900, cap: 1 }, deDir: 'O',
    box: { x0: -178499 - 400 * 110, y0: 46199 - 400 * 10, x1: -178499 + 400 * 12, y1: 46199 + 400 * 112, z0: -100, z1: 29900 },
    but: { x0: -217389, x1: -215789, y0: 85799, y1: 85799, z: 1100, sortie: 0, col: { x: XW - 100, y: 85799, d: { x: 1, y: 0 } } },
    vers: () => el('bas bauxite', 'tete'), versDir: 'O',
    // trace a la main sur les coupes de la base geographique le long de y 46 199 : crete jusqu'a 240 m sur 72 m a l'ouest de
    // la foreuse, falaise, piton de 52 m a x -197 133 / -198 733, puis mer : ascenseur de 8 m sur R0, crete a 247 m, descente
    // de 4 ascenseurs de 47,06 m (ecarts de 8 m vers l'ouest) a x -193 933 jusqu'a 58,75 m, au-dessus du piton et de la mer
    // jusqu'a x -217 389 (50 m a l'ouest de l'axe de la bande), vers le sud jusqu'a y 83 799, ascenseur jusqu'a 11 m, entree
    // ouest de la tete
    // descente : une colonne de 4 ascenseurs bras contre bras sous le relais de la crete (refaite le 28/11/2026, comme le
    // cuivre)
    points: [W(-178499, 46199, 247), W(-193933, 46199, 247), W(-193933, 46199, 58.75), W(-196333, 46199, 58.75), W(-217389, 46199, 58.75),
      W(-217389, 83799, 58.75), W(-217389, 83799, 11), W(-217389, 85799, 11)],
    // courant : Mk2 alimente du plateau (circuit 58, 295 m au nord-est, 244 m) -> 3 Mk3 en l'air au-dessus du relief -> foreuse
    reseau: '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk2_C_2145967437',
    poteaux: [W(-167163, 64649, 245), W(-170564, 58099, 245), W(-173966, 51549, 246)] },
};
// trace <cuivre|bauxite> : chemin calcule hors pose, garde dans l'etat (st.traces) ; pose <nom> : relais, convoyeurs,
// ascenseurs (trajet-lib), puis courant
PHASES.trace = async () => {
  if (process.env.TRACER_AGENT !== 'geo') throw new Error('releve de terrain : lancer avec TRACER_AGENT=geo');
  const nom = process.argv[3], D = TRACES[nom];
  if (!D) throw new Error('trace <' + Object.keys(TRACES).join('|') + '>');
  const Rt = require('./routeur-air');
  const t0 = Date.now();
  const M = await Rt.monde(D.box, new Set());
  console.log('monde', nom, Math.round((Date.now() - t0) / 1000), 's');
  const r = Rt.route(M, D.dep, D.but, { max: 2000000 });
  const pts = Rt.relais(M, r.path);
  st.traces = st.traces || {};
  st.traces[nom] = pts.map(({ x, y, z, lift }) => ({ x, y, z, lift }));
  save();
  let len = 0, prev = D.dep;
  for (const q of pts) { len += Math.hypot(q.x - prev.x, q.y - prev.y) + Math.abs(q.z - prev.z); prev = q; }
  console.log(nom + ' : ' + pts.length + ' relais, ' + pts.filter((q) => q.lift).length + ' ascenseurs, ' + Math.round(len / 100) + ' m, ' + r.explores + ' cases, ' + Math.round((Date.now() - t0) / 1000) + ' s');
  console.log(pts.map((q) => (q.lift ? '^' : '') + [q.x, q.y, q.z].map((v) => Math.round(v / 100)).join(',')).join(' > '));
};
PHASES.pose = async () => {
  const nom = process.argv[3], D = TRACES[nom];
  if (D && D.points) { st.traces = st.traces || {}; st.traces[nom] = D.points; }
  if (!D || !st.traces || !st.traces[nom]) throw new Error('pose <nom> : trace d\'abord (' + Object.keys(TRACES).join('|') + ')');
  etiquettes(TAG, CIRC, 'role:' + nom);
  const F = (FOREUSES()[D.gisement] || {}).foreuse;
  if (!F && !DRY) throw new Error('foreuse ' + D.gisement + ' absente de foreuses-s90-state.json');
  const T = require('./trajet-lib')({ P, call, REC });
  await T.trajet(nom, F, D.deDir, [{ x: D.dep.x, y: D.dep.y, z: D.dep.z }, ...st.traces[nom].map(({ x, y, z }) => ({ x, y, z }))], D.vers(), D.versDir);
  etiquettes(TAG, CIRC, 'role:courant');
  if (D.reseau && !D.poteaux) await P.cables([[F, D.reseau]], () => 'foreuse ' + nom);
  if (D.poteaux) {
    const Q = [];
    for (const [i, p] of D.poteaux.entries()) Q.push(await P.build('poteau ' + nom + ' ' + i, REC.pole, p, 0));
    const ch = [D.reseau, ...Q, F];
    await P.cables(ch.slice(1).map((b, i) => [ch[i], b]), (a) => 'chaine ' + nom + ' ' + short(String(a)));
  }
};
TRACES.cuivre.reseau = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145228095'; // Mk1 a 11 m, circuit 58

// --- couloir S90 <-> S113 (utilisateur, 28/11/2026 : « go pour le couloir S113 ») ----------------------------------------
// Tronc du plan (445 m) : vers S113, toles alclad 360 et oscillateurs 28,8 (suite vers S165) ; de S113, caoutchouc 20,5 et
// limiteurs IA 28,8 (venus de S126). Une pile plate sur poteaux empilables poses en l'air (pile-convoyeurs.js, layouts/
// pile-s90-s113.json) le long de y 108 799, du bout sud de S90 (x -209 389) au noeud S113 (x -163 390), 10 colonnes au
// pas de 51 m, pied a 200 m : au-dessus de la mer et du plateau (192 m au plus). Etages espaces de 4 m (1, 3, 5, 7) pour
// que les lignes se croisent pres de S90 sans se toucher : oscillateurs 203 m, alclad 207, limiteurs 211, caoutchouc 215.
// Relais d'extremite : cote S90, 10 m au nord de la colonne 0, decales de 5 m vers l'ouest par ligne (montage des tetes
// du tronc de S165) ; cote S113, sur l'axe a l'est de la colonne 9, decales de 5 m : bouts libres (alclad, oscillateurs)
// et tetes libres (caoutchouc, limiteurs) pour les couloirs du noeud. Raccords cote S90 (trajet-lib, colonnes
// d'ascenseurs bras contre bras) : collecteurs des assembleuses et des faconneuses (65 m) -> pile ; pile -> tete de
// l'arrivee 2 des faconneuses (limiteurs, 58 m) et relais 'caoutchouc 1' (entree est, 58 m).
const COULOIR = { y: 108799, x0: -209389, pas: 5111, n: 10, base: 20000 };
const zEtage = (e) => COULOIR.base + 300 + 200 * (e - 1);
const CL = [
  // id, etage, sens (vers S113 : 'aller' ; vers S90 : 'retour'), rang des relais
  ['osc', 1, 'aller', 0], ['alclad', 3, 'aller', 1], ['limiteurs', 5, 'retour', 2], ['caoutchouc', 7, 'retour', 3],
];
PHASES.couloir = async () => {
  etiquettes(TAG, CIRC, 'role:couloir-s113');
  const xc = (i) => COULOIR.x0 + COULOIR.pas * i, xe = xc(COULOIR.n - 1);
  const lignes = [];
  for (const [id, e, sens, rang] of CL) {
    const z = zEtage(e);
    // cote S90 : aller = tete (sortie au sud, vers la colonne 0) ; retour = relais d'arrivee (entree au sud, sortie au nord)
    const s90 = await P.build('couloir S90 ' + id, REC.merger, { x: xc(0) - 500 * rang, y: COULOIR.y - 1000, z }, sens === 'aller' ? 90 : -90);
    // cote S113 : aller = bout (entree a l'ouest, sortie libre a l'est) ; retour = tete (sortie a l'ouest, entrees libres)
    const s113 = await P.build('couloir S113 ' + id, REC.merger, { x: xe + 1000 + 500 * rang, y: COULOIR.y, z }, sens === 'aller' ? 0 : 180);
    lignes.push(sens === 'aller'
      ? { id, etage: e, entree: 0, sortie: COULOIR.n - 1, de: short(String(s90)) + '.Output1', a: short(String(s113)) + '.Input1' }
      : { id, etage: e, entree: COULOIR.n - 1, sortie: 0, de: short(String(s113)) + '.Output1', a: short(String(s90)) + '.Input1' });
  }
  const plan = { nom: 's90-s113', colonnes: [...Array(COULOIR.n).keys()].map((i) => ({ x: Math.round(xc(i)), y: COULOIR.y, base: COULOIR.base })), lignes };
  if (DRY) { console.log(JSON.stringify(plan, null, 1)); return; }
  fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-s90-s113.json'), JSON.stringify(plan, null, 1) + '\n');
  console.log('plan de pile : layouts/pile-s90-s113.json (' + plan.colonnes.length + ' colonnes, ' + lignes.length + ' lignes)');
};

// bande : tout le bas niveau d'un coup (a blanc, le controle porte sur l'ensemble)
PHASES.bande = async () => { for (const p of ['raffineries', 'melangeurs', 'lignes', 'fluides', 'resine']) await PHASES[p](); };

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node s90.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
