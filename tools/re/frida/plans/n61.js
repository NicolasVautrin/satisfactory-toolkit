// Site N61 O195 du plan s-site1-cop-rf : un module de cristaux de quartz (passe 1 : Pure Quartz Crystal en raffinerie,
// 67,5 quartz brut + 37,5 eau -> 52,5 cristaux), production du site 144 /min -> 3 raffineries a 91,4 % (cadences calees).
// Intrants du plan : quartz brut 185,1 du gisement g122 (N140 O194) par N108 O195 (nord) ; eau 103 m3/min de la mer au sud
// (lien du plan : (-184 302 ; -44 175), niveau -17,7 m). Sortie : cristaux vers N26 O195 (sud) puis S11, S63, S90 (oscillateurs
// de S90 ; 144 de N61 + 216 de N108 a venir). Utilisateur, 28/11/2026 : « tu respecte le plan » (sites et couloirs).
// Au point du plan, plaine plate a -3 m, mer 100 m au sud : bande de 3 raffineries le long du nord-sud (axe x -193 000, pas
// 12 m, k0 au sud), plancher a 0 m, faces a l'ouest (yaw 90 : entrees a l'ouest, sorties a l'est) ; lignes a 14 m de part et
// d'autre (convoyeurs +1 m, tuyaux +5 m) :
//  - ouest : quartz brut du nord vers le sud (tete libre au nord, entree par l'arriere), repartiteurs devant chaque raffinerie ;
//    eau du sud vers le nord (jonctions), depuis un extracteur a 250 % au bord de la mer (-193 000 ; -49 000), pompe Mk2 ;
//  - est : collecteur des cristaux vers le sud, bout libre au sud (raccord au couloir N61 -> N26).
// Courant : chaine de Mk3 en l'air a 5 m depuis le Mk1 2146998777 (circuit 58, 310 m au sud-ouest), par l'extracteur.
// Phases : raffineries | recettes | extracteur | lignes | eau | pompes | courant | verifie (--dry : a blanc).
// Etat : n61-state.json (non versionne). Etiquettes : module:n61, circuit:n61.
'use strict';

