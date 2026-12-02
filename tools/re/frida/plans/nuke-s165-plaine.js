// Bandes de raffineries des modules de la plaine du site nucleaire S165 O195 (plan s-site1-cop-rf, site 19 ; implantation
// sur la mer au nord du couloir est validee le 27/11/2026, hologramme « plaine » de nuke-s165-plaine-plan.js : « sur la
// mer »). Montage de la bande commune (nuke-s165-communes.js, repere du bloc, dz +17 m) : rangee de 16 raffineries au pas
// de 12 m sur deux etages, 0 m (cap 0 : entrees au sud, sorties au nord) et +32 m (cap 180 : entrees au nord, sorties au
// sud) ; lignes 14 m de part et d'autre de l'axe (convoyeurs a +1 m, fluides a +5 m) ; extracteurs a 250 % dessous, 25 m
// au sud (bas) et 35 m au nord (haut). Bandes au pas de 90 m vers le nord (u 225 a 495 m) ; fabriques dimensionnees au
// total du site, recettes de l'optimiseur :
//  - B1 fer (u 225 m) : Pure Iron Ingot, bas k0-13 + haut k0-12 = 27 (1 755 lingots pour 1 775 : fil 475, tuyaux 1 300) ;
//  - B2 toles (u 315 m) : bas k0 Pure Copper Ingot (complement des 32 de B3), bas k1-15 + haut k0-8 Steamed Copper Sheet
//    = 24 (540 toles : limiteurs IA 420, dissipateurs 108) ;
//  - B3 cuivre (u 405 m) : Pure Copper Ingot, 32 (1 200 lingots ; + 37,5 de B2 = 1 237,5 pour 1 228 : quickwire 700,
//    toles 528) ;
//  - B4 caterium (u 495 m) : Pure Caterium Ingot, bas k0-15 + haut k0-8 = 25 (300 lingots pour 290 : quickwire 140, bloc
//    150).
// Minerais par la tete est de chaque etage (arrivees du couloir est) ; produits vers l'ouest, bout libre a k0 (montee vers
// les piles au-dessus, raccordees ensuite).
// Phases : raffineries | recettes | extracteurs | eau | pompes | entrees | sorties | courant | verifie | demonteEntrees
// (--bande B1 ; --dry : a blanc) ; piles [etapes] [--pile nom] ; raccords [fer,tuyaux,fil,stators,limiteurs,toles,
// quickwire,cuivre,caterium]. Poses le 27-28/11/2026 ; restent libres pour le couloir : tetes de minerai de fer (B1),
// de cuivre (B3), de caterium (B4) a l'est, arrivee 0 des dissipateurs (toles alclad), sorties des barres EM et des
// dissipateurs, bout de l'arrivee 1 du quickwire B (caterium du bloc, 150) et de l'arrivee 1 des barres EM (limiteurs
// IA pour S181 O168, 14,4). Etat : nuke-s165-plaine-state.json (non versionne). Etiquettes : module:nuke-s165,
// circuit:nuke-s165-plaine.
'use strict';

const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC, DEBOUT } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
// sites (nuke-s165.js --site) : S222 O139 (s222-plan.js) : plaine posee au point (u -371 ; v 200) du repere du site, cap 0 ;
// les coordonnees du plan sont celles du bloc de S165 (u = -(y + 254 500) / 100, v = (x + 86 200) / 100) : axe 90, bandes
// nord-sud (k0 au nord), centre (-175 789 ; 242 393)
const SITE = (process.argv.find((a) => /^--site=/.test(a)) || '--site=s165').split('=')[1];
const SITES = { s165: { centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, module: 'nuke-s165', nom: 'bandes de la plaine S165' },
  s222: { centre: { x: -175789, y: 242393 }, axe: 90, module: 'nuke-s222', nom: 'bandes de la plaine S222' },
  // site nucleaire nord-est (nuke-s165.js --site=n192) : plaine de l'hologramme n192 au point (u -814 ; v -1 080) du repere
  // du point d'origine N192 E195, cap 90 -> axe 180 ; sur la mer (-17 m), a l'ouest du bloc
  n192: { centre: { x: 113591, y: -299723 }, axe: 180, module: 'nuke-n192', nom: 'bandes de la plaine N192' } };
