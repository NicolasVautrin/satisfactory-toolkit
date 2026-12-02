// Site N68 E62 (plan s-site1-cop-rf-n192f, noeud s165 : rotors x122, plaques de fer x10, poudre de cuivre x1, bloc quantique
// x14), montage de l'hologramme « n68 » v2 (n68-plan.js ; utilisateur, 02/12/2026 : « ok go pour le montage »).
// Repere : centre au point du plan (62 231 ; -68 236), u vers l'est, v vers le sud (m).
// Bandes nord-sud (n68-plan-state.json : u, cote de l'epine ; positions k au pas de 12 m, k0 a 32 m de l'epine est-ouest,
// vers le nord (sens -1) ou le sud (+1)) :
//  - rotors 0-13 (montage de S181, s181.js) : bas fer pur k0-6 (lingots -> vis), k7 libre (tete du cuivre), cuivre pur
//    k8-15 (lingots -> toles) ; haut toles a la vapeur k0-13 ; besoin par bande : 1 363 / 14 = 97,4 rotors (9 assembleuses,
//    96,2 %) -> 1 688 vis -> 422 lingots de fer (fer pur 92,7 %), 194,7 toles (toles 61,8 %, cuivre pur 64,9 %) ;
//  - plaques 0-1 : 15 + 15 raffineries de fer pur, 1 251 plaques par bande (1 877 lingots : 96,2 %) ;
//  - poudre : bas 7, haut 6 raffineries de cuivre pur (80,9 poudre : 485 lingots, 99,6 %).
// Etages : bas 172 m (cap 90 : entrees a l'ouest, sorties a l'est), haut 204 m (cap 270 : entrees a l'est, sorties a
// l'ouest), comme N196 (n196.js). Lignes 14 m de part et d'autre de l'axe : cote entrees, repartiteurs (+1 m) et jonctions
// d'eau (+5 m) ; cote sorties, fusionneurs (+1 m). Segments d'entree dans le sens du flux, tete (fusionneur, entrees libres)
// 14 m avant le premier ; segments de sortie vers l'epine, bout libre au dernier (rotors bas : fer en k0, cuivre en k8).
// Courant : un poteau Mk3 pour 4 raffineries par etage, 10 m au-dela de la ligne des sorties (celui du groupe 0 au droit de
// k0 : 64 m entre les bandes nord et sud d'une meme colonne), en chaine ; etages relies ; chaque bande au poteau du circuit
// principal le plus proche (bandes deja raccordees, hors observatoire) ; alimentation : relais en l'air entre le Mk1 du
// reseau principal (2146834130, au nord-ouest) et la bande rotors 6.
// Phases : alimentation | raffineries | recettes | lignes | courant | bande (les quatre, bande par bande) | observatoire
//   (tour rebranchee sur rotors 2, relais 0-2 demontes : place de rotors 2 bas 8) | eauExtracteurs | eauReseau [--sol] |
//   eauPompes | eauCourant | piles [etapes] [--pile <nom>] | cadencesPiles | verifie [--bande <nom>[,<nom>...]] [--dry]
//   (a venir : piles des plaques et de la poudre, raccords internes, couloirs (hologramme n68-couloirs), bloc quantique)
// Etat : n68-state.json (non versionne). Etiquettes : module:n68, circuit:n68.
'use strict';

const fs = require('fs');
const path = require('path');
const client = require('./client');
const { short, etiquettes } = client;
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const P = poseur({ fichier: path.join(__dirname, 'n68-state.json'), dry: DRY, nom: 'site N68 E62', appel: client.call });
const { st, save, A } = P;
const call = client.call;
const TAG = 'module:n68', CIRC = 'circuit:n68';
Object.assign(REC, { refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C' });
const AIR = { ignore: ['FGCDInvalidFloor'] };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';

const G = { x: 62231, y: -68236 };
const W = (u, v, zm) => ({ x: Math.round(G.x + 100 * u), y: Math.round(G.y + 100 * v), z: Math.round(zm * 100) });
const RECETTE = { fer: 'Recipe_Alternate_PureIronIngot_C', cuivre: 'Recipe_Alternate_PureCopperIngot_C', toles: 'Recipe_Alternate_SteamedCopperSheet_C' };
// besoins d'une bande de rotors (rotor de cuivre : 6 toles + 52 vis -> 3 rotors ; vis coulees : 1 lingot -> 4 vis)
const ROTORS = 1363 / 14, LINGOTS_FER = (ROTORS * 52) / 3 / 4, TOLES = ROTORS * 2;
// types de bande : positions, famille de chaque position (null = libre), cadences, segments d'entree [premier, dernier]
// (les sorties suivent les memes segments en sens inverse)
const TYPES = {
  rotors: { n: 16, fam: (f, k) => (f === 'bas' ? (k <= 6 ? 'fer' : k >= 8 ? 'cuivre' : null) : k <= 13 ? 'toles' : null),
    cad: { fer: LINGOTS_FER / (7 * 65), cuivre: TOLES / (8 * 37.5), toles: TOLES / (14 * 22.5) }, seg: { bas: [[0, 6], [8, 15]], haut: [[0, 13]] } },
  plaques: { n: 15, fam: () => 'fer', cad: { fer: (2502 * 1.5) / 2 / (30 * 65) }, seg: { bas: [[0, 14]], haut: [[0, 14]] } },
  poudre: { n: 7, fam: (f, k) => (f === 'bas' || k < 6 ? 'cuivre' : null), cad: { cuivre: (80.9 * 6) / (13 * 37.5) }, seg: { bas: [[0, 6]], haut: [[0, 5]] } },
};
// objet entrant (tete) et sortant (ligne de sortie) par famille
const MATIERE = { fer: ['minerai fer', 'lingots fer'], cuivre: ['minerai cuivre', 'lingots cuivre'], toles: ['lingots cuivre', 'toles'] };
const BANDES = JSON.parse(fs.readFileSync(path.join(__dirname, 'n68-plan-state.json'), 'utf8')).bandes
  .map((b) => ({ nom: b.nom, u: b.u, sens: Math.sign(b.v0), type: TYPES[b.nom.split(' ')[0]] }));
const FLOORS = { bas: { z: 172, cap: 90, cote: -1, dv: 2, dp: -2 }, haut: { z: 204, cap: 270, cote: 1, dv: -2, dp: 2 } };
// cote : -1 entrees a l'ouest (u - 14), +1 a l'est ; dv / dp : decalage en v des connecteurs convoyeur / tuyau
const SIDE = 14;
const vk = (b, k) => b.sens * (32 + 12 * k);
const ks = (b, f) => [...Array(b.type.n).keys()].filter((k) => b.type.fam(f, k));
const ref = (b, f, k) => A(b.nom + ' ' + f + ' raffinerie ' + k);
const R_ = (a, z) => { const o = []; for (let k = a; k <= z; k++) o.push(k); return o; };
// repartiteurs / fusionneurs (pose-lib) : cap 90 -> 2 ouest, 3 est ; cap -90 -> 2 est, 3 ouest
const COTE = { 90: { O: 2, E: 3 }, '-90': { E: 2, O: 3 } };
let COURANTE = null;                                           // bande en cours (phase bande)
const bandes = () => { const s = COURANTE || opt('bande'); return s ? BANDES.filter((b) => s.split(',').includes(b.nom)) : BANDES; };
// ordre du raccordement au courant : de la bande la plus proche de l'alimentation (rotors 6, nord-ouest) de proche en
// proche (rangee nord, puis rangee sud par les poteaux du groupe 0, 64 m de part et d'autre de l'epine)
const ORDRE_COURANT = ['rotors 6', 'rotors 2', 'rotors 10', 'rotors 0', 'plaques 0', 'rotors 3', 'rotors 7', 'rotors 11', 'plaques 1',
  'rotors 8', 'rotors 4', 'rotors 12', 'rotors 1', 'poudre', 'rotors 5', 'rotors 9', 'rotors 13'];
// alimentation : Mk1 du reseau principal (deja relie a l'observatoire) -> relais Mk3 en l'air -> bande rotors 6
const MK1 = PRE + 'Build_PowerPoleMk1_C_2146834130';
// (Mk1 a 78 m, poteau bas 3 de rotors 6 a 81 m : cables de 100 m au plus, 95 m de marge)
const RELAIS = { u: -112, v: -262, z: 150 };
// pieces de l'observatoire (a demonter) : jamais prises comme poteau du reseau
const OBS = (() => { const f = path.join(__dirname, 'observatoire-n68-state.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).actors : {}; })();
const OBSERVATOIRE = new Set(Object.values(OBS));
// raffinerie sur la place du relais 2 de l'observatoire : posee une fois le relais demonte (tour rebranchee sur les bandes)
const ATTENTE = { 'rotors 2 bas raffinerie 8': 'relais 2' };
async function enAttente(key) {
  const r = OBS[ATTENTE[key]];
  if (!r) return false;
  try { await call('pose', r); return true; } catch (e) { return false; }
}

// poteau du circuit principal le plus proche d'un des poteaux donnes, a moins de 95 m, hors observatoire et hors depart :
// [poteau de depart, poteau du reseau]
async function reseauProche(depart) {
  const principal = (await call('power', MK1)).circuitId;
  let best = null;
  for (const at of depart) {
    const p = (await call('pose', at)).location;
    const items = (await call('scan', 'FGBuildablePowerPole', p, 9500, 60, {})).items || [];
    for (const it of items) {
      if (depart.includes(it.path) || OBSERVATOIRE.has(it.path)) continue;
      const d = Math.hypot(it.location.x - p.x, it.location.y - p.y, it.location.z - p.z);
      if (d > 9500 || (best && d >= best.d)) continue;
      const pw = await call('power', it.path);
      if (pw.circuitId === principal && pw.wires < pw.maxWires) best = { d, de: at, vers: it.path };
    }
  }
  if (!best) throw new Error('aucun poteau du circuit principal a moins de 95 m de ' + depart.map(short).join(' / '));
  return best;
}
const groupes = (b, f) => { const kk = ks(b, f), g = []; for (let i = 0; i < kk.length; i += 4) g.push(kk.slice(i, i + 4)); return g; };
// relie un poteau au circuit principal : poteau le plus proche a moins de 95 m, sinon relais Mk3 en l'air (85 m au plus
// entre deux) jusqu'au poteau du circuit le plus proche a moins de 300 m
async function relier(pole, nom) {
  if (st.wires[nom + ' reseau']) return;
  let r = null;
  try { r = await reseauProche([pole]); } catch (e) { r = null; }
  if (r) await P.cables([[r.de, r.vers]], () => nom + ' reseau');
  else {
    const principal = (await call('power', MK1)).circuitId, p = (await call('pose', pole)).location;
    const items = ((await call('scan', 'FGBuildablePowerPole', p, 30000, 200, {})).items || []).filter((it) => !OBSERVATOIRE.has(it.path) && it.path !== pole).sort((a, b) => a.distance - b.distance);
    let best = null;
    for (const it of items.slice(0, 40)) { const pw = await call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) { best = it; break; } }
    if (!best) throw new Error(nom + ' : aucun poteau du circuit principal a moins de 300 m');
    const q = best.location, n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) / 8500) - 1;
    let prev = pole;
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), rel = await P.build(nom + ' relais ' + i, REC.pole, { x: Math.round(p.x + (q.x - p.x) * t), y: Math.round(p.y + (q.y - p.y) * t), z: Math.round(p.z + (q.z - p.z) * t) }, 0, AIR);
      await P.cables([[prev, rel]], () => nom + ' relais ' + i);
      prev = rel;
    }
    await P.cables([[prev, best.path]], () => nom + ' reseau');
  }
  st.wires[nom + ' reseau'] = true; save();
}

