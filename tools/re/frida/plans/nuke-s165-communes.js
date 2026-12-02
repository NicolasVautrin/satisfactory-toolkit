// Bande des fabriques communes du bloc nucleaire S165 O195 (regle du 27/10/2026 : toute fabrique non radioactive est commune ;
// implantation validee le 27/11/2026, nuke-s165-plan.js) au nord du bloc, dans le repere du bloc (nuke-s165.js : repere du
// module 1, dz +17 m). Montage de usine-beton.js : une rangee de raffineries au pas de 12 m sur deux etages, 0 m (cap 0 :
// entrees au sud, cote bloc ; sorties au nord) et +32 m (cap 180 : entrees au nord, sorties au sud) ; lignes 5 m devant les
// connecteurs (convoyeurs a +1 m, fluides a +5 m) ; extracteurs dessous a 250 %, sur des lignes paralleles a la rangee.
// Rangee coupee en deux moities de 8 (27 m entre elles) : le couloir d'entree du bloc (v -7,5 m, x -86 950 du repere) y
// descend sans traverser l'etage haut.
//  - bas : k0-k5 beton (Wet Concrete, 6 x 80 = 480 pour 432 ; calcaire par la tete ouest), k6-k15 cuivre pur (10 x 37,5 =
//    375 lingots pour les 10 assembleuses de quickwire de la pile Q1 ; minerai par la tete est) ;
//  - haut : k0-k9 cuivre pur (375 pour la pile Q2 ; minerai par la tete ouest), k10-k14 acide sulfurique (5 x 50 = 250 pour
//    216 ; soufre par la tete est), k15 libre ;
//  - eau : bas beton 600 m3/min (2 extracteurs a 250 %), bas cuivre 100 (1), haut 350 (2, colonnes a pompes) ;
//  - sorties : beton a l'ouest (bas, vers les cellules de plutonium), lingots de cuivre a l'est (bas) et a l'ouest (haut),
//    acide sulfurique a l'est (haut, tuyau vers les melangeurs) : bouts libres, raccordes par les phases suivantes.
// Phases : raffineries | recettes | extracteurs | eau | pompes | entrees | sorties | courant | piles [etapes] |
//   raccords [cuivreQ1,cuivreQ2,filQ1,filQ2,chainage,siliceCellules,siliceMelangeurs,sulfurique,beton] | verifie
//   (--dry : a blanc). Raccords internes poses le 27/11/2026 ; restent les arrivees exterieures (couloir d'entree) :
//   caterium (Q1/Q2 arrivee 1), quartz et calcaire (silice), calcaire, minerai de cuivre, soufre (bande et cellules U),
//   acide nitrique (melangeurs, PipeInputFactory1), barres EM / oscillateurs / rotors (U*b), poutres / barres EM /
//   dissipateurs (PuB).
// Etat : nuke-s165-communes-state.json (non versionne). Etiquettes : module:nuke-s165, circuit:nuke-s165-communes.
// --site=s222 : second site nucleaire S222 O139 (nuke-s222-communes-state.json, module:nuke-s222) ; --site=n192 : site
// nucleaire nord-est (nuke-n192-communes-state.json, module:nuke-n192).
'use strict';

const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
// sites (nuke-s165.js --site) : S222 O139, meme montage, bloc au point (u -303 ; v 220) du repere du site, cap 270 (axe 0)
const SITE = (process.argv.find((a) => /^--site=/.test(a)) || '--site=s165').split('=')[1];
const SITES = { s165: { centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, module: 'nuke-s165', nom: 'fabriques communes S165' },
  s222: { centre: { x: -168989, y: 244393 }, axe: 0, module: 'nuke-s222', nom: 'fabriques communes S222' },
  // site nucleaire nord-est (nuke-s165.js --site=n192) : tout sur la mer du nord-ouest (-17 m), montage d'eau de S165
  n192: { centre: { x: 134991, y: -254223 }, axe: 90, module: 'nuke-n192', nom: 'fabriques communes N192' } };