const S = SITES[SITE];
if (!S) throw new Error('site inconnu : ' + SITE);
const R = repere({ centre: S.centre, axe: S.axe, origine: { x: -86200, y: -254500 }, dz: 1700 });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, S.module + '-plaine-state.json'), dry: DRY, nom: S.nom, appel: call });
const { st, save } = P;
const TAG = 'module:' + S.module, CIRC = 'circuit:' + S.module + '-plaine';
const COMMUNES = require('./' + S.module + '-communes-state.json');
Object.assign(REC, { refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C' });
const RECETTE = { beton: 'Recipe_Alternate_WetConcrete_C', fer: 'Recipe_Alternate_PureIronIngot_C', cuivre: 'Recipe_Alternate_PureCopperIngot_C', toles: 'Recipe_Alternate_SteamedCopperSheet_C', caterium: 'Recipe_Alternate_PureCateriumIngot_C' };
// famille -> minerai (tete d'entree) et produit (ligne de sortie)
const MATIERE = { beton: ['calcaire', 'beton'], fer: ['minerai fer', 'lingots fer'], cuivre: ['minerai cuivre', 'lingots cuivre'], toles: ['lingots cuivre', 'toles'], caterium: ['minerai caterium', 'lingots caterium'] };

// --- geometrie (repere du bloc, uu ; hauteurs : monde - 17 m) ------------------------------------------------------
const X = (k) => -95200 + 1200 * k;                             // 16 positions contigues, v -90 a +90 m
const ZB = 100, ZF = 500, SIDE = 1400;
const FLOORS = { bas: { Z: -1700, yaw: 0, s: 1, db: 200, dp: -200 }, haut: { Z: 1500, yaw: 180, s: -1, db: -200, dp: 200 } };
const R16 = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
// familles par etage (k -> famille) et reseaux d'eau (extracteurs : k)
const BANDES = {
  B1: { nom: 'fer', Y: -277000, fam: { bas: (k) => (k <= 13 ? 'fer' : null), haut: (k) => (k <= 12 ? 'fer' : null) },
    reseaux: [{ f: 'bas', ext: [7] }, { f: 'haut', ext: [6] }] },
  B2: { nom: 'toles', Y: -286000, entreeOuest: true, fam: { bas: () => 'toles', haut: (k) => (k <= 7 ? 'toles' : null) },
    reseaux: [{ f: 'bas', ext: [4, 11] }, { f: 'haut', ext: [4] }] },
  B3: { nom: 'cuivre', Y: -295000, lo: { bas: -1 }, fam: { bas: () => 'cuivre', haut: () => 'cuivre' }, reseaux: [{ f: 'bas', ext: [7] }, { f: 'haut', ext: [8] }] },
  B4: { nom: 'caterium', Y: -304000, fam: { bas: () => 'caterium', haut: (k) => (k <= 8 ? 'caterium' : null) },
    reseaux: [{ f: 'bas', ext: [4, 11] }, { f: 'haut', ext: [4] }] },
};
// S222 (s222-plan.js) : B2 20 toles (bas k0-15, haut k0-3), B3 32 cuivre (bas et haut k0-15), B4 caterium (bas k0-15,
// haut k0-8) et 2 beton humide (haut k9-10, pour les poutres moulees) ; aucun extracteur sous les bandes, en l'air
// au-dessus du ravin : eau de la mer au nord (s222-eau-plaine-plan.js, phase eauMer)
if (SITE === 's222') {
  const sansExt = [{ f: 'bas', ext: [] }, { f: 'haut', ext: [] }];
  Object.assign(BANDES, {
    B1: { nom: 'fer', Y: -277000, fam: BANDES.B1.fam, reseaux: sansExt },
    B2: { nom: 'toles', Y: -286000, entreeOuest: true, fam: { bas: () => 'toles', haut: (k) => (k <= 3 ? 'toles' : null) }, reseaux: sansExt },
    B3: { nom: 'cuivre', Y: -295000, fam: { bas: () => 'cuivre', haut: () => 'cuivre' }, reseaux: sansExt },
    B4: { nom: 'caterium', Y: -304000, fam: { bas: () => 'caterium', haut: (k) => (k <= 8 ? 'caterium' : k <= 10 ? 'beton' : null) }, reseaux: sansExt },
  });
}
// N192 (n192-plan.js) : pas de B1 (stators de N196 E257), B2 20 toles (bas k0-15, haut k0-3) comme S222, B3 32 cuivre,
// B4 25 caterium sans beton (poutres de N146 E267) ; sur la mer : extracteurs sous les bandes comme S165. B5 (cristaux de
// quartz, petrochimie) et la pile d'oscillateurs : montage a part, montre en hologramme avant la pose.
if (SITE === 'n192') {
  delete BANDES.B1;
  Object.assign(BANDES, {
    B2: { nom: 'toles', Y: -286000, entreeOuest: true, fam: { bas: () => 'toles', haut: (k) => (k <= 3 ? 'toles' : null) }, reseaux: [{ f: 'bas', ext: [4, 11] }, { f: 'haut', ext: [2] }] },
    // B3 haut k1 touche la ligne de granules du bloc (fusionneur a 62 m, debord du cote plutonium du bloc a l'ouest de
    // son emprise d'hologramme) : remplace par bas k-1 (comme la position k-1 de B3 a S165), 32 raffineries
    B3: { nom: 'cuivre', Y: -295000, lo: { bas: -1 }, fam: { bas: () => 'cuivre', haut: (k) => (k === 1 ? null : 'cuivre') }, reseaux: [{ f: 'bas', ext: [7] }, { f: 'haut', ext: [8] }] },
  });
}
const BID = opt('bande') || (['piles', 'raccords', 'eauMer'].includes(process.argv[2]) ? (BANDES.B1 ? 'B1' : 'B2') : null);
if (!BANDES[BID]) { console.error('--bande ' + Object.keys(BANDES).join('|')); process.exit(2); }
const B = BANDES[BID], Y = B.Y;
const SLOTS = (f) => R16((B.lo && B.lo[f]) || 0, 15).filter((k) => B.fam[f](k));
// groupes de 4 positions consecutives (un poteau chacun)
const GROUPES = (f) => { const ks = SLOTS(f), g = []; for (let i = 0; i < ks.length; i += 4) g.push(ks.slice(i, i + 4)); return g; };
const K = (s) => BID + ' ' + s;                                  // cle d'etat
const A = (s) => P.A(K(s));
const yExt = (f) => (f === 'bas' ? Y + 2500 : Y - 3500);
const extX = (k) => X(k) - 600;
const ref = (f, k) => A(f + ' raffinerie ' + k);
// segments d'un etage : suites de k de meme matiere, du bout est vers l'ouest (entrees) / de l'est vers k0 (sorties)
// N192 B3 haut : k1 manquant (ligne de granules du bloc) ; k2 et k0 restent sur le meme segment (convoyeur de 24 m), sinon
// k0 seul aurait une seconde tete au meme nom et les 14 autres leur bout de sortie sans suite
const TROU = SITE === 'n192' && BID === 'B3' ? { haut: 1 } : {};
function segments(f, quoi) {
  const out = [];
  for (const k of SLOTS(f).slice().reverse()) {
    const m = MATIERE[B.fam[f](k)][quoi === 'entree' ? 0 : 1], last = out[out.length - 1], prec = last && last.ks[last.ks.length - 1];
    if (last && last.id === m && (prec === k + 1 || (TROU[f] === k + 1 && prec === k + 2))) last.ks.push(k); else out.push({ id: m, ks: [k] });
  }
  return out;
}

let WATER = null;
async function eauVolume() {
  st.eau = st.eau || {};
  if (WATER || st.eau[BID]) return (WATER = WATER || st.eau[BID]);
  const r0 = B.reseaux[0], k = r0.ext[0], x = extX(k), y = yExt(r0.f);
  const c = R.monde({ x, y, z: -3400 });
  const r = await require('./client').call('scan', 'FGWaterVolume', c, 300000, 40, {});
  for (const it of r.items || []) {
    const t = await call('buildAim', REC.extractor, { x, y, z: -700 }, { x, y, z: -3515 }, { dryRun: true, onActor: it.path });
    if (t.blocking && t.blocking.length) continue;
    WATER = it.path; break;
  }
  if (!WATER) throw new Error('aucun volume d\'eau n\'accepte d\'extracteur sous la bande ' + BID);
  st.eau[BID] = WATER; save();
  console.log('volume d\'eau :', short(WATER));
  return WATER;
}

const PHASES = {
  async raffineries() {
    etiquettes(TAG, CIRC, 'role:raffinerie');
    for (const [f, F] of Object.entries(FLOORS)) for (const k of SLOTS(f)) await P.build(K(f + ' raffinerie ' + k), REC.refinery, { x: X(k), y: Y, z: F.Z }, F.yaw);
  },
  async recettes() {
    for (const f of Object.keys(FLOORS)) for (const k of SLOTS(f)) {
      const key = K(f + ' raffinerie ' + k), a = st.actors[key], rec = RECETTE[B.fam[f](k)];
      if (!a || DRY || st.links['recette ' + key]) continue;
      const r = await call('setRecipe', a, rec);
      st.links['recette ' + key] = r.recipe || true; save();
      console.log(('recette ' + key).padEnd(44), r.recipe);
    }
  },
  async extracteurs() {
    etiquettes(TAG, CIRC, 'role:eau');
    const W = await eauVolume();
    for (const r of B.reseaux) for (const k of r.ext) {
      const key = K(r.f + ' extracteur ' + k);
      if (st.actors[key]) continue;
      const x = extX(k), y = yExt(r.f), vers = { x: 0, y: r.f === 'bas' ? -1 : 1 };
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
  // une ligne de jonctions a +5 m cote entrees par etage ; branche vers chaque raffinerie ; colonne de chaque extracteur
  async eau() {
    etiquettes(TAG, CIRC, 'role:eau');
    for (const r of B.reseaux) {
      const F = FLOORS[r.f], y = Y + SIDE * F.s, z = F.Z + ZF, toRef = F.s > 0 ? 'Connection3' : 'Connection2', ks = SLOTS(r.f);
      const J = await P.junctionLine(K(r.f + ' eau'), ks.map((k) => X(k) + F.dp).concat(r.ext.map((k) => extX(k))), y, z);
      for (const k of ks) await P.link(K(r.f + ' eau > raffinerie ' + k), REC.pipe, J(X(k) + F.dp), toRef, ref(r.f, k), 'PipeInputFactory');
      for (const k of r.ext) {
        const side = toRef === 'Connection3' ? 'Connection2' : 'Connection3', ext = A(r.f + ' extracteur ' + k);
        if (r.f === 'haut') {
          const yo = yExt('haut') + 460, Rl = await P.build(K('haut relais ' + k), REC.junction, { x: extX(k), y: yo + 300, z: -200 }, 0);
          await P.link(K('haut colonne ' + k), REC.pipe, ext, 'FGPipeConnectionFactory', Rl, 'Connection3');
          await P.link(K('haut colonne haute ' + k), REC.pipe, Rl, 'Connection2', J(extX(k)), side);
          continue;
        }
        await P.link(K('bas colonne ' + k), REC.pipe, ext, 'FGPipeConnectionFactory', J(extX(k)), side);
      }
    }
  },
  async pompes() {
    etiquettes(TAG, CIRC, 'role:eau');
    if (DRY) { console.log('pompes : posees sur les tuyaux construits (pose reelle)'); return; }
    for (const r of B.reseaux) for (const k of r.ext) {
      if (r.f === 'bas') { const col = st.links[K('bas colonne ' + k)]; if (col && !st.actors[K('bas pompe ' + k)]) await P.pompeHaut(K('bas pompe ' + k), REC.pump1, col, -3000, -2300, true); continue; }
      const col = st.links[K('haut colonne ' + k)], haute = st.links[K('haut colonne haute ' + k)];
      if (col && !st.actors[K('haut pompe Mk2 ' + k)]) await P.pompeHaut(K('haut pompe Mk2 ' + k), REC.pump2, col, -3100, -2750, true);
      if (haute && !st.actors[K('haut pompe Mk1 ' + k)]) await P.pompeHaut(K('haut pompe Mk1 ' + k), REC.pump1, haute, -200, 800, true);
    }
  },
  // entrees : repartiteurs devant chaque entree ; tete (fusionneur, entree libre) 14 m avant le premier repartiteur de
  // chaque segment ; branche vers la raffinerie. Minerais (arrivees du couloir est) : tete a l'est, ligne vers l'ouest
  // (cap 180) ; B2 (lingots de cuivre de B3, qui arrivent par l'ouest) : tete a l'ouest, ligne vers l'est (cap 0)
  async entrees() {
    etiquettes(TAG, CIRC, 'role:entree');
    for (const [f, F] of Object.entries(FLOORS)) {
      const y = Y + SIDE * F.s, z = F.Z + ZB, refNorth = F.s > 0, cap = B.entreeOuest ? 0 : 180, dir = cap === 0 ? 1 : -1;
      for (const seg0 of segments(f, 'entree')) {
        const seg = cap === 0 ? Object.assign({}, seg0, { ks: seg0.ks.slice().reverse() }) : seg0;
        const branch = (cap === 0) === refNorth ? 'Output3' : 'Output2';
        const S = (k) => A(f + ' ' + seg.id + ' ' + k);
        for (const k of seg.ks) await P.build(K(f + ' ' + seg.id + ' ' + k), REC.splitter, { x: X(k) + F.db, y, z }, cap);
        // tete 14 m avant le premier repartiteur ; 6 m quand l'emplacement d'apres porte une autre ligne (S222, B4 haut :
        // beton k9-10 contre le caterium k0-8, la tete du caterium tombait sur le repartiteur k9 du calcaire)
        const nk = seg.ks[0] - dir, off = SLOTS(f).includes(nk) ? 600 : 1400;
        const head = await P.build(K(f + ' ' + seg.id + ' tete'), REC.merger, { x: X(seg.ks[0]) + F.db - off * dir, y, z }, cap);
        await P.link(K(f + ' ' + seg.id + ' tete > ' + seg.ks[0]), REC.belt, head, 'Output1', S(seg.ks[0]), 'Input1');
        for (let i = 1; i < seg.ks.length; i++) await P.link(K(f + ' ' + seg.id + ' ' + seg.ks[i - 1] + ' > ' + seg.ks[i]), REC.belt, S(seg.ks[i - 1]), 'Output1', S(seg.ks[i]), 'Input1');
        for (const k of seg.ks) await P.link(K(f + ' ' + seg.id + ' > raffinerie ' + k), REC.belt, S(k), branch, ref(f, k), 'Input0');
      }
    }
  },
  // sorties : fusionneurs devant les sorties, de l'autre cote, vers l'ouest (cap 180), bout libre au bout ouest du segment
  async sorties() {
    etiquettes(TAG, CIRC, 'role:sortie');
    for (const [f, F] of Object.entries(FLOORS)) {
      const y = Y - SIDE * F.s, z = F.Z + ZB, fromRef = F.s > 0 ? 'Input3' : 'Input2';
      for (const seg of segments(f, 'sortie')) {
        const M = (k) => A(f + ' ' + seg.id + ' ' + k);
        for (const k of seg.ks) await P.build(K(f + ' ' + seg.id + ' ' + k), REC.merger, { x: X(k) + F.db, y, z }, 180);
        for (const k of seg.ks) await P.link(K(f + ' raffinerie ' + k + ' > ' + seg.id), REC.belt, ref(f, k), 'Output1', M(k), fromRef);
        for (let i = 1; i < seg.ks.length; i++) await P.link(K(f + ' ' + seg.id + ' ' + seg.ks[i - 1] + ' > ' + seg.ks[i]), REC.belt, M(seg.ks[i - 1]), 'Output1', M(seg.ks[i]), 'Input1');
      }
    }
  },
  // poteaux Mk3 : un pour 4 raffineries a chaque etage (cote sorties), en chaine ; extracteurs et pompes par un poteau Q de
  // leur ligne ; la chaine rejoint le reseau par le poteau Q d'un extracteur de la bande voisine au sud (ou de la bande
  // commune), 40 m plus loin
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    for (const [f, F] of Object.entries(FLOORS)) for (const [g, ks] of GROUPES(f).entries()) {
      const xm = Math.round(ks.reduce((a, k) => a + X(k), 0) / ks.length);
      const Pp = await P.build(K('poteau ' + f + ' ' + g), REC.pole, { x: xm, y: Y - 2400 * F.s, z: F.Z }, 0);
      await P.cables(ks.map((k) => [Pp, ref(f, k)]), () => K('poteau ' + f + ' ' + g));
    }
    const chaine = [];
    for (const f of Object.keys(FLOORS)) for (let g = 1; g < GROUPES(f).length; g++) chaine.push([A('poteau ' + f + ' ' + (g - 1)), A('poteau ' + f + ' ' + g)]);
    // bas <-> haut par les poteaux 1, ou 0 quand l'etage haut n'a qu'un groupe (S222 B2 haut, 4 raffineries : sans ce cable,
    // son poteau et les piles de limiteurs et de barres EM qui s'y accrochent restaient sur un circuit isole, 01/12/2026)
    const h = A('poteau haut 1') ? 1 : 0;
    chaine.push([A('poteau bas ' + h), A('poteau haut ' + h)]);
    await P.cables(chaine, (a) => K('chaine ' + short(String(a))));
    // extracteurs : poteau Q sur leur ligne, relie au poteau du groupe de l'etage le plus proche
    const groupeDe = (f, k) => { const G = GROUPES(f); let best = 0; G.forEach((ks, g) => { if (Math.abs(ks[0] - k) < Math.abs(G[best][0] - k)) best = g; if (ks.includes(k)) best = g; }); return best; };
    for (const r of B.reseaux) for (const k of r.ext) {
      const Q = await P.build(K('poteau ' + r.f + ' extracteur ' + k), REC.pole, { x: extX(k) + 1200, y: yExt(r.f), z: -1700 }, 0);
      const pumps = Object.keys(st.actors).filter((x) => [K(r.f + ' pompe ' + k), K(r.f + ' pompe Mk2 ' + k), K(r.f + ' pompe Mk1 ' + k)].includes(x)).map((x) => st.actors[x]);
      await P.cables([[Q, A(r.f + ' extracteur ' + k)], ...pumps.map((p) => [Q, p]), [Q, A('poteau ' + r.f + ' ' + groupeDe(r.f, k))]], () => K('poteau ' + r.f + ' extracteur ' + k));
    }
    // raccord au reseau : B1 par un relais sous le couloir est (y -272 000, au ras de l'eau, sous ses 27 m) vers le
    // poteau Q de l'extracteur haut k12 de la bande commune ; les suivantes, poteau Q du premier extracteur bas -> poteau Q
    // du premier extracteur haut de la bande au sud (~40 m)
    // S222 : pas de poteau d'extracteur sous les bandes ; raccord au reseau par les poteaux de l'eau de la mer (eauMer)
    if (SITE === 's222') { console.log('raccord au reseau : phase eauMer (poteaux des extracteurs de la mer)'); return; }
    const premier = (b, f) => { const rr = BANDES[b].reseaux.find((x) => x.f === f); return st.actors[b + ' poteau ' + f + ' extracteur ' + rr.ext[0]]; };
    const Qb = A('poteau bas extracteur ' + B.reseaux.find((x) => x.f === 'bas').ext[0]);
    if (SITE === 'n192' && BID === 'B2') {
      // N192 : premiere bande (pas de B1) -> poteau du reseau principal le plus proche (circuit du poteau d'arrivee du
      // bloc, lu au raccord ; regle : jamais un circuit quelconque >= 0), 100 m au plus
      if (DRY) { console.log('raccord au reseau : poteau du reseau principal le plus proche (pose reelle)'); return; }
      if (!Object.keys(st.wires).some((w) => w.startsWith(K('raccord reseau')))) {
        const PRINCIPAL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145135876';
        const principal = (await call('power', PRINCIPAL)).circuitId, mine = new Set(Object.values(st.actors).map(String));
        const at = (await call('pose', Qb)).location;
        let src = null;
        for (const it of (await call('scan', 'FGBuildablePowerPole', at, 10000, 60, {})).items) { if (mine.has(it.path)) continue; const pw = await call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) { src = it.path; break; } }
        if (!src) throw new Error('courant : aucun poteau du reseau principal a 100 m du poteau ' + K('poteau bas extracteur'));
        await P.cables([[src, Qb]], () => K('raccord reseau'));
      }
    } else if (BID === 'B1') {
      const rel = await P.build(K('poteau relais commune'), REC.pole, { x: -83000, y: -272000, z: -1700 }, 0);
      await P.cables([[rel, COMMUNES.actors['poteau haut extracteur 12']], [rel, Qb]], () => K('relais commune'));
    } else {
      const sud = 'B' + (Number(BID.slice(1)) - 1), Qs = premier(sud, 'haut');
      if (!Qs && !DRY) throw new Error('courant : bande ' + sud + ' sans poteau d\'extracteur haut (poser son courant d\'abord)');
      await P.cables([[Qb, Qs]], () => K('relais ' + sud));
    }
  },
  // piles sans fluide au-dessus des bandes (+64 m, pile.js en l'air ; montage des piles communes), dos au nord (tetes des
  // arrivees 26 m au nord de l'axe de la bande, entrees libres a l'ouest, sens +lx), collecteurs au sud vers l'ouest (bout
  // libre au bout ouest). Dimensionnees au total du site :
  //  - rangee B1 (fer) : tuyaux en fer A 1 x 7 et B 1 x 6 (Iron Pipe, 100 lingots -> 25 tuyaux), fil de fer A 2 x 10 et B
  //    2 x 9 (Iron Wire, 12,5 -> 22,5), stators 3 x 7 (Stator : 3 tuyaux + 8 fils, 5 /min) ;
  //  - rangee B2 (toles) : limiteurs IA A 1 x 9 et B 1 x 8 (AI Limiter : 5 toles + 20 quickwire, 5 /min), barres EM 2 x 9
  //    (3 stators + 2 limiteurs -> 2 barres / 30 s), dissipateurs 1 x 5 (Heat Sink : 5 toles alclad + 3 toles, 7,5 /min) ;
  //  - rangee B3 (cuivre) : quickwire A 1 x 10 et B 1 x 9 (Fused Quickwire, 90 /min : A -> limiteurs A, B -> limiteurs B).
  // Arrivee 0 (entree Input0, +2 m) et 1 (Input1, +6 m) : tuyaux / fil -> lingots ; stators -> 0 tuyaux, 1 fil ;
  // limiteurs -> 0 toles, 1 quickwire ; barres EM -> 0 stators, 1 limiteurs ; dissipateurs -> 0 alclad, 1 toles ;
  // quickwire -> 0 lingots de cuivre, 1 caterium. Piles de 9 etages et plus : deux poteaux par pile (10 connexions d'un
  // Mk3). Une etape de pile.js a la fois : node nuke-s165-plaine.js piles [etapes] [--pile nom]
  async piles() {
    const { execFileSync } = require('child_process');
    const fs = require('fs');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'machines,raccords,branches,ascenseurs,arrivees,collecteur,recettes,courant').split(',');
    const UNE = [{ entree: 'Input0', hauteur: 2, sens: '+lx' }], DEUX = [...UNE, { entree: 'Input1', hauteur: 6, sens: '+lx' }];
    // nom, bande, recette, x, piles, etages, pas (m), arrivees, poteau du reseau (cle de l'etat ou acteur)
    const CFG = [
      ['tuyaux-A', 'B1', 'Recipe_Alternate_SteelPipe_Iron_C', -94600, 1, 7, 12, UNE, 'B1 poteau haut 0'],
      ['fil-B', 'B1', 'Recipe_Alternate_Wire_1_C', -91200, 2, 9, 12, UNE, 'B1 poteau haut 0'],
      ['tuyaux-B', 'B1', 'Recipe_Alternate_SteelPipe_Iron_C', -88000, 1, 6, 12, UNE, 'B1 poteau haut 1'],
      ['fil-A', 'B1', 'Recipe_Alternate_Wire_1_C', -84800, 2, 10, 12, UNE, 'B1 poteau haut 2'],
      ['stators', 'B1', 'Recipe_Stator_C', -79800, 3, 7, 16, DEUX, 'B1 poteau haut 3', '+lx'],
      ['limiteurs-A', 'B2', 'Recipe_AILimiter_C', -93800, 1, 9, 16, DEUX, 'B2 poteau haut 0', '+lx'],
      ['limiteurs-B', 'B2', 'Recipe_AILimiter_C', -89000, 1, 8, 16, DEUX, 'B2 poteau haut 1', '+lx'],
      ['barres-em', 'B2', 'Recipe_ElectromagneticControlRod_C', -83800, 2, 9, 16, DEUX, 'B2 poteau haut 1', '+lx'],
      ['dissipateurs', 'B2', 'Recipe_HeatSink_C', -78400, 1, 5, 16, DEUX, '@barres-em', '+lx'],
      ['quickwire-A', 'B3', 'Recipe_Alternate_Quickwire_C', -92000, 1, 10, 16, DEUX, 'B3 poteau haut 0'],
      ['quickwire-B', 'B3', 'Recipe_Alternate_Quickwire_C', -85000, 1, 9, 16, DEUX, 'B3 poteau haut 2'],
    ];
    // S222 (s222-plan.js) : pas de dissipateurs ; sur B4, acier compacte 2 x 9 (sortie a l'est, vers les poutres) et poutres
    // moulees 1 x 2, recettes et cadences de S181 (s181.js : 96 % et 72 % pour 64,8 poutres)
    const CADENCE = {};
    if (SITE === 's222') {
      CFG.splice(CFG.findIndex((c) => c[0] === 'dissipateurs'), 1);
      // B2 haut n'a que 4 raffineries : un seul poteau (haut 0) ; barres EM sur le premier poteau des limiteurs B
      CFG.find((c) => c[0] === 'limiteurs-B')[8] = 'B2 poteau haut 0';
      CFG.find((c) => c[0] === 'barres-em')[8] = '@limiteurs-B';
      CFG.push(['acier', 'B4', 'Recipe_Alternate_IngotSteel_2_C', -91000, 2, 9, 16, DEUX, 'B4 poteau haut 0', '+lx'],
        ['poutres', 'B4', 'Recipe_Alternate_SteelBeam_Molded_C', -84000, 1, 2, 12, DEUX, 'B4 poteau haut 2']);
      Object.assign(CADENCE, { acier: 172.8 / (18 * 10), poutres: 64.8 / (2 * 45) });
    }
    // N192 : pas de B1 (tuyaux, fil, stators : stators de N196 E257) ni de dissipateurs (N94 E173) ; B2 haut n'a que 4
    // raffineries (un poteau) : cablage de S222. Oscillateurs (B5) : montage a part.
    if (SITE === 'n192') {
      for (const n of ['tuyaux-A', 'fil-B', 'tuyaux-B', 'fil-A', 'stators', 'dissipateurs']) CFG.splice(CFG.findIndex((c) => c[0] === n), 1);
      CFG.find((c) => c[0] === 'limiteurs-B')[8] = 'B2 poteau haut 0';
      CFG.find((c) => c[0] === 'barres-em')[8] = '@limiteurs-B';
    }
    const seule = opt('pile');
    for (const [nom, b, recette, x, piles, etages, pas, arrivees, reseau, sensCol] of CFG) {
      if (seule && nom !== seule) continue;
      const o = R.monde({ x, y: BANDES[b].Y });
      // reseau : poteau de la bande, ou '@<pile>' : premier poteau d'une autre pile (dissipateurs, 100 m du poteau de la bande)
      let res = reseau.startsWith('@') ? null : st.actors[reseau];
      if (reseau.startsWith('@')) { const f = path.join(__dirname, S.module + '-' + reseau.slice(1) + '-pile-state.json'); const ps = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; res = Object.values(ps.poles || {})[0]; }
      if (!res && !DRY) throw new Error(nom + ' : poteau du reseau ' + reseau + ' introuvable');
      const cfg = { nom: S.module + '-' + nom, recette, plateforme: { origine: { x: Math.round(o.x), y: Math.round(o.y) }, cap: ((0 + S.axe + 540) % 360) - 180, dessus: 6400 },
        dos: '-y', centre: [0, 0], piles, etages, pas, espacement: 10, enLAir: true, arrivees, collecteur: { sens: sensCol || '-lx' }, reseau: res };
      if (etages > 8) cfg.poteaux = [...Array(piles).keys()].flatMap((k) => { const lx = (k - (piles - 1) / 2) * pas; return [[lx, 23, 0], [lx + 4, 23, 70]]; });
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
      // cadence calee sur le debit (apres les recettes)
      if (CADENCE[nom] && !DRY && etapes.includes('recettes')) {
        const ps = JSON.parse(fs.readFileSync(path.join(__dirname, cfg.nom + '-pile-state.json'), 'utf8'));
        for (const m of Object.values(ps.machines || {})) await call('setClock', m, Math.round(CADENCE[nom] * 1000) / 1000);
        console.log((nom + ' cadence').padEnd(28), Math.round(CADENCE[nom] * 1000) / 10 + ' %');
      }
    }
  },
  // demonte les entrees d'une bande (pieces posees par ce script) pour les reposer dans l'autre sens : B2, 28/11/2026,
  // tetes a l'est (minerai) alors que ses lingots de cuivre arrivent de B3 par l'ouest
  async demonteEntrees() {
    const ids = [...new Set(segments('bas', 'entree').concat(segments('haut', 'entree')).map((s) => s.id))];
    const re = new RegExp('^' + BID + ' (bas|haut) (' + ids.join('|') + ') ');
    const links = Object.keys(st.links).filter((k) => re.test(k) && !/^recette/.test(k)), acts = Object.keys(st.actors).filter((k) => re.test(k));
    console.log('a demonter :', links.length, 'convoyeurs,', acts.length, 'pieces');
    if (DRY) return;
    const r = await call('dismantleMany', links.map((k) => st.links[k]).concat(acts.map((k) => st.actors[k])), true);
    console.log(JSON.stringify(r).slice(0, 200));
    for (const k of links) delete st.links[k];
    for (const k of acts) delete st.actors[k];
    save();
  },
  async verifie() {
    for (const [key, a] of Object.entries(st.actors)) {
      if (!key.startsWith(BID + ' ')) continue;
      const free = (await call('connections', a)).filter((c) => !c.connected).map((c) => c.name);
      if (free.length) console.log(key.padEnd(44), 'libres :', free.join(' '));
    }
  },
};

// --- raccords (trajets de relais, repris de nuke-s165-communes.js) ------------------------------------------------------
// Point a la verticale du precedent : ascenseur VERTICAL (connecteurs empiles du meme cote L) ; finLift : tete atteinte par
// un ascenseur vertical depuis un relais pose sous elle (entre par le nord, le sud ou l'est).
const KN = require('./knowledge');
const MRG = REC.merger, AIR = { ignore: ['FGCDInvalidFloor'] };
const CAP = { E: 0, S: 90, O: 180, N: -90 }, OPP = { E: 'O', O: 'E', N: 'S', S: 'N' }, ANG = CAP;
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
async function trajet(key, from, fromDir, pts, to, toDir, { finLift } = {}) {
  const vert = (i) => i > 0 && pts[i - 1].x === pts[i].x && pts[i - 1].y === pts[i].y && pts[i - 1].z !== pts[i].z;
  const Aa = [], O = [], L = [];
  for (let i = 0; i < pts.length; i++) {
    Aa[i] = i === 0 ? fromDir : vert(i) ? null : sens(pts[i - 1], pts[i]);
    O[i] = i < pts.length - 1 ? sens(pts[i], pts[i + 1]) : finLift ? toDir : OPP[toDir];
  }
  for (let i = 1; i < pts.length; i++) {
    if (!vert(i)) continue;
    if (vert(i - 1) || !DIR[Aa[i - 1]]) throw new Error(key + ' : ascenseur vertical ' + i + ' sans sens d\'arrivee au relais du bas');
    L[i] = pts[i].cote || [Aa[i - 1], ...PERP[Aa[i - 1]]].find((d) => d !== OPP[Aa[i - 1]] && d !== O[i]);
    if (L[i] === OPP[Aa[i - 1]] || L[i] === O[i]) throw new Error(key + ' : cote ' + L[i] + ' impossible a l\'ascenseur ' + i);
    O[i - 1] = L[i];
  }
  const last = pts.length - 1;
  if (finLift && (O[last] === OPP[Aa[last] || 'x'] || vert(last))) throw new Error(key + ' : ascenseur final impossible');
  let prev = from, pd = fromDir;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], out = O[i], dIn = vert(i) ? OPP[L[i]] : Aa[i], lift = vert(i);
    if (i > 0 && !lift) {
      const a = pts[i - 1], n = Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 4600) - 1, d = sens(a, p);
      for (let j = 1; j <= n; j++) {
        const r = await P.build(key + ' ' + i + '.' + j, MRG, { x: Math.round(a.x + (p.x - a.x) * j / (n + 1)), y: Math.round(a.y + (p.y - a.y) * j / (n + 1)), z: Math.round(a.z + (p.z - a.z) * j / (n + 1)) }, CAP[d], AIR);
        await lien(key + ' > ' + i + '.' + j, prev, pd, r, OPP[d]);
        prev = r; pd = d;
      }
    }
    const r = await P.build(key + ' ' + i, p.spl ? REC.splitter : MRG, { x: p.x, y: p.y, z: p.z }, CAP[p.spl ? dIn : out], AIR);
    await lien(key + ' > ' + i, prev, pd, r, OPP[dIn], lift);
    prev = r; pd = out;
  }
  await lien(key + ' > fin', prev, pd, to, toDir, finLift);
}
// pieces des piles : tete d'une arrivee (premiere pile : entree libre a l'ouest ; derniere : sortie libre a l'est), sortie
// de l'atelier (fusionneur du collecteur dont la sortie est libre)
const tete = (nom, f, der) => { const s = pileState(nom), n = Object.keys(s.parts).filter((k) => k.startsWith('arrivee ' + f + ' pile ')).length; return s.parts['arrivee ' + f + ' pile ' + (der ? n - 1 : 0)]; };
async function sortiePile(nom) {
  const s = pileState(nom);
  for (const k of Object.keys(s.parts).filter((x) => x.startsWith('collecteur'))) if ((await call('connections', s.parts[k])).some((c) => c.direction === 'output' && !c.connected)) return s.parts[k];
  throw new Error(nom + ' : aucune sortie libre au collecteur');
}
const S_ = (k) => P.A(k);