// --- eau des bandes (hologramme n68-eau ; besoins reels : nord 3 340, sud 2 310 m3/min) ----------------------------------
// Collecteur a 150 m sous chaque rangee (nord v -62, sud v 68 : entre les poteaux des groupes 0 et 1, sol <= 132 m) ; dans
// chaque couloir entre deux bandes (u -198 + 44 i), deux colonnes : bas -> jonction d'eau k3 (nord) / k4 (sud) de la bande a
// l'est (connecteur ouest libre, 177 m), haut -> jonction k2 de la bande a l'ouest (connecteur est libre, 209 m, une pompe).
// Extracteurs sous les rangees (250 %), une colonne chacun 6 m devant sa sortie jusqu'a 150 m, conduite droite jusqu'au
// collecteur ; traversees sous l'epine (pile de minerai a 160 m) du collecteur sud au nord ; arrivee nord-ouest (lac 15 a
// l'ouest, deux extracteurs) au bout ouest du collecteur nord. Choix des extracteurs et des traversees : modele resistif
// (20 extracteurs pour 5 645 m3/min, 94 % ; troncon le plus charge 413 m3/min, tuyau Mk2 600).
const EAU = {
  Z: 150, ZB: 177, ZH: 209,
  ROWS: { N: { v: -62, bas: 3, haut: 2, sens: -1 }, S: { v: 68, bas: 4, haut: 2, sens: 1 } },
  CORR: [-198, -154, -110, -66, -22, 22, 66, 110, 154, 198],
  TRAV: [-175.5, -5, 39, 94, 149, 182],
  // id, lac, u, v (emplacement essaye a blanc, n68-lacs-state.json), molette, collecteur (s8 : (47 ; 272) du lac 13 refuse,
  // FGCDResourceIsTooShallow ; remplace par (54 ; 216) du lac 14, entree a la meme place sur le collecteur)
  EXT: [['n1', '17_9', -55, -78, 90, 'N'], ['n2', '17_9', -55, -144, 0, 'N'], ['n3', '17_9', -77, -100, 0, 'N'], ['n4', '17_9', -77, -56, 270, 'N'],
    ['s1', '14', -121, 185, 0, 'S'], ['s2', '15', -141, 150, 180, 'S'], ['s3', '14', -34, 211, 0, 'S'], ['s4', '14', -55, 188, 0, 'S'],
    ['s5', '14', -75, 143, 0, 'S'], ['s6', '14', 9, 236, 0, 'S'], ['s7', '14', 33, 193, 0, 'S'], ['s8', '14', 54, 216, 270, 'S'],
    ['s9', '14', 53, 238, 0, 'S'], ['s10', '13', 79, 235, 0, 'S'], ['s11', '13', 117, 267, 0, 'S'], ['s12', '13', 127, 315, 0, 'S'],
    ['s13', '13', 159, 278, 0, 'S'], ['s14', '13', 170, 326, 0, 'S']],
  // arrivee nord-ouest : o2 -> collecteur -> o1 -> colonne (6 m a l'est du collecteur de o1) -> nord jusqu'a v -62 -> est
  NO: [['o1', '15', -276, 67, 0], ['o2', '15', -320, 69, 0]],
};
const LACS = JSON.parse(fs.readFileSync(path.join(__dirname, 'n68-lacs-state.json'), 'utf8'));
const LAC = (l) => PRE + 'FGWaterVolume' + l;
const DEB = { NS: { S: 'Connection0', N: 'Connection1', H: 'Connection2', B: 'Connection3' }, EO: { O: 'Connection0', E: 'Connection1', H: 'Connection2', B: 'Connection3' } };
const U = (x) => (x - G.x) / 100, V = (y) => (y - G.y) / 100;
// sortie d'un extracteur : relue en jeu (etat), estimee a blanc (molette m : sortie au cap m - 90, 4,6 m devant le centre,
// 6,9 m au-dessus de la surface)
const CAP_SORTIE = { 0: [0, -1], 90: [1, 0], 180: [0, 1], 270: [-1, 0] };
function sortie(id, lac, u, v, molette) {
  if (st.eau && st.eau[id]) return st.eau[id];
  const s = LACS.find((q) => q.lac === lac && q.u === u && q.v === v), d = CAP_SORTIE[molette];
  return { x: G.x + 100 * (u + 4.6 * d[0]), y: G.y + 100 * (v + 4.6 * d[1]), z: (s ? s.z : 60) * 100 + 690, nx: d[0], ny: d[1], estime: true };
}
// colonne montante d'un extracteur : pied 6 m devant la sortie, a sa hauteur
function colonneDe(o) {
  const axe = Math.abs(o.nx) > Math.abs(o.ny) ? 'EO' : 'NS';
  const face = axe === 'EO' ? (o.nx > 0 ? 'O' : 'E') : (o.ny < 0 ? 'S' : 'N');
  return { x: Math.round(o.x + 600 * o.nx), y: Math.round(o.y + 600 * o.ny), z: Math.round(o.z), axe, face };
}
async function extracteur(key, lac, u, v, molette) {
  if (!st.actors[key]) {
    const s = LACS.find((q) => q.lac === lac && q.u === u && q.v === v);
    if (!s) throw new Error(key + ' : emplacement (' + u + ', ' + v + ') du lac ' + lac + ' absent de n68-lacs-state.json');
    const b = await call('bounds', LAC(lac)), top = b.location.z + b.max.z, p = W(u, v, 0);
    const r = await call('buildAim', REC.extractor, { x: p.x, y: p.y, z: top + 2000 }, { x: p.x, y: p.y, z: top - s.vise }, { dryRun: DRY, onActor: LAC(lac), scrollRotation: molette });
    P.report(key, r);
    if (r.built) { st.actors[key] = r.actor; save(); }
  }
  const a = st.actors[key];
  if (!a || DRY) return a;
  if (!st.links['recette ' + key]) {
    await call('addShards', a, 3);
    await call('setClock', a, 2.5);
    st.links['recette ' + key] = true; save();
  }
  return a;
}
// relais a plat (cap 0 : 0 ouest, 1 est, 2 sud, 3 nord) le long d'une droite a z, tous les 48 m au plus ; renvoie la
// derniere piece et son connecteur de sortie
async function conduite(key, de, deCon, x0, y0, x1, y1, z) {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / 4800) - 1;
  const dx = x1 - x0, dy = y1 - y0, versSortie = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'Connection1' : 'Connection0') : (dy > 0 ? 'Connection2' : 'Connection3');
  const versEntree = { Connection0: 'Connection1', Connection1: 'Connection0', Connection2: 'Connection3', Connection3: 'Connection2' }[versSortie];
  let prev = de, prevCon = deCon;
  for (let i = 1; i <= n; i++) {
    const j = await P.build(key + ' relais ' + i, REC.junction, { x: Math.round(x0 + (dx * i) / (n + 1)), y: Math.round(y0 + (dy * i) / (n + 1)), z }, 0, AIR);
    await P.link(key + ' > relais ' + i, REC.pipe, prev, prevCon, j, versEntree);
    prev = j; prevCon = versSortie;
    SEGS.push({ key: key + ' ' + i, x0: x0 + (dx * (i - 1)) / (n + 1), y0: y0 + (dy * (i - 1)) / (n + 1), x1: x0 + (dx * i) / (n + 1), y1: y0 + (dy * i) / (n + 1), z });
  }
  SEGS.push({ key: key + ' fin', x0: x0 + (dx * n) / (n + 1), y0: y0 + (dy * n) / (n + 1), x1, y1, z });
  return { prev, prevCon, versEntree };
}
const SEGS = [];
// colonne droite de jonctions debout : pied (axe du pied) a z0, relais NS tous les 45 m au plus, sommet (axe du sommet) a z1
async function montee(key, x, y, z0, z1, axePied, axeSommet) {
  const pied = await P.debout(key + ' pied', { x, y, z: z0 }, axePied);
  const n = Math.ceil((z1 - z0) / 4500) - 1;
  let bas = pied;
  for (let i = 1; i <= n; i++) {
    const r = await P.debout(key + ' ' + i, { x, y, z: Math.round(z0 + ((z1 - z0) * i) / (n + 1)) }, 'NS');
    await P.link(key + ' > ' + i, REC.pipe, bas, 'Connection2', r, 'Connection3');
    bas = r;
  }
  const som = await P.debout(key + ' sommet', { x, y, z: z1 }, axeSommet);
  await P.link(key + ' > sommet', REC.pipe, bas, 'Connection2', som, 'Connection3');
  return { pied, som };
}
const rangDe = (b) => (b.sens < 0 ? 'N' : 'S');
// jonctions du collecteur d'une rangee : couloirs, traversees, entrees des colonnes d'extracteurs (x monde, triees)
function collecteur(R) {
  const J = [];
  for (const u of EAU.CORR) {
    const bas = BANDES.find((b) => b.u === u + 22 && rangDe(b) === R), haut = BANDES.find((b) => b.u === u - 22 && rangDe(b) === R);
    if (bas || haut) J.push({ type: 'couloir', u, bas, haut, key: 'eau ' + R + ' couloir ' + u });
  }
  for (const u of EAU.TRAV) J.push({ type: 'traversee', u, key: 'eau ' + R + ' traversee ' + u });
  for (const [id, lac, u, v, m, r] of EAU.EXT) if (r === R) { const c = colonneDe(sortie(id, lac, u, v, m)); J.push({ type: 'entree', id, u: U(c.x), c, key: 'eau ' + R + ' entree ' + id }); }
  J.sort((a, b) => a.u - b.u);
  for (let i = 1; i < J.length; i++) if (J[i].u - J[i - 1].u < 4) throw new Error('collecteur ' + R + ' : ' + J[i - 1].key + ' et ' + J[i].key + ' a ' + (J[i].u - J[i - 1].u).toFixed(1) + ' m');
  return J;
}

