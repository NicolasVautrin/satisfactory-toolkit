// Site N196 E257 (plan s-site1-cop-rf-n192f, noeud s162 : stators x5, 104,4 /min vers le nucleaire nord-est N254 E135 ;
// poudre de cuivre x5, 966 /min vers N68 E62), implantation de l'hologramme « n196 » (n196-plan.js ; utilisateur, 02/12/2026 :
// « on passe a N196 E257 », « amene moi sur place », « go »). Montage des bandes de S181 (s181.js) sur les 6 bandes du plan.
// Repere : centre au point du plan (256 762 ; -196 055), u vers l'est, v vers le sud (m).
// Bandes nord-sud (positions k au pas de 12 m, k0 a 32 m de l'epine est-ouest, vers le nord (sens -1) ou le sud (+1)) :
//  - poudre 0 (u -44, nord), 1 (u 44, nord), 2 (u -44, sud), 3 (u 44, sud) : 16 + 16 raffineries de cuivre pur ;
//  - poudre 4 (u 88, nord) : 16 + 11 (98,4 % : 996 lingots pour 966 poudre au total) ;
//  - stators (u -88, sud) : 15 + 15 raffineries de fer pur a 88,4 % (1 723 lingots : fil de fer et tuyaux en fer).
// Etages : bas 50 m (cap 90 : entrees a l'ouest, sorties a l'est), haut 82 m (cap 270 : entrees a l'est, sorties a
// l'ouest). Lignes 14 m de part et d'autre de l'axe : cote entrees, repartiteurs (+1 m, face a Input0) et jonctions d'eau
// (+5 m, face a PipeInputFactory) ; cote sorties, fusionneurs (+1 m, face a Output1). Entrees : du bout de l'epine (k0)
// vers l'exterieur, tete (fusionneur, entree libre) 14 m avant k0 ; eau : jonction d'arrivee 8 m avant k0 ; sorties : vers
// l'epine, bout libre en k0.
// Courant : un poteau Mk3 pour 4 raffineries par etage, 10 m au-dela de la ligne des sorties, en chaine ; etages relies ;
// bandes reliees le long de l'epine ; reseau principal par le poteau de la chaine du canyon le plus proche.
// Phases : raffineries | recettes | lignes | courant | verifie [--bande <nom>] [--dry]
//   (a venir : eau (extracteurs, colonnes, conduites), piles (pile.js), raccords internes, minerai, sorties)
// Etat : n196-state.json (non versionne). Etiquettes : module:n196, circuit:n196.
'use strict';