const S = SITES[SITE];
if (!S) throw new Error('site inconnu : ' + SITE);
const R = repere({ centre: S.centre, axe: S.axe, origine: { x: -86200, y: -254500 }, dz: 1700 });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, S.module + '-communes-state.json'), dry: DRY, nom: S.nom, appel: call });
const { st, save, A } = P;
const TAG = 'module:' + S.module, CIRC = 'circuit:' + S.module + '-communes';
const BLOC = require('./' + S.module + '-state.json');
Object.assign(REC, { refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C', lift: 'Recipe_ConveyorLiftMk6_C' });
const RECETTE = { beton: 'Recipe_Alternate_WetConcrete_C', cuivre: 'Recipe_Alternate_PureCopperIngot_C', sulfurique: 'Recipe_SulfuricAcid_C' };

// --- geometrie (repere du bloc, uu ; hauteurs : monde - 17 m) ------------------------------------------------------
const Y = -267000;                                            // axe de la rangee
const X = (k) => (k < 8 ? -97200 + 1200 * k : -85100 + 1200 * (k - 8));
const K = [...Array(16).keys()];
const ZB = 100, ZF = 500, SIDE = 1400;                         // convoyeurs +1 m, fluides +5 m ; lignes a 14 m de l'axe
const FLOORS = { bas: { Z: -1700, yaw: 0, s: 1, db: 200, dp: -200 }, haut: { Z: 1500, yaw: 180, s: -1, db: -200, dp: 200 } };
const FAMILLE = { bas: (k) => (k <= 5 ? 'beton' : 'cuivre'), haut: (k) => (k <= 9 ? 'cuivre' : k <= 14 ? 'sulfurique' : null) };
const SLOTS = (f) => K.filter((k) => FAMILLE[f](k));
// reseaux d'eau : raffineries servies, extracteurs (x, y de la ligne d'extracteurs), ligne de jonctions a +5 m cote entrees
const RESEAUX = [
  { id: 'bas beton', f: 'bas', ks: [0, 1, 2, 3, 4, 5], ext: [{ k: 1 }, { k: 4 }] },
  { id: 'bas cuivre', f: 'bas', ks: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15], ext: [{ k: 11 }] },
  { id: 'haut', f: 'haut', ks: [...Array(15).keys()], ext: [{ k: 3 }, { k: 12 }] },
];
// S222 (30/11/2026) : la moitie est de la bande est au-dessus du ravin (lacs a -135, -66 et -48 m ; extracteurs poses la,
// sorties a -132 et -46 m, demontes) ; la mer (-18 m) n'est que sous la moitie ouest. Extracteurs sur la mer : bas, un seul
// reseau beton + cuivre (700 m3/min, 3 extracteurs : k1, k4 et un troisieme 20 m au sud de la ligne, a hauteur de k5 ; la
// cle « bas beton » garde les extracteurs deja poses) ; haut, k2 (fond trop haut sous k3) et k5
if (SITE === 's222') RESEAUX.splice(0, 3,
  { id: 'bas beton', f: 'bas', ks: [...Array(16).keys()], ext: [{ k: 1 }, { k: 4 }, { k: 5, y: -262500 }] },
  { id: 'haut', f: 'haut', ks: [...Array(15).keys()], ext: [{ k: 2 }, { k: 5 }] });
// N192 (01/12/2026) : l'extracteur haut k3 empietait sur le degagement souple du poteau Mk1 2145139413 (ligne existante
// sans etiquette, au ras de l'eau, 5 m) : decale a k4 (k2 : fond trop haut ; essais a blanc k3-6)
if (SITE === 'n192') RESEAUX.find((r) => r.id === 'haut').ext[0] = { k: 4 };
const yExt = (f, e) => (e && e.y) || (f === 'bas' ? Y + 2500 : Y - 3500); // ligne des extracteurs : 25 m au sud (bas) / 35 m au nord (haut)
const extX = (k) => X(k) - 600;
const extKey = (r, e) => r.id + ' extracteur ' + e.k;
const ref = (f, k) => A(f + ' raffinerie ' + k);

// --- volume d'eau sous la bande (buildAim des extracteurs) ----------------------------------------------------------
// volume qui couvre la bande : parmi les volumes proches (centres de grandes boites), le premier sur lequel le jeu accepte a
// blanc un extracteur de la bande ; garde dans l'etat
let WATER = null;
async function eauVolume() {
  if (WATER || st.eau) return (WATER = WATER || st.eau);
  const r0 = RESEAUX[0], e0 = r0.ext[0], x = extX(e0.k), y = yExt(r0.f);
  const c = R.monde({ x, y, z: -3400 });
  const r = await require('./client').call('scan', 'FGWaterVolume', c, 300000, 40, {});
  for (const it of r.items || []) {
    const t = await call('buildAim', REC.extractor, { x, y, z: -700 }, { x, y, z: -3515 }, { dryRun: true, onActor: it.path });
    if (t.blocking && t.blocking.length) continue;
    WATER = it.path; break;
  }
  if (!WATER) throw new Error('aucun volume d\'eau n\'accepte d\'extracteur sous la bande');
  st.eau = WATER; save();
  console.log('volume d\'eau :', short(WATER));
  return WATER;
}

const PHASES = {
  async raffineries() {
    etiquettes(TAG, CIRC, 'role:raffinerie');
    for (const [f, F] of Object.entries(FLOORS)) for (const k of SLOTS(f)) await P.build(f + ' raffinerie ' + k, REC.refinery, { x: X(k), y: Y, z: F.Z }, F.yaw);
  },
  async recettes() {
    for (const f of Object.keys(FLOORS)) for (const k of SLOTS(f)) {
      const key = f + ' raffinerie ' + k, a = st.actors[key], rec = RECETTE[FAMILLE[f](k)];
      if (!a || DRY || st.links['recette ' + key]) continue;
      const r = await call('setRecipe', a, rec);
      st.links['recette ' + key] = r.recipe || true; save();
      console.log(('recette ' + key).padEnd(44), r.recipe);
    }
  },
  // extracteurs a 250 % sur le volume d'eau ; sortie tournee vers la rangee (essais de molette, gardee selon la normale de la
  // sortie : le repere est tourne de 338 degres)
  async extracteurs() {
    etiquettes(TAG, CIRC, 'role:eau');
    const W = await eauVolume();
    for (const r of RESEAUX) for (const e of r.ext) {
      const key = extKey(r, e);
      if (st.actors[key]) continue;
      const x = extX(e.k), y = yExt(r.f, e), vers = { x: 0, y: r.f === 'bas' ? -1 : 1 }; // sortie vers la rangee
      if (DRY) { const t = await call('buildAim', REC.extractor, { x, y, z: -700 }, { x, y, z: -3515 }, { dryRun: true, onActor: W }); P.report(key, t); continue; }
      let ok = null;
      for (const sr of [0, 90, 180, 270]) {
        const t = await call('buildAim', REC.extractor, { x, y, z: -700 }, { x, y, z: -3515 }, { onActor: W, scrollRotation: sr });
        if (!t.built) { console.log(key.padEnd(44), 'molette', sr, 'NON construit', JSON.stringify(t.blocking || [])); continue; }
        const out = (await call('connections', t.actor)).find((c) => c.direction === 'output' || /Factory/.test(c.name));
        const d = out ? out.normal.x * vers.x + out.normal.y * vers.y : -1;
        if (d > 0.9) { ok = t.actor; console.log(key.padEnd(44), 'construit', short(t.actor), 'molette', sr); break; }
        await call('dismantle', t.actor, true);
      }
      if (!ok) throw new Error(key + ' : aucune molette ne tourne la sortie vers la rangee');
      st.actors[key] = ok; save();
      const m = await call('machine', ok);
      if ((m.powerShards || 0) < 3) await call('addShards', ok, 3 - (m.powerShards || 0));
      await call('setClock', ok, 2.5);
    }
  },
  // lignes de jonctions a +5 m cote entrees, une par reseau ; branche vers chaque raffinerie ; colonne de chaque extracteur
  async eau() {
    etiquettes(TAG, CIRC, 'role:eau');
    for (const r of RESEAUX) {
      const F = FLOORS[r.f], y = Y + SIDE * F.s, z = F.Z + ZF, toRef = F.s > 0 ? 'Connection3' : 'Connection2';
      const J = await P.junctionLine(r.id + ' eau', r.ks.map((k) => X(k) + F.dp).concat(r.ext.map((e) => extX(e.k))), y, z);
      for (const k of r.ks) await P.link(r.id + ' eau > raffinerie ' + k, REC.pipe, J(X(k) + F.dp), toRef, ref(r.f, k), 'PipeInputFactory');
      for (const e of r.ext) {
        // colonne : sortie de l'extracteur (4,6 m de son centre, vers la rangee) -> jonction de la ligne, par le cote exterieur
        const side = toRef === 'Connection3' ? 'Connection2' : 'Connection3';
        if (r.f === 'haut') {
          // 50 m de montee : relais a +15 m (monde) 3 m vers la rangee, puis la ligne (usine-beton.js)
          const yo = yExt('haut') + 460, Rl = await P.build(r.id + ' relais ' + e.k, REC.junction, { x: extX(e.k), y: yo + 300, z: -200 }, 0);
          await P.link(r.id + ' colonne ' + e.k, REC.pipe, A(extKey(r, e)), 'FGPipeConnectionFactory', Rl, 'Connection3');
          await P.link(r.id + ' colonne haute ' + e.k, REC.pipe, Rl, 'Connection2', J(extX(e.k)), side);
          continue;
        }
        await P.link(r.id + ' colonne ' + e.k, REC.pipe, A(extKey(r, e)), 'FGPipeConnectionFactory', J(extX(e.k)), side);
      }
    }
  },
  // pompes (usine-beton.js) : bas, Mk1 sur la colonne entre -13 et -6 m (monde) ; haut, Mk2 sur la colonne vers -12,5 m puis
  // Mk1 sur le tuyau du relais (+15 m) a la ligne, vers +20 m (l'extracteur ne pousse qu'a 10 m au-dessus de sa sortie)
  async pompes() {
    etiquettes(TAG, CIRC, 'role:eau');
    if (DRY) { console.log('pompes : posees sur les tuyaux construits (pose reelle)'); return; }
    for (const r of RESEAUX) for (const e of r.ext) {
      if (r.f === 'bas') { const col = st.links[r.id + ' colonne ' + e.k]; if (col && !st.actors[r.id + ' pompe ' + e.k]) await P.pompeHaut(r.id + ' pompe ' + e.k, REC.pump1, col, -3000, -2300, true); continue; }
      const col = st.links[r.id + ' colonne ' + e.k], haute = st.links[r.id + ' colonne haute ' + e.k];
      if (col && !st.actors[r.id + ' pompe Mk2 ' + e.k]) await P.pompeHaut(r.id + ' pompe Mk2 ' + e.k, REC.pump2, col, -3100, -2750, true);
      if (haute && !st.actors[r.id + ' pompe Mk1 ' + e.k]) await P.pompeHaut(r.id + ' pompe Mk1 ' + e.k, REC.pump1, haute, -200, 800, true);
    }
  },
  // entrees (convoyeurs a +1 m cote entrees) : repartiteurs devant chaque entree, une tete (fusionneur) par segment, 14 m
  // avant le premier repartiteur, entree libre (arrivee des couloirs) ; branche vers la raffinerie (usine-beton.js)
  async entrees() {
    etiquettes(TAG, CIRC, 'role:entree');
    const SEG = { bas: [{ id: 'calcaire', ks: [0, 1, 2, 3, 4, 5], cap: 0 }, { id: 'minerai cuivre', ks: [15, 14, 13, 12, 11, 10, 9, 8, 7, 6], cap: 180 }],
      haut: [{ id: 'minerai cuivre', ks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], cap: 0 }, { id: 'soufre', ks: [14, 13, 12, 11, 10], cap: 180 }] };
    for (const [f, F] of Object.entries(FLOORS)) {
      const y = Y + SIDE * F.s, z = F.Z + ZB, refNorth = F.s > 0;
      for (const seg of SEG[f]) {
        const dir = seg.cap === 0 ? 1 : -1, branch = (seg.cap === 0) === refNorth ? 'Output3' : 'Output2';
        const S = (k) => A(f + ' ' + seg.id + ' ' + k);
        for (const k of seg.ks) await P.build(f + ' ' + seg.id + ' ' + k, REC.splitter, { x: X(k) + F.db, y, z }, seg.cap);
        const head = await P.build(f + ' ' + seg.id + ' tete', REC.merger, { x: X(seg.ks[0]) + F.db - 1400 * dir, y, z }, seg.cap);
        await P.link(f + ' ' + seg.id + ' tete > ' + seg.ks[0], REC.belt, head, 'Output1', S(seg.ks[0]), 'Input1');
        for (let i = 1; i < seg.ks.length; i++) await P.link(f + ' ' + seg.id + ' ' + seg.ks[i - 1] + ' > ' + seg.ks[i], REC.belt, S(seg.ks[i - 1]), 'Output1', S(seg.ks[i]), 'Input1');
        for (const k of seg.ks) await P.link(f + ' ' + seg.id + ' > raffinerie ' + k, REC.belt, S(k), branch, ref(f, k), 'Input0');
      }
    }
  },
  // sorties : convoyeurs a +1 m de l'autre cote (fusionneurs devant les sorties, vers le bout libre), acide sulfurique en
  // jonctions a +5 m vers l'est
  async sorties() {
    etiquettes(TAG, CIRC, 'role:sortie');
    const SEG = { bas: [{ id: 'beton', ks: [5, 4, 3, 2, 1, 0], cap: 180 }, { id: 'lingots cuivre', ks: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15], cap: 0 }],
      haut: [{ id: 'lingots cuivre', ks: [9, 8, 7, 6, 5, 4, 3, 2, 1, 0], cap: 180 }] };
    for (const [f, F] of Object.entries(FLOORS)) {
      const y = Y - SIDE * F.s, z = F.Z + ZB, fromRef = F.s > 0 ? 'Input3' : 'Input2';
      for (const seg of SEG[f]) {
        const M = (k) => A(f + ' ' + seg.id + ' ' + k);
        for (const k of seg.ks) await P.build(f + ' ' + seg.id + ' ' + k, REC.merger, { x: X(k) + F.db, y, z }, seg.cap);
        for (const k of seg.ks) await P.link(f + ' raffinerie ' + k + ' > ' + seg.id, REC.belt, ref(f, k), 'Output1', M(k), seg.cap === 180 ? fromRef : (fromRef === 'Input3' ? 'Input2' : 'Input3'));
        for (let i = 1; i < seg.ks.length; i++) await P.link(f + ' ' + seg.id + ' ' + seg.ks[i - 1] + ' > ' + seg.ks[i], REC.belt, M(seg.ks[i - 1]), 'Output1', M(seg.ks[i]), 'Input1');
      }
    }
    // acide sulfurique (haut k10-k14, sorties au sud) : jonctions a +5 m, ligne vers l'est, bout libre au bout est
    const F = FLOORS.haut, y = Y - SIDE * F.s, z = F.Z + ZF;
    // sortie de fluide du meme cote en x que l'entree d'eau (releve en jeu, cap 180 : +2 m)
    const J = await P.junctionLine('acide sulfurique', [10, 11, 12, 13, 14].map((k) => X(k) + F.dp), y, z);
    for (const k of [10, 11, 12, 13, 14]) await P.link('haut raffinerie ' + k + ' > acide', REC.pipe, ref('haut', k), 'PipeOutputFactory', J(X(k) + F.dp), 'Connection3');
  },
  // poteaux Mk3 : un pour 4 raffineries a chaque etage (cote sorties), relies en chaine ; extracteurs et pompes par le poteau
  // de leur rangee ; la chaine rejoint le poteau A3 du bloc par un relais
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    const poles = [];
    for (const [f, F] of Object.entries(FLOORS)) for (const g of [0, 1, 2, 3]) {
      const ks = SLOTS(f).filter((k) => Math.floor(k / 4) === g), xm = Math.round(ks.reduce((a, k) => a + X(k), 0) / ks.length);
      const Pp = await P.build('poteau ' + f + ' ' + g, REC.pole, { x: xm, y: Y - 2400 * F.s, z: F.Z }, 0);
      poles.push({ f, g, Pp, ks });
      await P.cables(ks.map((k) => [Pp, ref(f, k)]), () => 'poteau ' + f + ' ' + g);
    }
    const chaine = [];
    for (const f of Object.keys(FLOORS)) for (const g of [1, 2, 3]) chaine.push([A('poteau ' + f + ' ' + (g - 1)), A('poteau ' + f + ' ' + g)]);
    chaine.push([A('poteau bas 1'), A('poteau haut 1')]);
    await P.cables(chaine, (a) => 'chaine ' + short(String(a)));
    // extracteurs (et leurs pompes) : poteau Q de chaque ligne d'extracteurs
    for (const r of RESEAUX) for (const e of r.ext) {
      const Q = await P.build('poteau ' + extKey(r, e), REC.pole, { x: extX(e.k) + 1200, y: yExt(r.f, e), z: -1700 }, 0);
      const pumps = Object.keys(st.actors).filter((k) => k === r.id + ' pompe ' + e.k || k === r.id + ' pompe Mk2 ' + e.k || k === r.id + ' pompe Mk1 ' + e.k).map((k) => A(k));
      await P.cables([[Q, A(extKey(r, e))], ...pumps.map((p) => [Q, p]), [Q, A('poteau ' + r.f + ' ' + Math.floor(e.k / 4))]], () => 'poteau ' + extKey(r, e));
    }
    const relais = await P.build('poteau relais bloc', REC.pole, { x: -94500, y: -263800, z: 0 }, 0); // 66 m de A3, 59 m de bas 0
    await P.cables([[relais, BLOC.actors['A3 poteau']], [relais, A('poteau bas 0')]], () => 'relais bloc');
  },
  // piles sans fluide au-dessus de la bande (+64 m, regle des etages ; pile.js en l'air) : quickwire Q2 (lingots du haut,
  // sortie ouest) a l'ouest, Q1 (lingots du bas, sortie est) a l'est, une pile de 10 assembleuses chacune (Fused Quickwire,
  // 90 /min : 900 par groupe de piles d'uranium) ; silice (Cheap Silica, 52,5 /min) en 2 piles de 7 a l'ouest. Dos au nord
  // (arrivees cote couloir), sorties au sud (vers les piles du bloc). Hors de l'intervalle du couloir d'entree (x -88 300 ..
  // -85 600). Une etape de pile.js a la fois : node nuke-s165-communes.js piles [etapes]
  async piles() {
    const { execFileSync } = require('child_process');
    const fs = require('fs');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'machines,raccords,branches,ascenseurs,arrivees,collecteur,recettes,courant').split(',');
    // collecteur de la silice vers l'est (27/11/2026) : sa sortie ouest tombait au ras du champ des centrales (bord a
    // x -96 200), la silice part vers le bloc
    const CFG = [
      ['quickwire-Q2', 'Recipe_Alternate_Quickwire_C', -91000, 1, 10, 'poteau haut 1', '-lx'],
      ['quickwire-Q1', 'Recipe_Alternate_Quickwire_C', -80300, 1, 10, 'poteau haut 3', '-lx'],
      ['silice', 'Recipe_Alternate_Silica_C', -95000, 2, 7, 'poteau haut 0', '+lx'],
    ];
    for (const [nom, recette, x, piles, etages, reseau, sensCol] of CFG) {
      const o = R.monde({ x, y: Y });
      const cfg = { nom: S.module + '-' + nom, recette, plateforme: { origine: { x: Math.round(o.x), y: Math.round(o.y) }, cap: ((0 + S.axe + 540) % 360) - 180, dessus: 6400 },
        dos: '-y', centre: [0, 0], piles, etages, pas: 16, espacement: 10, enLAir: true,
        arrivees: [{ entree: 'Input0', hauteur: 2, sens: '+lx' }, { entree: 'Input1', hauteur: 6, sens: '+lx' }], collecteur: { sens: sensCol },
        reseau: A(reseau) };
      // pile de 10 etages : 10 machines + chaine + reseau depassent les 10 connexions d'un Mk3 ; deux poteaux, etages 0-4 sur
      // celui du pied, 5-9 sur un second a +70 m (pile.js : au moins deux poteaux par pile)
      // (23 m devant les machines : place par defaut de pile.js, au-dela du collecteur ; a 15 m, le fusionneur de sortie)
      if (etages > 8) cfg.poteaux = [[0, 23, 0], [4, 23, 70]];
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
  // raccords internes du site (trajets de relais, module-nuke1.js trajet) : node nuke-s165-communes.js raccords [noms] [--dry]
  async raccords() {
    const noms = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : Object.keys(RACCORDS);
    etiquettes(TAG, CIRC, 'role:raccord');
    for (const n of noms) {
      if (!RACCORDS[n]) throw new Error('raccord inconnu : ' + n + ' (' + Object.keys(RACCORDS).join(', ') + ')');
      console.log('--- ' + n);
      await RACCORDS[n]();
    }
  },
  async verifie() {
    for (const [key, a] of Object.entries(st.actors)) {
      const free = (await call('connections', a)).filter((c) => !c.connected).map((c) => c.name);
      if (free.length) console.log(key.padEnd(44), 'libres :', free.join(' '));
    }
  },
};

