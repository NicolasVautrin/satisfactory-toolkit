// Intrants de la tour de carburant de 7 modules (fusee-tour7.js), le long des couloirs de plan-carte/couloirs-tour7.js
// (repartition des sources et couloirs valides par l'utilisateur le 26/11/2026). Ecrit dans le repere local de la tour
// (repere.js : x le long de l'axe vers l'est du montage, y vers le sud, cap local) : la tour est posee au cap 304,6 deg.
// Montees des solides : celles de la pile NE (fusee-ne-intrants.js, memes tetes, memes positions dans le montage)
// generalisees a 4 etages : repartiteurs empiles a caps alternes (-90, 180), un ascenseur de 48 m au plus de l'un a
// l'autre (1 m plus bas a chaque etage), une prise par etage vers la tete.
// Phases (une par intrant, chacune a blanc avec --dry puis posee) :
//   charbon        foreuse S181 E206 (posee par foreuses.js --nom tour7), colonne a la foreuse jusqu'a 170 m, repartiteur
//                  dont une sortie reste libre pour la tour de 8, ligne en l'air vers le cote sud de la tour puis la face
//                  est, fusionneur bas, montee, coin et relais de chaque etage jusqu'a la tete du charbon des N ;
//   charbonCourant poteaux de la foreuse depuis l'arrivee du courant de la tour ;
//   soufre         foreuse S153 E242 de la pile NE, colonne refaite, ligne au cote sud, montee aux tetes T et N ;
//   petrole        pompe S203 E170 et sa colonne, colonnes A et B de la grotte raccordees, 3 tuyaux par la bande ouest et
//                  le couloir nord, montees au coin nord-est ; petroleRelais (pompes Mk2, apres la pose) ; petroleCourant ;
//   controle, verifie ; essais a blanc : charbonEssai, soufreEssai, petroleEssai (avec --dry).
// usage : node fusee-tour7-intrants.js <phase> [--dry]
// Etat : fusee-tour7-intrants-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC, DEBOUT, side } = require('./pose-lib');
const { loadArea } = require('./tracer');

const DRY = process.argv.includes('--dry');
const R = repere({ centre: { x: 187409.69, y: 177469.93 }, axe: 304.6199923575833, origine: { x: 65250, y: -6100 } });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 'fusee-tour7-intrants-state.json'), dry: DRY, nom: 'intrants tour de 7', appel: call });
const { st, save, A } = P;
const TAG = 'module:carburant-tour7';
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';

// --- Tour (fusee-tour7.js) : etages et tetes (pieces posees, etat de la tour) -------------------------------------------
const Z_BASE = 16200, PAS = 4900;
const NIV = [0, 1, 2, 3].map((k) => ({ k, nom: 'e' + (k + 1), Z1: Z_BASE + PAS * k }));
let TOUR = null;
const tour = () => (TOUR = TOUR || JSON.parse(fs.readFileSync(path.join(__dirname, 'fusee-tour7-state.json'), 'utf8')));
const tete = (L, cle) => { const a = tour().actors[L.nom + ' ' + cle]; if (!a) throw new Error('tour : ' + L.nom + ' ' + cle + ' absent'); return a; };

// --- Charbon (750 /min : 350 pour la tour de 7, 100 par etage de 2 modules et 50 a l'etage 4 ; 400 pour la tour de 8) ---
// Montee comme la pile NE : colonne en (79 200 ; -7 100), coin en y -9 900, relais en x 76 000, tete « charbon N 0 »
// (Input1, cote est). La ligne arrive par l'est dans le fusionneur bas (la colline du sud-est, 215-222 m, est evitee par le
// cote sud de la tour, couloirs-tour7.js).
const CH = {
  g: '573_UAID_40B076DF2F796BE101_1963012602', capMonde: -145, zLigne: 17000,
  col: { x: 79200, y: -7100 }, coinY: -9900, relaisX: 76000, ySud: 2840, xEst: 80700,
  monteeZ: (L) => L.Z1 + 1300 - 100 * L.k,
};
// --- Soufre S153 E242 (1 200 /min ; 410 par etage de 2 modules, 205 a l'etage 4 : il en manque 235, apportes par la ligne
// de S220 E96, phase a venir). Foreuse de la pile NE gardee (sortie a l'est du monde), sa colonne refaite jusqu'a 163 m
// (tetes de soufre de l'etage 1 ; la colonne de la pile NE, jusqu'a 186 m, demontee avec l'accord de l'utilisateur le
// 26/11/2026). Montee comme la pile NE : colonne en (77 700 ; -5 400), « vers T » en y -7 100, « vers N » en y -10 100,
// tetes « soufre T 0 » et « soufre N 0 » (Input1, cote est). La ligne arrive par le sud dans la montee (coin en
// (77 700 ; 3 000), entree laterale est), en passant 7 m sous la ligne de charbon (170 m) le long du cote sud de la tour.
const SO = {
  g: '71_UAID_40B076DF2F7923DB01_2085455593', etat: 'foreuses-fusee-ne-state.json',
  col: { x: 77700, y: -5400 }, versT: -7100, versN: -10100, coin: { x: 77700, y: 3000 },
  monteeZ: (L) => L.Z1 + 100 - 100 * L.k, zLigne: 16300,
};
// --- Petrole (1 350 m3/min pour 1 365 : 390 par etage de 2 modules, 195 a l'etage 4), 3 tuyaux Mk2 au cote nord ---------
// o1 : pompe 154 (S188 E182, 600) par la colonne A de la grotte (pile NE, gardee jusqu'au relais de 135 m : son haut de
//      175 m tombait sous la tour), decalee a l'ouest de la tour puis montee a 176 m -> tete de l'etage 1 (390) ;
// o2 : pompe 155 (S191 E185, 600) par la colonne B (haut a 178 m gardé) -> tete de l'etage 2 (390) ;
// o3 : pompe neuve sur S203 E170 (BP_ResourceNode98, 150 a 250 %), colonne au gisement (-92 m) jusqu'a 176 m, ligne vers
//      la bande ouest -> tetes des etages 3 et 4 (585).
// Les trois tuyaux sont relies entre eux au dernier relais du couloir nord (x 76 500) : le surplus de o1 et o2 (2 x 210)
// passe dans o3. Bande ouest (x 53 550 / 53 050 / 52 550), couloir nord (y -15 200 / -15 700 / -16 200), bande est
// (x 77 450 / 77 950 / 78 450), 5 m d'ecart, coins emboites (o1 a l'interieur). Les montees sont au coin nord-est (au nord
// de la ligne de charbon qui traverse la bande est en y -9 900 a 175 m), puis chaque tuyau descend la bande est a la
// hauteur de sa tete et entre par l'est (Connection1, y -6 900).
const PE = {
  z: 17600, yTete: -6900, xTete: 73300,
  o: {
    o1: { xO: 53550, yN: -15200, xE: 77450, etages: ['e1'] },
    o2: { xO: 53050, yN: -15700, xE: 77950, etages: ['e2'] },
    o3: { xO: 52550, yN: -16200, xE: 78450, etages: ['e3', 'e4'] },
  },
  xsNord: [56900, 60900, 64900, 68900, 72900, 76500], xLien: 76500,
  S203: 'BP_ResourceNode98', capMonde: 305,                         // sortie de la pompe vers l'est du montage (cap local 0)
  o1Pied: { x: 53550, y: -3520 },                                   // au bout du connecteur ouest du relais A de 135 m
  o2Depart: { x: 53050, y: -2400 },                                 // dans l'axe du connecteur est du haut B (178 m)
};
// --- Eau du lac S203 E154 (surface -93,5 m) : 2 100 m3/min pour la tour (600 par etage de 2 modules, 300 a l'etage 4),
// 7 extracteurs a 250 % (300 chacun) ; l'eau de l'atelier d'acide (283, un 8e extracteur) vient avec l'atelier. Quatre
// tuyaux, un par etage, en deux couloirs : A (y -14 950, au sud du petrole o1) e1 a 167 m, e2 a 172 m ; B (y -16 450, au
// nord du petrole o3) e3 a 168 m, e4 a 172 m. Extracteurs en deux rangees au bord est du lac, sortie vers le couloir (A :
// au nord, B : au sud), chacun sa colonne droite a l'aplomb du couloir jusqu'a la hauteur de son tuyau. Dans une rangee, les
// colonnes du tuyau haut sont a l'ouest : il passe au-dessus des hauts de colonnes du tuyau bas. Couloirs vers l'est sous
// le petrole (4 a 9 m), puis la bande est vers le sud (A en x 78 200, B en x 78 700, sous la ligne de charbon de 175 m),
// montees en y -1 900 / -2 900 / -3 900 (e2, e3, e4 ; e1 reste a 167 m), et la tete « eau bas 71800 » par l'est (y -900).
const EA = {
  vol: '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.FGWaterVolume52_2', ZW: -9350,
  A: { y: -14950, cap: -90, xE: 78200, tuyaux: { e2: [24440, 26460], e1: [28480, 30500] } },   // pas de 20,2 m
  B: { y: -16450, cap: 90, xE: 78700, tuyaux: { e4: [26460, 28480], e3: [30500, 32520] } },   // e4 : 2e extracteur (26460) pour l'eau de l'atelier d'acide
  z: { e1: 16700, e2: 17200, e3: 16800, e4: 17200 }, montee: { e2: -1900, e3: -2900, e4: -3900 },
  // descente de la bande est : x du tuyau vers le sud ; e2 (pose jusqu'en y -7 250 en x 78 200) passe ensuite en x 77 450,
  // avec e1 : en x 78 200, il frolait (1 m) l'ascenseur de la montee du soufre en (78 100 ; -5 400), refus du jeu
  descente: { e1: [77450], e2: [78200, -7250, 77450], e3: [78700], e4: [78700] },
  yTete: -900, xRelais: { A: 75100, B: 75300 },
};
// --- Azote des tetes N (525 m3/min : 150 par etage de 2 modules, 75 a l'etage 4) : satellites libres 13 (300), 7 (75) et
// 8 (150) du puits BP_FrackingCore2 (pressuriseur de la pile NE, 250 %) ; les satellites 10, 11, 12, 6 et 9 (1 125) vont a
// l'atelier d'acide (980). Extracteurs sortie au nord, collecteur au sol en y -12 600 (4 m), colonne (114 200 ; -12 600)
// jusqu'a 200 m, ligne en y -10 800 a 200 m (20 m au sud de l'atelier, au-dessus des tuyaux de la bande est sauf le
// petrole o2 a 233 m), colonne de la tour en (76 800 ; -10 800), une jonction par etage a la hauteur de la tete et un tuyau
// vers la tete « azote N 74400 » par l'est (Connection1, y -10 100).
const AZ7 = {
  sats: [13, 7, 8], yC: -12600, zC: 400, col: { x: 114200, y: -12600 }, z: 20000, y: -10800, xFin: 79800, tour: { x: 76800, y: -10800 },
};
const NE = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'fusee-ne-intrants-state.json'), 'utf8'));
// --- Soufre S220 E96 (600 : 235 pour les etages 3 et 4 de la tour de 7, 365 pour la tour de 8) : la ligne du bas de la
// montee (S153 E242) est pleine a 1 200 (limite du Mk6), les 235 manquants entrent aux etages 3 et 4 par un fusionneur
// intercale entre la montee et le « vers T » de chaque etage (les deux convoyeurs poses le 26/11 sont remplaces). Foreuse
// S220 E96 sortie vers la separation, colonne jusqu'a 259 m, ligne en l'air ; repartiteur de la separation (sortie
// laterale libre pour la tour de 8) ; diagonale jusqu'au coin nord-est (78 200 ; -15 450), au nord de la tour ; bande est
// vers le sud a 259 m ; repartiteur (78 200 ; -6 250) : ouest -> fusionneur de l'etage 3, avant -> ascenseur -> relais
// -> fusionneur de l'etage 4.
const SO2 = {
  g: '71_UAID_40B076DF2F7929DB01_1177072656', z: 25900, split: { x: 38374, y: -21700 }, coin: { x: 78200, y: -15450 },
  spl: { x: 78200, y: -6250 }, xM: 77700, z4: 30650, poteau: PRE + 'Build_PowerPoleMk3_C_2146325911',
};
// --- Atelier d'acide nitrique (245 /min : 70 par etage de 2 modules, 35 a l'etage 4) au bout est, au nord : montage de
// l'atelier de la pile NE (fusee-ne-intrants.js, AT) tourne de -90 deg et allonge : 9 melangeurs en rangee est-ouest
// (cap 180, entrees au sud, acide au nord), lignes au sud (plaques +1, azote +5, eau +9 m), acide au nord (+5 m) ; pile
// des plaques au bout est, vers le nord (5 niveaux : raffinerie de lingots purs + constructeur, comme la pile NE ; la
// composition du module en compte 2 et 5 : 5 raffineries a 37,7 % au lieu de 2 a 94 %, pour garder le montage d'un
// constructeur par raffinerie). Intrants :
//  - azote 980 : colonnes d'azote de la pile NE gardees (« atelier azote haut », satellites 10, 6, 12 ; « azote haut »,
//    satellite 11) et le satellite 9 (extracteur neuf vers le collecteur 12), ligne neuve a 187 m en y -7 400 ;
//  - eau 283 : tuyau de l'etage 4 (un 2e extracteur au lac, 600), prise au relais (78 700 ; -12 767) de sa descente ;
//  - minerai de fer 66 : sortie libre du repartiteur bas de la pile de minerai de l'atelier NE (foreuse S147 E221) ;
//  - acide : bout ouest -> couloir nord (y -15 450, 180 m, au-dessus du petrole) -> bande ouest (x 53 300) -> colonne
//    (53 300 ; -10 100) -> tetes K par l'ouest (Connection0) : e1-e3 en x 58 300, e4 en x 65 900.
const AT7 = {
  X0: 81500, PAS: 1900, N: 9, Yb: -13500, Z: 17500,
  get xs() { return [...Array(this.N).keys()].map((j) => this.X0 + this.PAS * j); },
  yL: -12300, yA: -14740,
  pile: { xc: 100100, yc: -12300, yK: -13200, raff: { x: 100300, y: -14900 }, yM: -16900, eau: { x: 100500, y: -16200 }, n: 5 },
  clocks: { blender: 245 / 270, raffinerie: (81.67 * 1.5 / 5) / 65, constructeur: (81.67 / 5) / 20 },
  azote: { y: -7400, z: 18700, x0: 114564, xF: 98000, yF: -11800 },
  minerai: { M1: { x: 103909, y: 9463, z: 18800 }, M2: { x: 106600, y: 9700, z: 18600 }, M3: { x: 108500, y: 7500, z: 18300 }, x: 108500, zN: 18200, zO: 17800 },
  eauPrise: 'eau e4 couloir 13',
  acide: { yC: -15450, xC: 79500, xO: 53300, yT: -10100, z: 18000 },
};
const FOREUSES = path.join(__dirname, 'foreuses-tour7-state.json');
const foreuse = (g, etat) => { try { return (JSON.parse(fs.readFileSync(etat ? path.join(__dirname, etat) : FOREUSES, 'utf8'))[g] || {}).foreuse || null; } catch (e) { return null; } };

