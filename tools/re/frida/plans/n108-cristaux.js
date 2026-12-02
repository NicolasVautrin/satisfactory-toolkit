// Module de cristaux de quartz de N108 O195 (plan s-site1-cop-rf : cqz 216 /min, 144 vers S90 O198 + 72 vers S10 O219 ;
// quartz brut 277,7 de N140 O194 = g122 par l'epine). Utilisateur, 02/12/2026 : oscillateurs de S90 a moitie (quartz : 144
// de N61 seulement), barres d'uranium de S165 / S222 a moitie ; « go pour les deux », « ok go » sur l'hologramme n108 v4.
// Emplacement de l'hologramme n108 (n108-plan.js) : 5 dernieres places (k11-15) de l'etage haut (77 m, cap 180) de la
// bande est de la 4e rangee (u -330). Repere de l'hologramme : u vers le nord, v vers l'est (m).
// Lignes du module par le bout est (k15) : la partie fer de la bande (k0-10, a venir) garde ses lignes depuis l'epine.
//  - entrees au nord (u -316) : repartiteurs (+1 m, face a Input0) de k15 vers k11, tete 14 m apres k15 ; eau (+5 m,
//    jonctions face a PipeInputFactory), jonction d'arrivee 8 m apres k15 ;
//  - sorties au sud (u -344) : fusionneurs (+1 m) de k11 vers k15, bout libre a l'est ;
//  - courant : un Mk3 10 m au sud des sorties, relie au Mk3 2145643414 de la chaine de g304 (x -1722).
// Phases : raffineries | recettes | lignes | courant | eau | courantEau | quartz | cristaux | n61 | verifie  [--dry]
// Etat : n108-cristaux-state.json (non versionne). Etiquettes : module:n108-cristaux, circuit:n108-cristaux.
'use strict';

