// Acide sulfurique du module 4 (utilisateur, 13/11/2026 : « construis les 3 raffineries supplementaires au dessus des
// raffineries existantes », « ajoute les 3 raffineries ») : les dechets s'accumulaient au module 4, ses 8 melangeurs
// d'uranium non fissile manquant d'acide sulfurique (2 a 7 m3 en entree, 10 a 38 %) ; les 10 raffineries de l'ouest
// (reseau des modules 2 a 4, 500 m3/min) tournaient a 100 %, sorties vides. 15 centrales au module 4 a 250 % : environ
// 375 dechets/min, 150 m3/min d'acide sulfurique, 3 raffineries.
// Etage du dessus (+32 m, regle des etages de l'utilisateur : raffineries a 0 et +32 m) au-dessus des raffineries de
// x -1 112, -1 100, -1 088 (y -2 318), meme cap, meme montage que l'etage du bas :
//  - soufre : sortie sud libre (Output3) du repartiteur du bas de chaque raffineriee (11 m) -> ascenseur de 22 m ->
//    fusionneur relais (33 m, sortie au nord) -> convoyeur de 4 m -> Input0 ;
//  - eau : jonction du bas de x -1 078 (sortie sud libre, 5 m) -> colonne montante (tuyau, 32 m sur 8 m) -> jonction
//    haute (y -2 294, 37 m) -> rangee de jonctions hautes vers l'ouest -> tuyau de 14 m vers chaque entree (au sud) ;
//  - acide : sortie nord de chaque raffinerie -> jonction haute (y -2 332, 37 m) -> rangee vers l'est -> jonction de
//    descente (y -2 342) -> collecteur du bas, jonction de x -1 078 (entree nord libre).
// Tous les tuyaux arrivent face au connecteur (pas d'epingle). Le collecteur du bas (13 raffineries, 650 m3/min) aura
// besoin d'une seconde sortie (tuyau Mk2 : 600 au plus) : phase suivante, a faire.
// usage : node sulfurique-m4.js plan | pose [--dry] | verifie
// Etat : sulfurique-m4-state.json (non versionne) ; etiquettes circuit:acide-sulfurique-m4 (client.js).
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const LOG = (...a) => console.log(...a); // trace du chantier