// sortie d'une foreuse : posee (connecteur relu en jeu) ou, a blanc, hologramme de la pose sur le gisement et decalage de la
// sortie releve sur une foreuse Mk3 existante (repere local)
async function sortieForeuse(g, capMonde, etat) {
  const f = foreuse(g, etat);
  if (f) { const o = (await call('connections', f)).find((c) => /Output/.test(c.name)); return { actor: f, name: o.name, pos: o.location, n: o.normal }; }
  const node = PRE + 'BP_ResourceNode' + g, at = (await call('pose', node)).location;
  // meme pose que foreuses.js : la molette vaut le cap de la sortie moins 90 deg
  const r = await call('buildAim', 'Recipe_MinerMk3_C', { x: at.x, y: at.y, z: at.z + 1000 }, at, { dryRun: true, onActor: node, scrollRotation: capMonde - 90 });
  if (!r.hologram) throw new Error('foreuse ' + g + ' : pas d\'hologramme a blanc (' + JSON.stringify(r.blocking || []) + ')');
  const ex = ((await call('scan', 'Build_MinerMk3_C', null, 0, 1, {})).items || [])[0];
  const pose = await call('pose', ex.path), o = (await call('connections', ex.path)).find((c) => /Output/.test(c.name));
  const y0 = (pose.rotation.yaw * Math.PI) / 180, rel = { x: o.location.x - pose.location.x, y: o.location.y - pose.location.y, z: o.location.z - pose.location.z };
  const loc = { x: rel.x * Math.cos(-y0) - rel.y * Math.sin(-y0), y: rel.x * Math.sin(-y0) + rel.y * Math.cos(-y0), z: rel.z };
  const h = r.hologram, y1 = (h.rotation.yaw * Math.PI) / 180;
  const pos = { x: h.location.x + loc.x * Math.cos(y1) - loc.y * Math.sin(y1), y: h.location.y + loc.x * Math.sin(y1) + loc.y * Math.cos(y1), z: h.location.z + loc.z };
  const nl = { x: o.normal.x * Math.cos(-y0) - o.normal.y * Math.sin(-y0), y: o.normal.x * Math.sin(-y0) + o.normal.y * Math.cos(-y0) };
  const n = { x: nl.x * Math.cos(y1) - nl.y * Math.sin(y1), y: nl.x * Math.sin(y1) + nl.y * Math.cos(y1), z: 0 };
  P.PLAN['foreuse ' + g] = { recipe: 'Recipe_MinerMk3_C', at: h.location, yaw: h.rotation.yaw, blocking: r.blocking || [] };
  return { actor: P.planRef('foreuse ' + g), name: o.name, pos, n };
}
// pompe a petrole sur un gisement (posee : connecteur relu ; a blanc : hologramme et decalage de la sortie releve sur une
// pompe existante), a 250 % ; la molette vaut le cap de la sortie moins 90 deg (pompes A et B de la pile NE)
async function pompePetrole(cle, g, capMonde) {
  const node = PRE + g;
  return extracteur(cle, 'Recipe_OilPump_C', NE().actors['petrole pompe A'], async () => {
    const at = (await call('pose', node)).location;
    return call('buildAim', 'Recipe_OilPump_C', { x: at.x, y: at.y, z: at.z + 1000 }, at, { dryRun: DRY, onActor: node, scrollRotation: capMonde - 90 });
  });
}
// extracteur d'eau au point (xy) du lac, sortie au cap local capL : la molette vaut le cap monde de la sortie + 90 deg
// (extracteurs de la pile NE : molette 270, sortie a l'ouest du monde)
async function extracteurEau(cle, xy, capL) {
  return extracteur(cle, 'Recipe_WaterPump_C', NE().actors['eau extracteur 107000'], () =>
    call('buildAim', 'Recipe_WaterPump_C', { x: xy.x, y: xy.y, z: EA.ZW + 1000 }, { x: xy.x, y: xy.y, z: EA.ZW - 85 }, { dryRun: DRY, onActor: EA.vol, scrollRotation: Math.round(capL + R.axe + 90) }));
}
// pose d'un extracteur (pose : fonction d'appel buildAim) a 250 % ; rend sa sortie de tuyau. A blanc : hologramme, et
// decalage de la sortie releve sur un extracteur existant de la meme classe (ref)
async function extracteur(cle, recipe, ref, pose) {
  if (!st.actors[cle]) {
    const r = await pose();
    P.report(cle, r);
    if (DRY) {
      if (!r.hologram) throw new Error(cle + ' : pas d\'hologramme a blanc');
      const pr = await call('pose', ref), o = (await call('connections', ref)).find((c) => /Pipe/.test(c.name));
      const y0 = (pr.rotation.yaw * Math.PI) / 180, rel = { x: o.location.x - pr.location.x, y: o.location.y - pr.location.y, z: o.location.z - pr.location.z };
      const loc = { x: rel.x * Math.cos(-y0) - rel.y * Math.sin(-y0), y: rel.x * Math.sin(-y0) + rel.y * Math.cos(-y0), z: rel.z };
      const h = r.hologram, y1 = (h.rotation.yaw * Math.PI) / 180;
      const pos = { x: h.location.x + loc.x * Math.cos(y1) - loc.y * Math.sin(y1), y: h.location.y + loc.x * Math.sin(y1) + loc.y * Math.cos(y1), z: h.location.z + loc.z };
      const nl = { x: o.normal.x * Math.cos(-y0) - o.normal.y * Math.sin(-y0), y: o.normal.x * Math.sin(-y0) + o.normal.y * Math.cos(-y0) };
      const n = { x: nl.x * Math.cos(y1) - nl.y * Math.sin(y1), y: nl.x * Math.sin(y1) + nl.y * Math.cos(y1), z: 0 };
      P.PLAN[cle] = { recipe, at: h.location, yaw: h.rotation.yaw, blocking: r.blocking || [] };
      return { actor: P.planRef(cle), name: o.name, pos, n };
    }
    st.actors[cle] = r.actor; save();
  }
  const a = st.actors[cle], m = await call('machine', a);
  if (!(m.pendingPotential >= 2.49)) {
    if ((m.powerShards || 0) < 3) await call('addShards', a, 3 - (m.powerShards || 0));
    const s = await call('setClock', a, 2.5);
    console.log(cle.padEnd(44), 'cadence', s.pendingPotential, 'eclats', s.powerShards);
  }
  const o = (await call('connections', a)).find((c) => /Pipe/.test(c.name));
  return { actor: a, name: o.name, pos: o.location, n: o.normal };
}
// ligne de jonctions a plat (cap 0 : 0 ouest, 1 est, 2 sud, 3 nord) le long d'un axe, de (de) vers les points (pts),
// relais tous les 45 m au plus, coins aux points ; rend [derniere jonction, connecteur de sortie] (sortie : sens de sortie
// du dernier point, par defaut tout droit) et la liste des jonctions par point. de = [acteur, connecteur]
const CX = { E: ['Connection0', 'Connection1'], O: ['Connection1', 'Connection0'], S: ['Connection3', 'Connection2'], N: ['Connection2', 'Connection3'] };
async function ligneJonctions(nom, de, depart, pts, z, sortie) {
  const sensDe = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
  const segs = pts.map((p, k) => ({ a: k ? pts[k - 1] : depart, b: p })).map((s) => Object.assign(s, { sens: sensDe(s.a, s.b) }));
  let prev = de, i = 0;
  const aux = {};
  for (let k = 0; k < segs.length; k++) {
    const { a, b, sens } = segs[k], suite = k + 1 < segs.length ? segs[k + 1].sens : sortie || sens;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4500));
    for (let j = 1; j <= n; j++) {
      const q = { x: Math.round(a.x + ((b.x - a.x) * j) / n), y: Math.round(a.y + ((b.y - a.y) * j) / n), z };
      const J = await P.build(nom + ' ' + ++i, REC.junction, q, 0);
      await P.link(nom + ' > ' + i, REC.pipe, prev[0], prev[1], J, CX[sens][0]);
      prev = [J, CX[j === n ? suite : sens][1]];
      aux[q.x + ',' + q.y] = J;
    }
  }
  return { fin: prev, aux };
}
// colonne debout de (bas) a (haut) en (x, y) : relais tous les 45 m au plus (axe EO) ; rend le dernier relais (connecteur
// haut libre) ; bas = [acteur, connecteur] qui entre par le bas du premier relais
async function colonneDebout(nom, xy, z0, z1, bas) {
  const n = Math.max(1, Math.ceil((z1 - z0) / 4500));
  let prev = bas;
  for (let i = 1; i < n; i++) {
    const J = await P.debout(nom + ' relais ' + i, { x: xy.x, y: xy.y, z: Math.round(z0 + (i * (z1 - z0)) / n) }, 'EO');
    await P.link(nom + ' > relais ' + i, REC.pipe, prev[0], prev[1], J, DEBOUT.EO.B);
    prev = [J, DEBOUT.EO.H];
  }
  return prev;
}
// colonne a une foreuse : fusionneurs empiles 5 m devant la sortie, caps alternes (le jeu les relie par des ascenseurs
// entre connecteurs empiles du meme cote), jusqu'a z ; rend le fusionneur du haut et son cap. 5 m et non 3 comme a la pile
// NE : a 3 m, le pied empietait sur la marge souple de la foreuse S181 E206 (refus du jeu a la pose, 26/11/2026)
async function colonneForeuse(nom, S, z, nLifts, d = 500) {
  const cap0 = Math.round((Math.atan2(S.n.y, S.n.x) * 180) / Math.PI);
  const c = { x: Math.round(S.pos.x + d * S.n.x), y: Math.round(S.pos.y + d * S.n.y) }, z0 = Math.round(S.pos.z);
  const key = (i) => nom + ' foreuse colonne ' + i, capI = (i) => (i % 2 === 0 ? cap0 : ((cap0 + 360) % 360) - 180);
  for (let i = 0; i <= nLifts; i++) await P.build(key(i), REC.merger, { x: c.x, y: c.y, z: Math.round(z0 + (i * (z - z0)) / nLifts) }, capI(i));
  await P.link(nom + ' foreuse > colonne', REC.belt, S.actor, S.name, A(key(0)), 'Input1');
  for (let i = 1; i <= nLifts; i++) await P.link(key(i - 1) + ' > ' + i, REC.lift, A(key(i - 1)), 'Output1', A(key(i)), 'Input1', { snapTolerance: 400 });
  return { top: A(key(nLifts)), x: c.x, y: c.y, cap: capI(nLifts), z0 };
}
// relais en l'air d'un convoyeur droit de (a) a (b), a la hauteur z : fusionneurs tous les 45 m au plus, cap du trajet ;
// rend [premier, dernier] ; de / nomDe : bout amont (entre dans le premier par l'arriere)
async function relaisDroit(nom, a, b, z, de, nomDe) {
  const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(L / 4500)), cap = Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
  let prev = de, prevN = nomDe;
  const out = [];
  for (let i = 1; i <= n; i++) {
    const p = { x: Math.round(a.x + ((b.x - a.x) * i) / n), y: Math.round(a.y + ((b.y - a.y) * i) / n), z };
    const M = await P.build(nom + ' ' + i, REC.merger, p, cap);
    if (prev) await P.link(nom + ' ' + (i === 1 ? 'entree' : i - 1 + ' > ' + i), REC.belt, prev, prevN, M, 'Input1');
    prev = M; prevN = 'Output1'; out.push(M);
  }
  return out;
}
// montee de 4 etages : repartiteurs empiles en (x, y), caps -90 (e1, e3) et 180 (e2, e4), ascenseur de chaque repartiteur
// vers le suivant par le cote empile (cap -90 : est ; cap 180 : sud) ; rend, par etage, la sortie vers le nord
async function montee(nom, x, y, zDe) {
  const capE = (L) => (L.k % 2 === 0 ? -90 : 180), out = {};
  for (const L of NIV) await P.build(nom + ' montee ' + L.nom, REC.splitter, { x, y, z: zDe(L) }, capE(L));
  for (let k = 1; k < NIV.length; k++) {
    const a = NIV[k - 1], b = NIV[k];
    await P.link(nom + ' montee ' + a.nom + ' > ' + b.nom, REC.lift, A(nom + ' montee ' + a.nom), 'Output' + side(capE(a), capE(a) === -90 ? 'E' : 'S'), A(nom + ' montee ' + b.nom), 'Input1', { snapTolerance: 400 });
  }
  for (const L of NIV) out[L.nom] = [A(nom + ' montee ' + L.nom), capE(L) === -90 ? 'Output1' : 'Output' + side(180, 'N')];
  return out;
}