const fs = require('fs');
const path = require('path');
const client = require('./client');
const { short, etiquettes } = client;
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'n108-cristaux-state.json'), dry: DRY, nom: 'cristaux de quartz N108', appel: client.call });
const { st, save, A } = P;
const call = client.call;
const TAG = 'module:n108-cristaux', CIRC = 'circuit:n108-cristaux';
const CQZ = 'ligne:cqz:N108O195>S90O198', QUARTZ = 'ligne:RawQuartz:N140O194>N108O195';
Object.assign(REC, { refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C' });
const AIR = { ignore: ['FGCDInvalidFloor'] };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';

const W = (u, v, zm) => ({ x: Math.round(-194509 + 100 * v), y: Math.round(-107947 - 100 * u), z: Math.round(zm * 100) });
const U = (y) => -(y + 107947) / 100, V = (x) => (x + 194509) / 100;
const U0 = -330, Z = 77, KS = [11, 12, 13, 14, 15], VK = (k) => 22 + 12 * k;
const UE = U0 + 14, US = U0 - 14;
const RECETTE = 'Recipe_Alternate_PureQuartzCrystal_C', CAD = 216 / (5 * 52.5);
const RESEAU = PRE + 'Build_PowerPoleMk3_C_2145643414';
// eau : extracteur (u, v), lac, hauteur de la conduite (m), relais de la conduite vers le nord (u, v)
const EAU = { u: -545, v: 198, lac: 'FGWaterVolume51_3', z: 88, route: [[-490, 220], [-440, 220], [-390, 220], [-340, 220]] };
const raf = (k) => A('raffinerie ' + k);

const PHASES = {
  async raffineries() {
    etiquettes(TAG, CIRC, 'role:raffinerie');
    for (const k of KS) await P.build('raffinerie ' + k, REC.refinery, W(U0, VK(k), Z), 180);
    if (DRY) return;
    // connecteurs de la premiere : Input0 / Output1 a v - 2, PipeInputFactory a v + 2 ; entrees au nord, sorties au sud
    const cs = await call('connections', raf(11)), c = (n) => cs.find((x) => x.name === n);
    const ok = (n, dv, nord) => { const x = c(n); return x && Math.abs(V(x.location.x) - (VK(11) + dv)) < 1 && (U(x.location.y) > U0) === nord; };
    if (!ok('Input0', -2, true) || !ok('PipeInputFactory', 2, true) || !ok('Output1', -2, false)) {
      for (const x of cs) console.log('  ', x.name.padEnd(20), 'u', U(x.location.y).toFixed(1), 'v', V(x.location.x).toFixed(1), 'z', (x.location.z / 100).toFixed(1));
      throw new Error('connecteurs de la raffinerie 11 inattendus');
    }
  },
  async recettes() {
    for (const k of KS) {
      const a = raf(k);
      if (!a || DRY || st.links['recette ' + k]) continue;
      const r = await call('setRecipe', a, RECETTE);
      await call('setClock', a, CAD);
      st.links['recette ' + k] = r.recipe || true; save();
    }
    console.log('recettes'.padEnd(44), RECETTE, Math.round(CAD * 1000) / 10, '%');
  },
  async lignes() {
    etiquettes(TAG, CIRC, 'role:ligne');
    const S = (k) => A('quartz ' + k), M = (k) => A('cristaux ' + k), J = (k) => A('eau ' + k);
    // entrees (repartiteurs au cap 180, sortie 3 au sud vers la raffinerie), de k15 vers k11
    for (const k of KS) await P.build('quartz ' + k, REC.splitter, W(UE, VK(k) - 2, Z + 1), 180);
    const tete = await P.build('quartz tete', REC.merger, W(UE, VK(15) - 2 + 14, Z + 1), 180);
    await P.link('quartz tete > 15', REC.belt, tete, 'Output1', S(15), 'Input1');
    for (const k of KS.slice(1).reverse()) await P.link('quartz ' + k + ' > ' + (k - 1), REC.belt, S(k), 'Output1', S(k - 1), 'Input1');
    for (const k of KS) await P.link('quartz > raffinerie ' + k, REC.belt, S(k), 'Output3', raf(k), 'Input0');
    // sorties (fusionneurs au cap 0, entree 3 au nord depuis la raffinerie), de k11 vers k15
    for (const k of KS) await P.build('cristaux ' + k, REC.merger, W(US, VK(k) - 2, Z + 1), 0);
    for (const k of KS) await P.link('raffinerie ' + k + ' > cristaux', REC.belt, raf(k), 'Output1', M(k), 'Input3');
    for (const k of KS.slice(0, -1)) await P.link('cristaux ' + k + ' > ' + (k + 1), REC.belt, M(k), 'Output1', M(k + 1), 'Input1');
    // eau : jonctions a plat (0 ouest, 1 est, 2 sud, 3 nord), arrivee 8 m apres k15, de l'est vers l'ouest
    for (const k of KS) await P.build('eau ' + k, REC.junction, W(UE, VK(k) + 2, Z + 5), 0);
    const ja = await P.build('eau arrivee', REC.junction, W(UE, VK(15) + 2 + 8, Z + 5), 0);
    await P.link('eau arrivee > 15', REC.pipe, ja, 'Connection0', J(15), 'Connection1');
    for (const k of KS.slice(1).reverse()) await P.link('eau ' + k + ' > ' + (k - 1), REC.pipe, J(k), 'Connection0', J(k - 1), 'Connection1');
    for (const k of KS) await P.link('eau > raffinerie ' + k, REC.pipe, J(k), 'Connection2', raf(k), 'PipeInputFactory');
  },
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    const pp = await P.build('poteau', REC.pole, W(US - 10, VK(13), Z), 0, AIR);
    if (DRY) return;
    await P.cables(KS.map((k) => [pp, raf(k)]), () => 'poteau');
    await P.cables([[pp, RESEAU]], () => 'reseau');
    console.log('courant'.padEnd(44), 'circuit', (await call('power', pp)).circuitId);
  },
  // eau (155 m3/min) : la « mer (-1490 ; -805) » du plan n'existe pas (scan du 02/12 : deux volumes trop petits ou trop peu
  // profonds a l'est) ; lac FGWaterVolume51_3 (300 x 217 m, -18 m) au sud, rive nord a (u -545 ; v 198) : extracteur a 250 %
  // sortie au nord (molette 0) ; colonne de jonctions debout (axe nord-sud : 0 sud, 1 nord, 2 haut, 3 bas) a pompes Mk2
  // 6 m au nord de la sortie, jusqu'a 88 m ; conduite (jonctions a plat : 2 sud, 3 nord, 0 ouest, 1 est) vers le nord le
  // long de v 220 (butte de 40 m sous le bout est du module), coin (-300 ; 220), jonction (-300 ; 212), arrivee par le nord
  async eau() {
    etiquettes(TAG, CIRC, 'role:eau');
    const k = 'eau extracteur';
    if (!st.actors[k]) {
      const p = W(EAU.u, EAU.v, 0);
      const r = await call('buildAim', REC.extractor, { x: p.x, y: p.y, z: 1000 }, { x: p.x, y: p.y, z: -2000 }, { dryRun: DRY, onActor: PRE + EAU.lac, scrollRotation: 0 });
      P.report(k, r);
      if (r.built) { st.actors[k] = r.actor; save(); }
    }
    if (st.actors[k] && !DRY && !st.links['cadence ' + k]) {
      await call('addShards', st.actors[k], 3);
      const m = await call('setClock', st.actors[k], 2.5);
      st.links['cadence ' + k] = true; save();
      console.log(('cadence ' + k).padEnd(44), Math.round(m.pendingPotential * 1000) / 10, '%');
    }
    const s = st.actors[k] && !DRY ? (await call('connections', st.actors[k])).find((c) => c.name === 'FGPipeConnectionFactory') : null;
    if (s && s.normal.y > -0.9) throw new Error('sortie de l\'extracteur tournee vers ' + JSON.stringify(s.normal));
    const o = s ? s.location : Object.assign(W(EAU.u + 4.6, EAU.v, 0), { z: -1600 });
    const F = { x: Math.round(o.x), y: Math.round(o.y - 600) }, z0 = Math.round(o.z);
    const niveaux = [z0, 2000, 5400, EAU.z * 100], col = [];
    for (const [j, z] of niveaux.entries()) col.push(await P.debout('eau colonne ' + j, { x: F.x, y: F.y, z }, 'NS'));
    await P.link('eau extracteur > colonne', REC.pipe, st.actors[k], 'FGPipeConnectionFactory', col[0], 'Connection0');
    for (let j = 1; j < col.length; j++) await P.link('eau colonne ' + (j - 1) + ' > ' + j, REC.pipe, col[j - 1], 'Connection2', col[j], 'Connection3');
    await P.pompesColonne('eau colonne', F, z0, z0 + 1000, EAU.z * 100);
    let prev = col[col.length - 1], prevC = 'Connection1';
    for (const [u, v] of EAU.route) {
      const j = await P.build('eau relais ' + u, REC.junction, W(u, v, EAU.z), 0);
      await P.link('eau > relais ' + u, REC.pipe, prev, prevC, j, 'Connection2');
      prev = j; prevC = 'Connection3';
    }
    // dernier relais -> arrivee par le sud, dans la foulee de la conduite (8 m vers l'ouest, 6 m plus bas). Utilisateur,
    // 02/12/2026 : « pourquoi tu crees ce decrochage, tu pourrais etre plus direct » (premiere pose : relais 30 m plus au
    // nord, coin, retour vers le sud par la face nord de l'arrivee)
    await P.link('eau relais > arrivee', REC.pipe, prev, 'Connection3', A('eau arrivee'), 'Connection2');
  },
  // courant de l'eau : un Mk3 a mi-hauteur de la colonne (35 m, a portee de l'extracteur et des pompes), relie au poteau du
  // circuit principal le plus proche (moins de 95 m)
  async courantEau() {
    etiquettes(TAG, CIRC, 'role:courant');
    const c0 = A('eau colonne 0');
    const at = c0 && !DRY ? (await call('pose', c0)).location : W(EAU.u - 10.6, EAU.v, 0);
    const pp = await P.build('eau poteau', REC.pole, { x: Math.round(at.x - 800), y: Math.round(at.y), z: 3500 }, 0, AIR);
    if (DRY) return;
    const pieces = Object.keys(st.actors).filter((x) => x === 'eau extracteur' || x.startsWith('eau colonne pompe ')).map((x) => st.actors[x]);
    await P.cables(pieces.map((x) => [pp, x]), () => 'eau poteau');
    if (!st.wires['eau reseau']) {
      const principal = (await call('power', RESEAU)).circuitId, p = (await call('pose', pp)).location;
      let best = null;
      for (const it of (await call('scan', 'FGBuildablePowerPole', p, 9500, 60, {})).items || []) {
        if (it.path.endsWith(short(pp))) continue;
        const d = Math.hypot(it.location.x - p.x, it.location.y - p.y, it.location.z - p.z);
        if (best && d >= best.d) continue;
        const pw = await call('power', it.path);
        if (pw.circuitId === principal && pw.wires < pw.maxWires) best = { d, path: it.path };
      }
      if (!best) throw new Error('aucun poteau du circuit principal a moins de 95 m du poteau de l\'eau');
      console.log('eau reseau'.padEnd(44), short(best.path), Math.round(best.d / 100) + ' m');
      await P.cables([[pp, best.path]], () => 'eau reseau');
      st.wires['eau reseau'] = true; save();
    }
    console.log('eau courant'.padEnd(44), 'circuit', (await call('power', pp)).circuitId);
  },
  // quartz brut (277,7) : repartiteur sur la ligne « quartz » de l'epine (etage 2, 95 m ; troncon c18 (u -282) > c19 (u -319),
  // flux vers le sud), 14 m apres c18 ; sortie est -> le long de u -296 a 95 m (ecart entre les rangees 3 et 4, 14 m au sud
  // de la branche sud-est) jusqu'a v 214 -> colonne jusqu'a la tete -> tete du module par le nord (entree 2)
  async quartz() {
    etiquettes(TAG, CIRC, 'role:quartz', QUARTZ);
    const ep = JSON.parse(fs.readFileSync(path.join(__dirname, 'pile-n108-epine-state.json'), 'utf8'));
    const belt = ep.lignes.quartz[19];
    if (!st.actors['quartz prise']) {
      const at = W(-296, 6, 95), vise = { x: at.x, y: at.y, z: at.z + 300 };
      const pre = await call('buildAim', REC.splitter, vise, at, { onActor: belt, dryRun: true });
      console.log('quartz prise'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '', short(belt));
      if (DRY) return;
      if (pre.blocking && pre.blocking.length) throw new Error('quartz prise refusee');
      const r = await call('buildAim', REC.splitter, vise, at, { onActor: belt });
      if (!r.built) throw new Error('quartz prise non construite ' + JSON.stringify(r).slice(0, 200));
      st.actors['quartz prise'] = r.actor; save();
      console.log('quartz prise'.padEnd(44), 'construit', short(r.actor));
    }
    const TM = require('./trajet-lib')({ P, call, REC });
    const tete = A('quartz tete'), i2 = tete && !DRY ? (await call('connections', tete)).find((c) => c.name === 'Input2') : null;
    const zt = i2 ? i2.location.z / 100 : Z + 1;
    await TM.trajet('quartz brut', A('quartz prise'), 'E', [W(-296, 16, 95), W(-296, 214, 95), Object.assign({ col: true }, W(-296, 214, zt))], tete, 'N');
  },
  // cristaux (216) : bout est des sorties (fusionneur 15) -> v 226 a 78 m -> le long de v 226 vers le nord (au-dessus de la
  // butte de 35-42 m, sous la conduite d'eau a 88 m) jusqu'a u -277 -> colonne jusqu'a 135 m -> le long de u -277 vers l'ouest
  // (25 m au-dessus de la branche sud-est) -> tete libre de la ligne « cristaux-quartz » de l'epine (etage 22, entree est)
  async cristaux() {
    etiquettes(TAG, CIRC, 'role:cristaux', CQZ);
    const TM = require('./trajet-lib')({ P, call, REC });
    const TETE = PRE + 'Build_ConveyorAttachmentMerger_C_2145789533';
    await TM.trajet('cristaux sortie', A('cristaux 15'), 'E',
      [W(US, 226, Z + 1), W(-277, 226, Z + 1), Object.assign({ col: true }, W(-277, 226, 135)), W(-277, 180, 135), W(-277, 135, 135), W(-277, 90, 135), W(-277, 45, 135)], TETE, 'E');
  },
  // cristaux vers S90 : bout libre de la ligne « cristaux-quartz » de l'epine (fusionneur 2145789511, u -460, 135 m, sortie
  // vers l'ouest) -> colonne jusqu'a 40 m (au-dessus des raffineries de N61, 31 m) -> vers l'est au nord de N61 jusqu'a v 50
  // -> vers le sud le long de v 50 (10 m a l'est de la pile N61 -> S90) -> colonne jusqu'a 13 m -> fusionneur pose sur le
  // troncon c0 > c1 de la ligne « cristaux » de la pile N61 -> S90 (etage 1, 13 m), entree est
  async n61() {
    etiquettes(TAG, CIRC, 'role:cristaux', CQZ);
    const BOUT = PRE + 'Build_ConveyorAttachmentMerger_C_2145789511';
    const belt = JSON.parse(fs.readFileSync(path.join(__dirname, 'pile-n61-s90-state.json'), 'utf8')).lignes.cristaux[1];
    if (!st.actors['cristaux N61']) {
      const at = W(-545, 40.1, 13), vise = { x: at.x, y: at.y, z: at.z + 300 };
      const pre = await call('buildAim', REC.merger, vise, at, { onActor: belt, dryRun: true });
      console.log('cristaux N61'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '', short(belt));
      if (DRY) return;
      if (pre.blocking && pre.blocking.length) throw new Error('fusionneur sur la ligne de N61 refuse');
      const r = await call('buildAim', REC.merger, vise, at, { onActor: belt });
      if (!r.built) throw new Error('fusionneur sur la ligne de N61 non construit ' + JSON.stringify(r).slice(0, 200));
      st.actors['cristaux N61'] = r.actor; save();
      console.log('cristaux N61'.padEnd(44), 'construit', short(r.actor));
    }
    // relais 11 m a l'ouest du bout (les relais de fin des autres lignes de l'epine s'empilent a v -4), colonne jusqu'a 40 m
    // (bras au sud), diagonale au-dessus de N61 (relais en biais), relais face au sud, colonne jusqu'a 13 m (bras a l'ouest)
    const TM = require('./trajet-lib')({ P, call, REC });
    await TM.trajet('cristaux vers N61', BOUT, 'O',
      [Object.assign(W(-460, -16, 135), { sortie: 'O' }), Object.assign({ col: true, sortie: 'S' }, W(-460, -19, 40)),
        Object.assign(W(-541, 52, 40), { sortie: 'S' }), Object.assign({ col: true }, W(-541, 52, 13))], A('cristaux N61'), 'E', { diag: true });
  },
  async verifie() {
    let libres = 0, sans = 0, prod = 0;
    for (const k of KS) {
      const a = raf(k); if (!a) continue;
      const m = await call('machine', a);
      if (!m.power || !m.power.hasPower) sans++;
      prod += m.productivity;
      libres += (await call('connections', a)).filter((c) => !c.connected && c.name !== 'PipeOutputFactory').length;
    }
    console.log('raffineries'.padEnd(12), 'connecteurs libres', libres, '| sans courant', sans, '| productivite moyenne', Math.round((prod / KS.length) * 100), '%');
  },
};

(async () => {
  const noms = (process.argv[2] || '').split(',').filter(Boolean);
  if (!noms.length || noms.some((n) => !PHASES[n])) { console.error('usage : node n108-cristaux.js <' + Object.keys(PHASES).join('|') + '>[,...] [--dry]'); process.exit(2); }
  for (const n of noms) { console.log('=== ' + n + (DRY ? ' (essai)' : '')); await PHASES[n](); }
  if (DRY) await P.controle();
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