const argv = process.argv.slice(2);
const phase = argv[0] || 'plan';
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'sulfurique-m4-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const REC = { refinery: 'Recipe_OilRefinery_C', merger: 'Recipe_ConveyorAttachmentMerger_C', lift: 'Recipe_ConveyorLiftMk6_C', belt: 'Recipe_ConveyorBeltMk6_C', junction: 'Recipe_PipelineJunction_Cross_C', pipe: 'Recipe_PipelineMK2_C' };
const SOFT = 'FGCDEncroachingSoftClearance', OK = [SOFT, 'FGCDInvalidFloor'];
const Z = 3200; // etage du dessus : +32 m
// raffineries du bas (positions relevees dans la base) et leurs repartiteurs de soufre (sortie sud libre)
const BAS = [
  { k: 'R1', x: -111200, rep: 'Build_ConveyorAttachmentSplitter_C_2143669728' },
  { k: 'R2', x: -110000, rep: 'Build_ConveyorAttachmentSplitter_C_2143669716' },
  { k: 'R3', x: -108800, rep: 'Build_ConveyorAttachmentSplitter_C_2143669697' },
];
const EAU_BAS = PRE + 'Build_PipelineJunction_Cross_C_2143678111';   // jonction d'eau du bas, x -1 078 (Connection2 libre)
const ACIDE_BAS = PRE + 'Build_PipelineJunction_Cross_C_2143666866'; // collecteur du bas, x -1 078 (Connection3 libre)
const POTEAUX = [PRE + 'Build_PowerPoleMk3_C_2147012640', PRE + 'Build_PowerPoleMk3_C_2147012616', PRE + 'Build_PowerPoleMk3_C_2147012623'];

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? 'valide (essai)' : 'NON construit';
  LOG(key.padEnd(30), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : '') + (r.snapped ? ' accroches=' + JSON.stringify(r.snapped.map((s) => s && short(s))) : ''));
}
// pose : essai a blanc d'abord ; sol absent et degagement souple acceptes seuls, tout autre refus arrete
async function build(key, recipe, at, yaw) {
  if (st.actors[key]) return st.actors[key];
  const pre = await call('build', recipe, at, yaw, { dryRun: true });
  const autres = (pre.blocking || []).filter((b) => !OK.includes(b));
  if (autres.length) { report(key, pre); throw new Error(key + ' : refuse ' + JSON.stringify(pre.blocking)); }
  if (DRY) { report(key, pre); return null; }
  const r = await call('build', recipe, at, yaw, { ignore: OK });
  report(key, r);
  if (!r.built) throw new Error(key + ' : non construit');
  st.actors[key] = r.actor; save();
  return r.actor;
}
async function link(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { LOG(key.padEnd(30), DRY ? 'a construire (bout pas encore pose)' : 'SAUTE (bout absent)'); return null; }
  const r = await call('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({ dryRun: DRY }, opts || {}));
  report(key, r);
  if (DRY) return null;
  if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : non pose ou bout non accroche ' + JSON.stringify(r).slice(0, 300));
  st.links[key] = r.actor; save();
  return r.actor;
}

const PHASES = {
  async plan() {
    for (const b of BAS) LOG(b.k, 'raffinerie', b.x, -231800, Z, '| relais soufre', b.x + 200, -230400, Z + 100, '| jonctions eau', b.x - 200, -229400, Z + 500, '/ acide', b.x - 200, -233200, Z + 500);
    LOG('colonne d\'eau : jonction du bas', short(EAU_BAS), '-> jonction haute', -107800, -229400, Z + 500);
    LOG('descente d\'acide : jonction haute', -107800, -234200, Z + 500, '-> collecteur du bas', short(ACIDE_BAS));
  },
  async pose() {
    etiquettes('circuit:acide-sulfurique-m4', 'module:4');
    // 1. raffineries
    for (const b of BAS) await build(b.k, REC.refinery, { x: b.x, y: -231800, z: Z }, 0);
    // 2. soufre : relais au-dessus de la sortie sud du repartiteur du bas, ascenseur, convoyeur vers l'entree
    for (const b of BAS) {
      const M = await build(b.k + ' relais soufre', REC.merger, { x: b.x + 200, y: -230400, z: Z + 100 }, -90);
      await link(b.k + ' montee soufre', REC.lift, PRE + b.rep, 'Output3', M, 'Input1', { snapTolerance: 400 });
      await link(b.k + ' soufre', REC.belt, M, 'Output1', st.actors[b.k], 'Input0');
    }
    // 3. eau : jonctions hautes (y -2 294, 37 m), colonne montante, rangee, entrees
    const JE = await build('eau haut', REC.junction, { x: -107800, y: -229400, z: Z + 500 }, 0);
    for (const b of BAS) await build(b.k + ' eau', REC.junction, { x: b.x - 200, y: -229400, z: Z + 500 }, 0);
    await link('eau montee', REC.pipe, EAU_BAS, 'Connection2', JE, 'Connection3');
    await link('eau haut > R3', REC.pipe, JE, 'Connection0', st.actors['R3 eau'], 'Connection1');
    await link('eau R3 > R2', REC.pipe, st.actors['R3 eau'], 'Connection0', st.actors['R2 eau'], 'Connection1');
    await link('eau R2 > R1', REC.pipe, st.actors['R2 eau'], 'Connection0', st.actors['R1 eau'], 'Connection1');
    for (const b of BAS) await link(b.k + ' entree eau', REC.pipe, st.actors[b.k + ' eau'], 'Connection3', st.actors[b.k], 'PipeInputFactory');
    // 4. acide : jonctions hautes (y -2 332, 37 m), rangee vers l'est, descente au collecteur du bas
    for (const b of BAS) await build(b.k + ' acide', REC.junction, { x: b.x - 200, y: -233200, z: Z + 500 }, 0);
    const JD = await build('acide descente', REC.junction, { x: -107800, y: -234200, z: Z + 500 }, 0);
    for (const b of BAS) await link(b.k + ' sortie acide', REC.pipe, st.actors[b.k], 'PipeOutputFactory', st.actors[b.k + ' acide'], 'Connection2');
    await link('acide R1 > R2', REC.pipe, st.actors['R1 acide'], 'Connection1', st.actors['R2 acide'], 'Connection0');
    await link('acide R2 > R3', REC.pipe, st.actors['R2 acide'], 'Connection1', st.actors['R3 acide'], 'Connection0');
    await link('acide R3 > descente', REC.pipe, st.actors['R3 acide'], 'Connection1', JD, 'Connection0');
    await link('acide descente > collecteur', REC.pipe, JD, 'Connection2', ACIDE_BAS, 'Connection3');
    if (DRY) return;
    // 5. recette, cadence 100 %, courant
    for (const b of BAS) {
      const R = st.actors[b.k];
      const r = await call('setRecipe', R, 'Recipe_SulfuricAcid_C');
      await call('setClock', R, 1);
      if (!st.links[b.k + ' courant']) {
        let ok = null;
        for (const P of POTEAUX) {
          const p = await call('power', P);
          if (p.wires >= p.maxWires) continue;
          try { const w = await call('wire', R, P); ok = { P, w }; break; } catch (e) { LOG(b.k, 'cable vers', short(P), 'refuse :', e.message.slice(0, 80)); }
        }
        if (!ok) throw new Error(b.k + ' : aucun poteau ne prend le cable');
        st.links[b.k + ' courant'] = short(ok.P); save();
      }
      const m = await call('machine', R);
      LOG(b.k.padEnd(30), 'recette', r.recipe, '| cadence', Math.round(m.pendingPotential * 100) + '%', '| courant', m.power && m.power.hasPower, '| poteau', st.links[b.k + ' courant']);
    }
  },
  async verifie() {
    for (const [k, a] of Object.entries(st.actors)) {
      const free = (await call('connections', a)).filter((c) => !c.connected && !/Power/.test(c.name)).map((c) => c.name);
      LOG(k.padEnd(30), short(a), free.length ? 'libres : ' + free.join(' ') : 'tout raccorde');
    }
  },
};
if (!PHASES[phase]) { console.error('usage : node sulfurique-m4.js plan | pose [--dry] | verifie'); process.exit(2); }
PHASES[phase]().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