const PHASES = {
  async charbon() {
    etiquettes(TAG, 'circuit:charbon-tour7', 'role:ligne');
    const S = await sortieForeuse(CH.g, CH.capMonde);
    console.log('sortie de la foreuse (repere local) : (' + Math.round(S.pos.x) + ' ; ' + Math.round(S.pos.y) + ') a ' + (S.pos.z / 100).toFixed(1) + ' m, vers (' + S.n.x.toFixed(2) + ' ; ' + S.n.y.toFixed(2) + ')');
    const nL = Math.max(1, Math.ceil((CH.zLigne - S.pos.z) / 4700));
    const C = await colonneForeuse('charbon', S, CH.zLigne, nL);
    // repartiteur de la tour de 8 : en haut de la colonne, sortie avant vers la tour de 7 (nord), une sortie laterale libre
    const capN = -90;
    if (((C.cap % 360) + 360) % 360 !== 270) throw new Error('charbon : le haut de la colonne ne sort pas au nord (cap ' + C.cap + ')');
    const SP = await P.build('charbon partage tour 8', REC.splitter, { x: C.x, y: C.y - 500, z: CH.zLigne }, capN);
    await P.link('charbon colonne > partage', REC.belt, C.top, 'Output1', SP, 'Input1');
    // vers le nord jusqu'au cote sud de la tour, puis l'est, puis le nord jusqu'au fusionneur bas (entree est)
    const N1 = await relaisDroit('charbon nord', { x: C.x, y: C.y - 500 }, { x: C.x, y: CH.ySud }, CH.zLigne, SP, 'Output1');
    const coinSE = await P.build('charbon coin sud', REC.merger, { x: CH.xEst, y: CH.ySud, z: CH.zLigne }, -90);
    const E1 = await relaisDroit('charbon est', { x: C.x, y: CH.ySud }, { x: CH.xEst - 4500, y: CH.ySud }, CH.zLigne, N1[N1.length - 1], 'Output1');
    await P.link('charbon est > coin sud', REC.belt, E1[E1.length - 1], 'Output1', coinSE, 'Input' + side(-90, 'W'));
    const N2 = await relaisDroit('charbon face est', { x: CH.xEst, y: CH.ySud }, { x: CH.xEst, y: CH.col.y }, CH.zLigne, coinSE, 'Output1');
    const BAS = await P.build('charbon bas', REC.merger, { x: CH.col.x, y: CH.col.y, z: CH.zLigne }, 90);
    await P.link('charbon face est > bas', REC.belt, N2[N2.length - 1], 'Output1', BAS, 'Input' + side(90, 'E'));
    etiquettes(TAG, 'circuit:charbon-tour7', 'role:montee');
    const M = await montee('charbon', CH.col.x, CH.col.y, CH.monteeZ);
    await P.link('charbon bas > montee e1', REC.lift, BAS, 'Output1', A('charbon montee e1'), 'Input1', { snapTolerance: 400 });
    for (const L of NIV) {
      const c = (s) => 'charbon ' + s + ' ' + L.nom, z = CH.monteeZ(L);
      const CO = await P.build(c('coin'), REC.merger, { x: CH.col.x, y: CH.coinY, z }, 180);
      const RE = await P.build(c('relais'), REC.merger, { x: CH.relaisX, y: CH.coinY, z }, 180);
      await P.link(c('montee > coin'), REC.belt, M[L.nom][0], M[L.nom][1], CO, 'Input' + side(180, 'S'));
      await P.link(c('coin > relais'), REC.belt, CO, 'Output1', RE, 'Input1');
      await P.link(c('relais > tete'), REC.belt, RE, 'Output1', tete(L, 'charbon N 0'), 'Input1');
    }
  },
  // courant de la foreuse : deux poteaux Mk3 depuis le poteau « arrivee 1 » de la tour (colonne d'arrivee, 140 m) : P1 en
  // l'air au sud-est de l'arrivee, P2 pres de la foreuse ; cables de 70 m au plus
  async charbonCourant() {
    etiquettes(TAG, 'circuit:charbon-tour7', 'role:courant');
    const S = await sortieForeuse(CH.g, CH.capMonde);
    const P1 = await P.build('poteau charbon 1', REC.pole, { x: 70000, y: 6000, z: 15000 }, 0);
    const P2 = await P.build('poteau charbon 2', REC.pole, { x: Math.round(S.pos.x) + 1000, y: Math.round(S.pos.y) - 500, z: Math.round(S.pos.z) + 600 }, 0);
    const arr = tour().actors['poteau arrivee 1'];
    await P.cables([[P1, arr], [P2, P1], [P2, S.actor]], (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
  },
  async charbonEssai() { await PHASES.charbon(); await PHASES.charbonCourant(); if (DRY) await P.controle(); },
  async soufre() {
    etiquettes(TAG, 'circuit:soufre-tour7', 'role:ligne');
    const S = await sortieForeuse(SO.g, 0, SO.etat);
    if (P.isPlan(S.actor)) throw new Error('soufre : foreuse de la pile NE introuvable');
    console.log('sortie de la foreuse (repere local) : (' + Math.round(S.pos.x) + ' ; ' + Math.round(S.pos.y) + ') a ' + (S.pos.z / 100).toFixed(1) + ' m, vers (' + S.n.x.toFixed(2) + ' ; ' + S.n.y.toFixed(2) + ')');
    // nombre d'ascenseurs : 47 m au plus chacun, et un haut de colonne qui sort vers la tour (caps alternes)
    const vers = { x: SO.coin.x - S.pos.x, y: SO.coin.y - S.pos.y }, dot0 = vers.x * S.n.x + vers.y * S.n.y;
    let nL = Math.max(1, Math.ceil((SO.zLigne - S.pos.z) / 4700));
    if ((nL % 2 === 0) !== (dot0 > 0)) nL++;
    const C = await colonneForeuse('soufre', S, SO.zLigne, nL);
    // diagonale arretee 15 m avant le coin (le dernier relais au coin meme chevauchait le fusionneur du coin), puis entree
    // laterale est du coin, tourne au nord
    const CC = { x: SO.coin.x, y: SO.coin.y + 300 }, dl = Math.hypot(C.x - CC.x, C.y - CC.y);
    const fin = { x: Math.round(CC.x + ((C.x - CC.x) * 1500) / dl), y: Math.round(CC.y + ((C.y - CC.y) * 1500) / dl) };
    const L1 = await relaisDroit('soufre ligne', { x: C.x, y: C.y }, fin, SO.zLigne, C.top, 'Output1');
    const dernier = L1[L1.length - 1];
    const CO = await P.build('soufre coin sud', REC.merger, { x: CC.x, y: CC.y, z: SO.zLigne }, -90);
    await P.link('soufre ligne > coin', REC.belt, dernier, 'Output1', CO, 'Input' + side(-90, 'E'));
    const N = await relaisDroit('soufre face est', { x: SO.coin.x, y: SO.coin.y + 300 }, { x: SO.col.x, y: SO.col.y + 1500 }, SO.zLigne, CO, 'Output1');
    etiquettes(TAG, 'circuit:soufre-tour7', 'role:montee');
    const M = await montee('soufre', SO.col.x, SO.col.y, SO.monteeZ);
    await P.link('soufre face est > montee e1', REC.belt, N[N.length - 1], 'Output1', A('soufre montee e1'), 'Input1');
    for (const L of NIV) {
      const c = (s) => 'soufre ' + s + ' ' + L.nom, z = L.Z1 + 100;
      const VT = await P.build(c('vers T'), REC.splitter, { x: SO.col.x, y: SO.versT, z }, -90);
      const VN = await P.build(c('vers N'), REC.splitter, { x: SO.col.x, y: SO.versN, z }, -90);
      await P.link(c('montee > vers T'), REC.belt, M[L.nom][0], M[L.nom][1], VT, 'Input1');
      await P.link(c('vers T > tete'), REC.belt, VT, 'Output' + side(-90, 'W'), tete(L, 'soufre T 0'), 'Input1');
      await P.link(c('vers T > vers N'), REC.belt, VT, 'Output1', VN, 'Input1');
      await P.link(c('vers N > tete'), REC.belt, VN, 'Output' + side(-90, 'W'), tete(L, 'soufre N 0'), 'Input1');
    }
  },
  async soufreEssai() { await PHASES.soufre(); if (DRY) await P.controle(); },
  // petrole : pompe S203 et sa colonne, raccords des colonnes A et B de la grotte, 3 tuyaux par la bande ouest et le couloir
  // nord, liens au relais x 76 500, montees au coin nord-est, descente de la bande est a la hauteur de chaque tete
  async petrole() {
    const src = await loadArea(R.zone({ x0: 32000, y0: -17500, x1: 80000, y1: 500 }));
    try {
      const ne = NE(), o = PE.o, zT = (e) => NIV.find((L) => L.nom === e).Z1 + 2200;
      // o3 : pompe neuve, colonne au gisement, ligne vers la bande ouest
      etiquettes(TAG, 'circuit:petrole-tour7', 'role:pompe-petrole');
      const S = await pompePetrole('petrole pompe S203', PE.S203, PE.capMonde);
      console.log('sortie de la pompe S203 (repere local) : (' + Math.round(S.pos.x) + ' ; ' + Math.round(S.pos.y) + ') a ' + (S.pos.z / 100).toFixed(1) + ' m, vers (' + S.n.x.toFixed(2) + ' ; ' + S.n.y.toFixed(2) + ')');
      if (S.n.x < 0.9) throw new Error('pompe S203 : sortie pas vers l\'est du montage');
      etiquettes(TAG, 'circuit:petrole-tour7', 'role:colonne');
      const pied = { x: Math.round(S.pos.x + 600 * S.n.x), y: Math.round(S.pos.y + 600 * S.n.y), z: Math.round(S.pos.z) };
      const PD = await P.debout('petrole o3 pied', pied, 'EO');
      await P.link('petrole o3 pompe > pied', REC.pipe, S.actor, S.name, PD, DEBOUT.EO.O);
      const c3 = await colonneDebout('petrole o3 colonne', pied, pied.z, PE.z, [PD, DEBOUT.EO.H]);
      const H3 = await P.debout('petrole o3 haut', { x: pied.x, y: pied.y, z: PE.z }, 'EO');
      await P.link('petrole o3 colonne > haut', REC.pipe, c3[0], c3[1], H3, DEBOUT.EO.B);
      etiquettes(TAG, 'circuit:petrole-tour7', 'role:couloir');
      const nord = (y) => PE.xsNord.map((x) => ({ x, y }));
      const L3 = await ligneJonctions('petrole o3', [H3, DEBOUT.EO.E], pied, [{ x: o.o3.xO, y: pied.y }, { x: o.o3.xO, y: o.o3.yN }, ...nord(o.o3.yN)], PE.z, 'E');
      // o1 : du connecteur ouest du relais A de 135 m, decale a l'ouest de la tour, monte a 176 m, puis nord et est
      etiquettes(TAG, 'circuit:petrole-tour7', 'role:colonne');
      const PA = await P.debout('petrole o1 pied', { x: PE.o1Pied.x, y: PE.o1Pied.y, z: 13500 }, 'EO');
      await P.link('petrole o1 A > pied', REC.pipe, ne.actors['petrole A colonne 135'], 'Connection0', PA, DEBOUT.EO.E);
      const H1 = await P.debout('petrole o1 ouest haut', { x: PE.o1Pied.x, y: PE.o1Pied.y, z: PE.z }, 'NS');
      await P.link('petrole o1 pied > haut', REC.pipe, PA, DEBOUT.EO.H, H1, DEBOUT.NS.B);
      etiquettes(TAG, 'circuit:petrole-tour7', 'role:couloir');
      const L1 = await ligneJonctions('petrole o1', [H1, DEBOUT.NS.N], PE.o1Pied, [{ x: o.o1.xO, y: o.o1.yN }, ...nord(o.o1.yN)], PE.z, 'E');
      // o2 : du connecteur est du haut B (178 m), puis nord et est
      const D2 = await P.build('petrole o2 depart', REC.junction, { x: PE.o2Depart.x, y: PE.o2Depart.y, z: PE.z }, 0);
      await P.link('petrole o2 B > depart', REC.pipe, ne.actors['petrole B haut'], 'Connection1', D2, 'Connection0');
      const L2 = await ligneJonctions('petrole o2', [D2, 'Connection3'], PE.o2Depart, [{ x: o.o2.xO, y: o.o2.yN }, ...nord(o.o2.yN)], PE.z, 'E');
      // liens entre les trois tuyaux au relais x 76 500 (du sud au nord : o1 -> o2 -> o3)
      const J = (L, oo) => L.aux[PE.xLien + ',' + oo.yN];
      await P.link('petrole lien o1 > o2', REC.pipe, J(L1, o.o1), 'Connection3', J(L2, o.o2), 'Connection2');
      await P.link('petrole lien o2 > o3', REC.pipe, J(L2, o.o2), 'Connection3', J(L3, o.o3), 'Connection2');
      // montees au coin nord-est, puis la bande est vers le sud a la hauteur de chaque tete, et la tete par l'est
      etiquettes(TAG, 'circuit:petrole-tour7', 'role:montee');
      for (const [id, L] of [['o1', L1], ['o2', L2], ['o3', L3]]) {
        const oo = o[id], xy = { x: oo.xE, y: oo.yN }, pre = 'petrole ' + id + ' ';
        const CB = await P.debout(pre + 'coin bas', { x: xy.x, y: xy.y, z: PE.z }, 'EO');
        await P.link(pre + 'nord > coin bas', REC.pipe, L.fin[0], L.fin[1], CB, DEBOUT.EO.O);
        let bas = [CB, DEBOUT.EO.H], z0 = PE.z;
        for (const e of oo.etages) {
          const z = zT(e), c = await colonneDebout(pre + 'montee ' + e, xy, z0, z, bas);
          const CT = await P.debout(pre + 'coin ' + e, { x: xy.x, y: xy.y, z }, 'NS');
          await P.link(pre + 'montee ' + e + ' > coin', REC.pipe, c[0], c[1], CT, DEBOUT.NS.B);
          const D = await ligneJonctions(pre + 'est ' + e, [CT, DEBOUT.NS.S], xy, [{ x: xy.x, y: PE.yTete }], z, 'O');
          await P.link(pre + 'est ' + e + ' > tete', REC.pipe, D.fin[0], D.fin[1], tete(NIV.find((N) => N.nom === e), 'petrole 73200'), 'Connection1');
          bas = [CT, DEBOUT.NS.H]; z0 = z;
        }
      }
    } finally { await call('streamingSourceRemove', src); }
  },
  // pompes Mk2 sur les tuyaux poses : colonne de S203 ; montee de o1 a l'ouest (la derniere pompe de la colonne A, a
  // 129 m, ne porte qu'a 179 m) ; montees du coin nord-est (o2 depuis la derniere pompe de la colonne B, o3 depuis sa colonne)
  async petroleRelais() {
    etiquettes(TAG, 'circuit:petrole-tour7', 'role:pompe');
    const ne = NE(), zT = (e) => NIV.find((L) => L.nom === e).Z1 + 2200;
    const haut = async (re, etat) => {
      let z = null;
      for (const [k, a] of Object.entries(etat.actors).filter(([k]) => re.test(k))) {
        try { await call('pose', a); } catch (e) { continue; }       // pompe demontee avec le haut de la colonne A
        if (etat.pompesZ && etat.pompesZ[k] != null) z = Math.max(z == null ? -1e9 : z, etat.pompesZ[k]);
      }
      if (z == null) throw new Error('aucune pompe relevee pour ' + re);
      return z;
    };
    const pied = (await call('pose', st.actors['petrole o3 pied'])).location;
    await P.pompesColonne('petrole o3 colonne', pied, pied.z, pied.z + 1000, PE.z);
    await P.pompesColonne('petrole o1 ouest', PE.o1Pied, 13500, (await haut(/^petrole A colonne pompe \d+$/, ne)) + 5000, zT('e1'));
    await P.pompesColonne('petrole o2 montee', { x: PE.o.o2.xE, y: PE.o.o2.yN }, PE.z, (await haut(/^petrole B colonne pompe \d+$/, ne)) + 5000, zT('e2'));
    await P.pompesColonne('petrole o3 montee', { x: PE.o.o3.xE, y: PE.o.o3.yN }, PE.z, (await haut(/^petrole o3 colonne pompe \d+$/, st)) + 5000, zT('e4'));
  },
  // courant : poteaux du coin nord-est (depuis les poteaux F des etages 2 et 4 de la tour), chaine de la colonne de S203
  // (depuis le poteau P2 de la grotte, chaine de la pile NE raccordee au reseau principal) ; pompes au poteau le plus proche
  // avec une place (65 m au plus), la pompe de o1 a l'ouest au poteau P4 de la grotte
  async petroleCourant() {
    etiquettes(TAG, 'circuit:petrole-tour7', 'role:courant');
    const ne = NE();
    const POS = { 'NE bas': { x: 79000, y: -14000, z: 21000 }, 'NE haut': { x: 79000, y: -14000, z: 29000 },
      O1: { x: 47000, y: -5400, z: 6500 }, O2: { x: 41500, y: -5400, z: 6500 },
      'S203 1': { x: 35500, y: -5400, z: -5500 }, 'S203 2': { x: 35500, y: -5400, z: 500 }, 'S203 3': { x: 35500, y: -5400, z: 6500 }, 'S203 4': { x: 35500, y: -5400, z: 12500 } };
    const src = await loadArea(R.zone({ x0: 32000, y0: -17500, x1: 80000, y1: 500 }));
    try {
      for (const [k, at] of Object.entries(POS)) await P.build('poteau petrole ' + k, REC.pole, at, 0);
      const p = (n) => A('poteau petrole ' + n), T = tour().actors;
      const plan = [[p('NE bas'), T['poteau e2 F']], [p('NE haut'), T['poteau e4 F']], [p('O1'), ne.actors['poteau petrole P2']], [p('O2'), p('O1')],
        [p('S203 3'), p('O2')], [p('S203 2'), p('S203 3')], [p('S203 1'), p('S203 2')], [p('S203 4'), p('S203 3')], [p('S203 1'), A('petrole pompe S203')]];
      if (!DRY) {
        const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at })).concat([{ a: ne.actors['poteau petrole P4'], at: (await call('pose', ne.actors['poteau petrole P4'])).location }]);
        const count = {}, pole = (x) => /PowerPole/.test(String(x));
        const nb = async (act) => (count[act] == null ? (count[act] = (await call('power', act)).wires) : count[act]);
        // cables deja comptes en jeu, plus ceux du plan pas encore poses
        for (const [a, b] of plan) { await nb(a); if (pole(b)) await nb(b); }
        for (const [a, b] of plan) if (!st.wires[short(a) + ' > ' + short(b)]) { count[a]++; if (pole(b)) count[b]++; }
        for (const [key, act] of Object.entries(st.actors).filter(([k]) => /^petrole o\d .*pompe \d+$/.test(k))) {
          if (Object.keys(st.wires).some((w) => w.endsWith('> ' + short(act)))) continue;
          const l = (await call('pose', act)).location;
          const cs = cand.map((c) => ({ a: c.a, d: Math.hypot(c.at.x - l.x, c.at.y - l.y, c.at.z - l.z) })).filter((c) => c.d < 6500).sort((u, v) => u.d - v.d);
          let ok = null;
          for (const c of cs) if ((await nb(c.a)) < 10) { ok = c; break; }
          if (!ok) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
          plan.push([ok.a, act]); count[ok.a]++;
        }
      }
      await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
    } finally { await call('streamingSourceRemove', src); }
  },
  async petroleEssai() { await PHASES.petrole(); await PHASES.petroleCourant(); if (DRY) await P.controle(); },
  // eau : extracteurs, colonnes, couloirs A et B, bande est, montees et tetes
  async eau() {
    const src = await loadArea(R.zone({ x0: 22000, y0: -19000, x1: 80000, y1: 500 }));
    try {
      for (const C of [EA.A, EA.B]) {
        const ny = Math.sin((C.cap * Math.PI) / 180);
        for (const [e, xs] of Object.entries(C.tuyaux)) {
          const z = EA.z[e], pre = 'eau ' + e + ' ', L = NIV.find((N) => N.nom === e), zt = L.Z1 + 500, hauts = [];
          for (const x of xs) {
            etiquettes(TAG, 'circuit:eau-tour7', 'role:extracteur');
            const S = await extracteurEau(pre + 'extracteur ' + x, { x, y: C.y - ny * 680 }, C.cap);
            if (Math.abs(S.pos.x - x) > 150 || Math.abs(S.pos.y + 220 * S.n.y - C.y) > 150 || Math.abs(S.n.y - ny) > 0.1) {
              throw new Error(pre + 'extracteur ' + x + ' : sortie en (' + Math.round(S.pos.x) + ' ; ' + Math.round(S.pos.y) + ') vers ' + S.n.y.toFixed(2) + ', colonne attendue en y ' + C.y);
            }
            etiquettes(TAG, 'circuit:eau-tour7', 'role:colonne');
            const pied = { x, y: C.y, z: Math.round(S.pos.z) };
            const PD = await P.debout(pre + 'pied ' + x, pied, 'NS');
            await P.link(pre + 'extracteur > pied ' + x, REC.pipe, S.actor, S.name, PD, ny < 0 ? DEBOUT.NS.S : DEBOUT.NS.N);
            const c = await colonneDebout(pre + 'colonne ' + x, pied, pied.z, z, [PD, DEBOUT.NS.H]);
            const T = await P.debout(pre + 'haut ' + x, { x, y: C.y, z }, 'EO');
            await P.link(pre + 'colonne ' + x + ' > haut', REC.pipe, c[0], c[1], T, DEBOUT.EO.B);
            hauts.push(T);
          }
          for (let i = 1; i < hauts.length; i++) await P.link(pre + 'haut ' + xs[i - 1] + ' > ' + xs[i], REC.pipe, hauts[i - 1], DEBOUT.EO.E, hauts[i], DEBOUT.EO.O);
          etiquettes(TAG, 'circuit:eau-tour7', 'role:couloir');
          const xd = xs[xs.length - 1], yM = EA.montee[e], xR = EA.xRelais[C === EA.A ? 'A' : 'B'];
          const d = EA.descente[e], xF = d[d.length - 1], pts = [{ x: d[0], y: C.y }];
          if (d.length === 3) pts.push({ x: d[0], y: d[1] }, { x: d[2], y: d[1] });
          let fin;
          if (!yM) {
            // e1 : a la hauteur de sa tete, jusqu'au bout
            fin = (await ligneJonctions(pre + 'couloir', [hauts[hauts.length - 1], DEBOUT.EO.E], { x: xd, y: C.y }, pts.concat([{ x: xF, y: EA.yTete }, { x: xR, y: EA.yTete }]), z, 'O')).fin;
          } else {
            const D = await ligneJonctions(pre + 'couloir', [hauts[hauts.length - 1], DEBOUT.EO.E], { x: xd, y: C.y }, pts.concat([{ x: xF, y: yM - 1500 }]), z, 'S');
            etiquettes(TAG, 'circuit:eau-tour7', 'role:montee');
            const MB = await P.debout(pre + 'montee bas', { x: xF, y: yM, z }, 'NS');
            await P.link(pre + 'couloir > montee', REC.pipe, D.fin[0], D.fin[1], MB, DEBOUT.NS.N);
            const c = await colonneDebout(pre + 'montee', { x: xF, y: yM }, z, zt, [MB, DEBOUT.NS.H]);
            const MH = await P.debout(pre + 'montee haut', { x: xF, y: yM, z: zt }, 'NS');
            await P.link(pre + 'montee > haut', REC.pipe, c[0], c[1], MH, DEBOUT.NS.B);
            fin = (await ligneJonctions(pre + 'tete', [MH, DEBOUT.NS.S], { x: xF, y: yM }, [{ x: xF, y: EA.yTete }, { x: xR, y: EA.yTete }], zt, 'O')).fin;
          }
          await P.link(pre + '> tete', REC.pipe, fin[0], fin[1], tete(L, 'eau bas 71800'), 'Connection1');
        }
      }
    } finally { await call('streamingSourceRemove', src); }
  },
  // pompes Mk2 : chaque colonne depuis son extracteur ; montees de la bande est depuis la derniere pompe la plus basse des
  // colonnes de leur tuyau
  async eauRelais() {
    etiquettes(TAG, 'circuit:eau-tour7', 'role:pompe');
    for (const C of [EA.A, EA.B]) for (const [e, xs] of Object.entries(C.tuyaux)) {
      const pre = 'eau ' + e + ' ', hauts = [];
      for (const x of xs) {
        const pied = (await call('pose', st.actors[pre + 'pied ' + x])).location;
        // tuyau sans montee (e1 : le couloir est a la hauteur de la tete) : les colonnes portent 40 m au-dessus de la tete,
        // comme les montees (27/11/2026 : 2,7 m de marge sur la ligne des R de l'etage 1)
        await P.pompesColonne(pre + 'colonne ' + x, { x, y: C.y }, pied.z, pied.z + 1000, EA.z[e] + (EA.montee[e] ? 0 : 4000));
        hauts.push(Math.max(...Object.entries(st.pompesZ).filter(([k]) => k.startsWith(pre + 'colonne ' + x + ' pompe ')).map(([, v]) => v)));
      }
      // portee visee : 40 m au-dessus de la tete, comme a la tour de 8 (27/11/2026 : visee a la tete seule, la derniere
      // pompe des montees e2 et e3 laissait l'eau 7 et 12 m sous la ligne des R, 17 m au-dessus de la tete ; la colonne a
      // pompe Mk1 des R ne montait plus que 20-30 m3/min et l'etage tournait a 60 %)
      if (EA.montee[e]) await P.pompesColonne(pre + 'montee', { x: EA.descente[e][EA.descente[e].length - 1], y: EA.montee[e] }, EA.z[e], Math.min(...hauts) + 5000, NIV.find((N) => N.nom === e).Z1 + 500 + 4000);
    }
  },
  // courant : deux piles de poteaux entre les rangees du lac (depuis le poteau « S203 3 » du petrole), deux poteaux a l'est
  // des montees (depuis le poteau « extrants est » de la tour) ; extracteurs et pompes au poteau le plus proche avec une place
  async eauCourant() {
    etiquettes(TAG, 'circuit:eau-tour7', 'role:courant');
    const Z = [-6000, 0, 6000, 12000];
    const POS = { relais: { x: 33500, y: -10500, z: 6500 }, 'est bas': { x: 79300, y: -2500, z: 22000 }, 'est haut': { x: 79300, y: -2500, z: 28500 } };
    // trois piles (O, M, E) : avec deux, les extracteurs et les premieres pompes debordaient des poteaux du bas (26/11/2026)
    for (const [n, x] of [['O', 26500], ['M', 29000], ['E', 31500]]) for (const z of Z) POS['lac ' + n + ' ' + z / 100] = { x, y: -15700, z };
    const src = await loadArea(R.zone({ x0: 22000, y0: -19000, x1: 80000, y1: 500 }));
    try {
      for (const [k, at] of Object.entries(POS)) await P.build('poteau eau ' + k, REC.pole, at, 0);
      const p = (n) => A('poteau eau ' + n), T = tour().actors;
      const plan = [[p('relais'), A('poteau petrole S203 3')], [p('lac E 60'), p('relais')], [p('lac M 60'), p('lac E 60')], [p('lac O 60'), p('lac M 60')],
        [p('est bas'), T['poteau extrants est']], [p('est haut'), p('est bas')]];
      for (const n of ['O', 'M', 'E']) { plan.push([p('lac ' + n + ' 0'), p('lac ' + n + ' 60')], [p('lac ' + n + ' -60'), p('lac ' + n + ' 0')], [p('lac ' + n + ' 120'), p('lac ' + n + ' 60')]); }
      if (!DRY) {
        const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
        const count = {}, pole = (x) => /PowerPole/.test(String(x));
        const nb = async (act) => (count[act] == null ? (count[act] = (await call('power', act)).wires) : count[act]);
        for (const [a, b] of plan) { await nb(a); if (pole(b)) await nb(b); }
        for (const [a, b] of plan) if (!st.wires[short(a) + ' > ' + short(b)]) { count[a]++; if (pole(b)) count[b]++; }
        for (const [key, act] of Object.entries(st.actors).filter(([k]) => /^eau e\d (extracteur \d+|.*pompe \d+)$/.test(k))) {
          if (Object.keys(st.wires).some((w) => w.endsWith('> ' + short(act)))) continue;
          const l = (await call('pose', act)).location;
          const cs = cand.map((c) => ({ a: c.a, d: Math.hypot(c.at.x - l.x, c.at.y - l.y, c.at.z - l.z) })).filter((c) => c.d < 6500).sort((u, v) => u.d - v.d);
          let ok = null;
          for (const c of cs) if ((await nb(c.a)) < 10) { ok = c; break; }
          if (!ok) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
          plan.push([ok.a, act]); count[ok.a]++;
        }
      }
      await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
    } finally { await call('streamingSourceRemove', src); }
  },
  async eauEssai() { await PHASES.eau(); await PHASES.eauCourant(); if (DRY) await P.controle(); },
  // azote des tetes : extracteurs des satellites 13, 7, 8, collecteur, colonne, ligne a 200 m, colonne de la tour, tetes
  async azote() {
    const src = await loadArea(R.zone({ x0: 74000, y0: -14000, x1: 120000, y1: -4000 }));
    try {
      const Z = AZ7, J = {}, X = {};
      for (const n of Z.sats) {
        etiquettes(TAG, 'circuit:azote-tour7', 'role:extracteur');
        const SAT = PRE + 'BP_FrackingSatellite' + n, at = (await call('pose', SAT)).location;
        X[n] = at.x;
        const S = await extracteur('azote extracteur ' + n, 'Recipe_FrackingExtractor_C', NE().actors['azote extracteur 11'], () =>
          call('buildAim', 'Recipe_FrackingExtractor_C', { x: at.x, y: at.y, z: at.z + 1500 }, at, { dryRun: DRY, onActor: SAT, scrollRotation: Math.round(-90 + R.axe) }));
        if (S.n.y > -0.9) throw new Error('azote extracteur ' + n + ' : sortie vers ' + JSON.stringify(S.n));
        etiquettes(TAG, 'circuit:azote-tour7', 'role:collecteur');
        J[n] = await P.build('azote collecteur ' + n, REC.junction, { x: Math.round(at.x), y: Z.yC, z: Z.zC }, 0);
        await P.link('azote extracteur > collecteur ' + n, REC.pipe, S.actor, S.name, J[n], 'Connection2');
      }
      // collecteur d'est en ouest (8 -> 7 -> 13), pied de la colonne a l'ouest
      const ord = [...Z.sats].sort((a, b) => X[b] - X[a]);
      for (let i = 1; i < ord.length; i++) await P.link('azote collecteur ' + ord[i - 1] + ' > ' + ord[i], REC.pipe, J[ord[i - 1]], 'Connection0', J[ord[i]], 'Connection1');
      etiquettes(TAG, 'circuit:azote-tour7', 'role:colonne');
      const PD = await P.debout('azote pied', { x: Z.col.x, y: Z.col.y, z: Z.zC }, 'EO');
      await P.link('azote collecteur > pied', REC.pipe, J[ord[ord.length - 1]], 'Connection0', PD, DEBOUT.EO.E);
      const c = await colonneDebout('azote colonne', Z.col, Z.zC, Z.z, [PD, DEBOUT.EO.H]);
      const HT = await P.debout('azote haut', { x: Z.col.x, y: Z.col.y, z: Z.z }, 'NS');
      await P.link('azote colonne > haut', REC.pipe, c[0], c[1], HT, DEBOUT.NS.B);
      etiquettes(TAG, 'circuit:azote-tour7', 'role:ligne');
      const L = await ligneJonctions('azote ligne', [HT, DEBOUT.NS.S], Z.col, [{ x: Z.col.x, y: Z.y }, { x: Z.xFin, y: Z.y }], Z.z, 'O');
      etiquettes(TAG, 'circuit:azote-tour7', 'role:montee');
      const T0 = await P.debout('azote tour', { x: Z.tour.x, y: Z.tour.y, z: Z.z }, 'EO');
      await P.link('azote ligne > tour', REC.pipe, L.fin[0], L.fin[1], T0, DEBOUT.EO.E);
      // etage 1 sous la ligne (167 m), etages 2 a 4 au-dessus
      const E1 = await P.debout('azote tete e1', { x: Z.tour.x, y: Z.tour.y, z: NIV[0].Z1 + 500 }, 'EO');
      await P.link('azote tour > e1', REC.pipe, T0, DEBOUT.EO.B, E1, DEBOUT.EO.H);
      await P.link('azote e1 > tete', REC.pipe, E1, DEBOUT.EO.O, tete(NIV[0], 'azote N 74400'), 'Connection1');
      let bas = [T0, DEBOUT.EO.H], z0 = Z.z;
      for (const Lv of NIV.slice(1)) {
        const z = Lv.Z1 + 500, cc = await colonneDebout('azote tour ' + Lv.nom, Z.tour, z0, z, bas);
        const E = await P.debout('azote tete ' + Lv.nom, { x: Z.tour.x, y: Z.tour.y, z }, 'EO');
        await P.link('azote tour > ' + Lv.nom, REC.pipe, cc[0], cc[1], E, DEBOUT.EO.B);
        await P.link('azote ' + Lv.nom + ' > tete', REC.pipe, E, DEBOUT.EO.O, tete(Lv, 'azote N 74400'), 'Connection1');
        bas = [E, DEBOUT.EO.H]; z0 = z;
      }
    } finally { await call('streamingSourceRemove', src); }
  },
  async azoteRelais() {
    etiquettes(TAG, 'circuit:azote-tour7', 'role:pompe');
    const z0 = (await call('pose', st.actors['azote pied'])).location.z;
    await P.pompesColonne('azote colonne', AZ7.col, z0, z0 + 1000, AZ7.z);
    const haut = Math.max(...Object.entries(st.pompesZ).filter(([k]) => /^azote colonne pompe /.test(k)).map(([, v]) => v));
    await P.pompesColonne('azote tour', AZ7.tour, AZ7.z, haut + 5000, NIV[3].Z1 + 500);
  },
  // courant : pile de poteaux a la colonne (depuis « poteau azote P2 » de la pile NE par un relais), un poteau aux
  // satellites ; pompes de la colonne de la tour aux poteaux F de la tour
  async azoteCourant() {
    etiquettes(TAG, 'circuit:azote-tour7', 'role:courant');
    const ne = NE(), T = tour().actors;
    const POS = { relais: { x: 114200, y: -8500, z: 13000 }, sats: { x: 117000, y: -10000, z: 1000 } };
    for (const z of [1000, 7000, 13000, 19000]) POS['colonne ' + z / 100] = { x: 114200, y: -13600, z };
    const src = await loadArea(R.zone({ x0: 74000, y0: -14000, x1: 120000, y1: -4000 }));
    try {
      for (const [k, at] of Object.entries(POS)) await P.build('poteau azote ' + k, REC.pole, at, 0);
      const p = (n) => A('poteau azote ' + n);
      const plan = [[p('relais'), ne.actors['poteau azote P2']], [p('colonne 130'), p('relais')], [p('colonne 70'), p('colonne 130')], [p('colonne 10'), p('colonne 70')],
        [p('colonne 190'), p('colonne 130')], [p('sats'), p('colonne 10')]];
      if (!DRY) {
        // pompes seulement : les extracteurs de satellite n'ont pas de connecteur electrique (pressuriseur)
        const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
        for (const k of ['poteau e1 F', 'poteau e2 F', 'poteau e3 F', 'poteau e4 F']) cand.push({ a: T[k], at: (await call('pose', T[k])).location });
        const count = {}, pole = (x) => /PowerPole/.test(String(x));
        const nb = async (act) => (count[act] == null ? (count[act] = (await call('power', act)).wires) : count[act]);
        for (const [a, b] of plan) { await nb(a); if (pole(b)) await nb(b); }
        for (const [a, b] of plan) if (!st.wires[short(a) + ' > ' + short(b)]) { count[a]++; if (pole(b)) count[b]++; }
        for (const [key, act] of Object.entries(st.actors).filter(([k]) => /^azote .*pompe \d+$/.test(k))) {
          if (Object.keys(st.wires).some((w) => w.endsWith('> ' + short(act)))) continue;
          const l = (await call('pose', act)).location;
          const cs = cand.map((c) => ({ a: c.a, d: Math.hypot(c.at.x - l.x, c.at.y - l.y, c.at.z - l.z) })).filter((c) => c.d < 6500).sort((u, v) => u.d - v.d);
          let ok = null;
          for (const c of cs) if ((await nb(c.a)) < 10) { ok = c; break; }
          if (!ok) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
          plan.push([ok.a, act]); count[ok.a]++;
        }
      }
      await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
    } finally { await call('streamingSourceRemove', src); }
  },
  async azoteEssai() { await PHASES.azote(); await PHASES.azoteCourant(); if (DRY) await P.controle(); },
  // soufre S220 E96 : foreuse et sa colonne, ligne, separation, coin nord-est, bande est, apports aux etages 3 et 4
  async soufre2() {
    const src = await loadArea(R.zone({ x0: -25000, y0: -60000, x1: 80000, y1: -4000 }));
    try {
      etiquettes(TAG, 'circuit:soufre2-tour7', 'role:foreuse');
      const node = PRE + 'BP_ResourceNode' + SO2.g, at = (await call('pose', node)).location;
      const capL = Math.round((Math.atan2(SO2.split.y - at.y, SO2.split.x - at.x) * 180) / Math.PI), capMonde = Math.round(capL + R.axe);
      let S;
      if (st.actors['soufre2 foreuse']) {
        const o = (await call('connections', st.actors['soufre2 foreuse'])).find((c) => /Output/.test(c.name));
        S = { actor: st.actors['soufre2 foreuse'], name: o.name, pos: o.location, n: o.normal };
      } else if (DRY) S = await sortieForeuse(SO2.g, capMonde);
      else {
        const r = await call('buildAim', 'Recipe_MinerMk3_C', { x: at.x, y: at.y, z: at.z + 1000 }, at, { onActor: node, scrollRotation: capMonde - 90 });
        P.report('soufre2 foreuse', r);
        st.actors['soufre2 foreuse'] = r.actor; save();
        const m = await call('machine', r.actor);
        if ((m.powerShards || 0) < 3) await call('addShards', r.actor, 3 - (m.powerShards || 0));
        await call('setClock', r.actor, 2.5);
        const o = (await call('connections', r.actor)).find((c) => /Output/.test(c.name));
        S = { actor: r.actor, name: o.name, pos: o.location, n: o.normal };
      }
      console.log('sortie de la foreuse S220 E96 (repere local) : (' + Math.round(S.pos.x) + ' ; ' + Math.round(S.pos.y) + ') a ' + (S.pos.z / 100).toFixed(1) + ' m, vers (' + S.n.x.toFixed(2) + ' ; ' + S.n.y.toFixed(2) + ')');
      etiquettes(TAG, 'circuit:soufre2-tour7', 'role:colonne');
      let nL = Math.max(1, Math.ceil((SO2.z - S.pos.z) / 4700));
      if (nL % 2) nL++;                              // haut de colonne sorti dans le sens de la foreuse (caps alternes)
      const C = await colonneForeuse('soufre2', S, SO2.z, nL, 700);   // a 5 m : 0,8 m dans la marge souple de la foreuse (essai a blanc)
      etiquettes(TAG, 'circuit:soufre2-tour7', 'role:ligne');
      // ligne jusqu'a 15 m de la separation, repartiteur au cap de la suite (sortie laterale sud libre : tour de 8)
      const sp = SO2.split, dl = Math.hypot(sp.x - C.x, sp.y - C.y), av = { x: Math.round(sp.x + ((C.x - sp.x) * 1500) / dl), y: Math.round(sp.y + ((C.y - sp.y) * 1500) / dl) };
      const L1 = await relaisDroit('soufre2 ligne', { x: C.x, y: C.y }, av, SO2.z, C.top, 'Output1');
      const capS = Math.round((Math.atan2(SO2.coin.y - sp.y, SO2.coin.x - sp.x) * 180) / Math.PI);
      const SP = await P.build('soufre2 separation tour 8', REC.splitter, { x: sp.x, y: sp.y, z: SO2.z }, capS);
      await P.link('soufre2 ligne > separation', REC.belt, L1[L1.length - 1], 'Output1', SP, 'Input1');
      const dc = Math.hypot(SO2.coin.x - sp.x, SO2.coin.y - sp.y), avC = { x: Math.round(SO2.coin.x - ((SO2.coin.x - sp.x) * 1500) / dc), y: Math.round(SO2.coin.y - ((SO2.coin.y - sp.y) * 1500) / dc) };
      const L2 = await relaisDroit('soufre2 nord', sp, avC, SO2.z, SP, 'Output1');
      const CO = await P.build('soufre2 coin nord-est', REC.merger, { x: SO2.coin.x, y: SO2.coin.y, z: SO2.z }, 90);
      await P.link('soufre2 nord > coin', REC.belt, L2[L2.length - 1], 'Output1', CO, 'Input' + side(90, 'W'));
      const L3 = await relaisDroit('soufre2 bande est', SO2.coin, { x: SO2.spl.x, y: SO2.spl.y - 1500 }, SO2.z, CO, 'Output1');
      etiquettes(TAG, 'circuit:soufre2-tour7', 'role:montee');
      const SPL = await P.build('soufre2 apport', REC.splitter, { x: SO2.spl.x, y: SO2.spl.y, z: SO2.z }, 90);
      await P.link('soufre2 bande est > apport', REC.belt, L3[L3.length - 1], 'Output1', SPL, 'Input1');
      const R4 = await P.build('soufre2 apport e4', REC.merger, { x: SO2.spl.x, y: SO2.spl.y, z: SO2.z4 }, 180);
      await P.link('soufre2 apport > e4', REC.lift, SPL, 'Output1', R4, 'Input' + side(180, 'S'), { snapTolerance: 400 });
      // fusionneurs des etages 3 et 4 entre la montee et le « vers T » (convoyeurs du 26/11 demontes par la phase)
      for (const [e, de, zF] of [['e3', SPL, NIV[2].Z1 + 100 - 200], ['e4', R4, NIV[3].Z1 + 100 - 300]]) {
        const M = await P.build('soufre2 fusionneur ' + e, REC.merger, { x: SO2.xM, y: SO2.spl.y, z: zF }, -90);
        await P.link('soufre2 apport > fusionneur ' + e, REC.belt, de, e === 'e3' ? 'Output' + side(90, 'W') : 'Output1', M, 'Input' + side(-90, 'E'));
        const mo = A('soufre montee ' + e), sortie = e === 'e3' ? 'Output1' : 'Output' + side(180, 'N');
        await P.link('soufre montee > fusionneur ' + e, REC.belt, mo, sortie, M, 'Input1');
        await P.link('soufre fusionneur > vers T ' + e, REC.belt, M, 'Output1', A('soufre vers T ' + e), 'Input1');
      }
    } finally { await call('streamingSourceRemove', src); }
  },
  // demontage des deux convoyeurs « montee > vers T » des etages 3 et 4 (poses le 26/11), remplaces par soufre2
  async soufre2Demontage() {
    for (const e of ['e3', 'e4']) {
      const k = 'soufre montee > vers T ' + e, a = st.links[k];
      if (!a) { console.log(k.padEnd(44), 'deja demonte'); continue; }
      if (DRY) { console.log(k.padEnd(44), 'a demonter', short(a)); continue; }
      await call('dismantle', a);
      delete st.links[k]; save();
      console.log(k.padEnd(44), 'demonte', short(a));
    }
  },
  async soufre2Courant() {
    etiquettes(TAG, 'circuit:soufre2-tour7', 'role:courant');
    const src = await loadArea(R.zone({ x0: -25000, y0: -60000, x1: -18000, y1: -50000 }));
    try {
      const fo = A('soufre2 foreuse') || (DRY ? P.planRef('foreuse ' + SO2.g) : null);
      const at = (await call('pose', PRE + 'BP_ResourceNode' + SO2.g)).location;
      const PO = await P.build('poteau soufre2', REC.pole, { x: Math.round(at.x) - 1500, y: Math.round(at.y) + 1500, z: Math.round(at.z) + 600 }, 0);
      await P.cables([[PO, SO2.poteau], [PO, fo]], (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
    } finally { await call('streamingSourceRemove', src); }
  },
  // atelier d'acide : machines, lignes des melangeurs, pile des plaques, minerai, eau, azote, acide
  async atelier() {
    const src = await loadArea(R.zone({ x0: 50000, y0: -18000, x1: 120000, y1: 10000 }));
    try {
      for (const ph of ['atelierMachines', 'atelierLignes', 'atelierPile', 'atelierMinerai', 'atelierEau', 'atelierAzote', 'atelierAcide']) { console.log('=== ' + ph); await PHASES[ph](); }
    } finally { await call('streamingSourceRemove', src); }
  },
  async atelierMachines() {
    etiquettes(TAG, 'circuit:acide-tour7', 'role:machine');
    const T = AT7, P5 = T.pile;
    for (const [j, x] of T.xs.entries()) await P.build('atelier melangeur ' + j, 'Recipe_Blender_C', { x, y: T.Yb, z: T.Z }, 180);
    for (let k = 0; k < P5.n; k++) {
      const z = T.Z + 3100 * k;
      await P.build('atelier raffinerie p' + k, 'Recipe_OilRefinery_C', { x: P5.raff.x, y: P5.raff.y, z }, 180);
      await P.build('atelier constructeur p' + k, 'Recipe_ConstructorMk1_C', { x: P5.xc, y: P5.yK, z }, 0);
    }
    if (DRY) return;
    const recette = async (k, rec, clock) => {
      const r = await call('setRecipe', st.actors[k], rec);
      await call('setClock', st.actors[k], clock);
      console.log(k.padEnd(44), r.recipe, 'a', Math.round(clock * 1000) / 10, '%');
    };
    for (let j = 0; j < T.N; j++) await recette('atelier melangeur ' + j, 'Recipe_NitricAcid_C', T.clocks.blender);
    for (let k = 0; k < P5.n; k++) {
      await recette('atelier raffinerie p' + k, 'Recipe_Alternate_PureIronIngot_C', T.clocks.raffinerie);
      await recette('atelier constructeur p' + k, 'Recipe_IronPlate_C', T.clocks.constructeur);
    }
  },
  // lignes au sud des melangeurs (y -12 300) : plaques (repartiteurs cap 180, d'est en ouest, sortie nord vers le
  // melangeur), azote, eau (jonctions chainees d'ouest en est, cote nord vers le melangeur) ; acide au nord (y -14 740)
  async atelierLignes() {
    const T = AT7, m = (j) => A('atelier melangeur ' + j);
    const ligne = async (prefix, xs, y, z) => {
      for (const x of xs) await P.build(prefix + ' ' + x, REC.junction, { x, y, z }, -90);
      for (let i = 1; i < xs.length; i++) await P.link(prefix + ' ' + xs[i - 1] + ' > ' + xs[i], REC.pipe, A(prefix + ' ' + xs[i - 1]), 'Connection2', A(prefix + ' ' + xs[i]), 'Connection3');
      return (x) => A(prefix + ' ' + x);
    };
    etiquettes(TAG, 'circuit:acide-tour7-plaques', 'role:ligne');
    for (const [j, x] of T.xs.entries()) await P.build('atelier plaques ' + j, REC.splitter, { x: x - 200, y: T.yL, z: T.Z + 100 }, 180);
    for (let j = T.N - 1; j > 0; j--) await P.link('atelier plaques ' + j + ' > ' + (j - 1), REC.belt, A('atelier plaques ' + j), 'Output1', A('atelier plaques ' + (j - 1)), 'Input1');
    for (let j = 0; j < T.N; j++) await P.link('atelier plaques > melangeur ' + j, REC.belt, A('atelier plaques ' + j), 'Output' + side(180, 'N'), m(j), 'Input0');
    etiquettes(TAG, 'circuit:acide-tour7-azote', 'role:ligne');
    const AZ = await ligne('atelier azote', T.xs.map((x) => x + 200), T.yL, T.Z + 500);
    for (const [j, x] of T.xs.entries()) await P.link('atelier azote > melangeur ' + j, REC.pipe, AZ(x + 200), 'Connection1', m(j), 'PipeInputFactory');
    etiquettes(TAG, 'circuit:acide-tour7-eau', 'role:ligne');
    const EAU = await ligne('atelier eau', T.xs.map((x) => x + 600), T.yL, T.Z + 900);
    for (const [j, x] of T.xs.entries()) await P.link('atelier eau > melangeur ' + j, REC.pipe, EAU(x + 600), 'Connection1', m(j), 'PipeInputFactory1');
    etiquettes(TAG, 'circuit:acide-tour7', 'role:ligne');
    const AC = await ligne('atelier acide', T.xs.map((x) => x + 600), T.yA, T.Z + 500);
    for (const [j, x] of T.xs.entries()) await P.link('atelier melangeur ' + j + ' > acide', REC.pipe, m(j), 'PipeOutputFactory', AC(x + 600), 'Connection0');
  },
  // pile des plaques : colonne du minerai (repartiteurs, caps alternes 180 / 0, minerai en bas par l'est), raffinerie,
  // constructeur, colonne des plaques (fusionneurs, caps alternes, le bas sort a l'ouest vers la ligne des plaques)
  async atelierPile() {
    etiquettes(TAG, 'circuit:acide-tour7-plaques', 'role:pile');
    const T = AT7, P5 = T.pile, a = (k) => A('atelier ' + k), cap = (k) => (k % 2 === 0 ? 180 : 0);
    for (let k = 0; k < P5.n; k++) {
      await P.build('atelier minerai p' + k, REC.splitter, { x: P5.xc, y: P5.yM, z: T.Z + 3100 * k + 100 }, cap(k));
      await P.build('atelier collecte p' + k, REC.merger, { x: P5.xc, y: P5.yc, z: T.Z + 3100 * k + 100 }, cap(k));
    }
    for (let k = 1; k < P5.n; k++) {
      await P.link('atelier minerai p' + (k - 1) + ' > p' + k, REC.lift, a('minerai p' + (k - 1)), 'Output1', a('minerai p' + k), 'Input1', { snapTolerance: 400 });
      await P.link('atelier collecte p' + k + ' > p' + (k - 1), REC.lift, a('collecte p' + k), 'Output1', a('collecte p' + (k - 1)), 'Input1', { snapTolerance: 400 });
    }
    for (let k = 0; k < P5.n; k++) {
      await P.link('atelier minerai > raffinerie p' + k, REC.belt, a('minerai p' + k), 'Output' + side(cap(k), 'S'), a('raffinerie p' + k), 'Input0');
      await P.link('atelier raffinerie > constructeur p' + k, REC.belt, a('raffinerie p' + k), 'Output1', a('constructeur p' + k), 'Input0');
      await P.link('atelier constructeur > collecte p' + k, REC.belt, a('constructeur p' + k), 'Output0', a('collecte p' + k), 'Input' + side(cap(k), 'N'));
    }
    await P.link('atelier collecte > plaques', REC.belt, a('collecte p0'), 'Output1', a('plaques ' + (T.N - 1)), 'Input1');
  },
  // minerai : sortie libre (Output3) du repartiteur bas de la pile de minerai de l'atelier NE, relais, vers le nord en
  // x 108 500 (sous les melangeurs de l'atelier NE, 5 m sous leur base), coin, vers l'ouest jusqu'au bas de la colonne
  async atelierMinerai() {
    etiquettes(TAG, 'circuit:acide-tour7-fer', 'role:ligne');
    const T = AT7.minerai, ne = NE(), src = ne.actors['atelier minerai p1'];
    const M1 = await P.build('atelier fer relais 1', REC.merger, T.M1, 55);
    await P.link('atelier fer > relais 1', REC.belt, src, 'Output3', M1, 'Input1');
    const M2 = await P.build('atelier fer relais 2', REC.merger, T.M2, -25);
    await P.link('atelier fer relais 1 > 2', REC.belt, M1, 'Output1', M2, 'Input1');
    const M3 = await P.build('atelier fer relais 3', REC.merger, T.M3, -90);
    await P.link('atelier fer relais 2 > 3', REC.belt, M2, 'Output1', M3, 'Input1');
    const yCo = AT7.pile.yM, N = await relaisDroit('atelier fer nord', { x: T.x, y: T.M3.y }, { x: T.x, y: yCo + 1500 }, T.zN, M3, 'Output1');
    const CO = await P.build('atelier fer coin', REC.merger, { x: T.x, y: yCo, z: T.zO }, 180);
    await P.link('atelier fer nord > coin', REC.belt, N[N.length - 1], 'Output1', CO, 'Input' + side(180, 'S'));
    const O = await relaisDroit('atelier fer ouest', { x: T.x, y: yCo }, { x: AT7.pile.xc + 1600, y: yCo }, T.zO, CO, 'Output1');
    await P.link('atelier fer > colonne', REC.belt, O[O.length - 1], 'Output1', A('atelier minerai p0'), 'Input1');
  },
  // eau : un 2e extracteur sur le tuyau de l'etage 4 (phase eau, EA.B.tuyaux.e4), prise au relais de sa descente ->
  // entree ouest de la ligne d'eau des melangeurs ; bout est de la ligne -> colonne des raffineries (100 500 ; -16 200)
  async atelierEau() {
    etiquettes(TAG, 'circuit:acide-tour7-eau', 'role:ligne');
    const T = AT7, P5 = T.pile, prise = st.actors[T.eauPrise];
    if (!prise) throw new Error(T.eauPrise + ' absent (phase eau)');
    await P.link('atelier eau prise > ligne', REC.pipe, prise, 'Connection1', A('atelier eau ' + (T.xs[0] + 600)), 'Connection3');
    // pied de la colonne sous le niveau 0, entree par l'ouest (le tuyau arrive du sud-ouest, depuis le bout de la ligne)
    const PD = await P.debout('atelier eau pile pied', { x: P5.eau.x, y: P5.eau.y, z: T.Z - 400 }, 'EO');   // 5,75 m sous le niveau 0 (a 2,75 m : tuyau trop court)
    // coude a l'ouest de la raffinerie du bas (le tuyau direct la traversait, controle a blanc)
    const CD = await P.build('atelier eau pile coude', REC.junction, { x: P5.eau.x - 1700, y: P5.eau.y, z: T.Z + 100 }, 0);
    await P.link('atelier eau ligne > coude', REC.pipe, A('atelier eau ' + (T.xs[T.N - 1] + 600)), 'Connection2', CD, 'Connection2');
    await P.link('atelier eau coude > pile', REC.pipe, CD, 'Connection1', PD, DEBOUT.EO.O);
    const col = [];
    for (let k = 0; k < P5.n; k++) col.push(await P.debout('atelier eau pile p' + k, { x: P5.eau.x, y: P5.eau.y, z: T.Z + 3100 * k + 175 }, 'NS'));
    await P.link('atelier eau pile 0', REC.pipe, PD, DEBOUT.EO.H, col[0], DEBOUT.NS.B);
    for (let k = 1; k < P5.n; k++) await P.link('atelier eau pile ' + k, REC.pipe, col[k - 1], DEBOUT.NS.H, col[k], DEBOUT.NS.B);
    for (let k = 0; k < P5.n; k++) await P.link('atelier eau > raffinerie p' + k, REC.pipe, col[k], DEBOUT.NS.S, A('atelier raffinerie p' + k), 'PipeInputFactory');
  },
  // azote : extracteur du satellite 9 vers le collecteur 12 de l'atelier NE ; ligne neuve depuis « atelier azote haut »
  // (194 m, Connection1) a 187 m en y -7 400 vers l'ouest, « azote haut » (175 m, Connection0) au premier relais ; coin
  // (98 000 ; -7 400), vers le nord jusqu'en y -11 800, entree est de la ligne d'azote des melangeurs
  async atelierAzote() {
    const T = AT7.azote, ne = NE();
    etiquettes(TAG, 'circuit:acide-tour7-azote', 'role:extracteur');
    const SAT = PRE + 'BP_FrackingSatellite9', at = (await call('pose', SAT)).location, J12 = ne.actors['atelier azote collecteur 12'];
    const j12 = (await call('pose', J12)).location, capL = Math.round((Math.atan2(j12.y - at.y, j12.x - at.x) * 180) / Math.PI);
    const S = await extracteur('atelier azote extracteur 9', 'Recipe_FrackingExtractor_C', ne.actors['azote extracteur 11'], () =>
      call('buildAim', 'Recipe_FrackingExtractor_C', { x: at.x, y: at.y, z: at.z + 1500 }, at, { dryRun: DRY, onActor: SAT, scrollRotation: Math.round(capL + R.axe) }));
    await P.link('atelier azote extracteur 9 > collecteur 12', REC.pipe, S.actor, S.name, J12, 'Connection3');
    etiquettes(TAG, 'circuit:acide-tour7-azote', 'role:ligne');
    const A1 = await P.build('atelier azote depart', REC.junction, { x: T.x0, y: T.y, z: T.z }, 0);
    await P.link('atelier azote haut NE > depart', REC.pipe, ne.actors['atelier azote haut'], 'Connection1', A1, 'Connection2');
    const L = await ligneJonctions('atelier azote couloir', [A1, 'Connection0'], { x: T.x0, y: T.y }, [{ x: T.xF, y: T.y }, { x: T.xF, y: T.yF }], T.z, 'O');   // sortie ouest : par le nord, le tuyau frolait le depart de l'eau (refus)
    const r1 = Object.entries(L.aux).sort((u, v) => +v[0].split(',')[0] - +u[0].split(',')[0])[0][1];
    await P.link('atelier azote pile NE > couloir', REC.pipe, ne.actors['azote haut'], 'Connection0', r1, 'Connection2');
    // entree par le cote sud de la derniere jonction (oppose au melangeur, comme l'atelier NE) : par le bout est, le tuyau
    // empietait sur la marge des jonctions de l'eau (refus du jeu)
    await P.link('atelier azote couloir > ligne', REC.pipe, L.fin[0], L.fin[1], A('atelier azote ' + (AT7.xs[AT7.N - 1] + 200)), 'Connection0');
  },
  // acide : bout ouest de la ligne -> coin (79 500 ; -14 740) -> couloir nord (y -15 450) -> bande ouest (x 53 300) ->
  // colonne (53 300 ; -10 100) : etage 1 dessous (171 m), etages 2 a 4 dessus ; tetes K par l'ouest
  async atelierAcide() {
    etiquettes(TAG, 'circuit:acide-tour7', 'role:couloir');
    const T = AT7.acide, z = T.z;
    const L = await ligneJonctions('atelier acide couloir', [A('atelier acide ' + (AT7.xs[0] + 600)), 'Connection3'], { x: AT7.xs[0] + 600, y: AT7.yA },
      [{ x: T.xC, y: AT7.yA }, { x: T.xC, y: T.yC }, ...[75500, 71000, 66500, 62000, 57500].map((x) => ({ x, y: T.yC })), { x: T.xO, y: T.yC }, { x: T.xO, y: T.yT - 1500 }], z, 'S');   // relais hors des x du petrole (76 500, 72 900...)
    etiquettes(TAG, 'circuit:acide-tour7', 'role:montee');
    const C0 = await P.debout('atelier acide tour', { x: T.xO, y: T.yT, z }, 'EO');
    await P.link('atelier acide couloir > tour', REC.pipe, L.fin[0], L.fin[1], C0, DEBOUT.EO.O);
    const kh = (e) => tete(NIV.find((N) => N.nom === e), 'nitrique K ' + (e === 'e4' ? 66000 : 58400));
    const E1 = await P.debout('atelier acide e1', { x: T.xO, y: T.yT, z: NIV[0].Z1 + 900 }, 'EO');
    await P.link('atelier acide tour > e1', REC.pipe, C0, DEBOUT.EO.B, E1, DEBOUT.EO.H);
    await P.link('atelier acide e1 > tete', REC.pipe, E1, DEBOUT.EO.E, kh('e1'), 'Connection0');
    let bas = [C0, DEBOUT.EO.H], z0 = z;
    for (const Lv of NIV.slice(1)) {
      const zt = Lv.Z1 + 900, c = await colonneDebout('atelier acide colonne ' + Lv.nom, { x: T.xO, y: T.yT }, z0, zt, bas);
      const E = await P.debout('atelier acide ' + Lv.nom, { x: T.xO, y: T.yT, z: zt }, 'EO');
      await P.link('atelier acide colonne > ' + Lv.nom, REC.pipe, c[0], c[1], E, DEBOUT.EO.B);
      if (Lv.nom === 'e4') {
        const D = await ligneJonctions('atelier acide e4', [E, DEBOUT.EO.E], { x: T.xO, y: T.yT }, [{ x: 61600, y: T.yT }], zt, 'E');
        await P.link('atelier acide e4 > tete', REC.pipe, D.fin[0], D.fin[1], kh('e4'), 'Connection0');
      } else await P.link('atelier acide ' + Lv.nom + ' > tete', REC.pipe, E, DEBOUT.EO.E, kh(Lv.nom), 'Connection0');
      bas = [E, DEBOUT.EO.H]; z0 = zt;
    }
  },
  async atelierEssai() { await PHASES.atelier(); await PHASES.atelierCourant(); if (DRY) await P.controle(); },
  // 2e tuyau d'azote de l'atelier (980 : un Mk2 en porte 600) : satellite 9 (colonne neuve) et « azote haut » de la pile NE
  // (satellite 11), 450 ; ligne a 187 m en y -5 800 vers l'ouest, coin (95 000 ; -5 800), vers le nord, entree sud de la
  // jonction d'azote du melangeur 7. Le 1er tuyau garde « atelier azote haut » (satellites 10, 6, 12 : 600 sur 675).
  async atelierAzoteBDemontage() {
    for (const k of ['atelier azote extracteur 9 > collecteur 12', 'atelier azote pile NE > couloir']) {
      const a = st.links[k];
      if (!a) { console.log(k.padEnd(48), 'deja demonte'); continue; }
      if (DRY) { console.log(k.padEnd(48), 'a demonter', short(a)); continue; }
      await call('dismantle', a); delete st.links[k]; save();
      console.log(k.padEnd(48), 'demonte', short(a));
    }
  },
  // Azote B aussi par l'autre bout de la ligne d'azote des melangeurs, l'entree sud de la jonction du melangeur 0
  // (27/11/2026, comme a l'atelier de la tour de 8 : le couloir et B n'entraient que par les jonctions des melangeurs 8 et
  // 7 ; la ligne Mk2, 600 m3/min, devait en porter 763 vers les melangeurs 0 a 6). Depuis le coin de B (95 000 ; -5 800),
  // sortie ouest libre : vers l'ouest le long de y -5 800, puis vers le nord comme B au melangeur 7.
  async atelierAzoteBout() {
    const src = await loadArea(R.zone({ x0: 79000, y0: -13000, x1: 97000, y1: -4000 }));
    try {
      etiquettes(TAG, 'circuit:acide-tour7-azote', 'role:ligne');
      const z = AT7.azote.z, yB = -5800, xN = 95000, x0 = AT7.xs[0] + 200;
      let coin = null;
      for (const [k, a] of Object.entries(st.actors).filter(([k]) => /^atelier azote B \d+$/.test(k))) {
        const l = (await call('pose', a)).location;
        if (Math.abs(l.x - xN) < 50 && Math.abs(l.y - yB) < 50) { coin = a; console.log('coin de B :', k, short(a)); break; }
      }
      if (!coin) throw new Error('coin de B en (' + xN + ' ; ' + yB + ') introuvable');
      if ((await call('connections', coin)).find((c) => c.name === 'Connection0').connected) throw new Error('coin de B : sortie ouest deja raccordee');
      const L = await ligneJonctions('atelier azote B bout', [coin, 'Connection0'], { x: xN, y: yB }, [{ x: x0, y: yB }, { x: x0, y: -11000 }], z, 'N');
      await P.link('atelier azote B bout > ligne', REC.pipe, L.fin[0], L.fin[1], A('atelier azote ' + x0), 'Connection0');
      if (DRY) await P.controle();
    } finally { await call('streamingSourceRemove', src); }
  },
  async atelierAzoteB() {
    const src = await loadArea(R.zone({ x0: 93000, y0: -13000, x1: 120000, y1: -3000 }));
    try {
      const ne = NE(), z = AT7.azote.z, yB = -5800, xN = 95000;
      etiquettes(TAG, 'circuit:acide-tour7-azote', 'role:colonne');
      const ex = st.actors['atelier azote extracteur 9'];
      const o = (await call('connections', ex)).find((c) => /Pipe/.test(c.name));
      const pied = { x: Math.round(o.location.x + 700 * o.normal.x), y: Math.round(o.location.y + 700 * o.normal.y), z: Math.round(o.location.z) + 200 };
      const PD = await P.debout('atelier azote B pied', pied, 'EO');
      await P.link('atelier azote extracteur 9 > B pied', REC.pipe, ex, o.name, PD, o.normal.x < 0 ? DEBOUT.EO.E : DEBOUT.EO.O);
      const c = await colonneDebout('atelier azote B colonne', pied, pied.z, z, [PD, DEBOUT.EO.H]);
      const HT = await P.debout('atelier azote B haut', { x: pied.x, y: pied.y, z }, 'NS');
      await P.link('atelier azote B colonne > haut', REC.pipe, c[0], c[1], HT, DEBOUT.NS.B);
      etiquettes(TAG, 'circuit:acide-tour7-azote', 'role:ligne');
      const L = await ligneJonctions('atelier azote B', [HT, pied.y > yB ? DEBOUT.NS.N : DEBOUT.NS.S], pied, [{ x: pied.x, y: yB }, { x: xN, y: yB }, { x: xN, y: -11000 }], z, 'N');
      // « azote haut » de la pile NE (175 m, Connection0 vers le nord-ouest) au relais de la ligne le plus proche a l'ouest
      const ah = (await call('pose', ne.actors['azote haut'])).location;
      const rel = Object.entries(L.aux).map(([k, J]) => ({ x: +k.split(',')[0], y: +k.split(',')[1], J })).filter((q) => q.y === yB && q.x < ah.x - 600).sort((u, v) => v.x - u.x)[0];
      await P.link('atelier azote pile NE > B', REC.pipe, ne.actors['azote haut'], 'Connection0', rel.J, 'Connection2');
      await P.link('atelier azote B > ligne', REC.pipe, L.fin[0], L.fin[1], A('atelier azote ' + (AT7.xs[AT7.N - 2] + 200)), 'Connection0');
    } finally { await call('streamingSourceRemove', src); }
  },
  // liaisons electriques de securite avant le demontage de la pile NE : le reseau de l'azote (poteaux de la pile NE autour
  // du puits, pile de la colonne des tetes) et celui de la grotte du petrole (chaine de la pile NE, lac, S203) n'etaient
  // relies a la tour que par le circuit general ; poteaux de liaison vers la pile des plaques et vers la tour a l'ouest
  async liaisons() {
    etiquettes(TAG, 'circuit:courant-tour7', 'role:courant');
    const T = tour().actors;
    const POS = { 'liaison azote 1': { x: 109000, y: -14200, z: 18500 }, 'liaison azote 2': { x: 104500, y: -14600, z: 18500 }, 'liaison ouest': { x: 56000, y: -6000, z: 17000 } };
    for (const [k, at] of Object.entries(POS)) await P.build('poteau ' + k, REC.pole, at, 0);
    const p = (k) => A('poteau ' + k);
    await P.cables([[p('liaison azote 1'), A('poteau azote colonne 190')], [p('liaison azote 2'), p('liaison azote 1')], [p('liaison azote 2'), A('poteau atelier pile 0')],
      [p('liaison ouest'), T['poteau e1 L1w']], [p('liaison ouest'), A('poteau atelier A0')]], (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
  },
  async atelierAzoteBRelais() {
    etiquettes(TAG, 'circuit:acide-tour7-azote', 'role:pompe');
    const z0 = (await call('pose', st.actors['atelier azote B pied'])).location.z;
    const p = (await call('pose', st.actors['atelier azote B pied'])).location;
    await P.pompesColonne('atelier azote B colonne', p, z0, z0 + 1000, AT7.azote.z);
  },
  async atelierAzoteBCourant() {
    etiquettes(TAG, 'circuit:acide-tour7', 'role:courant');
    const ne = NE(), p = (await call('pose', st.actors['atelier azote B pied'])).location;
    const POS = { B1: { x: p.x + 800, y: p.y - 800, z: 3000 }, B2: { x: p.x + 800, y: p.y - 800, z: 9000 }, B3: { x: p.x + 800, y: p.y - 800, z: 15000 } };
    for (const [k, at] of Object.entries(POS)) await P.build('poteau atelier ' + k, REC.pole, at, 0);
    const plan = [[A('poteau atelier B1'), ne.actors['poteau azote P4']], [A('poteau atelier B2'), A('poteau atelier B1')], [A('poteau atelier B3'), A('poteau atelier B2')]];
    if (!DRY) {
      const cand = ['B1', 'B2', 'B3'].map((k) => ({ a: A('poteau atelier ' + k), at: POS[k] }));
      for (const [key, act] of Object.entries(st.actors).filter(([k]) => /^atelier azote B colonne pompe \d+$/.test(k))) {
        if (Object.keys(st.wires).some((w) => w.endsWith('> ' + short(act)))) continue;
        const l = (await call('pose', act)).location;
        const c = cand.map((q) => ({ a: q.a, d: Math.hypot(q.at.x - l.x, q.at.y - l.y, q.at.z - l.z) })).sort((u, v) => u.d - v.d)[0];
        if (c.d > 6500) throw new Error(key + ' : poteau a ' + Math.round(c.d / 100) + ' m');
        plan.push([c.a, act]);
      }
    }
    await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
  },
  // pompes Mk2 : colonne d'eau des raffineries (au-dela de la portee des pompes du lac), colonne de l'acide (poussee des
  // melangeurs, 10 m)
  async atelierRelais() {
    etiquettes(TAG, 'circuit:acide-tour7-eau', 'role:pompe');
    const lac = Math.max(...Object.entries(st.pompesZ).filter(([k]) => /^eau e4 colonne .* pompe /.test(k)).map(([, v]) => v)) + 5000;
    await P.pompesColonne('atelier eau pile', AT7.pile.eau, AT7.Z - 400, lac, AT7.Z + 3100 * (AT7.pile.n - 1) + 175);
    etiquettes(TAG, 'circuit:acide-tour7', 'role:pompe');
    await P.pompesColonne('atelier acide colonne', { x: AT7.acide.xO, y: AT7.acide.yT }, AT7.acide.z, AT7.acide.z + 1000, NIV[3].Z1 + 900);
  },
  // courant : poteaux au sud de la rangee (depuis « poteau e1 F » de la tour), pile de poteaux a l'est de la pile des
  // plaques, poteaux de la colonne de l'acide (depuis « poteau petrole P4 » de la grotte) ; machines et pompes au poteau
  // le plus proche avec une place
  async atelierCourant() {
    etiquettes(TAG, 'circuit:acide-tour7', 'role:courant');
    const ne = NE(), T = tour().actors, P5 = AT7.pile;
    const POS = { R0: { x: 82000, y: -11500, z: 18900 }, R1: { x: 88000, y: -11500, z: 18900 }, R2: { x: 94000, y: -11500, z: 18900 }, R3: { x: 100000, y: -11500, z: 18900 },
      A0: { x: 52000, y: -6500, z: 17000 }, A1: { x: 52000, y: -10100, z: 22000 }, A2: { x: 52000, y: -10100, z: 28000 } };
    for (let k = 0; k < P5.n; k++) POS['pile ' + k] = { x: 101900, y: P5.raff.y, z: AT7.Z + 3100 * k + 1500 };
    const src = await loadArea(R.zone({ x0: 50000, y0: -18000, x1: 104000, y1: -4000 }));
    try {
      for (const [k, at] of Object.entries(POS)) await P.build('poteau atelier ' + k, REC.pole, at, 0);
      const p = (n) => A('poteau atelier ' + n);
      const plan = [[p('R0'), T['poteau e1 F']], [p('R1'), p('R0')], [p('R2'), p('R1')], [p('R3'), p('R2')], [p('pile 0'), p('R3')],
        [p('A0'), ne.actors['poteau petrole P4']], [p('A1'), p('A0')], [p('A2'), p('A1')]];
      for (let k = 1; k < P5.n; k++) plan.push([p('pile ' + k), p('pile ' + (k - 1))]);
      if (!DRY) {
        const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
        const count = {}, pole = (x) => /PowerPole/.test(String(x));
        const nb = async (act) => (count[act] == null ? (count[act] = (await call('power', act)).wires) : count[act]);
        for (const [a, b] of plan) { await nb(a); if (pole(b)) await nb(b); }
        for (const [a, b] of plan) if (!st.wires[short(a) + ' > ' + short(b)]) { count[a]++; if (pole(b)) count[b]++; }
        for (const [key, act] of Object.entries(st.actors).filter(([k]) => /^atelier (melangeur|raffinerie|constructeur) |^atelier .*pompe \d+$/.test(k))) {
          if (Object.keys(st.wires).some((w) => w.endsWith('> ' + short(act)))) continue;
          const l = (await call('pose', act)).location;
          const cs = cand.map((c) => ({ a: c.a, d: Math.hypot(c.at.x - l.x, c.at.y - l.y, c.at.z - l.z) })).filter((c) => c.d < 6500).sort((u, v) => u.d - v.d);
          let ok = null;
          for (const c of cs) if ((await nb(c.a)) < 10) { ok = c; break; }
          if (!ok) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
          plan.push([ok.a, act]); count[ok.a]++;
        }
      }
      await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
    } finally { await call('streamingSourceRemove', src); }
  },
  async soufre2Essai() { await PHASES.soufre2Demontage(); await PHASES.soufre2(); await PHASES.soufre2Courant(); if (DRY) await P.controle(); },
  async controle() { await P.controle(); },
  async verifie() {
    let libres = 0;
    for (const [key, a] of Object.entries(st.actors)) {
      const free = (await call('connections', a)).filter((c) => !c.connected && !/Power/.test(c.name)).map((c) => c.name);
      libres += free.length;
      if (free.length) console.log(key.padEnd(44), 'libres :', free.join(' '));
    }
    console.log(Object.keys(st.actors).length, 'acteurs,', Object.keys(st.links).length, 'liaisons,', libres, 'connecteurs libres');
  },
};

const phase = process.argv[2];
if (!PHASES[phase]) {
  console.error('usage : node fusee-tour7-intrants.js <' + Object.keys(PHASES).join('|') + '> [--dry]');
  process.exit(2);
}
PHASES[phase]().then(() => save()).catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