// Raccords de la plaine (repere du bloc ; tetes des piles 26 m au nord de l'axe de leur bande, a +66 / +70 m ; sorties
// des collecteurs 17 m au sud, a +65 m ; toits des raffineries a +62 m : les lignes de +65 m passent au-dessus des bandes,
// dans les ecarts entre les piles ; lignes de bande au bout ouest, k0) :
//  - fer bas (910) -> tuyaux-A -> fil-B ; fer haut (845) -> tuyaux-B -> fil-A (par dessous, relais sous les tetes) ;
//  - tuyaux A + B -> stators (arrivee 0, +66 m) et fil B + A -> stators (arrivee 1, +70 m) : lignes 30 m au nord de
//    l'axe de B1, d'ouest en est, les sorties de B et A s'y jettent a angle droit ;
//  - stators (sortie est) -> par le bout est de B1 (vide) -> ouest a 45 m au nord de B1 -> nord par l'ecart limiteurs-B /
//    barres EM -> barres EM (arrivee 0) ; limiteurs A -> B (collecteurs a la suite) -> nord par le meme ecart -> barres EM
//    (arrivee 1), le surplus (14,4 pour S181 O168) reste en bout d'arrivee ;
//  - toles bas + haut (B2) -> fusionneur M6 (+48 m, ouest de B2) -> repartiteur SD : limiteurs A (arrivee 0, puis B) et,
//    sous les tetes de B2 a +48 m, dissipateurs (arrivee 1, ascenseur de 22 m a x -82 000) ;
//  - quickwire A -> limiteurs A, quickwire B -> limiteurs B (arrivees 1), du sud de B3 au nord de B2 ;
//  - cuivre B3 bas -> repartiteur SB : toles bas de B2 (tete ouest) et quickwire B (par dessous) ; cuivre B3 haut ->
//    repartiteur SA : quickwire A et toles haut de B2 ;
//  - caterium B4 bas + haut -> M8 -> quickwire A (arrivee 1) -> quickwire B ; surplus (150 pour le bloc) en bout d'arrivee.
const RACCORDS = {
  async fer() {
    await trajet('fer bas', S_('B1 bas lingots fer 0'), 'O', [
      { x: -96200, y: -278400, z: -1600 }, { x: -96200, y: -280000, z: -1600 }, { x: -96200, y: -280000, z: 3100 },
      { x: -94600, y: -280000, z: 3100 }, { x: -94600, y: -279300, z: 3100 },
    ], tete('tuyaux-A', 0), 'O', { finLift: true });
    await lien('chaine fer tuyaux-A > fil-B', tete('tuyaux-A', 0, true), 'E', tete('fil-B', 0), 'O');
    await trajet('fer haut', S_('B1 haut lingots fer 0'), 'O', [
      { x: -97000, y: -275600, z: 1600 }, { x: -97000, y: -275600, z: 3500 }, { x: -97000, y: -280400, z: 3500 },
      { x: -88000, y: -280400, z: 3500 }, { x: -88000, y: -279300, z: 3500 },
    ], tete('tuyaux-B', 0), 'O', { finLift: true });
    await lien('chaine fer tuyaux-B > fil-A', tete('tuyaux-B', 0, true), 'E', tete('fil-A', 0), 'O');
  },
  async tuyaux() {
    await trajet('tuyaux', await sortiePile('tuyaux-A'), 'O', [
      { x: -95800, y: -275500, z: 4800 }, { x: -95800, y: -279600, z: 4900 }, { x: -89300, y: -279600, z: 4900 },
      { x: -83300, y: -279600, z: 4900 },
    ], tete('stators', 0), 'O');
    await trajet('tuyaux B', await sortiePile('tuyaux-B'), 'O', [{ x: -89300, y: -275500, z: 4800 }], S_('tuyaux 2'), 'S');
  },
  async fil() {
    await trajet('fil', await sortiePile('fil-B'), 'O', [
      { x: -93100, y: -275500, z: 4800 }, { x: -93100, y: -279600, z: 5300 }, { x: -86700, y: -279600, z: 5300 },
      { x: -83300, y: -279600, z: 5300 },
    ], tete('stators', 1), 'O');
    await trajet('fil A', await sortiePile('fil-A'), 'O', [{ x: -86700, y: -275500, z: 4800 }], S_('fil 2'), 'S');
  },
  async stators() {
    await trajet('stators', await sortiePile('stators'), 'E', [
      { x: -76400, y: -275300, z: 4800 }, { x: -76400, y: -281500, z: 4800 }, { x: -86500, y: -281500, z: 4800 },
      { x: -86500, y: -288600, z: 4900 },
    ], tete('barres-em', 0), 'O');
  },
  async limiteurs() {
    const sB = pileState('limiteurs-B').parts['collecteur pile 0'];
    await lien('chaine limiteurs A > B', await sortiePile('limiteurs-A'), 'E', sB, 'O');
    await trajet('limiteurs', sB, 'E', [{ x: -87000, y: -284300, z: 4800 }, { x: -87000, y: -288600, z: 5300 }], tete('barres-em', 1), 'O');
  },
  async toles() {
    // S222 et N192 : pas de dissipateurs ; SD devient un fusionneur (sortie au nord, vers l'ascenseur des limiteurs)
    const SD = SITE !== 's165' ? await P.build('toles SD', MRG, { x: -95600, y: -288600, z: 3100 }, CAP.N, AIR) : await P.build('toles SD', REC.splitter, { x: -95600, y: -288600, z: 3100 }, CAP.E, AIR);
    await trajet('toles bas', S_('B2 bas toles 0'), 'O', [
      { x: -96400, y: -287400, z: -1600 }, { x: -96400, y: -288600, z: -1600 }, { x: -96400, y: -288600, z: 3100, cote: 'O' },
    ], SD, 'O');
    await trajet('toles haut', S_('B2 haut toles 0'), 'O', [{ x: -96400, y: -284600, z: 1600 }, { x: -96400, y: -284600, z: 3100 }], S_('toles bas 2'), 'S');
    const g = await P.build('toles g', MRG, { x: -95600, y: -288600, z: 4900 }, CAP.E, AIR);
    await lien('toles SD > g', SD, 'N', g, 'N', true);
    await lien('toles g > limiteurs-A', g, 'E', tete('limiteurs-A', 0), 'O');
    await lien('chaine toles limiteurs-A > B', tete('limiteurs-A', 0, true), 'E', tete('limiteurs-B', 0), 'O');
    if (SITE !== 's165') return;
    await trajet('toles dissipateurs', SD, 'E', [{ x: -94800, y: -288600, z: 3100 }, { x: -82000, y: -288600, z: 3100 }, { x: -82000, y: -288600, z: 5300 }], tete('dissipateurs', 1), 'O');
  },
  async quickwire() {
    await trajet('quickwire A', await sortiePile('quickwire-A'), 'O', [{ x: -94800, y: -293300, z: 4800 }, { x: -94800, y: -288600, z: 5300 }], tete('limiteurs-A', 1), 'O');
    await trajet('quickwire B', await sortiePile('quickwire-B'), 'O', [{ x: -90100, y: -293300, z: 4800 }, { x: -90100, y: -288600, z: 5300 }], tete('limiteurs-B', 1), 'O');
  },
  async cuivre() {
    const SB = await P.build('cuivre SB', REC.splitter, { x: -97800, y: -296400, z: -1600 }, CAP.O, AIR);
    // S165 : B3 bas commence en k -1 ; S222 : en k0
    await lien('cuivre B3 bas > SB', S_('B3 bas lingots cuivre ' + (SITE === 's222' ? 0 : -1)), 'O', SB, 'E');
    // N192 : au sol, x -97 800 longe le champ et l'eau des melangeurs du bloc (relais 1.2 refuse : degagement souple) ;
    // la ligne monte a +15 m (au-dessus de l'eau des melangeurs, 11 m), passe a x -97 400 et redescend a la tete de B2
    if (SITE === 'n192') await trajet('cuivre B2 bas', SB, 'S', [{ x: -97800, y: -295600, z: -1600 }, { x: -97800, y: -295600, z: -200 }, { x: -97400, y: -295600, z: -200 },
      { x: -97400, y: -284600, z: -200 }, { x: -97400, y: -284600, z: -1600 }], S_('B2 bas lingots cuivre tete'), 'O');
    else await trajet('cuivre B2 bas', SB, 'S', [{ x: -97800, y: -295600, z: -1600 }, { x: -97800, y: -284600, z: -1600 }], S_('B2 bas lingots cuivre tete'), 'O');
    await trajet('cuivre quickwire B', SB, 'N', [
      { x: -97800, y: -299400, z: -1600 }, { x: -97800, y: -299400, z: 3100 }, { x: -84800, y: -299400, z: 3100 },
      { x: -84800, y: -297600, z: 3100 },
    ], tete('quickwire-B', 0), 'O', { finLift: true });
    const SA = await P.build('cuivre SA', REC.splitter, { x: -97400, y: -293600, z: 1600 }, CAP.O, AIR);
    await lien('cuivre B3 haut > SA', S_('B3 haut lingots cuivre 0'), 'O', SA, 'E');
    await trajet('cuivre quickwire A', SA, 'N', [
      { x: -97400, y: -297600, z: 1600 }, { x: -97400, y: -297600, z: 4900 }, { x: -94600, y: -297600, z: 4900 },
    ], tete('quickwire-A', 0), 'O');
    await trajet('cuivre B2 haut', SA, 'S', [{ x: -97400, y: -292800, z: 1600 }, { x: -97400, y: -287400, z: 1600 }], S_('B2 haut lingots cuivre tete'), 'O');
  },
  // trop-plein du cuivre de B3 haut vers la ligne des toles de B2 bas (utilisateur, 01/12/2026, barres EM qui manquent a
  // S165 : « on corrige le pb a la source ») : releve en jeu a S165, B3 haut donne 600 lingots pour 555 (quickwire A 375,
  // toles haut 8 x 22,5) et B3 bas 637,5 pour 697,5 (toles bas 16 x 22,5, quickwire B 337,5) : les toles bas 13-15
  // manquaient de lingots (limiteurs IA a court de toles), B3 haut 13-15 refoulaient. Repartiteur intelligent pose sur le
  // convoyeur B3 haut -> SA (buildAim : le jeu le coupe et le raccorde ; devant = SA, tout ; cote sud = trop-plein : le
  // quickwire A et les toles haut restent servis d'abord), colonne d'ascenseurs jusqu'a la ligne basse, convoyeur en quart
  // de tour jusqu'a l'entree est du relais 1.1 de la ligne « cuivre B2 bas ». Reste un manque global de ~15 lingots/min
  // (1 237,5 pour 1 252,5 a 100 %), reparti entre les deux etages.
  async cuivreTrop() {
    const T = require('./trajet-lib')({ P, call, REC });
    const K = 'cuivre trop SP';
    if (!st.actors[K]) {
      const c = (await call('connections', S_('cuivre SA'))).find((x) => x.name === 'Input1');
      const belt = c.to.slice(0, c.to.lastIndexOf('.'));
      const at = { x: -96600, y: -293600, z: 1600 }, vise = { x: at.x, y: at.y, z: at.z + 300 };
      const pre = await call('buildAim', REC.smart, vise, at, { onActor: belt, dryRun: true });
      console.log(K.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) + ' ' + JSON.stringify(pre.hologram.location) : JSON.stringify(pre).slice(0, 200));
      if (DRY) return;
      const r = await call('buildAim', REC.smart, vise, at, { onActor: belt });
      if (!r.built) throw new Error(K + ' non construit ' + JSON.stringify(r).slice(0, 200));
      st.actors[K] = r.actor; save();
      console.log(K.padEnd(44), 'construit', short(r.actor));
    }
    const sp = st.actors[K], vers = (c, v) => c.normal.x * v.x + c.normal.y * v.y;
    const cs = await call('connections', sp);
    const devant = cs.find((c) => c.direction === 'output' && c.connected && vers(c, DIR.O) > 0.8);
    const sud = cs.find((c) => c.direction === 'output' && vers(c, DIR.S) > 0.8);
    if (!devant || !sud) throw new Error(K + ' : sorties devant / sud introuvables');
    const idx = (c) => Number(c.name.replace('Output', '')) - 1;
    await call('smartRules', sp, [{ item: 'any', output: idx(devant) }, { item: 'overflow', output: idx(sud) }]);
    console.log(K.padEnd(44), 'regles :', devant.name, 'tout,', sud.name, 'trop-plein');
    // N192 : la ligne « cuivre B2 bas » passe a +15 m (z -200 du repere), premier relais intermediaire 3.1
    const [zTrop, relaisTrop] = SITE === 'n192' ? [-200, 'cuivre B2 bas 3.1'] : [-1600, 'cuivre B2 bas 1.1'];
    const bas = await T.colonne('cuivre trop', sp, 'S', sud.location.z, zTrop, 'S');
    await lien('cuivre trop > B2 bas 1.1', bas, 'S', S_(relaisTrop), 'E');
  },
  async caterium() {
    const M8 = await P.build('caterium M8', MRG, { x: -96400, y: -302600, z: 1600 }, CAP.S, AIR);
    await lien('caterium B4 haut > M8', S_('B4 haut lingots caterium 0'), 'O', M8, 'E');
    await trajet('caterium bas', S_('B4 bas lingots caterium 0'), 'O', [{ x: -96400, y: -305400, z: -1600 }, { x: -96400, y: -305400, z: 1600 }], M8, 'N');
    await trajet('caterium', M8, 'S', [
      { x: -96400, y: -298400, z: 1600 }, { x: -96400, y: -298400, z: 5300 }, { x: -96400, y: -297600, z: 5300 },
    ], tete('quickwire-A', 1), 'O');
    await trajet('caterium chaine', tete('quickwire-A', 1, true), 'E', [{ x: -88700, y: -297600, z: 5300 }], tete('quickwire-B', 1), 'O');
  },
};
// --- eau de la mer (S222 seulement ; plan valide le 30/11/2026, s222-eau-plaine-plan.js, hologramme « s222-eau-plaine ») --
// Par etage : extracteurs a 250 % sur leur place de mer (sortie au sud), colonne vers une jonction debout a la hauteur de
// la ligne d'eau de l'etage (le 2e extracteur s'y raccorde par le haut), pompes sur les colonnes, conduite (relais tous les
// 50 m au plus) jusqu'a l'entree libre (nord) de la jonction k0 de la ligne. Courant : un poteau par etage pres de ses
// extracteurs, ces poteaux en chaine le long de la mer, raccordes au poteau du reseau principal le plus proche ; un
// poteau relais par bande au bord du ravin, vers les poteaux de l'etage et la chaine de la bande.
// Repere du site S222 (u est, v sud, m) -> monde -> repere de la plaine (R.local).
PHASES.eauMer = async () => {
  if (SITE !== 's222') throw new Error('eauMer : site S222 seulement');
  const fs = require('fs');
  const plan = JSON.parse(fs.readFileSync(path.join(__dirname, 's222-eau-plaine-plan-state.json'), 'utf8'));
  const F = plan.frame, site = (u, v, zm) => R.local({ x: F.x + u * 100, y: F.y + v * 100, z: zm * 100 });
  const SOFT = 'FGCDEncroachingSoftClearance';
  etiquettes(TAG, CIRC, 'role:eau-mer');
  const sauf = new Set(['B1', 'B2', 'B3', 'B4']);
  const ETAGES = [['B1', 'bas', 5], ['B1', 'haut', 37], ['B2', 'bas', 5], ['B2', 'haut', 37], ['B3', 'bas', 5], ['B3', 'haut', 37], ['B4', 'bas', 5], ['B4', 'haut', 37]];
  // volume d'eau de la mer : le premier qui accepte a blanc un extracteur sur la premiere place
  const p0 = plan.blocs.find((b) => /^extracteur /.test(b.nom)), w0 = { x: F.x + p0.u * 100, y: F.y + p0.v * 100 };
  if (!st.eauMer) {
    for (const it of (await require('./client').call('scan', 'FGWaterVolume', { x: w0.x, y: w0.y, z: -1700 }, 300000, 40, {})).items) {
      const l = site(p0.u, p0.v, 0);
      const t = await call('buildAim', REC.extractor, { x: l.x, y: l.y, z: -700 }, { x: l.x, y: l.y, z: -3515 }, { dryRun: true, onActor: it.path });
      if (!(t.blocking || []).length) { st.eauMer = it.path; save(); break; }
    }
    if (!st.eauMer) throw new Error('aucun volume d\'eau n\'accepte d\'extracteur sur la mer');
  }
  const Q = {};
  for (const [b, e, h] of ETAGES) {
    if (!sauf.has(b)) continue;
    const E = plan.blocs.filter((x) => x.nom === 'extracteur ' + b + ' ' + e || x.nom.startsWith('extracteur ' + b + ' ' + e + ' '));
    const hp = b === 'B1' && e === 'bas' ? 15 : h, k = (s) => 'mer ' + b + ' ' + e + ' ' + s;
    const tops = [];
    for (const [i, ex] of E.entries()) {
      const key = k('extracteur ' + (i + 1));
      if (!st.actors[key]) {
        const l = site(ex.u, ex.v, 0);
        if (DRY) { const t = await call('buildAim', REC.extractor, { x: l.x, y: l.y, z: -700 }, { x: l.x, y: l.y, z: -3515 }, { dryRun: true, onActor: st.eauMer }); P.report(key, t); continue; }
        // sortie au sud (+x local) de preference ; sinon la premiere molette acceptee (B3 bas : place validee a la seule
        // molette 90, fond trop haut aux autres) et la colonne suit la sortie
        // (chaque essai est demonte avant le suivant : laisse en place, il refusait les autres molettes par son emprise)
        let ok = null, repli = null;
        const poser = (sr) => call('buildAim', REC.extractor, { x: l.x, y: l.y, z: -700 }, { x: l.x, y: l.y, z: -3515 }, { onActor: st.eauMer, scrollRotation: sr, ignore: [SOFT] });
        for (const sr of [0, 90, 180, 270]) {
          const t = await poser(sr);
          if (!t.built) { console.log(key.padEnd(44), 'molette', sr, 'NON construit', JSON.stringify(t.blocking || [])); continue; }
          const out = (await call('connections', t.actor)).find((c) => /Factory/.test(c.name) || c.direction === 'output');
          if (out && out.normal.x > 0.9) { ok = t.actor; console.log(key.padEnd(44), 'construit', short(t.actor), 'molette', sr); break; }
          if (repli == null) repli = sr;
          await call('dismantle', t.actor, true);
          await sleep(800);
        }
        if (!ok && repli != null) {
          const t = await poser(repli);
          if (t.built) { ok = t.actor; console.log(key.padEnd(44), 'construit', short(ok), 'molette', repli, '(sortie hors du sud)'); }
        }
        if (!ok) throw new Error(key + ' : aucune molette acceptee');
        st.actors[key] = ok; save();
        const m = await call('machine', ok);
        if ((m.powerShards || 0) < 3) await call('addShards', ok, 3 - (m.powerShards || 0));
        await call('setClock', ok, 2.5);
      }
      if (DRY) continue;
      const out = (await call('connections', st.actors[key])).find((c) => /Factory/.test(c.name) || c.direction === 'output');
      // jonction debout 6 m devant la sortie, a la hauteur de la conduite (axe local E-O = nord-sud du monde)
      const T = await P.debout(k('haut colonne ' + (i + 1)), { x: Math.round(out.location.x + 600 * out.normal.x), y: Math.round(out.location.y + 600 * out.normal.y), z: hp * 100 - 1700 }, 'EO');
      await P.link(k('colonne ' + (i + 1)), REC.pipe, st.actors[key], out.name, T, DEBOUT.EO.B);
      tops.push(T);
    }
    if (DRY) continue;
    // 2e extracteur (au nord) : sa colonne rejoint celle du premier par le haut
    for (let i = 1; i < tops.length; i++) await P.link(k('liaison ' + (i + 1)), REC.pipe, tops[i], DEBOUT.EO.E, tops[0], DEBOUT.EO.O);
    // pompes : bas Mk1 (pousse a 20 m), B1 bas (conduite a +15 m) et haut Mk2 basse ; haut, Mk1 en plus vers +20 m
    for (let i = 0; i < tops.length; i++) {
      const col = st.links[k('colonne ' + (i + 1))];
      const rec1 = e === 'bas' && hp === h ? REC.pump1 : REC.pump2;
      if (col && !st.actors[k('pompe ' + (i + 1))]) await P.pompeHaut(k('pompe ' + (i + 1)), rec1, col, -3100, -2400, true);
      const col2 = st.links[k('colonne ' + (i + 1))];
      if (e === 'haut' && col2 && !st.actors[k('pompe haute ' + (i + 1))]) await P.pompeHaut(k('pompe haute ' + (i + 1)), REC.pump1, col2, -200, 800, true);
    }
    // conduite vers l'entree libre (nord, Connection0) de la jonction k0 de la ligne d'eau de l'etage
    const Fl = FLOORS[e], Bd = BANDES[b];
    const jk0 = st.actors[b + ' ' + e + ' eau ' + (X(0) + Fl.dp)];
    if (!jk0) { console.log(k('conduite').padEnd(44), 'saute : ligne d\'eau de ' + b + ' ' + e + ' a poser (phase eau)'); continue; }
    const fin = (await call('connections', jk0)).find((c) => c.name === 'Connection0');
    const dep = (await call('pose', tops[0])).location;
    // points de la conduite : troncons a plat coupes tous les 50 m au plus ; B1 bas : a +15 m jusqu'au bord du ravin,
    // descente debout a +5 m, puis la ligne
    const pts = [], cibles = [];
    if (hp !== h) {
      const bord = { x: Math.round(fin.location.x - 1000), y: Math.round(fin.location.y), z: hp * 100 - 1700 };
      cibles.push(bord, { x: bord.x, y: bord.y, z: Math.round(fin.location.z), debout: true });
    }
    cibles.push({ x: Math.round(fin.location.x), y: Math.round(fin.location.y), z: Math.round(fin.location.z), fin: true });
    let a = dep;
    for (const c of cibles) {
      if (!c.debout) {
        const n = Math.ceil(Math.hypot(c.x - a.x, c.y - a.y) / 5000) - 1;
        for (let j = 1; j <= n; j++) pts.push({ x: Math.round(a.x + (c.x - a.x) * j / (n + 1)), y: Math.round(a.y + (c.y - a.y) * j / (n + 1)), z: c.z });
      }
      if (!c.fin) pts.push(c);
      a = c;
    }
    let prev = tops[0], pn = DEBOUT.EO.E;
    for (const [j, p] of pts.entries()) {
      const vertSuivant = pts[j + 1] && pts[j + 1].debout;
      const J = p.debout || vertSuivant ? await P.debout(k('relais ' + j), p, 'EO') : await P.build(k('relais ' + j), REC.junction, p, 0);
      const entree = p.debout ? DEBOUT.EO.H : 'Connection0';
      await P.link(k('conduite ' + j), REC.pipe, prev, pn, J, entree);
      prev = J; pn = vertSuivant ? DEBOUT.EO.B : 'Connection1';
    }
    await P.link(k('conduite fin'), REC.pipe, prev, pn, jk0, 'Connection0');
    // courant de l'etage : poteau 11 m a l'est du premier extracteur (au niveau de la mer)
    const ex0 = E[0], ql = site(ex0.u + 11, ex0.v, 0);
    Q[b + ' ' + e] = await P.build(k('poteau'), REC.pole, { x: Math.round(ql.x), y: Math.round(ql.y), z: -1700 }, 0);
    const pompes = Object.keys(st.actors).filter((x) => x.startsWith(k('pompe'))).map((x) => st.actors[x]);
    const exts = Object.keys(st.actors).filter((x) => x.startsWith(k('extracteur'))).map((x) => st.actors[x]);
    await P.cables([...exts, ...pompes].map((a2) => [Q[b + ' ' + e], a2]), () => k('poteau'));
  }
  if (DRY) return;
  // chaine des poteaux de la mer d'ouest en est, et un relais par bande au bord du ravin vers la bande
  const ordre = Object.entries(Q).map(([n, a2]) => ({ n, a2 })).filter((q) => q.a2);
  for (const q of ordre) q.x = (await call('pose', q.a2)).location;
  ordre.sort((p, q) => p.x.y - q.x.y); // repere de la plaine : -y local = est du monde
  await P.cables(ordre.slice(1).map((q, i) => [ordre[i].a2, q.a2]), (a2) => 'mer chaine ' + short(String(a2)));
  for (const b of ['B1', 'B2', 'B3', 'B4']) {
    const rl = site(({ B1: -146, B2: -56, B3: 34, B4: 124 })[b], 92, 0);
    const Rr = await P.build('mer ' + b + ' poteau relais', REC.pole, { x: Math.round(rl.x), y: Math.round(rl.y), z: -700 }, 0); // +10 m : la langue de terre de B1 est a 8 m
    await P.cables([[Rr, Q[b + ' bas']], [Rr, st.actors[b + ' poteau bas 0']]].filter(([, x]) => x), () => 'mer ' + b + ' relais');
  }
  // raccord au reseau principal (circuit du poteau d'arrivee du bloc de S222) : poteau principal le plus proche d'un poteau
  // de la chaine de la mer, 95 m au plus
  const BLOC = require('./' + S.module + '-state.json');
  const principal = (await call('power', BLOC.arrivee || BLOC.actors['A0 poteau'])).circuitId;
  if ((await call('power', ordre[0].a2)).circuitId === principal) { console.log('chaine de la mer deja sur le reseau'); return; }
  let best = null;
  for (const q of ordre) for (const it of (await call('scan', 'FGBuildablePowerPole', q.x, 9500, 30, {})).items) {
    if (Object.values(st.actors).includes(it.path)) continue;
    const pw = await call('power', it.path);
    if (pw.circuitId !== principal || pw.wires >= pw.maxWires) continue;
    const l = (await call('pose', it.path)).location, d = Math.hypot(l.x - q.x.x, l.y - q.x.y, l.z - q.x.z);
    if (d < 9500 && (!best || d < best.d)) best = { d, a: it.path, q: q.a2 };
  }
  if (!best) throw new Error('aucun poteau du reseau principal a 95 m de la chaine de la mer');
  await P.cables([[best.q, best.a]], () => 'mer reseau');
  console.log('raccord au reseau :', short(best.a), Math.round(best.d / 100), 'm');
};
// S222 : acier compacte et beton humide vers les poutres moulees (B4 ; repere de la plaine). La sortie des poutres
// (collecteur, a l'ouest, +48 m) fait face a celle de l'acier sur la meme ligne : l'acier tourne vers les tetes aussitot
// (x -88 500, entre les cheminees de k5 et k6), au nord jusqu'a la ligne des tetes, a l'est dans l'arrivee 0 ; le beton
// (sortie ouest de B4 haut k9, +16 m, face au bout de la ligne du caterium) tourne aussitot au sud (cote B3), monte par un
// ascenseur a +53 m 16 m plus loin (la sortie des poutres reste libre vers l'ouest, a +48 m), revient au nord a x -85 000
// (entre k8 et k9, a l'ouest de la pile des poutres), a l'est dans l'arrivee 1, 4 m au-dessus de l'acier.
if (SITE === 's222') {
  RACCORDS.acier = async () => {
    await trajet('acier poutres', await sortiePile('acier'), 'E', [{ x: -88500, y: -302600, z: 4800 }, { x: -88500, y: -306300, z: 4900 }], tete('poutres', 0), 'O');
  };
  RACCORDS.beton = async () => {
    await trajet('beton poutres', S_('B4 haut beton 9'), 'O', [
      { x: -85000, y: -302600, z: 1600 }, { x: -85000, y: -301000, z: 1600 }, { x: -85000, y: -301000, z: 5300 }, { x: -85000, y: -306300, z: 5300 },
    ], tete('poutres', 1), 'O');
  };
}
// N192 : pas de B1 (fer, tuyaux, fil, stators : les stators arrivent de N196 E257 a l'arrivee 0 des barres EM)
if (SITE === 'n192') for (const n of ['fer', 'tuyaux', 'fil', 'stators']) delete RACCORDS[n];
PHASES.raccords = async () => {
  const noms = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : Object.keys(RACCORDS);
  etiquettes(TAG, CIRC, 'role:raccord');
  for (const n of noms) {
    if (!RACCORDS[n]) throw new Error('raccord inconnu : ' + n + ' (' + Object.keys(RACCORDS).join(', ') + ')');
    console.log('--- ' + n);
    await RACCORDS[n]();
  }
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node nuke-s165-plaine.js <' + Object.keys(PHASES).join('|') + '> --bande B1 [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