const fs = require('fs');
const path = require('path');
const client = require('./client');
const { short, etiquettes } = client;
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const P = poseur({ fichier: path.join(__dirname, 'n196-state.json'), dry: DRY, nom: 'site N196 E257', appel: client.call });
const { st, save, A } = P;
const call = client.call;
const TAG = 'module:n196', CIRC = 'circuit:n196';
Object.assign(REC, { refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C' });
const AIR = { ignore: ['FGCDInvalidFloor'] };

const G = { x: 256762, y: -196055 };
const W = (u, v, zm) => ({ x: Math.round(G.x + 100 * u), y: Math.round(G.y + 100 * v), z: Math.round(zm * 100) });
const RECETTE = { cuivre: 'Recipe_Alternate_PureCopperIngot_C', fer: 'Recipe_Alternate_PureIronIngot_C' };
const BANDES = [
  { nom: 'poudre 0', u: -44, sens: -1, fam: 'cuivre', n: { bas: 16, haut: 16 }, cad: 1 },
  { nom: 'poudre 1', u: 44, sens: -1, fam: 'cuivre', n: { bas: 16, haut: 16 }, cad: 1 },
  { nom: 'poudre 2', u: -44, sens: 1, fam: 'cuivre', n: { bas: 16, haut: 16 }, cad: 1 },
  { nom: 'poudre 3', u: 44, sens: 1, fam: 'cuivre', n: { bas: 16, haut: 16 }, cad: 1 },
  { nom: 'poudre 4', u: 88, sens: -1, fam: 'cuivre', n: { bas: 16, haut: 11 }, cad: (966 * 6 - 4 * 32 * 37.5) / (27 * 37.5) },
  { nom: 'stators', u: -88, sens: 1, fam: 'fer', n: { bas: 15, haut: 15 }, cad: 1723 / (30 * 65) },
];
const FLOORS = { bas: { z: 50, cap: 90, cote: -1, dv: 2, dp: -2 }, haut: { z: 82, cap: 270, cote: 1, dv: -2, dp: 2 } };
// cote : -1 entrees a l'ouest (u - 14), +1 a l'est ; dv / dp : decalage en v des connecteurs convoyeur / tuyau (Input0,
// PipeInputFactory et Output1 a v + dv ; PipeInputFactory a v + dp)
const SIDE = 14;
const vk = (b, k) => b.sens * (32 + 12 * k);
const ks = (b, f) => [...Array(b.n[f]).keys()];
const ref = (b, f, k) => A(b.nom + ' ' + f + ' raffinerie ' + k);
// repartiteurs / fusionneurs (pose-lib) : cap 90 -> 2 ouest, 3 est ; cap -90 -> 2 est, 3 ouest
const COTE = { 90: { O: 2, E: 3 }, '-90': { E: 2, O: 3 } };
const bandes = () => { const s = opt('bande'); return s ? BANDES.filter((b) => b.nom === s) : BANDES; };
// piles de la bande des stators (phase pilesStators) ; poteaux : [lx, ly, h] (m, h au-dessus du pied) ; derniere colonne :
// cadence (debit voulu / (machines x debit nominal))
const PIPE = 'Recipe_Alternate_SteelPipe_Iron_C', WIRE = 'Recipe_Alternate_Wire_1_C';
const UNE = [{ entree: 'Input0', hauteur: 1 }], DEUX = [{ entree: 'Input0', hauteur: 2 }, { entree: 'Input1', hauteur: 6 }];
// ly 18 : 3 m devant le collecteur des constructeurs ; assembleuses : ly 22 (a 18 m, FGCDEncroachingSoftClearance avec leur
// collecteur)
// ordre de pile.js : poteaux du bas de chaque pile, puis ceux du haut (les etages de la pile s vont aux poteaux s, s + piles)
const deuxRangs = (piles, pas, h, ly = 18) => { const lx = (k) => (k - (piles - 1) / 2) * pas, K = [...Array(piles).keys()]; return [...K.map((k) => [lx(k), ly, 0]), ...K.map((k) => [lx(k) + 4, ly, h])]; };
const PILES_STATORS = [
  ['tuyaux-A', PIPE, 50, 1, 9, 16, 7, 'x', '+lx', '+lx', UNE, deuxRangs(1, 16, 30), 'stators poteau haut 0', 862 / (9 * 100)],
  ['fil', WIRE, 100, 4, 10, 16, 7, '-x', '-lx', '-lx', UNE, deuxRangs(4, 16, 35), 'stators poteau bas 1', 835.2 / (40 * 22.5)],
  ['tuyaux-B', PIPE, 144, 1, 4, 16, 7, '-x', '-lx', '-lx', UNE, [[0, 18, 0]], 'stators poteau bas 2', (862 - 464) / (4 * 100)],
  ['stators', 'Recipe_Stator_C', 178, 2, 11, 16, 10, 'x', '+lx', '+lx', DEUX, deuxRangs(2, 16, 60, 22), 'stators poteau haut 3', 104.4 / (22 * 5)],
];
const pileState = (nom) => { const f = path.join(__dirname, nom + '-pile-state.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };

// poteau du circuit principal (chaine du canyon ou bande deja raccordee) le plus proche d'un des poteaux donnes, a moins de
// 95 m : [poteau de depart, poteau du reseau]
async function reseauProche(depart) {
  const PRINCIPAL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145135876';
  const principal = (await call('power', PRINCIPAL)).circuitId;
  let best = null;
  for (const at of depart) {
    const p = (await call('pose', at)).location;
    const items = (await call('scan', 'FGBuildablePowerPole', p, 9500, 60, {})).items || [];
    for (const it of items) {
      if (depart.includes(it.path)) continue;
      const d = Math.hypot(it.location.x - p.x, it.location.y - p.y, it.location.z - p.z);
      if (best && d >= best.d) continue;
      const pw = await call('power', it.path);
      if (pw.circuitId === principal && pw.wires < pw.maxWires) best = { d, de: at, vers: it.path };
    }
  }
  if (!best) throw new Error('aucun poteau du circuit principal a moins de 95 m de ' + depart.map(short).join(' / '));
  return best;
}
// ordre du raccordement : de la bande la plus proche de la chaine du canyon (ouest) vers l'est, de proche en proche
const ORDRE_COURANT = ['stators', 'poudre 2', 'poudre 0', 'poudre 1', 'poudre 3', 'poudre 4'];

// eau : lac FGWaterVolume30_0 (350 x 220 m, cap -45), rive nord-est a ~200 m a l'ouest du point du plan. Repere du lac
// (m) : lx vers le nord-est (rive a lx 175), ly vers le sud-est. Essais a blanc (02/12) : haut-fond en diagonale de la rive
// (ly -44..-16 au large), placements refuses au nord-ouest du bord (ly -80..-96, lx >= 150) et au large vers ly -33.
const LAC = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.FGWaterVolume30_0';
const LAC_C = { x: 226431, y: -182312 };
const LX = (lx, ly, zm) => ({ x: Math.round(LAC_C.x + 100 * Math.SQRT1_2 * (lx + ly)), y: Math.round(LAC_C.y + 100 * Math.SQRT1_2 * (ly - lx)), z: Math.round(zm * 100) });
// extracteur pose a la molette 135 (sortie au cap 45, sud-est) : centre a 4,5 m, sortie a 6,9 m et 4,6 m devant le centre,
// corps de ly - 13 a ly + 5 (releve sur le premier pose, 02/12)
const SORTIE = { avance: 4.6, z: 6.9 };
// paires perpendiculaires a la rive (lx : bord, large ; 21 m d'axe en axe), 600 m3/min chacune ; collecteurs 6 m devant
// les sorties, chaines vers la rive, pied de colonne a lxF ; conduite a z (m) et v (epine), trajet jusqu'a l'epine (u, v),
// etage et bandes servis (derivation a la jonction d'arrivee d'eau de chaque etage). Debits : N bas 477, N haut 428,
// S bas 585, S haut 585 m3/min.
const PAIRES = [
  { nom: 'N haut', ly: -86, lx: [129, 108], lxF: 140, z: 95, v: -6, route: [[-210, -6], [-160, -6], [-120, -6], [-70, -6]], etage: 'haut', bandes: ['poudre 0', 'poudre 1', 'poudre 4'] },
  { nom: 'N bas', ly: -60, lx: [160, 139], lxF: 170, z: 66, v: -6, route: [[-170, -6], [-120, -6], [-89, -6]], etage: 'bas', bandes: ['poudre 0', 'poudre 1', 'poudre 4'] },
  { nom: 'S bas', ly: -8, lx: [155, 134], lxF: 165, z: 66, v: 6, route: [[-150, 6], [-120, 6]], etage: 'bas', bandes: ['stators', 'poudre 2', 'poudre 3'] },
  { nom: 'S haut', ly: 20, lx: [150, 129], lxF: 160, z: 95, v: 6, route: [[-125, 25], [-90, 6]], etage: 'haut', bandes: ['stators', 'poudre 2', 'poudre 3'] },
];
const EAU_POTEAU = { 'N haut': [145, -79.5], 'N bas': [170, -45.4], 'S bas': [165, 5], 'S haut': [160, 34.6] }; // lx, ly

const PHASES = {
  async raffineries() {
    etiquettes(TAG, CIRC, 'role:raffinerie');
    for (const b of bandes()) for (const [f, F] of Object.entries(FLOORS)) for (const k of ks(b, f)) await P.build(b.nom + ' ' + f + ' raffinerie ' + k, REC.refinery, W(b.u, vk(b, k), F.z), F.cap);
  },
  async recettes() {
    for (const b of bandes()) for (const f of Object.keys(FLOORS)) for (const k of ks(b, f)) {
      const key = b.nom + ' ' + f + ' raffinerie ' + k, a = st.actors[key];
      if (!a || DRY || st.links['recette ' + key]) continue;
      const r = await call('setRecipe', a, RECETTE[b.fam]);
      await call('setClock', a, b.cad);
      st.links['recette ' + key] = r.recipe || true; save();
    }
    for (const b of bandes()) console.log(('recettes ' + b.nom).padEnd(44), RECETTE[b.fam], Math.round(b.cad * 1000) / 10, '%');
  },
  // entrees (repartiteurs + tete), sorties (fusionneurs), eau (jonctions + jonction d'arrivee) de chaque etage
  async lignes() {
    etiquettes(TAG, CIRC, 'role:ligne');
    for (const b of bandes()) for (const [f, F] of Object.entries(FLOORS)) {
      const uE = b.u + SIDE * F.cote, uS = b.u - SIDE * F.cote, capE = b.sens > 0 ? 90 : -90, capS = -capE;
      const versRef = F.cote < 0 ? 'E' : 'O';                                     // la raffinerie vue des lignes d'entree
      const nom = (x) => b.nom + ' ' + f + ' ' + x;
      // entrees : tete 14 m avant k0, repartiteurs de k0 vers l'exterieur
      const S = (k) => A(nom('minerai ' + k));
      for (const k of ks(b, f)) await P.build(nom('minerai ' + k), REC.splitter, W(uE, vk(b, k) + F.dv, F.z + 1), capE);
      const tete = await P.build(nom('minerai tete'), REC.merger, W(uE, vk(b, 0) + F.dv - 14 * b.sens, F.z + 1), capE);
      await P.link(nom('minerai tete > 0'), REC.belt, tete, 'Output1', S(0), 'Input1');
      for (const k of ks(b, f).slice(1)) await P.link(nom('minerai ' + (k - 1) + ' > ' + k), REC.belt, S(k - 1), 'Output1', S(k), 'Input1');
      for (const k of ks(b, f)) await P.link(nom('minerai > raffinerie ' + k), REC.belt, S(k), 'Output' + COTE[capE][versRef], ref(b, f, k), 'Input0');
      // sorties : fusionneurs de l'exterieur vers k0
      const M = (k) => A(nom('lingots ' + k));
      for (const k of ks(b, f)) await P.build(nom('lingots ' + k), REC.merger, W(uS, vk(b, k) + F.dv, F.z + 1), capS);
      // la raffinerie vue des lignes de sortie (de l'autre cote de la raffinerie)
      const versRefS = versRef === 'E' ? 'O' : 'E';
      for (const k of ks(b, f)) await P.link(nom('raffinerie ' + k + ' > lingots'), REC.belt, ref(b, f, k), 'Output1', M(k), 'Input' + COTE[capS][versRefS]);
      for (const k of ks(b, f).slice(1).reverse()) await P.link(nom('lingots ' + k + ' > ' + (k - 1)), REC.belt, M(k), 'Output1', M(k - 1), 'Input1');
      // eau : jonctions a plat (0 ouest, 1 est, 2 sud, 3 nord) face a PipeInputFactory, jonction d'arrivee 8 m avant k0
      const J = (k) => A(nom('eau ' + k));
      for (const k of ks(b, f)) await P.build(nom('eau ' + k), REC.junction, W(uE, vk(b, k) + F.dp, F.z + 5), 0);
      const ja = await P.build(nom('eau arrivee'), REC.junction, W(uE, vk(b, 0) + F.dp - 8 * b.sens, F.z + 5), 0);
      const versExt = b.sens > 0 ? 'Connection2' : 'Connection3', versEpine = b.sens > 0 ? 'Connection3' : 'Connection2';
      await P.link(nom('eau arrivee > 0'), REC.pipe, ja, versExt, J(0), versEpine);
      for (const k of ks(b, f).slice(1)) await P.link(nom('eau ' + (k - 1) + ' > ' + k), REC.pipe, J(k - 1), versExt, J(k), versEpine);
      for (const k of ks(b, f)) await P.link(nom('eau > raffinerie ' + k), REC.pipe, J(k), F.cote < 0 ? 'Connection1' : 'Connection0', ref(b, f, k), 'PipeInputFactory');
    }
  },
  // poteaux : un pour 4 raffineries par etage, 10 m au-dela de la ligne des sorties ; chaine de l'etage, etages relies par
  // leur premier poteau ; premier poteau du bas relie au reseau principal le plus proche (ou a la bande deja raccordee)
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    for (const b of bandes().slice().sort((p, q) => ORDRE_COURANT.indexOf(p.nom) - ORDRE_COURANT.indexOf(q.nom))) {
      for (const [f, F] of Object.entries(FLOORS)) {
        const groupes = []; for (let i = 0; i < b.n[f]; i += 4) groupes.push(ks(b, f).slice(i, i + 4));
        for (const [g, kk] of groupes.entries()) {
          const vm = kk.reduce((s, k) => s + vk(b, k), 0) / kk.length;
          const Pp = await P.build(b.nom + ' poteau ' + f + ' ' + g, REC.pole, W(b.u - (SIDE + 10) * F.cote, vm, F.z), 0, AIR);
          if (!DRY) await P.cables(kk.map((k) => [Pp, ref(b, f, k)]), () => b.nom + ' poteau ' + f + ' ' + g);
        }
        if (!DRY) await P.cables(groupes.slice(1).map((_, g) => [A(b.nom + ' poteau ' + f + ' ' + g), A(b.nom + ' poteau ' + f + ' ' + (g + 1))]), () => b.nom + ' chaine ' + f);
      }
      if (DRY) continue;
      await P.cables([[A(b.nom + ' poteau bas 0'), A(b.nom + ' poteau haut 0')]], () => b.nom + ' etages');
      if (!st.wires[b.nom + ' reseau']) {
        const r = await reseauProche([A(b.nom + ' poteau bas 0'), A(b.nom + ' poteau haut 0')]);
        console.log((b.nom + ' reseau').padEnd(44), short(r.de), '->', short(r.vers), Math.round(r.d / 100) + ' m');
        await P.cables([[r.de, r.vers]], () => b.nom + ' reseau');
        st.wires[b.nom + ' reseau'] = st.wires[b.nom + ' reseau'] || true; save();
      }
      const pw = await call('power', A(b.nom + ' poteau bas 0'));
      console.log((b.nom + ' courant').padEnd(44), 'circuit', pw.circuitId);
    }
  },
  // piles de poudre de cuivre (pile.js) : une pile de 4 constructeurs au-dessus du milieu de chaque bande de poudre, a
  // 114 m, dos a l'est (arrivee 23 m a l'est de l'axe, collecteur 15 m a l'ouest), etages de 7 m ; tete de l'arrivee
  // tournee vers l'epine (les lingots en viennent), sortie du collecteur vers l'epine ; poteau de la pile relie au poteau
  // du haut de la bande le plus proche. Une etape de pile.js a la fois : node n196.js pilesPoudre [etapes] [--bande <nom>]
  async pilesPoudre() {
    const { execFileSync } = require('child_process');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'machines,raccords,branches,ascenseurs,arrivees,collecteur,recettes,courant').split(',');
    for (const b of bandes().filter((x) => x.fam === 'cuivre')) {
      const vm = vk(b, (Math.max(b.n.bas, b.n.haut) - 1) / 2), o = W(b.u, vm, 0);
      const g = Math.round((Math.max(b.n.haut, 1) - 1) / 2 / 4); // groupe de poteaux du haut au droit du milieu
      const res = A(b.nom + ' poteau haut ' + Math.min(g, Math.ceil(b.n.haut / 4) - 1));
      if (!res && !DRY) throw new Error(b.nom + ' : poteau du haut absent (phase courant)');
      const cfg = { nom: 'n196-' + b.nom.replace(' ', '-'), recette: 'Recipe_CopperDust_C', plateforme: { origine: { x: o.x, y: o.y }, cap: 0, dessus: 11400 },
        dos: 'x', centre: [0, 0], piles: 1, etages: 4, pas: 16, espacement: 7, enLAir: true,
        arrivees: [{ entree: 'Input0', hauteur: 1, sens: b.sens < 0 ? '-lx' : '+lx' }], collecteur: { sens: b.sens < 0 ? '+lx' : '-lx' }, reseau: res };
      const file = path.join(__dirname, cfg.nom + '-config-state.json');
      fs.writeFileSync(file, JSON.stringify(cfg, null, 1));
      const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:pile-poudre'].join(',') });
      for (const s of etapes) {
        let out;
        try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile.js'), s, '--config', file].concat(DRY ? ['--dry'] : []), { encoding: 'utf8', maxBuffer: 64 << 20, env }); }
        catch (err) { out = String(err.stdout || '') + String(err.stderr || ''); if (!(err.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log((b.nom + ' ' + s).padEnd(28), 'ECHEC', out.split('\n').filter((l) => l.trim()).slice(-3).join(' / ')); throw new Error(b.nom + ' ' + s); } }
        const bad = out.split('\n').filter((l) => /NON|ECHEC|BLOQUANT|REFUSE/.test(l));
        console.log((b.nom + ' pile ' + s).padEnd(28), bad.length ? bad.slice(0, 3).join(' / ') : 'ok');
      }
    }
  },
  // piles de la bande des stators (u -88, sud), a 114 m, recettes du plan (fil de fer, tuyaux en fer, stators) ; chaque
  // ligne de lingots (862 /min) reste de son cote de la bande :
  //  - est (lingots du bas) : tuyaux A, 1 pile de 9 (v 50, dos a l'est : arrivee a u -65, collecteur a u -103), 95,8 % ;
  //  - ouest (lingots du haut) : fil, 4 piles de 10 (v 76-124, dos a l'ouest : arrivee a u -111, collecteur a u -73),
  //    92,8 % (464 lingots), puis la queue de son arrivee -> tuyaux B, 1 pile de 4 (v 144, dos a l'ouest), 99,5 % ;
  //  - stators : 2 piles de 11 assembleuses (v 170 / 186, dos a l'est : arrivees tuyaux / fil a u -65), 94,9 %.
  // [nom, recette, v du centre, piles, etages, pas, espacement, dos, sens de l'arrivee, sens du collecteur, arrivees,
  //  poteaux, poteau du reseau]
  async pilesStators() {
    const { execFileSync } = require('child_process');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'machines,raccords,branches,ascenseurs,arrivees,collecteur,recettes,courant').split(',');
    const seule = opt('pile');
    const b = BANDES.find((x) => x.nom === 'stators');
    for (const [nom, recette, v, piles, etages, pas, esp, dos, sensA, sensC, arrivees, poteaux, reseau] of PILES_STATORS) {
      if (seule && nom !== seule) continue;
      const o = W(b.u, v, 0), res = A(reseau);
      if (!res && !DRY) throw new Error(nom + ' : poteau ' + reseau + ' absent (phase courant)');
      const cfg = { nom: 'n196-' + nom, recette, plateforme: { origine: { x: o.x, y: o.y }, cap: 0, dessus: 11400 }, dos, centre: [0, 0], piles, etages, pas,
        espacement: esp, enLAir: true, arrivees: arrivees.map((a) => Object.assign({ sens: sensA }, a)), collecteur: { sens: sensC }, poteaux, reseau: res };
      const file = path.join(__dirname, cfg.nom + '-config-state.json');
      fs.writeFileSync(file, JSON.stringify(cfg, null, 1));
      const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:pile-' + nom].join(',') });
      for (const s of etapes) {
        let out;
        try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile.js'), s, '--config', file].concat(DRY ? ['--dry'] : []), { encoding: 'utf8', maxBuffer: 64 << 20, env }); }
        catch (err) { out = String(err.stdout || '') + String(err.stderr || ''); if (!(err.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log((nom + ' ' + s).padEnd(28), 'ECHEC', out.split('\n').filter((l) => l.trim()).slice(-3).join(' / ')); throw new Error(nom + ' ' + s); } }
        const bad = out.split('\n').filter((l) => /NON|ECHEC|BLOQUANT|REFUSE/.test(l));
        console.log((nom + ' pile ' + s).padEnd(28), bad.length ? bad.slice(0, 3).join(' / ') : 'ok');
      }
    }
  },
  // cadences des piles de la bande des stators (pile.js pose a 100 %)
  async cadencesStators() {
    for (const [nom, , , , , , , , , , , , , cad] of PILES_STATORS) {
      const s = pileState('n196-' + nom);
      for (const [k, a] of Object.entries((s && s.machines) || {})) {
        if (DRY || st.links['cadence ' + nom + ' ' + k]) continue;
        await call('setClock', a, cad);
        st.links['cadence ' + nom + ' ' + k] = cad; save();
      }
      console.log(('cadence ' + nom).padEnd(44), Math.round(cad * 10000) / 100, '%');
    }
  },
  // raccords internes de la bande des stators (positions reelles des arrivees et collecteurs de pile.js) :
  //  - lingots du bas -> tete de l'arrivee des tuyaux A (cote est, u -65), detour de 6 m vers l'epine et l'est a 51 m ;
  //  - lingots du haut -> tete de l'arrivee du fil (cote ouest, u -111) ; queue de l'arrivee du fil -> tete des tuyaux B ;
  //  - collecteur du fil -> arrivee 1 (fil, 120 m) des assembleuses, le long de u -65 ;
  //  - collecteur des tuyaux A (u -103) -> le long de u -103 -> traversee de la bande entre k10 et k11 (v 158) -> M ;
  //    collecteur des tuyaux B (u -73) -> M par le nord ; M -> arrivee 0 (tuyaux, 116 m) des assembleuses
  async raccordsStators() {
    etiquettes(TAG, CIRC, 'role:raccord');
    const TM0 = require('./trajet-lib')({ P, call, REC });
    // trajet deja pose (liaison finale presente) : saute (la reprise d'une colonne deja posee echoue dans trajet-lib)
    const TM = { trajet: async (key, ...a) => { if (st.links[key + ' > fin']) { console.log(key.padEnd(44), 'deja pose'); return; } return TM0.trajet(key, ...a); } };
    const b = BANDES.find((x) => x.nom === 'stators'), s = b.sens, U = (x) => (x - G.x) / 100, V = (y) => (y - G.y) / 100;
    const ps = (n) => { const p = pileState('n196-' + n); if (!p && !DRY) throw new Error('pile ' + n + ' absente (phase pilesStators)'); return p || { parts: {} }; };
    const loc = async (a) => (a && !DRY ? (await call('pose', a)).location : null);
    const parts = (p, re) => Object.entries(p.parts).filter(([k]) => re.test(k)).map(([, a]) => a);
    const extreme = async (list, signe) => { let best = null, bv = null; for (const a of list) { const l = await loc(a); if (l && (bv === null || signe * l.y > signe * bv)) { bv = l.y; best = a; } } return best; };
    const A_ = ps('tuyaux-A'), F_ = ps('fil'), B_ = ps('tuyaux-B'), S_ = ps('stators');
    const teteA = A_.parts['arrivee 0 pile 0'], teteB = B_.parts['arrivee 0 pile 0'];
    const fils = parts(F_, /^arrivee 0 pile /), teteF = await extreme(fils, -1), queueF = await extreme(fils, 1);
    const collF = await extreme(parts(F_, /^collecteur pile /), 1), collA = A_.parts['collecteur pile 0'], collB = B_.parts['collecteur pile 0'];
    const tete0 = S_.parts['arrivee 0 pile 0'], tete1 = S_.parts['arrivee 1 pile 0'];
    const vB = s * 32 + 2 - 6 * s, vH = s * 32 - 2 - 4 * s, vR = s * 38, Z = 115;
    // lingots du bas -> tuyaux A
    const lA = await loc(teteA);
    await TM.trajet('lingots stators bas', A(b.nom + ' bas lingots 0'), 'N',
      [W(b.u + 14, vB, 51), W(b.u + 20, vB, 51), Object.assign({ col: true }, W(b.u + 23, vB, Z)), W(lA ? U(lA.x) : b.u + 23, vR, lA ? lA.z / 100 : Z)], teteA, 'N');
    // lingots du haut -> fil
    const lF = await loc(teteF), uF = lF ? U(lF.x) : b.u - 23, zF = lF ? lF.z / 100 : Z;
    await TM.trajet('lingots stators haut', A(b.nom + ' haut lingots 0'), 'N',
      [Object.assign({ col: true }, W(b.u - 14, vH, Z)), W(uF, vH, zF), W(uF, (vH + (lF ? V(lF.y) : 76)) / 2, zF)], teteF, 'N');
    // queue de l'arrivee du fil -> tuyaux B (meme ligne)
    if (queueF && teteB) await P.link('fil queue > tuyaux B', REC.belt, queueF, 'Output1', teteB, 'Input1');
    // fil -> assembleuses (arrivee 1)
    const l1 = await loc(tete1), u1 = l1 ? U(l1.x) : b.u + 23, v1 = l1 ? V(l1.y) : 170, z1 = l1 ? l1.z / 100 : 120;
    // relais a la hauteur du collecteur, montee de 5 m sur la longueur le long de u -65 (a 8 m du collecteur : trop raide)
    const lcF = await loc(collF), ucF = lcF ? U(lcF.x) : b.u + 15, vcF = lcF ? V(lcF.y) : 124, zcF = lcF ? lcF.z / 100 : 115;
    await TM.trajet('fil vers stators', collF, 'S', [W(ucF, vcF + 8, zcF), W(u1, vcF + 8, zcF), W(u1, v1 - 12, z1)], tete1, 'N');
    // tuyaux A + B -> M -> assembleuses (arrivee 0)
    const l0 = await loc(tete0), u0 = l0 ? U(l0.x) : b.u + 23, v0 = l0 ? V(l0.y) : 170, z0 = l0 ? l0.z / 100 : 116;
    const lcB = await loc(collB), ucB = lcB ? U(lcB.x) : b.u + 15, vM = 158;
    const M = await P.build('tuyaux M', REC.merger, W(ucB, vM, z0), 0, AIR);
    const lcA = await loc(collA), ucA = lcA ? U(lcA.x) : b.u - 15, vcA = lcA ? V(lcA.y) : 50;
    const pasA = (vM - vcA) / 3;
    await TM.trajet('tuyaux A vers M', collA, 'S', [W(ucA, vcA + pasA, z0), W(ucA, vcA + 2 * pasA, z0), W(ucA, vM, z0)], M, 'O');
    await TM.trajet('tuyaux B vers M', collB, 'S', [], M, 'N');
    await TM.trajet('tuyaux vers stators', M, 'E', [W(u0, vM, z0)], tete0, 'N');
  },
  // lingots de cuivre -> pile de poudre (1 200 /min). Bout du bas (k0, cote est, sous la tete et l'eau du haut sur la meme
  // ligne u + 14 : une colonne montee la les heurte, FGCDEncroachingSoftClearance) : 6 m vers l'epine, 6 m vers l'est a
  // 51 m, colonne a u + 23 jusqu'a 115 m, relais de jonction R entre k0 et k1 (v -+38, entre deux axes de cheminees).
  // Bout du haut (k0, cote ouest) : colonne jusqu'a 115 m, relais entre k0 et k1, traversee de la bande -> entree ouest de
  // R. R -> le long de u + 23 -> tete de l'arrivee de la pile (entree tournee vers l'epine).
  async lingotsPoudre() {
    etiquettes(TAG, CIRC, 'role:lingots');
    const TM = require('./trajet-lib')({ P, call, REC });
    for (const b of bandes().filter((x) => x.fam === 'cuivre')) {
      const ps = pileState('n196-' + b.nom.replace(' ', '-'));
      const tete = ps && ps.parts && ps.parts['arrivee 0 pile 0'];
      if (!tete && !DRY) throw new Error(b.nom + ' : arrivee de la pile absente (phase pilesPoudre)');
      const s = b.sens, sortie = s < 0 ? 'S' : 'N', loin = s < 0 ? 'N' : 'S', Z = 115;
      const vm = vk(b, (Math.max(b.n.bas, b.n.haut) - 1) / 2);
      const vB = s * 32 + 2 - 6 * s, vH = s * 32 - 2 - 4 * s, vR = s * 38;
      await TM.trajet('lingots ' + b.nom + ' bas', A(b.nom + ' bas lingots 0'), sortie,
        [W(b.u + 14, vB, 51), W(b.u + 20, vB, 51), Object.assign({ col: true }, W(b.u + 23, vB, Z)), W(b.u + 23, vR, Z),
          W(b.u + 23, (vR + vm - s * 12) / 2, Z), W(b.u + 23, vm - s * 12, Z)], tete, sortie);
      await TM.trajet('lingots ' + b.nom + ' haut', A(b.nom + ' haut lingots 0'), sortie,
        [Object.assign({ col: true }, W(b.u - 14, vH, Z)), W(b.u - 14, vR, Z)], A('lingots ' + b.nom + ' bas 3'), 'O');
    }
  },
  // eau : 4 paires d'extracteurs a 250 % sur la rive nord-est du lac 30_0 ; collecteurs (jonctions a plat au cap 45 :
  // 0 nord-ouest face a la sortie, 2 sud-ouest, 3 nord-est) chaines vers la rive ; colonne de jonctions debout (cap -45 :
  // 0 sud-ouest, 2 haut, 3 bas ; tete au cap 0 : 1 est) a pompes Mk2 ; conduite vers l'est (jonctions a plat au cap 0),
  // derivation (3 nord / 2 sud) vers la jonction d'arrivee d'eau de chaque etage (2 pour une bande nord, 3 pour une sud).
  // node n196.js eau [--paire <nom>] [--dry]
  async eau() {
    etiquettes(TAG, CIRC, 'role:eau');
    const R2 = Math.SQRT1_2;
    const verif = async (a, nom, att, quoi) => {
      if (DRY || !a) return;
      const c = (await call('connections', a)).find((x) => x.name === nom);
      const ok = c && ['x', 'y', 'z'].every((k) => Math.abs((c.normal[k] || 0) - (att[k] || 0)) < 0.1);
      if (!ok) throw new Error(quoi + ' : ' + nom + ' tourne vers ' + JSON.stringify(c && c.normal) + ', attendu ' + JSON.stringify(att));
    };
    const seule = opt('paire');
    for (const p of PAIRES.filter((x) => !seule || x.nom === seule)) {
      const key = (x) => 'eau ' + p.nom + ' ' + x;
      // extracteurs (un extracteur deja pose a sa place est repris)
      for (const [i, lx] of p.lx.entries()) {
        const k = key('extracteur ' + i), at = LX(lx, p.ly, 0);
        if (!st.actors[k]) {
          const deja = ((await call('scan', 'Build_WaterPump_C', { x: at.x, y: at.y, z: 450 }, 400, 5, {})).items || [])[0];
          if (deja) { st.actors[k] = deja.path; save(); console.log(k.padEnd(44), 'deja pose', short(deja.path)); }
        }
        if (!st.actors[k]) {
          const r = await call('buildAim', REC.extractor, { x: at.x, y: at.y, z: 2650 }, { x: at.x, y: at.y, z: 500 }, { dryRun: DRY, onActor: LAC, scrollRotation: 135 });
          P.report(k, r);
          if (r.built) { st.actors[k] = r.actor; save(); }
        }
        if (st.actors[k] && !DRY && !st.links['recette ' + k]) {
          await call('addShards', st.actors[k], 3);
          const m = await call('setClock', st.actors[k], 2.5);
          st.links['recette ' + k] = true; save();
          console.log(('cadence ' + k).padEnd(44), Math.round(m.pendingPotential * 1000) / 10, '%');
        }
      }
      // collecteurs 6 m devant les sorties
      const K = [], Kat = [];
      for (const [i, lx] of p.lx.entries()) {
        const a = st.actors[key('extracteur ' + i)];
        const s = a && !DRY ? (await call('connections', a)).find((c) => c.name === 'FGPipeConnectionFactory') : null;
        const o = s ? s.location : LX(lx, p.ly + SORTIE.avance, SORTIE.z), n = s ? s.normal : { x: R2, y: R2 };
        if (Math.abs(n.x - R2) + Math.abs(n.y - R2) > 0.1) throw new Error(key('extracteur ' + i) + ' : sortie tournee vers ' + JSON.stringify(n));
        Kat.push({ x: Math.round(o.x + 600 * n.x), y: Math.round(o.y + 600 * n.y), z: Math.round(o.z) });
        K.push(await P.build(key('collecteur ' + i), REC.junction, Kat[i], 45));
        await verif(K[i], 'Connection0', { x: -R2, y: -R2 }, key('collecteur ' + i));
        await P.link(key('extracteur ' + i + ' > collecteur'), REC.pipe, a, 'FGPipeConnectionFactory', K[i], 'Connection0');
      }
      await P.link(key('collecteur 1 > 0'), REC.pipe, K[1], 'Connection3', K[0], 'Connection2');
      // colonne : pied sur la ligne des collecteurs, a lxF
      const d = (p.lxF - p.lx[0]) * 100, F = { x: Math.round(Kat[0].x + d * R2), y: Math.round(Kat[0].y - d * R2) };
      const niveaux = [Kat[0].z, 3800, 6600, 9500].filter((z, j) => j === 0 || z < p.z * 100).concat([p.z * 100]);
      const col = [];
      for (const [j, z] of niveaux.entries()) {
        const k = key('colonne ' + j);
        col.push(j === niveaux.length - 1 ? await P.debout(k, { x: F.x, y: F.y, z }, 'EO') : await P.build(k, REC.junction, { x: F.x, y: F.y, z }, -45, { roll: -90 }));
      }
      await verif(col[0], 'Connection0', { x: -R2, y: R2 }, key('colonne 0'));
      await verif(col[0], 'Connection2', { z: 1 }, key('colonne 0'));
      await P.link(key('collecteur 0 > colonne'), REC.pipe, K[0], 'Connection3', col[0], 'Connection0');
      for (let j = 1; j < col.length; j++) await P.link(key('colonne ' + (j - 1) + ' > ' + j), REC.pipe, col[j - 1], 'Connection2', col[j], 'Connection3');
      await P.pompesColonne(key('colonne'), F, Kat[0].z, Kat[0].z + 1000, p.z * 100);
      // conduite : trajet jusqu'a l'epine, puis derivations (u de la jonction d'arrivee de l'etage) et relais au milieu des
      // ecarts de plus de 53 m
      const pts = p.route.map(([u, v]) => ({ u, v, nom: 'relais ' + u }));
      const der = p.bandes.map((nm) => BANDES.find((x) => x.nom === nm)).map((b) => ({ u: b.u + SIDE * FLOORS[p.etage].cote, b })).sort((x, y) => x.u - y.u);
      let last = pts[pts.length - 1].u;
      for (const dv of der) {
        const nb = Math.ceil((dv.u - last) / 53) - 1;
        for (let q = 1; q <= nb; q++) { const u = Math.round(last + ((dv.u - last) * q) / (nb + 1)); pts.push({ u, v: p.v, nom: 'relais ' + u }); }
        pts.push({ u: dv.u, v: p.v, nom: dv.b.nom, b: dv.b });
        last = dv.u;
      }
      let prev = col[col.length - 1];
      for (const q of pts) {
        const j = await P.build(key('conduite ' + q.nom), REC.junction, W(q.u, q.v, p.z), 0);
        await P.link(key('conduite > ' + q.nom), REC.pipe, prev, 'Connection1', j, 'Connection0');
        prev = j;
        if (q.b) await P.link(key('derivation ' + q.b.nom), REC.pipe, j, p.v < 0 ? 'Connection3' : 'Connection2', A(q.b.nom + ' ' + p.etage + ' eau arrivee'), q.b.sens < 0 ? 'Connection2' : 'Connection3');
      }
    }
  },
  // courant de l'eau : un poteau par paire pres de sa colonne (extracteurs, pompes), en chaine ; reseau principal le plus proche
  async courantEau() {
    etiquettes(TAG, CIRC, 'role:courant');
    const poles = [];
    for (const p of PAIRES) poles.push(await P.build('eau ' + p.nom + ' poteau', REC.pole, LX(EAU_POTEAU[p.nom][0], EAU_POTEAU[p.nom][1], 10), 0, AIR));
    if (DRY) return;
    for (const [i, p] of PAIRES.entries()) {
      const pieces = Object.keys(st.actors).filter((k) => k.startsWith('eau ' + p.nom + ' extracteur ') || k.startsWith('eau ' + p.nom + ' colonne pompe ')).map((k) => st.actors[k]);
      await P.cables(pieces.map((x) => [poles[i], x]), () => 'eau ' + p.nom + ' poteau');
      if (i) await P.cables([[poles[i - 1], poles[i]]], () => 'eau chaine ' + i);
    }
    if (!st.wires['eau reseau']) {
      const r = await reseauProche(poles);
      console.log('eau reseau'.padEnd(44), short(r.de), '->', short(r.vers), Math.round(r.d / 100) + ' m');
      await P.cables([[r.de, r.vers]], () => 'eau reseau');
      st.wires['eau reseau'] = true; save();
    }
    const pw = await call('power', poles[0]);
    console.log('eau courant'.padEnd(44), 'circuit', pw.circuitId);
  },
  async verifie() {
    for (const b of bandes()) {
      let libres = 0, sans = 0;
      for (const f of Object.keys(FLOORS)) for (const k of ks(b, f)) {
        const a = ref(b, f, k); if (!a) continue;
        const m = await call('machine', a);
        if (!m.power || !m.power.hasPower) sans++;
        libres += (await call('connections', a)).filter((c) => !c.connected && c.name !== 'PipeOutputFactory').length;
      }
      console.log(b.nom.padEnd(12), 'connecteurs libres', libres, '| sans courant', sans);
    }
  },
};

(async () => {
  const noms = (process.argv[2] || '').split(',').filter(Boolean);
  if (!noms.length || noms.some((n) => !PHASES[n])) { console.error('usage : node n196.js <' + Object.keys(PHASES).join('|') + '>[,...] [--bande <nom>] [--dry]'); process.exit(2); }
  for (const n of noms) { console.log('=== ' + n + (DRY ? ' (essai)' : '')); await PHASES[n](); }
  if (DRY) await P.controle();
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