// --- raccords internes -------------------------------------------------------------------------------------------------
// Trajet en l'air entre relais (fusionneurs ; module-nuke1.js trajet) : chaque point est un relais tourne vers le suivant ;
// meme z : convoyeur droit, relais intermediaires tous les 46 m au plus ; point a la verticale du precedent : ascenseur
// VERTICAL, connecteurs empiles et tournes du meme cote L (le guard face a face de client.js refuse les ascenseurs decales).
// finLift : la tete est atteinte par un ascenseur vertical depuis le dernier relais, pose a son aplomb (sa sortie tournee
// du cote de l'entree libre de la tete) : la ligne peut alors arriver par l'arriere de la tete.
const KN = require('./knowledge');
const MRG = REC.merger, AIR = { ignore: ['FGCDInvalidFloor'] };
const CAP = { E: 0, S: 90, O: 180, N: -90 }, OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const DIR = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const PERP = { N: ['E', 'O'], S: ['E', 'O'], E: ['N', 'S'], O: ['N', 'S'] };
const sens = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
const pileState = (nom) => JSON.parse(require('fs').readFileSync(path.join(__dirname, S.module + '-' + nom + '-pile-state.json'), 'utf8'));
let BEST = null;
async function port(actor, direction, d) {
  const v = DIR[d];
  if (!v) return d;
  const list = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
// connecteur d'un relais planifie (essai a blanc) tourne vers d : avant Output1, arriere Input1, droite 2, gauche 3
const ANG = { E: 0, S: 90, O: 180, N: -90 };
function facePlan(ref, d, io) {
  const p = P.PLAN[ref.slice(5)], rel = ((((ANG[d] - p.yaw) % 360) + 540) % 360) - 180, spl = p.recipe !== MRG;
  if (rel === 0) return 'Output1';
  if (Math.abs(rel) === 180) return 'Input1';
  return (spl && io === 'output' ? 'Output' : 'Input') + (rel === 90 ? 2 : 3);
}
async function lien(key, from, fromDir, to, toDir, lift) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(44), 'saute (bout absent)'); return null; }
  if (!BEST) BEST = (await KN.belts()).slice(-1)[0];
  const a = P.isPlan(from) ? facePlan(from, fromDir, 'output') : await port(from, 'output', fromDir);
  const b = P.isPlan(to) ? facePlan(to, toDir, 'input') : await port(to, 'input', toDir);
  return P.link(key, lift ? BEST.lift : BEST.belt, from, a, to, b, lift ? { snapTolerance: 400 } : undefined);
}
async function trajet(key, from, fromDir, pts, to, toDir, { dir0, finLift } = {}) {
  const vert = (i) => i > 0 && pts[i - 1].x === pts[i].x && pts[i - 1].y === pts[i].y && pts[i - 1].z !== pts[i].z;
  const A = [], O = [], L = [];
  for (let i = 0; i < pts.length; i++) {
    A[i] = i === 0 ? dir0 || fromDir : vert(i) ? null : sens(pts[i - 1], pts[i]);
    O[i] = i < pts.length - 1 ? sens(pts[i], pts[i + 1]) : finLift ? toDir : OPP[toDir];
  }
  for (let i = 1; i < pts.length; i++) {
    if (!vert(i)) continue;
    if (vert(i - 1) || !DIR[A[i - 1]]) throw new Error(key + ' : ascenseur vertical ' + i + ' sans sens d\'arrivee au relais du bas');
    L[i] = pts[i].cote || [A[i - 1], ...PERP[A[i - 1]]].find((d) => d !== OPP[A[i - 1]] && d !== O[i]);
    if (L[i] === OPP[A[i - 1]] || L[i] === O[i]) throw new Error(key + ' : cote ' + L[i] + ' impossible a l\'ascenseur ' + i);
    O[i - 1] = L[i];
  }
  const last = pts.length - 1;
  if (finLift && (O[last] === OPP[A[last] || 'x'] || vert(last))) throw new Error(key + ' : ascenseur final impossible (sortie ' + O[last] + ')');
  let prev = from, pd = fromDir;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], out = O[i], dIn = vert(i) ? OPP[L[i]] : A[i], lift = vert(i);
    if (i > 0 && !lift) {
      const a = pts[i - 1], n = Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 4600) - 1, d = sens(a, p);
      for (let j = 1; j <= n; j++) {
        const r = await P.build(key + ' ' + i + '.' + j, MRG, { x: Math.round(a.x + (p.x - a.x) * j / (n + 1)), y: Math.round(a.y + (p.y - a.y) * j / (n + 1)), z: p.z }, CAP[d], AIR);
        await lien(key + ' > ' + i + '.' + j, prev, pd, r, OPP[d]);
        prev = r; pd = d;
      }
    }
    const r = await P.build(key + ' ' + i, MRG, { x: p.x, y: p.y, z: p.z }, CAP[out], AIR);
    await lien(key + ' > ' + i, prev, pd, r, OPP[dIn], lift);
    prev = r; pd = out;
  }
  await lien(key + ' > fin', prev, pd, to, toDir, finLift);
}