const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'n61-state.json'), dry: DRY, nom: 'site N61 O195', appel: call });
const { st, save, A } = P;
const TAG = 'module:n61', CIRC = 'circuit:n61';
Object.assign(REC, { refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C' });

const CRISTAUX = 144, RECETTE = 'Recipe_Alternate_PureQuartzCrystal_C', N = 3;
const CADENCE = CRISTAUX / (N * 52.5);
// --- geometrie (monde, uu) --------------------------------------------------------------------------------------------
const XA = -193000, XW = XA - 1400, XE = XA + 1400;
const yk = (k) => -60000 - 1200 * k;                           // k0 au sud
const FL = 0, ZB = FL + 100, ZF = FL + 500;
const YAW = 90;                                                 // faces a l'ouest : entrees a l'ouest, sorties a l'est
const TETE = { x: XW, y: yk(N - 1) + 200 - 1200, z: ZB };      // tete du quartz brut, 12 m au nord du dernier repartiteur
const BOUT = { x: XE, y: yk(0) + 200 + 1200, z: ZB };          // bout des cristaux, 12 m au sud du premier collecteur
const EXTR = { x: -193000, y: -49000, vers: [{ x: 0, y: -1 }] }; // emplacement valide de la base (lac, -17,7 m), sortie au nord
const MK1 = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2146998777';
const POTEAUX = [[-210500, -39500], [-205000, -42000], [-199500, -44500], [-194500, -47000], [-194500, -53000], [-195000, -58500]];
const ref = (k) => A('raffinerie ' + k);

// connecteur d'une jonction vers un voisin : a plat 0 ouest, 1 est, 2 sud, 3 nord ; debout EO 0 ouest, 1 est, 2 haut,
// 3 bas ; debout NS 0 sud, 1 nord, 2 haut, 3 bas (repris de s90.js)
function vers(j, q) {
  const dx = q.x - j.x, dy = q.y - j.y;
  if (Math.abs(dx) < 50 && Math.abs(dy) < 50) return q.z > j.z ? 'Connection2' : 'Connection3';
  if (j.axe === 'NS') { if (Math.abs(dx) > Math.abs(dy)) throw new Error('jonction debout NS : voisin le long de x'); return dy > 0 ? 'Connection0' : 'Connection1'; }
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'Connection1' : 'Connection0';
  if (j.axe === 'EO') throw new Error('jonction debout EO : voisin le long de y');
  return dy > 0 ? 'Connection2' : 'Connection3';
}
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
async function volume(p) {
  st.eau = st.eau || {};
  const k = Math.round(p.x) + ',' + Math.round(p.y);
  if (st.eau[k]) return st.eau[k];
  const r = await call('scan', 'FGWaterVolume', { x: p.x, y: p.y, z: -1700 }, 300000, 40, {});
  for (const it of r.items || []) {
    for (const sr of [0, 180, 90, 270]) {
      const t = await call('buildAim', REC.extractor, { x: p.x, y: p.y, z: 1000 }, { x: p.x, y: p.y, z: -1815 }, { dryRun: true, onActor: it.path, scrollRotation: sr });
      if (!(t.blocking && t.blocking.length)) { st.eau[k] = it.path; save(); console.log('volume d\'eau', k, ':', short(it.path)); return it.path; }
    }
  }
  throw new Error('aucun volume d\'eau n\'accepte d\'extracteur en ' + k);
}

const PHASES = {
  async raffineries() {
    etiquettes(TAG, CIRC, 'role:raffinerie');
    for (let k = 0; k < N; k++) await P.build('raffinerie ' + k, REC.refinery, { x: XA, y: yk(k), z: FL }, YAW);
  },
  async recettes() {
    for (let k = 0; k < N; k++) {
      const key = 'raffinerie ' + k, a = st.actors[key];
      if (DRY) { console.log(('recette ' + key).padEnd(44), RECETTE, Math.round(CADENCE * 1000) / 10, '%'); continue; }
      if (!a || st.links['recette ' + key]) continue;
      const r = await call('setRecipe', a, RECETTE);
      await call('setClock', a, CADENCE);
      st.links['recette ' + key] = r.recipe || true; save();
      console.log(('recette ' + key).padEnd(44), r.recipe, Math.round(CADENCE * 1000) / 10, '%');
    }
  },
  async extracteur() {
    etiquettes(TAG, CIRC, 'role:eau');
    const key = 'extracteur';
    if (st.actors[key]) return;
    const W = await volume(EXTR);
    if (DRY) { P.report(key, await call('buildAim', REC.extractor, { x: EXTR.x, y: EXTR.y, z: 1000 }, { x: EXTR.x, y: EXTR.y, z: -1815 }, { dryRun: true, onActor: W })); return; }
    let ok = null;
    for (const sr of [0, 90, 180, 270]) {
      const t = await call('buildAim', REC.extractor, { x: EXTR.x, y: EXTR.y, z: 1000 }, { x: EXTR.x, y: EXTR.y, z: -1815 }, { onActor: W, scrollRotation: sr });
      if (!t.built) { console.log(key.padEnd(44), 'molette', sr, 'NON construit', JSON.stringify(t.blocking || [])); continue; }
      const out = (await call('connections', t.actor)).find((c) => c.direction === 'output' || /Factory/.test(c.name));
      if (out && EXTR.vers.some((v) => out.normal.x * v.x + out.normal.y * v.y > 0.9)) { ok = t.actor; st.sortieZ = out.location.z; console.log(key.padEnd(44), 'construit', short(t.actor), 'molette', sr); break; }
      await call('dismantle', t.actor, true);
    }
    if (!ok) throw new Error(key + ' : aucune molette ne tourne la sortie vers le nord');
    st.actors[key] = ok; save();
    const m = await call('machine', ok);
    if ((m.powerShards || 0) < 3) await call('addShards', ok, 3 - (m.powerShards || 0));
    await call('setClock', ok, 2.5);
  },
  // quartz brut (ouest, vers le sud) : tete -> repartiteurs k2, k1, k0 (sortie est -> Input0) ; cristaux (est, vers le sud) :
  // raffineries -> fusionneurs k2, k1, k0 (entree ouest) -> bout ; eau (ouest, du sud au nord) : jonctions k0, k1, k2
  async lignes() {
    etiquettes(TAG, CIRC, 'role:ligne');
    const tete = await P.build('quartz tete', REC.merger, TETE, 90);
    const S = [];
    for (let k = N - 1; k >= 0; k--) S.push([k, await P.build('quartz ' + k, REC.splitter, { x: XW, y: yk(k) + 200, z: ZB }, 90)]);
    await P.link('quartz tete > ' + S[0][0], REC.belt, tete, 'Output1', S[0][1], 'Input1');
    for (let i = 1; i < S.length; i++) await P.link('quartz ' + S[i - 1][0] + ' > ' + S[i][0], REC.belt, S[i - 1][1], 'Output1', S[i][1], 'Input1');
    for (const [k, s] of S) await P.link('quartz ' + k + ' > raffinerie', REC.belt, s, 'Output3', ref(k), 'Input0');
    const M = [];
    for (let k = N - 1; k >= 0; k--) M.push([k, await P.build('cristaux ' + k, REC.merger, { x: XE, y: yk(k) + 200, z: ZB }, 90)]);
    const bout = await P.build('cristaux bout', REC.merger, BOUT, 90);
    for (let i = 1; i < M.length; i++) await P.link('cristaux ' + M[i - 1][0] + ' > ' + M[i][0], REC.belt, M[i - 1][1], 'Output1', M[i][1], 'Input1');
    await P.link('cristaux ' + M[M.length - 1][0] + ' > bout', REC.belt, M[M.length - 1][1], 'Output1', bout, 'Input1');
    for (const [k, m] of M) await P.link('raffinerie ' + k + ' > cristaux', REC.belt, ref(k), 'Output1', m, 'Input2');
    const J = [];
    for (let k = 0; k < N; k++) J.push(await P.build('eau ' + k, REC.junction, { x: XW, y: yk(k) - 200, z: ZF }, 0));
    for (let k = 1; k < N; k++) await P.link('eau ' + (k - 1) + ' > ' + k, REC.pipe, J[k - 1], 'Connection3', J[k], 'Connection2');
    for (let k = 0; k < N; k++) await P.link('eau ' + k + ' > raffinerie', REC.pipe, J[k], 'Connection1', ref(k), 'PipeInputFactory');
  },
  // extracteur -> colonne debout 12 m devant (sortie a -14,6 m) -> +5 m -> vers le nord le long de x -193 000 -> ouest ->
  // jonction k0 (par le sud)
  async eau() {
    etiquettes(TAG, CIRC, 'role:eau');
    const cx = EXTR.x, cy = EXTR.y - 1200, en = { x: EXTR.x, y: EXTR.y, z: -1460 };
    await conduite('eau conduite', [A('extracteur'), 'FGPipeConnectionFactory', null, en],
      [{ x: cx, y: cy, z: -800, voisin: en }, { x: cx, y: cy, z: ZF }, { x: cx, y: -54400, z: ZF }, { x: cx, y: -58600, z: ZF }, { x: XW, y: -58600, z: ZF }],
      [A('eau 0'), 'Connection2', null, { x: XW, y: yk(0) - 200 }]);
  },
  // pompe Mk2 sur la partie verticale de la colonne (l'extracteur pousse 10 m, la ligne est 19,6 m au-dessus de sa sortie)
  async pompes() {
    etiquettes(TAG, CIRC, 'role:pompe');
    if (DRY) { console.log('pompes : posees sur les tuyaux construits (pose reelle)'); return; }
    if (st.actors['eau pompe']) return;
    // sur le tuyau de l'extracteur au pied de la colonne (-14,6 -> -8 m), comme a S90 : sur la colonne, sous -4,6 m (portee
    // de la poussee de l'extracteur), la jonction du pied (-8 m) ne laisse pas la place
    const z = await P.pompeHaut('eau pompe', REC.pump2, st.links['eau conduite > 0'], -1500, -800, true);
    if (z == null) throw new Error('eau pompe : aucun point accepte sur la colonne');
  },
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    const Q = [];
    for (const [i, [x, y]] of POTEAUX.entries()) Q.push(await P.build('poteau ' + i, REC.pole, { x, y, z: 500 }, 0));
    const ch = [MK1, ...Q];
    await P.cables(ch.slice(1).map((b, i) => [ch[i], b]), (a) => 'chaine ' + short(String(a)));
    const p4 = Q[3], p6 = Q[Q.length - 1];
    const cibles = [[p4, A('extracteur')], [p4, A('eau pompe')], ...[...Array(N).keys()].map((k) => [p6, ref(k)])];
    await P.cables(cibles.filter(([, b]) => b), (a) => 'poteau ' + short(String(a)));
  },
  async verifie() {
    for (let k = 0; k < N; k++) {
      const a = ref(k);
      if (!a) { console.log('raffinerie', k, 'absente'); continue; }
      const m = await call('machine', a);
      console.log(('raffinerie ' + k).padEnd(20), Math.round((m.productivity || 0) * 100) + ' %', 'cadence', Math.round((m.currentPotential || 0) * 1000) / 10 + ' %', m.power && m.power.hasPower ? 'courant' : 'SANS COURANT');
    }
  },
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node n61.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