// --- epine du minerai (hologramme n68-epine, n68-epine-plan.js ; utilisateur, 02/12/2026 : « go ») -------------------
// Pile de convoyeurs le long de v 0, pied a 160 m (etage e a 163 + 2 (e - 1) m), lignes finissant a vide sur leur colonne de
// sortie ; consommateurs par repartiteurs poses sur les troncons (piquages), sorties de cote nord / sud vers les tetes.
// Foreuses Mk3 a 250 % (foreuses.js --nom n68-epine), sortie au sud, colonne jusqu'a l'etage de leur ligne, amenee le long
// de leur u jusqu'a un relais 8 m au nord de l'epine (au-dessus du collecteur d'eau, 150 m) ; cuivre : repartiteur SC
// (-40 ; -14 ; 160 m) -> est (CE, etage 6) et ouest (CO, etage 7). Lignes a venir : SE (fer du couloir sud-est, etage 5 :
// rotors 0, 1) et le cuivre du couloir nord (fusionneur sur CO avant la poudre).
const EP = {
  base: 16000, nom: 'n68-epine',
  // (66 et 205 ajoutees apres la pose de W1 : entrees de E1 et E2 a 8 m au moins de leur relais, dans le sens de la ligne ;
  // a l'aplomb, le premier troncon revenait en arriere)
  cols: [-200, -176, -132, -88, -44, -36, -31, 0, 44, 58, 66, 88, 132, 176, 205, 215],
  lignes: [
    { id: 'W1', e: 1, gis: '430', entree: -31, sortie: -200, plan: ['Iron:N72E59>N68E62'], prises: [['rotors 6', 'fer'], ['rotors 10', 'fer'], ['rotors 12', 'fer'], ['plaques 0', 'fer bas']] },
    { id: 'W2', e: 2, gis: '427', entree: 58, sortie: -176, plan: ['Iron:N78E71>N68E62'], prises: [['rotors 2', 'fer'], ['rotors 4', 'fer'], ['rotors 8', 'fer', 4], ['plaques 0', 'fer haut']] },
    { id: 'E1', e: 3, gis: '426', entree: 66, sortie: 176, plan: ['Iron:N81E68>N68E62'], prises: [['rotors 7', 'fer'], ['rotors 11', 'fer'], ['rotors 13', 'fer'], ['plaques 1', 'fer bas']] },
    { id: 'E2', e: 4, gis: '437_30', entree: 205, sortie: 0, plan: ['Iron:N91E84>N68E62'], prises: [['rotors 3', 'fer'], ['rotors 5', 'fer'], ['rotors 9', 'fer', 4], ['plaques 1', 'fer haut']] },
    { id: 'CE', e: 7, gis: '445', entree: -36, sortie: 132, plan: ['Copper:N86E56>N68E62'], prises: ['rotors 0', 'rotors 1', 'rotors 3', 'rotors 5', 'rotors 7', 'rotors 9', 'rotors 11', 'rotors 13'].map((n) => [n, 'cuivre']) },
    { id: 'CO', e: 6, gis: '445', entree: -44, sortie: -200, plan: ['Copper:N86E56>N68E62'], prises: [...['rotors 2', 'rotors 4', 'rotors 6', 'rotors 8', 'rotors 10', 'rotors 12'].map((n) => [n, 'cuivre']), ['poudre', 'cuivre bas'], ['poudre', 'cuivre haut']] },
  ],
};
const zLigne = (L) => EP.base + 300 + 200 * (L.e - 1);
// piquage : u, cote (N / S) et tete servie
function priseDe(nom, quoi) {
  const b = BANDES.find((x) => x.nom === nom), cote = b.sens < 0 ? 'N' : 'S';
  if (quoi === 'fer' || quoi === 'fer bas') return { b, u: b.u - 14, cote, tete: nom + ' bas minerai fer tete', z: 'bas' };
  if (quoi === 'cuivre bas') return { b, u: b.u - 14, cote, tete: nom + ' bas minerai cuivre tete', z: 'bas' };
  if (quoi === 'fer haut') return { b, u: b.u + 14, cote, tete: nom + ' haut minerai fer tete', z: 'haut' };
  if (quoi === 'cuivre haut') return { b, u: b.u + 14, cote, tete: nom + ' haut minerai cuivre tete', z: 'haut' };
  return { b, u: b.u - 18, cote, tete: nom + ' bas minerai cuivre tete', z: 'cuivre' };
}
const FOREUSES = () => { const f = path.join(__dirname, 'foreuses-n68-epine-state.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; };
const layoutEpine = () => path.join(__dirname, 'layouts', 'pile-' + EP.nom + '.json');

// --- piles des bandes de rotors (pile.js) ----------------------------------------------------------------------------
const ZPILES = 236;
const ROTOR = 'Recipe_Alternate_CopperRotor_C', SCREW = 'Recipe_Alternate_Screw_C';
// cadences : 9 assembleuses (11,25 rotors /min) ; 36 constructeurs de vis coulees (50 vis /min) pour 52 vis par 3 rotors
const CAD_ROTORS = ROTORS / (9 * 11.25), CAD_VIS = (ROTORS * 52) / 3 / (36 * 50);
// plaques de fer (30 lingots -> 20 plaques /min) : 1 251 plaques par bande sur 66 constructeurs ; poudre de cuivre (300
// lingots -> 50 poudre /min) : 80,9 sur 2 constructeurs
const PLATE = 'Recipe_IronPlate_C', DUST = 'Recipe_CopperDust_C';
const CAD_PLAQUES = 2502 / 2 / (66 * 20), CAD_POUDRE = 80.9 / (2 * 50);
// poteaux de pile.js (repere de la rangee : lx le long de la rangee, ly vers l'avant, h au-dessus de la plateforme) : bas
// de chaque pile puis haut de chaque pile (les etages de la pile s vont aux poteaux s, s + piles)
const deuxRangs = (piles, pas, h, ly = 18) => { const lx = (k) => (k - (piles - 1) / 2) * pas, K = [...Array(piles).keys()]; return [...K.map((k) => [lx(k), ly, 0]), ...K.map((k) => [lx(k) + 4, ly, h])]; };
// sens d'une ligne le long de la rangee (cap 0) : dos x -> lx vers +v (sud), dos -x -> lx vers -v (nord)
const sensLx = (dos, dirV) => ((dos === 'x') === (dirV > 0) ? '+lx' : '-lx');
// poteau du haut de la bande le plus proche d'une position v (groupes de 4 raffineries, groupe 0 au droit de k0)
function poteauHaut(b, v) {
  const gr = groupes(b, 'haut'), vs = gr.map((kk, g) => (g === 0 ? vk(b, kk[0]) : kk.reduce((s, k) => s + vk(b, k), 0) / kk.length));
  let g = 0; vs.forEach((x, i) => { if (Math.abs(x - v) < Math.abs(vs[g] - v)) g = i; });
  return b.nom + ' poteau haut ' + g;
}
function pilesDe(b) {
  const s = b.sens, dosR = Math.round(b.u / 44) % 2 === 0 ? '-x' : 'x', n = b.nom.replace(' ', '');
  // piles de rotors de la rangee sud a 240 m : a 236 m, leurs lignes d'arrivee (-6 / -10 m) tombaient dans le degagement
  // des raffineries du haut (FGCDEncroachingSoftClearance sous 229 m au-dessus de rotors 1 haut k0, 02/12/2026)
  // (puis toutes les piles de rotors a 240 m, 02/12/2026 : a 226 m, relais refuses a +-3 m de l'axe de chaque raffinerie du
  // haut, cote nord aussi ; 230 m et plus : libres)
  const dessus = (pile) => (/^rotors/.test(pile) ? 240 : ZPILES);
  const P_ = (pile, recette, v, piles, etages, pas, esp, dos, arrivees, coll, cad, poteaux) => ({ pile, nom: 'n68-' + n + '-' + pile, recette, v, piles, etages, pas, esp, dos, dessus: dessus(pile),
    arrivees: arrivees.map(([entree, hauteur, dirV, mode]) => Object.assign({ entree, hauteur, sens: sensLx(dos, dirV) }, mode ? { mode } : {})), coll: sensLx(dos, coll), cad, poteaux, reseau: poteauHaut(b, v) });
  // arrivees des rotors en mode ascenseur (lignes sous le pied, a -6 et -10 m) : 26 m derriere l'axe en mode normal, les
  // arrivees de deux bandes voisines dos a dos se croisaient (rotors 2 contre rotors 0, 02/12/2026)
  // plaques (bord du champ, rangee nord) : 1 877 lingots par bande > 1 200 par convoyeur -> deux groupes de 3 piles de 11
  // (A : lingots du bas, v 146 ; B : lingots du haut, v 182), au-dela des piles de la bande de rotors voisine (rien apres
  // v 131) ; dos vers l'exterieur du champ (arrivees normales 23 m derriere), collecteurs et poteaux cote rotors (en mode
  // ascenseur, pile.js ne relie pas deux piles d'une meme ligne : convoyeur refuse, 02/12/2026) ; poudre : 1 pile de 2,
  // dos a l'ouest (bord)
  // (02/12/2026 : chaque groupe a ses arrivees du cote de ses lingots, A a l'est (bas), B a l'ouest (haut) : aucune ligne ne
  // traverse la bande ; au-dela de v 131, les piles de rotors voisines ne genent pas)
  if (b.type === TYPES.plaques) {
    return [
      P_('plaques-A', PLATE, s * 146, 3, 11, 12, 7, 'x', [['Input0', 1, s]], s, CAD_PLAQUES, deuxRangs(3, 12, 40)),
      P_('plaques-B', PLATE, s * 182, 3, 11, 12, 7, '-x', [['Input0', 1, s]], s, CAD_PLAQUES, deuxRangs(3, 12, 40)),
    ];
  }
  if (b.type === TYPES.poudre) return [P_('poudre', DUST, s * 68, 1, 2, 12, 7, '-x', [['Input0', 1, s]], -s, CAD_POUDRE)];
  return [
    P_('rotors-A', ROTOR, s * 27, 1, 5, 16, 10, dosR, [['Input0', -6, s, 'ascenseur'], ['Input1', 6, -s, 'ascenseur']], -1, CAD_ROTORS),
    P_('vis-A', SCREW, s * 57, 2, 10, 12, 7, 'x', [['Input0', 1, s]], -s, CAD_VIS, deuxRangs(2, 12, 35)),
    P_('vis-B', SCREW, s * 93, 2, 8, 12, 7, 'x', [['Input0', 1, s]], s, CAD_VIS),
    P_('rotors-B', ROTOR, s * 123, 1, 4, 16, 10, dosR, [['Input0', -6, s, 'ascenseur'], ['Input1', 6, s, 'ascenseur']], -1, CAD_ROTORS),
  ];
}

const PHASES = {
  async alimentation() {
    etiquettes(TAG, CIRC, 'role:courant');
    const r = await P.build('alimentation relais', REC.pole, W(RELAIS.u, RELAIS.v, RELAIS.z), 0, AIR);
    if (DRY) return;
    await P.cables([[MK1, r]], () => 'alimentation reseau');
    const pw = await call('power', r);
    console.log('alimentation relais'.padEnd(44), 'circuit', pw.circuitId);
  },
  async raffineries() {
    etiquettes(TAG, CIRC, 'role:raffinerie');
    for (const b of bandes()) for (const [f, F] of Object.entries(FLOORS)) for (const k of ks(b, f)) {
      const key = b.nom + ' ' + f + ' raffinerie ' + k;
      if (!st.actors[key] && ATTENTE[key] && (await enAttente(key))) { console.log(key.padEnd(44), 'en attente (' + ATTENTE[key] + ' de l\'observatoire)'); continue; }
      await P.build(key, REC.refinery, W(b.u, vk(b, k), F.z), F.cap);
    }
  },
  async recettes() {
    for (const b of bandes()) {
      for (const f of Object.keys(FLOORS)) for (const k of ks(b, f)) {
        const key = b.nom + ' ' + f + ' raffinerie ' + k, a = st.actors[key], fam = b.type.fam(f, k);
        if (!a || DRY || st.links['recette ' + key]) continue;
        const r = await call('setRecipe', a, RECETTE[fam]);
        await call('setClock', a, b.type.cad[fam]);
        st.links['recette ' + key] = r.recipe || true; save();
      }
      console.log(('recettes ' + b.nom).padEnd(44), Object.entries(b.type.cad).map(([fam, c]) => fam + ' ' + Math.round(c * 1000) / 10 + ' %').join(', '));
    }
  },
  // entrees (repartiteurs + tete), sorties (fusionneurs), eau (jonctions + jonction d'arrivee) de chaque etage
  async lignes() {
    etiquettes(TAG, CIRC, 'role:ligne');
    for (const b of bandes()) for (const [f, F] of Object.entries(FLOORS)) {
      const uE = b.u + SIDE * F.cote, uS = b.u - SIDE * F.cote, capE = b.sens > 0 ? 90 : -90, capS = -capE;
      const versRef = F.cote < 0 ? 'E' : 'O', versRefS = versRef === 'E' ? 'O' : 'E';
      const nom = (x) => b.nom + ' ' + f + ' ' + x;
      for (const [k0, k1] of b.type.seg[f]) {
        const fam = b.type.fam(f, k0), [ent, sor] = MATIERE[fam], seg = R_(k0, k1);
        // entrees : tete 14 m avant le premier, repartiteurs vers l'exterieur
        const S = (k) => A(nom(ent + ' ' + k));
        for (const k of seg) await P.build(nom(ent + ' ' + k), REC.splitter, W(uE, vk(b, k) + F.dv, F.z + 1), capE);
        const tete = await P.build(nom(ent + ' tete'), REC.merger, W(uE, vk(b, k0) + F.dv - 14 * b.sens, F.z + 1), capE);
        await P.link(nom(ent + ' tete > ' + k0), REC.belt, tete, 'Output1', S(k0), 'Input1');
        for (const k of seg.slice(1)) await P.link(nom(ent + ' ' + (k - 1) + ' > ' + k), REC.belt, S(k - 1), 'Output1', S(k), 'Input1');
        for (const k of seg) await P.link(nom(ent + ' > raffinerie ' + k), REC.belt, S(k), 'Output' + COTE[capE][versRef], ref(b, f, k), 'Input0');
        // sorties : fusionneurs de l'exterieur vers le premier (bout libre)
        const M = (k) => A(nom(sor + ' ' + k));
        for (const k of seg) await P.build(nom(sor + ' ' + k), REC.merger, W(uS, vk(b, k) + F.dv, F.z + 1), capS);
        for (const k of seg) await P.link(nom('raffinerie ' + k + ' > ' + sor), REC.belt, ref(b, f, k), 'Output1', M(k), 'Input' + COTE[capS][versRefS]);
        for (const k of seg.slice(1).reverse()) await P.link(nom(sor + ' ' + k + ' > ' + (k - 1)), REC.belt, M(k), 'Output1', M(k - 1), 'Input1');
      }
      // eau : jonctions a plat (0 ouest, 1 est, 2 sud, 3 nord) face a PipeInputFactory, jonction d'arrivee 8 m avant k0,
      // chainees sur toutes les positions occupees de l'etage
      const kk = ks(b, f), J = (k) => A(nom('eau ' + k));
      for (const k of kk) await P.build(nom('eau ' + k), REC.junction, W(uE, vk(b, k) + F.dp, F.z + 5), 0);
      const ja = await P.build(nom('eau arrivee'), REC.junction, W(uE, vk(b, kk[0]) + F.dp - 8 * b.sens, F.z + 5), 0);
      const versExt = b.sens > 0 ? 'Connection2' : 'Connection3', versEpine = b.sens > 0 ? 'Connection3' : 'Connection2';
      await P.link(nom('eau arrivee > ' + kk[0]), REC.pipe, ja, versExt, J(kk[0]), versEpine);
      for (let i = 1; i < kk.length; i++) await P.link(nom('eau ' + kk[i - 1] + ' > ' + kk[i]), REC.pipe, J(kk[i - 1]), versExt, J(kk[i]), versEpine);
      for (const k of kk) await P.link(nom('eau > raffinerie ' + k), REC.pipe, J(k), F.cote < 0 ? 'Connection1' : 'Connection0', ref(b, f, k), 'PipeInputFactory');
    }
  },
  // poteaux : un pour 4 raffineries par etage, 10 m au-dela de la ligne des sorties (groupe 0 au droit de k0) ; chaine de
  // l'etage, etages relies par leur premier poteau ; bande reliee au poteau du circuit principal le plus proche
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    for (const b of bandes().slice().sort((p, q) => ORDRE_COURANT.indexOf(p.nom) - ORDRE_COURANT.indexOf(q.nom))) {
      const poles = [];
      for (const [f, F] of Object.entries(FLOORS)) {
        const gr = groupes(b, f);
        for (const [g, kk] of gr.entries()) {
          const vm = g === 0 ? vk(b, kk[0]) : kk.reduce((s, k) => s + vk(b, k), 0) / kk.length;
          const Pp = await P.build(b.nom + ' poteau ' + f + ' ' + g, REC.pole, W(b.u - (SIDE + 10) * F.cote, vm, F.z), 0, AIR);
          poles.push(Pp);
          if (!DRY) await P.cables(kk.map((k) => [Pp, ref(b, f, k)]), () => b.nom + ' poteau ' + f + ' ' + g);
        }
        if (!DRY) await P.cables(gr.slice(1).map((_, g) => [A(b.nom + ' poteau ' + f + ' ' + g), A(b.nom + ' poteau ' + f + ' ' + (g + 1))]), () => b.nom + ' chaine ' + f);
      }
      if (DRY) continue;
      await P.cables([[A(b.nom + ' poteau bas 0'), A(b.nom + ' poteau haut 0')]], () => b.nom + ' etages');
      if (!st.wires[b.nom + ' reseau']) {
        const r = await reseauProche(poles);
        console.log((b.nom + ' reseau').padEnd(44), short(r.de), '->', short(r.vers), Math.round(r.d / 100) + ' m');
        await P.cables([[r.de, r.vers]], () => b.nom + ' reseau');
        st.wires[b.nom + ' reseau'] = st.wires[b.nom + ' reseau'] || true; save();
      }
      const pw = await call('power', A(b.nom + ' poteau bas 0'));
      console.log((b.nom + ' courant').padEnd(44), 'circuit', pw.circuitId);
    }
  },
  // les quatre phases, bande par bande (une bande montee entierement avant la suivante)
  async bande() {
    const liste = bandes().slice().sort((p, q) => ORDRE_COURANT.indexOf(p.nom) - ORDRE_COURANT.indexOf(q.nom));
    for (const b of liste) {
      const t0 = Date.now();
      COURANTE = b.nom;
      try { for (const n of ['raffineries', 'recettes', 'lignes', 'courant']) await PHASES[n](); }
      finally { COURANTE = null; }
      console.log('=== bande ' + b.nom + ' montee en ' + Math.round((Date.now() - t0) / 1000) + ' s');
    }
  },
  // extracteurs (250 %) ; sortie relue en jeu et gardee dans l'etat (st.eau)
  async eauExtracteurs() {
    etiquettes(TAG, CIRC, 'role:eau');
    st.eau = st.eau || {};
    for (const [id, lac, u, v, m] of [...EAU.EXT, ...EAU.NO]) {
      const a = await extracteur('eau extracteur ' + id, lac, u, v, m);
      if (!a || DRY || st.eau[id]) continue;
      const c = (await call('connections', a)).find((k) => k.name === 'FGPipeConnectionFactory'), att = CAP_SORTIE[m];
      if (Math.abs(c.normal.x - att[0]) + Math.abs(c.normal.y - att[1]) > 0.1) throw new Error('eau extracteur ' + id + ' : sortie tournee vers ' + JSON.stringify(c.normal));
      st.eau[id] = { x: Math.round(c.location.x), y: Math.round(c.location.y), z: Math.round(c.location.z), nx: att[0], ny: att[1] };
      save();
      console.log(('eau extracteur ' + id + ' sortie').padEnd(44), '(' + U(c.location.x).toFixed(1) + ' ; ' + V(c.location.y).toFixed(1) + ' ; ' + (c.location.z / 100).toFixed(1) + ' m)');
    }
  },
  // collecteurs, colonnes des couloirs, traversees, colonnes des extracteurs et arrivee nord-ouest ; --sol : sol sous les
  // conduites a 150 m (base geo)
  async eauReseau() {
    etiquettes(TAG, CIRC, 'role:eau');
    const z = EAU.Z * 100;
    for (const R of ['N', 'S']) {
      const vm = EAU.ROWS[R].v, ym = G.y + 100 * vm, J = collecteur(R);
      console.log('collecteur ' + R + ' :', J.map((j) => j.type[0] + Math.round(j.u)).join(' '));
      for (const j of J) j.a = await P.build(j.key, REC.junction, { x: Math.round(G.x + 100 * j.u), y: ym, z }, 0, AIR);
      for (let i = 1; i < J.length; i++) {
        await P.link(J[i - 1].key + ' > ' + J[i].key.split(' ').slice(2).join(' '), REC.pipe, J[i - 1].a, 'Connection1', J[i].a, 'Connection0');
        SEGS.push({ key: 'collecteur ' + R + ' ' + i, x0: G.x + 100 * J[i - 1].u, y0: ym, x1: G.x + 100 * J[i].u, y1: ym, z });
      }
      for (const j of J.filter((q) => q.type === 'couloir')) {
        const x = Math.round(G.x + 100 * j.u);
        for (const [f, b, k, zTop, sortieSommet, entreeJonction] of [['bas', j.bas, EAU.ROWS[R].bas, EAU.ZB, DEB.EO.E, 'Connection0'], ['haut', j.haut, EAU.ROWS[R].haut, EAU.ZH, DEB.EO.O, 'Connection1']]) {
          if (!b) continue;
          const vJ = vk(b, k) + FLOORS[f].dp, y = Math.round(G.y + 100 * vJ);
          const t = await montee(j.key + ' ' + f, x, y, z, zTop * 100, 'NS', 'EO');
          await P.link(j.key + ' > ' + f, REC.pipe, j.a, vJ < vm ? 'Connection3' : 'Connection2', t.pied, DEB.NS[vJ < vm ? 'S' : 'N']);
          await P.link(j.key + ' ' + f + ' > jonction', REC.pipe, t.som, sortieSommet, A(b.nom + ' ' + f + ' eau ' + k), entreeJonction);
        }
      }
    }
    // traversees sous l'epine : collecteur sud (connecteur nord) -> collecteur nord (connecteur sud)
    for (const u of EAU.TRAV) {
      const x = Math.round(G.x + 100 * u);
      const c = await conduite('eau traversee ' + u, A('eau S traversee ' + u), 'Connection3', x, G.y + 100 * EAU.ROWS.S.v, x, G.y + 100 * EAU.ROWS.N.v, z);
      await P.link('eau traversee ' + u + ' > nord', REC.pipe, c.prev, c.prevCon, A('eau N traversee ' + u), c.versEntree);
    }
    // colonnes des extracteurs : pied 6 m devant la sortie, sommet a 150 m, conduite droite jusqu'au collecteur
    for (const [id, lac, u, v, m, R] of EAU.EXT) {
      const c = colonneDe(sortie(id, lac, u, v, m)), ym = G.y + 100 * EAU.ROWS[R].v, sud = ym > c.y;
      const t = await montee('eau ' + id + ' colonne', c.x, c.y, c.z, z, c.axe, 'NS');
      await P.link('eau ' + id + ' sortie', REC.pipe, A('eau extracteur ' + id), 'FGPipeConnectionFactory', t.pied, DEB[c.axe][c.face]);
      const d = await conduite('eau ' + id + ' conduite', t.som, DEB.NS[sud ? 'S' : 'N'], c.x, c.y, c.x, ym, z);
      await P.link('eau ' + id + ' > collecteur', REC.pipe, d.prev, d.prevCon, A('eau ' + R + ' entree ' + id), d.versEntree);
    }
    // arrivee nord-ouest : collecteurs 6 m devant les sorties (au nord), o2 -> o1, colonne 6 m a l'est du collecteur de o1,
    // conduite au nord jusqu'a v -62 (coin), puis a l'est jusqu'au connecteur ouest du couloir -198 du collecteur nord
    const K = [];
    for (const [id, lac, u, v, m] of EAU.NO) {
      const o = sortie(id, lac, u, v, m), at = { x: o.x, y: o.y - 600, z: o.z };
      const k = await P.build('eau NO collecteur ' + id, REC.junction, at, 0, AIR);
      await P.link('eau NO ' + id + ' > collecteur', REC.pipe, A('eau extracteur ' + id), 'FGPipeConnectionFactory', k, 'Connection2');
      K.push({ k, at });
    }
    await P.link('eau NO collecteur o2 > o1', REC.pipe, K[1].k, 'Connection1', K[0].k, 'Connection0');
    const cx = K[0].at.x + 600, cy = K[0].at.y, yN = G.y + 100 * EAU.ROWS.N.v;
    const t = await montee('eau NO colonne', cx, cy, K[0].at.z, z, 'EO', 'NS');
    await P.link('eau NO collecteur > colonne', REC.pipe, K[0].k, 'Connection1', t.pied, DEB.EO.O);
    const coin = await P.build('eau NO coin', REC.junction, { x: cx, y: yN, z }, 0, AIR);
    const d1 = await conduite('eau NO conduite nord', t.som, DEB.NS.N, cx, cy, cx, yN, z);
    await P.link('eau NO > coin', REC.pipe, d1.prev, d1.prevCon, coin, d1.versEntree);
    const xE = Math.round(G.x + 100 * -198);
    const d2 = await conduite('eau NO conduite est', coin, 'Connection1', cx, yN, xE, yN, z);
    await P.link('eau NO > collecteur', REC.pipe, d2.prev, d2.prevCon, A('eau N couloir -198'), d2.versEntree);
    if (process.argv.includes('--sol')) {
      process.env.TRACER_AGENT = 'geo';
      const geo = require('./geo-agent');
      const pts = [], idx = [];
      for (const [i, s] of SEGS.entries()) { const L = Math.hypot(s.x1 - s.x0, s.y1 - s.y0), n = Math.max(2, Math.ceil(L / 400)); for (let q = 0; q <= n; q++) { pts.push({ x: s.x0 + ((s.x1 - s.x0) * q) / n, y: s.y0 + ((s.y1 - s.y0) * q) / n }); idx.push(i); } }
      const zz = (await geo.call('reliefPoints', pts, 60000, -20000)).z, haut = new Map();
      zz.forEach((h, j) => { if (h != null) haut.set(idx[j], Math.max(haut.get(idx[j]) || -1e9, h)); });
      let bad = 0;
      for (const [i, s] of SEGS.entries()) if ((haut.get(i) || -1e9) > s.z - 300) { bad++; console.log(('sol ' + s.key).padEnd(44), 'sol', Math.round(haut.get(i) / 100), 'm sous une conduite a', s.z / 100, 'm'); }
      console.log('sol sous les conduites :', SEGS.length, 'troncons,', bad, 'a moins de 3 m');
    }
  },
  // pompes Mk2 : colonnes des extracteurs (portee 180 m : colonnes du bas a 177 m), colonnes du haut (une pompe, 212 m)
  async eauPompes() {
    etiquettes(TAG, CIRC, 'role:eau');
    for (const [id, lac, u, v, m] of EAU.EXT) { const c = colonneDe(sortie(id, lac, u, v, m)); await P.pompesColonne('eau ' + id + ' colonne', { x: c.x, y: c.y }, c.z, c.z + 1000, 17700); }
    const o = sortie(...EAU.NO[0]);
    await P.pompesColonne('eau NO colonne', { x: o.x + 600, y: o.y - 600 }, o.z, o.z + 1000, 17700);
    for (const R of ['N', 'S']) for (const j of collecteur(R).filter((q) => q.type === 'couloir' && q.haut)) {
      const y = Math.round(G.y + 100 * (vk(j.haut, EAU.ROWS[R].haut) + FLOORS.haut.dp));
      await P.pompesColonne(j.key + ' haut', { x: Math.round(G.x + 100 * j.u), y }, EAU.Z * 100, 18000, EAU.ZH * 100);
    }
  },
  // courant : un poteau a 140 m, 4 m a l'est de chaque colonne d'extracteur (extracteur, pompes), relie au circuit
  // principal (relais en l'air si aucun poteau a moins de 95 m) ; pompes des colonnes du haut : poteau le plus proche
  async eauCourant() {
    etiquettes(TAG, CIRC, 'role:courant');
    if (DRY) { console.log('eauCourant : poteaux poses sur les pieces construites (pose reelle)'); return; }
    const colonnes = EAU.EXT.map(([id, lac, u, v, m]) => ({ id, c: colonneDe(sortie(id, lac, u, v, m)) }));
    const o = sortie(...EAU.NO[0]);
    colonnes.push({ id: 'NO', c: { x: o.x + 600, y: o.y - 600, z: o.z } });
    // des colonnes les plus proches de la rangee de bandes aux plus eloignees
    colonnes.sort((p, q) => Math.abs(V(p.c.y)) - Math.abs(V(q.c.y)));
    for (const { id, c } of colonnes) {
      const pole = await P.build('eau ' + id + ' poteau', REC.pole, { x: c.x + 400, y: c.y, z: 14000 }, 0, AIR);
      const pieces = Object.keys(st.actors).filter((k) => k === 'eau extracteur ' + id || (id === 'NO' && k === 'eau extracteur o1') || k.startsWith('eau ' + id + ' colonne pompe ')).map((k) => st.actors[k]);
      await P.cables(pieces.map((p) => [pole, p]), () => 'eau ' + id + ' poteau');
      // o2 a 44 m a l'ouest et 80 m sous le poteau (FGCDWireTooLong) : poteau a 100 m pres de son collecteur
      if (id === 'NO') {
        const o2 = sortie(...EAU.NO[1]), q = await P.build('eau NO poteau o2', REC.pole, { x: o2.x + 400, y: o2.y - 600, z: 10000 }, 0, AIR);
        await P.cables([[q, A('eau extracteur o2')], [q, pole]], () => 'eau NO poteau o2');
      }
      await relier(pole, 'eau ' + id);
    }
    for (const R of ['N', 'S']) for (const j of collecteur(R).filter((q) => q.type === 'couloir' && q.haut)) {
      const pompes = Object.keys(st.actors).filter((k) => k.startsWith(j.key + ' haut pompe ')).map((k) => st.actors[k]);
      for (const [i, p] of pompes.entries()) {
        if (st.wires[j.key + ' haut pompe ' + (i + 1) + ' reseau']) continue;
        const r = await reseauProche([p]);
        await P.cables([[r.vers, p]], () => j.key + ' haut pompe ' + (i + 1));
        st.wires[j.key + ' haut pompe ' + (i + 1) + ' reseau'] = true; save();
      }
    }
    const pw = await call('power', A('eau ' + colonnes[0].id + ' poteau'));
    console.log('eau courant'.padEnd(44), 'circuit', pw.circuitId);
  },
  // piles des bandes de rotors (pile.js, en l'air a 236 m, montage de S181) : rotors A 1 x 5 (v 27), vis A 2 x 10 (v 51 /
  // 63), vis B 2 x 8 (v 87 / 99), rotors B 1 x 4 (v 123), v compte depuis l'epine. Piles de vis dos a l'est (arrivee du
  // fer 23 m a l'est de l'axe, cote des lingots du bas ; collecteur 15 m a l'ouest) ; piles de rotors dos alterne d'une
  // bande a l'autre (arrivees 26 m derriere, collecteur 17 m devant : 43 m pour 44 m entre bandes, collecteurs voisins face a
  // face). Flux : fer vers l'exterieur (vis A puis vis B), toles vers l'exterieur (rotors A puis B), vis A vers rotors A
  // (vers l'epine), vis B vers rotors B, rotors vers le nord (bloc quantique). Une etape de pile.js a la fois :
  //   node n68.js piles [etapes] [--bande <nom>[,...]] [--pile <nom>]
  async piles() {
    const { execFileSync } = require('child_process');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'machines,raccords,branches,ascenseurs,arrivees,collecteur,recettes,courant').split(',');
    const seule = opt('pile');
    for (const b of bandes()) for (const p of pilesDe(b)) {
      if (seule && p.pile !== seule) continue;
      const o = W(b.u, p.v, 0), res = A(p.reseau);
      if (!res && !DRY) throw new Error(b.nom + ' ' + p.pile + ' : poteau ' + p.reseau + ' absent (phase courant)');
      const cfg = { nom: p.nom, recette: p.recette, plateforme: { origine: { x: o.x, y: o.y }, cap: 0, dessus: p.dessus * 100 }, dos: p.dos, centre: [0, 0],
        piles: p.piles, etages: p.etages, pas: p.pas, espacement: p.esp, enLAir: true, arrivees: p.arrivees, collecteur: { sens: p.coll }, reseau: res || 'PLAN' };
      if (p.poteaux) cfg.poteaux = p.poteaux;
      const file = path.join(__dirname, cfg.nom + '-config-state.json');
      fs.writeFileSync(file, JSON.stringify(cfg, null, 1));
      const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:pile-' + p.pile].join(',') });
      for (const s of etapes) {
        let out;
        try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile.js'), s, '--config', file].concat(DRY ? ['--dry'] : []), { encoding: 'utf8', maxBuffer: 64 << 20, env }); }
        catch (err) { out = String(err.stdout || '') + String(err.stderr || ''); if (!(err.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log((p.nom + ' ' + s).padEnd(36), 'ECHEC', out.split('\n').filter((l) => l.trim()).slice(-3).join(' / ')); throw new Error(p.nom + ' ' + s); } }
        const bad = out.split('\n').filter((l) => /NON|ECHEC|BLOQUANT|REFUSE/.test(l));
        console.log((p.nom + ' ' + s).padEnd(36), bad.length ? bad.slice(0, 3).join(' / ') : 'ok');
      }
    }
  },
  // raccords internes des bandes de rotors (trajet-lib : relais, colonnes d'ascenseurs bras contre bras) ; positions relues
  // en jeu (bouts libres des lignes de la bande et des piles). D0 : sens de l'epine (sortie des lignes de la bande, tetes
  // des arrivees qui vont vers l'exterieur) ; D1 : vers l'exterieur.
  //  - fer : lingots du bas (k0, u + 14) -> 10 m vers l'epine -> a l'est jusqu'a u + 20 -> colonne a u + 23 jusqu'a
  //    l'arrivee des vis A (237 m) -> tete ; queue des vis A -> tete des vis B ;
  //  - toles : toles du haut (k0, u - 14) -> 10 m vers l'epine -> (a l'est si l'arrivee 0 des rotors A est a l'est) ->
  //    colonne jusqu'a la ligne de l'arrivee 0 -> tete ; queue de l'arrivee 0 des rotors A -> tete de celle des rotors B ;
  //  - vis : collecteur des vis A (vers l'epine) -> 12 m au-dela de la tete de l'arrivee 1 des rotors A -> colonne
  //    descendante -> tete (par l'exterieur) ; collecteur des vis B (vers l'exterieur) -> 12 m avant la tete de l'arrivee 1
  //    des rotors B -> colonne -> tete.
  // Sorties (rotors) : avec les couloirs du bloc quantique.   node n68.js raccords [--bande <nom>[,...]] [--dry]
  async raccords() {
    etiquettes(TAG, CIRC, 'role:raccord');
    const TM = require('./trajet-lib')({ P, call, REC });
    const loc = async (a, nom) => (await call('connections', a)).find((c) => c.name === nom);
    // bouts libres d'une pile : tetes / queues des arrivees (par arrivee), sortie du collecteur
    const bouts = async (nomPile) => {
      const s = JSON.parse(fs.readFileSync(path.join(__dirname, nomPile + '-pile-state.json'), 'utf8')), out = { arr: {}, coll: null };
      for (const [k, a] of Object.entries(s.parts)) {
        const cs = await call('connections', a), libre = (n) => cs.find((c) => c.name === n && !c.connected);
        const m = /^arrivee (\d+) pile/.exec(k);
        if (m) { const f = (out.arr[m[1]] = out.arr[m[1]] || {}); if (libre('Input1')) f.tete = { a, c: libre('Input1') }; if (libre('Output1')) f.queue = { a, c: libre('Output1') }; }
        if (/^collecteur pile/.test(k) && libre('Output1')) out.coll = { a, c: libre('Output1') };
      }
      return out;
    };
    const P3 = (x, y, z) => ({ x: Math.round(x), y: Math.round(y), z: Math.round(z) });
    for (const b of bandes().filter((x) => x.type === TYPES.rotors)) {
      const s = b.sens, D0 = s > 0 ? 'N' : 'S', D1 = s > 0 ? 'S' : 'N', n = 'n68-' + b.nom.replace(' ', '') + '-', k = (x) => b.nom + ' ' + x;
      const RA = await bouts(n + 'rotors-A'), RB = await bouts(n + 'rotors-B'), VA = await bouts(n + 'vis-A'), VB = await bouts(n + 'vis-B');
      const fait = (key) => !!(st.links[key + ' > fin'] || st.links[key]);
      // fer
      if (!fait(k('fer vers vis A'))) {
      const mF = A(k('bas lingots fer 0')), oF = (await loc(mF, 'Output1')).location, hA = VA.arr[0].tete;
      const vF = oF.y - 1000 * s;
      await TM.trajet(k('fer vers vis A'), mF, D0, [P3(oF.x, vF, oF.z), P3(hA.c.location.x - 300, vF, oF.z), { col: true, x: Math.round(hA.c.location.x), y: Math.round(vF), z: Math.round(hA.c.location.z) }], hA.a, D0);
      }
      if (!fait(k('fer vis A > vis B'))) await TM.lien(k('fer vis A > vis B'), VA.arr[0].queue.a, D1, VB.arr[0].tete.a, D0);
      // toles
      if (!fait(k('toles vers rotors A'))) {
      // colonne cote ouest (3 m a l'est du relais, u - 11) ; arrivee a l'est (dos x) : traversee a la hauteur de la ligne
      // (la tete du haut est a u + 14, v -20 / 16 : une colonne a u + 11 la frolait)
      const mT = A(k('haut toles 0')), oT = (await loc(mT, 'Output1')).location, h0 = RA.arr[0].tete, vT = oT.y - 1400 * s;
      const ptsT = [P3(oT.x, vT, oT.z), { col: true, x: Math.round(oT.x + 300), y: Math.round(vT), z: Math.round(h0.c.location.z) }];
      if (h0.c.location.x > oT.x + 1000) ptsT.push(P3(h0.c.location.x, vT, h0.c.location.z));
      await TM.trajet(k('toles vers rotors A'), mT, D0, ptsT, h0.a, D0);
      }
      if (!fait(k('toles rotors A > rotors B'))) {
      const t0 = RA.arr[0].queue, h0B = RB.arr[0].tete;
      // un relais a mi-chemin (deux convoyeurs de 48 m) ; un relais 8 m apres la queue frolait l'arrivee 1 (dos x)
      await TM.trajet(k('toles rotors A > rotors B'), t0.a, D1, [P3(t0.c.location.x, (t0.c.location.y + h0B.c.location.y) / 2, t0.c.location.z)], h0B.a, D0);
      }
      // cuivre : lingots du bas (k8, u + 14) -> colonne 3 m vers l'epine jusqu'a 190 m (entre les etages ; la ligne du fer
      // occupe u + 14 a 173 m de k6 a k0) -> le long de u + 14 jusqu'a 6 m de l'epine -> colonne jusqu'a 205 m -> dos de la
      // tete des toles
      if (!fait(k('cuivre vers toles'))) {
        const mC = A(k('bas lingots cuivre 8')), oC = (await loc(mC, 'Output1')).location, tC = A(k('haut lingots cuivre tete')), zT = (await loc(tC, 'Input1')).location.z;
        await TM.trajet(k('cuivre vers toles'), mC, D0, [{ col: true, x: Math.round(oC.x), y: Math.round(oC.y - 300 * s), z: 19000 }, P3(oC.x, G.y + 600 * s, 19000),
          { col: true, x: Math.round(oC.x), y: Math.round(G.y + 300 * s), z: Math.round(zT) }], tC, D0);
      }
      // vis
      for (const [nom, V_, R_, entre, sortieCol] of [['vis A > rotors A', VA, RA, 1, D0], ['vis B > rotors B', VB, RB, -1, D1]]) {
        if (fait(k(nom))) continue;
        // colonne descendante 3 m devant la sortie du collecteur (u - 15, hors de la ligne des toles a u -+ 11), bras vers
        // la ligne de l'arrivee 1, relais a son aplomb, convoyeur sous la ligne des toles (4 m plus bas) jusqu'a la tete
        // arrivee des rotors a l'est (dos x) : la traversee passe sous le pied des piles de vis (relais refuse sous vis B,
        // 02/12/2026) : relais 7 m au-dela de la sortie du collecteur, colonne 3 m a l'est de lui
        const c = V_.coll, h = R_.arr[1].tete, sg = sortieCol === 'N' ? -1 : 1, est = entre < 0 && h.c.location.x > c.c.location.x + 1000;
        const yL = c.c.location.y + (est ? 700 : 300) * sg;
        const pts = est
          ? [P3(c.c.location.x, yL, c.c.location.z), { col: true, x: Math.round(c.c.location.x + 300), y: Math.round(yL), z: Math.round(h.c.location.z) }, P3(h.c.location.x, yL, h.c.location.z)]
          : [{ col: true, x: Math.round(c.c.location.x), y: Math.round(yL), z: Math.round(h.c.location.z) }, P3(h.c.location.x, yL, h.c.location.z)];
        await TM.trajet(k(nom), c.a, sortieCol, pts, h.a, entre > 0 ? D1 : D0);
      }
    }
    // plaques : lingots du bas (k0, u + 14) -> plaques A (arrivee a l'est, u + 23) ; du haut (k0, u - 14) -> plaques B (a
    // l'ouest) : 10 m vers l'epine, colonne a l'aplomb de l'arrivee jusqu'a 228 m (sous les collecteurs des piles de rotors
    // voisines, 236 m), le long de l'arrivee jusqu'a 12 m de la tete, colonne jusqu'a 237 m, tete
    for (const b of bandes().filter((x) => x.type === TYPES.plaques)) {
      const s = b.sens, D0 = s > 0 ? 'N' : 'S', n = 'n68-' + b.nom.replace(' ', '') + '-', k = (x) => b.nom + ' ' + x;
      const fait = (key) => !!(st.links[key + ' > fin'] || st.links[key]);
      for (const [g, src, cote] of [['A', 'bas lingots fer 0', 1], ['B', 'haut lingots fer 0', -1]]) {
        const key = k('fer vers plaques ' + g);
        if (fait(key)) continue;
        const m = A(k(src)), o = (await loc(m, 'Output1')).location, h = (await bouts(n + 'plaques-' + g)).arr[0].tete, hl = h.c.location;
        const vF = o.y - 1000 * s;
        await TM.trajet(key, m, D0, [P3(o.x, vF, o.z), P3(hl.x - 300 * cote, vF, o.z), { col: true, x: Math.round(hl.x), y: Math.round(vF), z: 22800 },
          P3(hl.x, hl.y - 1200 * s, 22800), { col: true, x: Math.round(hl.x), y: Math.round(hl.y - 900 * s), z: Math.round(hl.z) }], h.a, D0);
      }
    }
    // poudre : lingots du haut (k0, u - 14) -> colonne a l'aplomb de l'arrivee (ouest) -> fusionneur M 28 m avant la tete ;
    // lingots du bas (k0, u + 14) -> colonne a u + 21 (a l'ecart de la jonction d'arrivee d'eau du haut) jusqu'a 237 m ->
    // traversee de la bande vers l'ouest a la hauteur de M -> son cote est ; M -> tete
    for (const b of bandes().filter((x) => x.type === TYPES.poudre)) {
      const s = b.sens, D0 = s > 0 ? 'N' : 'S', D1 = s > 0 ? 'S' : 'N', k = (x) => b.nom + ' ' + x;
      const fait = (key) => !!(st.links[key + ' > fin'] || st.links[key]);
      if (fait(k('lingots M > poudre'))) continue;
      const h = (await bouts('n68-poudre-poudre')).arr[0].tete, hl = h.c.location;
      const M = await P.build(k('lingots M'), REC.merger, P3(hl.x, hl.y - 2800 * s, hl.z), s > 0 ? 90 : -90, AIR);
      if (!fait(k('lingots haut vers poudre'))) {
        const m = A(k('haut lingots cuivre 0')), o = (await loc(m, 'Output1')).location, vF = o.y - 1000 * s;
        await TM.trajet(k('lingots haut vers poudre'), m, D0, [P3(o.x, vF, o.z), P3(hl.x + 300, vF, o.z), { col: true, x: Math.round(hl.x), y: Math.round(vF), z: Math.round(hl.z) }], M, D0);
      }
      if (!fait(k('lingots bas vers poudre'))) {
        const m = A(k('bas lingots cuivre 0')), o = (await loc(m, 'Output1')).location, vF = o.y - 1000 * s, uC = o.x + 700;
        await TM.trajet(k('lingots bas vers poudre'), m, D0, [P3(o.x, vF, o.z), P3(uC - 300, vF, o.z), { col: true, x: Math.round(uC), y: Math.round(vF), z: Math.round(hl.z) },
          P3(uC, hl.y - 2800 * s, hl.z)], M, 'E');
      }
      await TM.lien(k('lingots M > poudre'), M, D1, h.a, D0);
    }
  },
  // arrivees des piles de rotors posees en mode normal (avant le passage au mode ascenseur) : pieces demontees et retirees
  // de l'etat de pile.js, a reposer ensuite (piles arrivees --pile rotors-A / rotors-B)
  async refaireArrivees() {
    for (const b of bandes().filter((x) => x.type === TYPES.rotors)) for (const p of pilesDe(b).filter((q) => /^rotors/.test(q.pile))) {
      const f = path.join(__dirname, p.nom + '-pile-state.json');
      if (!fs.existsSync(f)) continue;
      const s = JSON.parse(fs.readFileSync(f, 'utf8'));
      for (const grp of ['belts', 'lifts', 'parts']) for (const [k, a] of Object.entries(s[grp] || {})) {
        if (!/^arrivee/.test(k)) continue;
        if (DRY) { console.log((p.nom + ' ' + k).padEnd(52), 'a demonter'); continue; }
        try { await call('dismantle', a, true); } catch (e) { console.log((p.nom + ' ' + k).padEnd(52), 'demontage :', e.message); }
        delete s[grp][k];
        fs.writeFileSync(f, JSON.stringify(s, null, 1));
        console.log((p.nom + ' ' + k).padEnd(52), 'demonte');
      }
    }
  },
  // cadences des piles (pile.js pose a 100 %)
  async cadencesPiles() {
    for (const b of bandes()) for (const p of pilesDe(b)) {
      const f = path.join(__dirname, p.nom + '-pile-state.json'), s = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
      for (const [k, a] of Object.entries(s.machines || {})) {
        if (DRY || st.links['cadence ' + p.nom + ' ' + k]) continue;
        await call('setClock', a, p.cad);
        st.links['cadence ' + p.nom + ' ' + k] = p.cad; save();
      }
      console.log(('cadence ' + p.nom).padEnd(44), Math.round(p.cad * 10000) / 100, '%');
    }
  },
  // foreuses des cinq gisements de l'epine (foreuses.js, sortie au sud : cap 90)
  async epineForeuses() {
    const { execFileSync } = require('child_process');
    const gis = [...new Set(EP.lignes.map((l) => l.gis))];
    const args = [path.join(__dirname, 'foreuses.js'), ...gis.map((g) => g + '@90'), '--nom', 'n68-epine'].concat(DRY ? ['--dry'] : []);
    const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:minerai'].join(',') });
    let out;
    try { out = execFileSync(process.execPath, args, { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 << 20, env }); }
    catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); if (!(e.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log(out.split('\n').filter((l) => l.trim()).slice(-8).join('\n')); throw new Error('foreuses'); } }
    console.log(out.split('\n').filter((l) => l.trim()).slice(-12).join('\n'));
  },
  // courant des foreuses : poteau du circuit principal le plus proche (poteaux du bas des bandes, 67 a 85 m), relais en l'air
  // au-dela de 95 m (oubli de la pose du 02/12/2026 : foreuses sans courant, aucun minerai)
  async epineCourant() {
    etiquettes(TAG, CIRC, 'role:courant');
    if (DRY) return;
    for (const [g, f] of Object.entries(FOREUSES())) {
      await relier(f.foreuse, 'epine foreuse ' + g);
      const m = await call('machine', f.foreuse);
      console.log(('epine foreuse ' + g).padEnd(44), m.power && m.power.hasPower ? 'alimentee, circuit ' + m.power.circuitId : 'SANS COURANT');
    }
  },
  // amenees : foreuse -> colonne jusqu'a l'etage de sa ligne -> le long de son u -> relais 8 m au nord de l'epine (depart de
  // la ligne de pile) ; cuivre : foreuse -> colonne a 160 m -> SC (-40 ; -14) -> colonnes est (CE) et ouest (CO)
  async epineAmenees() {
    const TM = require('./trajet-lib')({ P, call, REC });
    const F = FOREUSES(), yv = (v) => Math.round(G.y + 100 * v), xu = (u) => Math.round(G.x + 100 * u);
    const depart = async (cle, de, sensDe, z, sortie) => {
      if (st.actors[cle] || DRY) return st.actors[cle];
      const pn = await TM.port(de, 'output', sensDe), z0 = (await call('connections', de)).find((c) => c.name === pn).location.z;
      const top = await TM.colonne(cle, de, sensDe, z0, z, sortie);
      const cs = (await call('connections', top)).filter((c) => c.direction === 'output' && !c.connected);
      st.actors[cle] = short(top) + '.' + cs[0].name; save();
      console.log(cle.padEnd(44), st.actors[cle]);
      return st.actors[cle];
    };
    // points de l'amenee : colonne au droit de la sortie, relais tous les 46 m le long de u (trajet-lib), dernier a 30 m du but
    const long = (o, z, vBut) => {
      const pts = [{ col: true, x: Math.round(o.x), y: Math.round(o.y + 300), z, sortie: 'S' }];
      if (vBut - (o.y + 300) > 4600) pts.push({ x: Math.round(o.x), y: Math.round(vBut - 3000), z });
      return pts;
    };
    for (const L of EP.lignes.filter((l) => l.gis !== '445')) {
      const f = F[L.gis];
      if (!f && !DRY) throw new Error(L.id + ' : foreuse ' + L.gis + ' absente (phase epineForeuses)');
      const o = f ? f.sortie : W(L.entree, -30, 0), z = zLigne(L);
      etiquettes(TAG, CIRC, 'role:minerai', ...L.plan.map((k) => 'ligne:' + k));
      const R = await P.build('epine relais ' + L.id, REC.merger, { x: Math.round(o.x), y: yv(-8), z }, 90, AIR);
      if (f) await TM.trajet('epine amenee ' + L.id, f.foreuse, 'S', long(o, z, yv(-8)), R, 'N');
      if (R && !DRY) { st.actors['de ' + L.id] = short(R) + '.Output1'; save(); }
    }
    const f = F['445'];
    if (!f && !DRY) throw new Error('foreuse 445 absente (phase epineForeuses)');
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:Copper:N86E56>N68E62');
    const SC = await P.build('epine SC', REC.splitter, W(-40, -14, 160), 90, AIR);
    if (f) await TM.trajet('epine amenee cuivre', f.foreuse, 'S', [{ col: true, x: Math.round(f.sortie.x), y: Math.round(f.sortie.y + 300), z: 16000, sortie: 'S' }, W(U(f.sortie.x), -30, 160), W(-40, -30, 160)], SC, 'N');
    // (CE part du cote ouest de SC et CO du cote est : chaque colonne a 7 m de l'entree de sa ligne, dans son sens)
    await depart('de CE', SC, 'O', zLigne(EP.lignes.find((l) => l.id === 'CE')), 'S');
    await depart('de CO', SC, 'E', zLigne(EP.lignes.find((l) => l.id === 'CO')), 'S');
  },
  // pile de l'epine (pile-convoyeurs.js) : plan ecrit depuis EP, puis axe | colonnes | convoyeurs (lignes dont le depart
  // est pose)   node n68.js epinePile [axe,colonnes,convoyeurs]
  async epinePile() {
    const { execFileSync } = require('child_process');
    const ci = (u) => { const i = EP.cols.indexOf(u); if (i < 0) throw new Error('epine : pas de colonne en u ' + u); return i; };
    const lay = { nom: EP.nom, colonnes: EP.cols.map((u) => ({ x: Math.round(G.x + 100 * u), y: G.y, base: EP.base })),
      lignes: EP.lignes.map((L) => ({ id: L.id, etage: L.e, entree: ci(L.entree), sortie: ci(L.sortie), de: st.actors['de ' + L.id] || null, a: 'vide', plan: L.plan })) };
    fs.writeFileSync(layoutEpine(), JSON.stringify(lay, null, 1) + '\n');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'axe,colonnes,convoyeurs').split(',');
    const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:minerai'].join(',') });
    const run = (etape, ligne) => {
      const args = [path.join(__dirname, 'pile-convoyeurs.js'), path.relative(__dirname, layoutEpine()), etape].concat(ligne ? ['--ligne', ligne] : []).concat(DRY ? ['--dry'] : []);
      let out;
      try { out = execFileSync(process.execPath, args, { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 << 20, env }); }
      catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); if (!(e.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log(out.split('\n').filter((l) => l.trim()).slice(-8).join('\n')); throw new Error('epine ' + etape + (ligne ? ' ' + ligne : '')); } }
      return out;
    };
    for (const e of etapes) {
      if (e === 'convoyeurs') {
        for (const l of lay.lignes) {
          if (!l.de) { console.log(('epine ' + l.id).padEnd(28), 'depart absent : saute'); continue; }
          const o = run(e, l.id);
          console.log(('epine ' + l.id).padEnd(28), o.split('\n').filter((x) => /NON|ECHEC|REFUS|BLOQUANT|essai/.test(x)).slice(0, 3).join(' / ') || 'ok');
        }
      } else {
        const o = run(e);
        console.log(('epine ' + e).padEnd(28), o.split('\n').filter((x) => x.trim()).slice(-4).join(' / '));
      }
    }
  },
  // piquages : un repartiteur par u de piquage sur le troncon de la ligne (bouts d'au moins 4 m), sorties de cote vers les
  // tetes : bas (fer des rotors et des plaques, cuivre de la poudre) : convoyeur droit ; haut (205 m) : colonne 4 m hors de
  // la pile ; cuivre des rotors : colonne jusqu'a 190 m, le long de u - 18, descente au droit de la tete, cote ouest
  async epinePiquages() {
    etiquettes(TAG, CIRC, 'role:minerai');
    const TM = require('./trajet-lib')({ P, call, REC });
    const loc = async (a, nom) => (await call('connections', a)).find((c) => c.name === nom);
    const surLigne = async (cle, L, u, z) => {
      if (st.actors[cle]) return st.actors[cle];
      const at = { x: Math.round(G.x + 100 * u), y: G.y, z };
      const belts = ((await call('scan', 'Build_ConveyorBeltMk6_C', at, 3000, 40, {})).items || []);
      for (const it of belts) {
        const cs = await call('connections', it.path), a0 = cs.find((c) => c.name === 'ConveyorAny0'), a1 = cs.find((c) => c.name === 'ConveyorAny1');
        if (!a0 || !a1 || Math.abs(a0.location.z - z) > 120 || Math.abs(a1.location.z - z) > 120) continue;
        if (Math.abs(a0.location.y - G.y) > 150 || Math.abs(a1.location.y - G.y) > 150) continue;
        if (Math.min(a0.location.x, a1.location.x) + 400 > at.x || Math.max(a0.location.x, a1.location.x) - 400 < at.x) continue;
        const r = await call('buildAim', REC.splitter, { x: at.x, y: at.y, z: at.z + 300 }, at, { onActor: it.path, dryRun: DRY });
        if (DRY) { console.log(cle.padEnd(44), r.blocking && r.blocking.length ? 'REFUSE (essai) ' + JSON.stringify(r.blocking) : 'valide (essai)'); return null; }
        if (!r.built) throw new Error(cle + ' : repartiteur refuse ' + JSON.stringify(r.blocking || r).slice(0, 150));
        st.actors[cle] = r.actor; save();
        console.log(cle.padEnd(44), 'construit', short(r.actor));
        return r.actor;
      }
      throw new Error(cle + ' : pas de troncon de la ligne ' + L.id + ' en u ' + u);
    };
    for (const L of EP.lignes) {
      const z = zLigne(L), parU = new Map();
      // decalage (3e terme) : repartiteur 4 m a l'est, quand une ligne voisine a deja le sien au meme u (refus de degagement entre
      // deux repartiteurs empiles a 2 m, W2 sur W1 en u -102, 02/12/2026)
      for (const [n, q, dec] of L.prises) { const p = Object.assign({ n, q }, priseDe(n, q)); p.u += dec || 0; if (!parU.has(p.u)) parU.set(p.u, []); parU.get(p.u).push(p); }
      for (const [u, ps] of parU) {
        const key = 'epine ' + L.id + ' piquage ' + u, sp = await surLigne(key, L, u, z);
        if (!sp) continue;
        for (const p of ps) {
          const k2 = key + ' > ' + p.n + ' ' + p.q;
          if (st.links[k2] || st.links[k2 + ' > fin']) continue;
          const tete = A(p.tete), s = p.b.sens, D0 = s > 0 ? 'N' : 'S', x = Math.round(G.x + 100 * u);
          if (!tete) throw new Error(k2 + ' : tete ' + p.tete + ' absente');
          // bas : convoyeur droit si la ligne est a la hauteur de la tete (a moins de 4 m), sinon colonne 4 m hors de la pile
          // (FGCDConveyorTooSteep : 10 m sur 14 m depuis l'etage 1, 02/12/2026)
          const tzB = p.z === 'bas' ? (await loc(tete, 'Input1')).location.z : 0;
          if (p.z === 'bas' && Math.abs(tzB - z) < 400) await TM.lien(k2, sp, p.cote, tete, D0);
          else if (p.z === 'bas') await TM.trajet(k2, sp, p.cote, [{ col: true, x, y: Math.round(G.y + 400 * s), z: Math.round(tzB) }], tete, D0);
          else if (p.z === 'haut') {
            const tz = (await loc(tete, 'Input1')).location.z;
            await TM.trajet(k2, sp, p.cote, [{ col: true, x, y: Math.round(G.y + 400 * s), z: Math.round(tz) }], tete, D0);
          } else {
            const pn = await TM.port(tete, 'input', 'O'), tl = (await loc(tete, pn)).location;
            await TM.trajet(k2, sp, p.cote, [{ col: true, x, y: Math.round(G.y + 400 * s), z: 19000 }, { x, y: Math.round(tl.y - 300 * s), z: 19000 },
              { col: true, x, y: Math.round(tl.y), z: Math.round(tl.z) }], tete, 'O');
          }
        }
      }
    }
  },
  // tour de l'observatoire rebranchee sur les bandes (relais 3 -> poteau bas 1 de rotors 2, 38 m), puis relais 0-2 et
  // leurs cables demontes (le relais 2 occupe la place de rotors 2 bas 8) ; la tour reste alimentee (vol de l'utilisateur)
  async observatoire() {
    etiquettes(TAG, CIRC, 'role:courant');
    const f = path.join(__dirname, 'observatoire-n68-state.json'), O = JSON.parse(fs.readFileSync(f, 'utf8'));
    const pole = A('rotors 2 poteau bas 1');
    if (!pole) throw new Error('poteau bas 1 de rotors 2 absent (phase courant)');
    const principal = (await call('power', MK1)).circuitId;
    if ((await call('power', pole)).circuitId !== principal) throw new Error('rotors 2 pas encore sur le circuit principal');
    if (O.actors['relais 3']) await P.cables([[O.actors['relais 3'], pole]], () => 'observatoire relais 3');
    if (DRY) return;
    const tour = O.actors['prise 400'];
    for (const k of ['cable relais 0 > reseau', 'cable relais 0 > 1', 'cable relais 1 > 2', 'cable relais 2 > 3']) {
      if (!O.links[k]) continue;
      await call('dismantle', O.links[k], true);
      console.log(('observatoire ' + k).padEnd(44), 'demonte');
      delete O.links[k]; fs.writeFileSync(f, JSON.stringify(O, null, 1) + '\n');
      const pw = await call('power', tour);
      if (pw.circuitId !== principal) throw new Error('la tour a perdu le circuit principal (' + pw.circuitId + ') apres ' + k);
    }
    for (const k of ['relais 0', 'relais 1', 'relais 2']) {
      if (!O.actors[k]) continue;
      await call('dismantle', O.actors[k], true);
      console.log(('observatoire ' + k).padEnd(44), 'demonte');
      delete O.actors[k]; fs.writeFileSync(f, JSON.stringify(O, null, 1) + '\n');
    }
    console.log('observatoire'.padEnd(44), 'tour sur le circuit', (await call('power', tour)).circuitId);
  },
  async verifie() {
    for (const b of bandes()) {
      let libres = 0, sans = 0, n = 0;
      for (const f of Object.keys(FLOORS)) for (const k of ks(b, f)) {
        const a = ref(b, f, k); if (!a) continue;
        n++;
        const m = await call('machine', a);
        if (!m.power || !m.power.hasPower) sans++;
        libres += (await call('connections', a)).filter((c) => !c.connected && c.name !== 'PipeOutputFactory').length;
      }
      console.log(b.nom.padEnd(12), 'raffineries', n, '| connecteurs libres', libres, '| sans courant', sans);
    }
  },
};

(async () => {
  const noms = (process.argv[2] || '').split(',').filter(Boolean);
  if (!noms.length || noms.some((n) => !PHASES[n])) { console.error('usage : node n68.js <' + Object.keys(PHASES).join('|') + '>[,...] [--bande <nom>[,...]] [--dry]'); process.exit(2); }
  for (const n of noms) { console.log('=== ' + n + (DRY ? ' (essai)' : '')); await PHASES[n](); }
  if (DRY) await P.controle();
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