// Lignes du site (repere du bloc, z = monde - 17 m). Les tetes des arrivees des piles ont leur entree libre a l'ouest
// (pile.js, sens +lx) ; leurs lignes y arrivent a leur hauteur par un relais 9 m a l'ouest, ou par en dessous (finLift).
//  - lingots de cuivre du bas (bout est k15, 1 m) -> 12 m au nord -> +48 m (ascenseur vertical, cote nord) -> ouest le
//    long de y -269 600 (sous les tetes des piles, au nord de la bande) -> relais sous la tete de l'arrivee 0 de Q1 ->
//    ascenseur de 18 m. Les lignes du soufre (y -268 400, +33 m) et du couloir est (y -272 000) restent libres.
//  - lingots de cuivre du haut (bout ouest k0, +33 m) -> relais 7 m a l'ouest -> +48 m (5 m au nord des centrales R4,
//    jamais au-dessus) -> nord le long de x -98 200 -> est le long de y -269 600 -> +66 m sous Q2 -> tete de l'arrivee 0.
//  - quickwire : collecteur de Q1 (sortie ouest, +65 m) -> 42 m a l'ouest -> +75 m -> sud le long de x -84 600 -> tete de
//    l'arrivee 0 de U2c ; Q2 -> x -91 600 -> U1c. Le couloir d'entree (x -86 950) reste libre.
//  - chainage (module-nuke1.js chainage) : silice et soufre, queue de la ligne de U1c -> tete de U2c.
const RACCORDS = {
  async cuivreQ1() {
    await trajet('cuivre Q1', A('bas lingots cuivre 15'), 'E', [
      { x: -75600, y: -268400, z: -1600 }, { x: -75600, y: -269600, z: -1600 }, { x: -75600, y: -269600, z: 3100 },
      { x: -80100, y: -269600, z: 3100 },
    ], pileState('quickwire-Q1').parts['arrivee 0 pile 0'], 'O', { finLift: true });
  },
  async cuivreQ2() {
    await trajet('cuivre Q2', A('haut lingots cuivre 0'), 'O', [
      { x: -98200, y: -265600, z: 1600 }, { x: -98200, y: -265600, z: 3100 }, { x: -98200, y: -269600, z: 3100 },
      { x: -91800, y: -269600, z: 3100 }, { x: -91800, y: -269600, z: 4900 },
    ], pileState('quickwire-Q2').parts['arrivee 0 pile 0'], 'O');
  },
  async filQ1() {
    await trajet('quickwire Q1', pileState('quickwire-Q1').parts['collecteur pile 0'], 'O', [
      { x: -84600, y: -265300, z: 4800 }, { x: -84600, y: -265300, z: 5800 }, { x: -84600, y: -256305, z: 5800 },
    ], pileState('U2c').parts['arrivee 0 pile 0'], 'O');
  },
  async filQ2() {
    await trajet('quickwire Q2', pileState('quickwire-Q2').parts['collecteur pile 0'], 'O', [
      { x: -91600, y: -265300, z: 4800 }, { x: -91600, y: -265300, z: 5800 }, { x: -91600, y: -256305, z: 5800 },
    ], pileState('U1c').parts['arrivee 0 pile 0'], 'O');
  },
  async chainage() {
    const u1 = pileState('U1c'), u2 = pileState('U2c');
    for (const [f, nom] of [[1, 'silice'], [2, 'soufre']]) await lien('chainage ' + nom + ' U1c > U2c', u1.parts['arrivee ' + f + ' pile 1'], 'E', u2.parts['arrivee ' + f + ' pile 0'], 'O');
    // barres d'uranium (module-nuke1.js chainage) : barres EM, oscillateurs, rotors, queue de U1b -> tete de U2b
    const b1 = pileState('U1b'), b2 = pileState('U2b');
    for (const [f, nom] of [[0, 'barres EM'], [1, 'oscillateurs'], [2, 'rotors']]) await lien('chainage ' + nom + ' U1b > U2b', b1.parts['arrivee ' + f + ' pile 1'], 'E', b2.parts['arrivee ' + f + ' pile 0'], 'O');
  },
  // silice : collecteur (sortie est, +65 m) -> repartiteur SS 7 m a l'est (sortie sud libre : branche des melangeurs) ->
  // cellules : sud le long de x -92 600 -> +71 m -> tete de l'arrivee 1 de U1c (chainee vers U2c)
  async siliceCellules() {
    const s = pileState('silice');
    const SS = await P.build('silice SS', REC.splitter, { x: -93400, y: -265300, z: 4800 }, CAP.E, AIR);
    await lien('silice collecteur > SS', s.parts['collecteur pile 1'], 'E', SS, 'O');
    await trajet('silice cellules', SS, 'E', [
      { x: -92600, y: -265300, z: 4800 }, { x: -92600, y: -256305, z: 4800 }, { x: -92600, y: -256305, z: 5400 },
    ], pileState('U1c').parts['arrivee 1 pile 0'], 'O');
  },
  // silice des melangeurs (16 x 22,5 /min, Input1 a x +6 m ; montage du module 1, module-nuke1.js siliceMelangeurs) :
  // sortie sud libre du repartiteur SS -> 12 m au sud -> descente a -12 m en deux ascenseurs verticaux -> 12 m a l'ouest
  // -> epine le long du bord ouest du bloc (x -94 600), du nord au sud (un repartiteur
  // par rangee) -> une ligne par rangee a -12 m, 11 m devant les faces (au-dessus des dechets a -16 m et de l'acide
  // sulfurique a -14,5 m), repartiteur devant chaque Input1, ascenseur de 4 m jusqu'a lui (bas tourne a l'oppose du haut,
  // molette 180 : les deux bouts face a face). --rangee i : une rangee seulement (essai).
  async siliceMelangeurs() {
    const ACC = { A: -91400, B: -84400 }, ACC_Y = [-247000, -250400, -253800, -257200], XS = -94600, ZS = -1200;
    const BL = BLOC.actors, SPL = REC.splitter;
    const ri = process.argv.indexOf('--rangee'), seule = ri > 0 ? Number(process.argv[ri + 1]) : null;
    // epine : RS3 au nord (arrivee), repartiteurs vers le sud, RS0 fusionneur (sortie est)
    const RS = [];
    for (const [i, c] of ACC_Y.entries()) RS[i] = await P.build('silice rangee ' + i, i > 0 ? SPL : MRG, { x: XS, y: c - 1100, z: ZS }, i > 0 ? CAP.S : CAP.E, AIR);
    // descente a x -93 400 (au-dessus de l'extracteur k4) : a x -94 600, elle croisait le cable du poteau relais du bloc
    // vers A3 (le long de x -94 500, a 5 m)
    await trajet('silice melangeurs', A('silice SS'), 'S', [
      { x: -93400, y: -264000, z: 4800 }, { x: -93400, y: -264000, z: 1000 }, { x: -93400, y: -263000, z: 1000 },
      { x: -93400, y: -263000, z: ZS }, { x: XS, y: -263000, z: ZS },
    ], RS[3], 'N');
    for (let i = 3; i > 0; i--) await lien('silice epine ' + i + ' > ' + (i - 1), RS[i], 'S', RS[i - 1], 'N');
    for (const [i, c] of ACC_Y.entries()) {
      if (seule !== null && i !== seule) continue;
      let prev = RS[i], pd = 'E';
      for (const [col, s, kind] of [['A', 'O', SPL], ['A', 'E', SPL], ['B', 'O', SPL], ['B', 'E', MRG]]) {
        const bx = ACC[col] + (s === 'O' ? -1000 : 1000), id = col + i + ' ' + s;
        const Pr = await P.build('silice ' + id, kind, { x: bx + 600, y: c - 1100, z: ZS }, kind === SPL ? CAP.E : CAP.S, AIR);
        await lien('silice > ' + id, prev, pd, Pr, 'O');
        const key = 'silice ' + id + ' > melangeur';
        if (!st.links[key] && !P.isPlan(Pr)) {
          if (!BEST) BEST = (await KN.belts()).slice(-1)[0];
          const a = await port(Pr, 'output', 'S');
          let ok = false;
          for (const endScroll of [180, undefined]) {
            try { await P.link(key, BEST.lift, Pr, a, BL[col + i + ' melangeur ' + s], 'Input1', Object.assign({ snapTolerance: 400 }, endScroll != null ? { endScroll } : {})); ok = true; break; }
            catch (e) { console.log(key.padEnd(44), 'molette', endScroll, 'refuse :', e.message.slice(0, 160)); }
          }
          if (!ok && !DRY) throw new Error(key + ' : aucun ascenseur face a face');
        }
        prev = Pr; pd = 'E';
      }
    }
  },
  // acide sulfurique des melangeurs (16 x 15 m3/min ; module-nuke1.js sulfurique, tout en contrebas de la source, sans
  // pompe) : jonction est de la ligne de l'acide (haut k14, +37 m, sortie sud libre) -> 23 m au sud -> chute verticale a
  // -14,5 m -> ouest le long de y -263 200 (4 m au sud des extracteurs de la bande) -> tronc a l'est du bloc (x -80 400,
  // 21 m des melangeurs B E) -> par rangee, une ligne a -14,5 m, 16,5 m devant les faces, d'est en ouest (montage et
  // hauteurs du module 1) -> PipeInputFactory (x -2 m) ; PipeInputFactory1 (x -6 m) reste a l'acide nitrique
  async sulfurique() {
    const ACC = { A: -91400, B: -84400 }, ACC_Y = [-247000, -250400, -253800, -257200], Z = -1450, XT = -80400;
    const BL = BLOC.actors;
    const J = (k, at, yaw, roll) => P.build('sulfurique ' + k, REC.junction, at, yaw, roll ? Object.assign({ roll }, AIR) : AIR);
    const T = (k, a, an, b, bn) => P.link('sulfurique ' + k, REC.pipe, a, an, b, bn);
    const N = (k) => A('sulfurique ' + k);
    await J('SA', { x: -77700, y: -263200, z: 2000 }, -90, -90);
    await J('SB', { x: -77700, y: -263200, z: Z }, 0, -90);
    await J('SC', { x: XT, y: -263200, z: Z }, 0);
    await T('ligne > SA', A('acide sulfurique -77700'), 'Connection2', N('SA'), 'Connection1');
    await T('chute', N('SA'), 'Connection3', N('SB'), 'Connection2');
    await T('SB > SC', N('SB'), 'Connection0', N('SC'), 'Connection1');
    let prev = N('SC');
    for (const i of [3, 2, 1, 0]) {
      await J('S' + i, { x: XT, y: ACC_Y[i] - 1650, z: Z }, 0);
      await T('tronc > S' + i, prev, 'Connection2', N('S' + i), 'Connection3');
      prev = N('S' + i);
    }
    for (const [i, c] of ACC_Y.entries()) {
      let p = N('S' + i);
      for (const [col, s] of [['B', 'E'], ['B', 'O'], ['A', 'E'], ['A', 'O']]) {
        const id = col + i + ' ' + s, bx = ACC[col] + (s === 'O' ? -1000 : 1000);
        await J(id, { x: bx - 200, y: c - 1650, z: Z }, 0);
        await T(id, p, 'Connection0', N(id), 'Connection1');
        await T(id + ' > melangeur', N(id), 'Connection2', BL[col + i + ' melangeur ' + s], 'PipeInputFactory');
        p = N(id);
      }
    }
  },
  // beton (432 /min) : bout ouest de la bande (bas k0, 1 m) -> 9 m a l'ouest -> +17 m -> sud le long de x -98 000 (3 m a
  // l'ouest de la bande, 3 m au nord des centrales R4) -> est le long de y -265 300 -> x -95 000 (bord ouest du bloc, 12 m
  // du champ) -> +64 m -> sud jusqu'a y -242 400 -> est sous les tetes des cellules de plutonium (13 m dessous) -> ascenseur
  // de 13 m dans la tete de l'arrivee 0 de PuC, par l'est
  async beton() {
    await trajet('beton', A('bas beton 0'), 'O', [
      { x: -98000, y: -268400, z: -1600 }, { x: -98000, y: -268400, z: 0 }, { x: -98000, y: -265300, z: 0 },
      { x: -95000, y: -265300, z: 0 }, { x: -95000, y: -264400, z: 0 }, { x: -95000, y: -264400, z: 4700 },
      { x: -95000, y: -242400, z: 4700 }, { x: -86800, y: -242400, z: 4700 },
    ], pileState('PuC').parts['arrivee 0 pile 0'], 'E', { finLift: true });
  },
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node nuke-s165-communes.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
