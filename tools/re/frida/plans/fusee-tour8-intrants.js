// Intrants de la tour de carburant de 8 modules (fusee-tour8.js), seconde tour du site du carburant du plan a 38 sites
// (s-site1, site 17 S173 E195) ; utilisateur, 26/11/2026 : « go tour de 8 », puis « vas y direct attend pas mon accord ».
// Sources : la part du site que la tour de 7 n'a pas prise (plan s-site1, lignes et chemins du site 17) :
//   - soufre : S225 E95 (1 200, pur), S220 E96 (365 par la separation de la ligne de la tour de 7), S220 E91 (75) ;
//   - charbon : 400 de S181 E206 (sorties libres du repartiteur « charbon partage tour 8 » de la tour de 7) ;
//   - petrole : les 3 gisements de l'ancienne tour du lac, sous la tour (100 et 151 normaux, 152_995 pur : 1 200), et le
//     puits BP_FrackingCore7 (5 satellites impurs, 375, a 1,1 km a l'est) ;
//   - azote : puits BP_FrackingCore_8 (6 satellites, 1 500, a 640 m a l'ouest) ; eau : lac 367 (S203 E154), a l'ouest ;
//   - fer : S147 E221 (sorties libres du repartiteur bas de la pile de minerai de l'ancien atelier NE).
// Ecrit dans le repere local de la tour de 8 (repere.js, meme axe que la tour de 7) ; montees et tetes comme a la tour de
// 7 (fusee-tour7-intrants.js), 4 etages complets (410 de soufre, 100 de charbon, 390 de petrole, 600 d'eau, 150
// d'azote, 70 d'acide par etage).
// usage : node fusee-tour8-intrants.js <phase> [--dry]
// Etat : fusee-tour8-intrants-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC, DEBOUT, side } = require('./pose-lib');
const { loadArea } = require('./tracer');

const DRY = process.argv.includes('--dry');
const R = repere({ centre: { x: 186752.03375, y: 207243.6613 }, axe: 304.6199923575833, origine: { x: 65250, y: -6100 } });
const R7 = repere({ centre: { x: 187409.69, y: 177469.93 }, axe: 304.6199923575833, origine: { x: 65250, y: -6100 } });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 'fusee-tour8-intrants-state.json'), dry: DRY, nom: 'intrants tour de 8', appel: call });
const { st, save, A } = P;
const TAG = 'module:carburant-tour8';
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';

// --- Tour (fusee-tour8.js) : etages et tetes
const Z_BASE = 12500, PAS = 4900;
const NIV = [0, 1, 2, 3].map((k) => ({ k, nom: 'e' + (k + 1), Z1: Z_BASE + PAS * k }));
let TOUR = null;
const tour = () => (TOUR = TOUR || JSON.parse(fs.readFileSync(path.join(__dirname, 'fusee-tour8-state.json'), 'utf8')));
const tete = (L, cle) => { const a = tour().actors[L.nom + ' ' + cle]; if (!a) throw new Error('tour : ' + L.nom + ' ' + cle + ' absent'); return a; };
const T7I = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'fusee-tour7-intrants-state.json'), 'utf8'));
const NE = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'fusee-ne-intrants-state.json'), 'utf8'));
// volume d'eau qui contient un point monde (volumes-eau.json, comme essai-extracteurs.js) ; surface du lac 367
const VOL = JSON.parse(fs.readFileSync(path.join(__dirname, 'plan-carte', 'volumes-eau.json'), 'utf8'));
const volumeDe = (w) => { let best = null; for (const v of (Array.isArray(VOL) ? VOL : VOL.volumes || Object.values(VOL).find(Array.isArray))) { const b = v.bounds, L = b.location, a = -(b.rotation ? b.rotation.yaw : 0) * Math.PI / 180, dx = w.x - L.x, dy = w.y - L.y, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a); const hors = Math.hypot(Math.max(b.min.x - lx, 0, lx - b.max.x), Math.max(b.min.y - ly, 0, ly - b.max.y)), aire = (b.max.x - b.min.x) * (b.max.y - b.min.y); if (!best || hors < best.hors || (hors === best.hors && aire < best.aire)) best = { path: v.path, surf: L.z + b.max.z, hors, aire }; } return best; };
const ZW = -9350;

// --- Charbon (400) : sortie ouest (Output3) du repartiteur « charbon partage tour 8 » (170 m), ligne vers l'ouest en
// pente douce jusqu'au fusionneur bas de la montee (133 m, entree est), montee de 4 etages comme la tour de 7
const CH = { col: { x: 79200, y: -7100 }, coinY: -9900, relaisX: 76000, zLigne: Z_BASE + 800, monteeZ: (L) => L.Z1 + 1300 - 100 * L.k };
// --- Soufre S225 E95 (1 200) : foreuse, colonne, ligne vers le cote sud de la tour (y 3 000), coin sud, face est, montee
// de 4 etages (colonne (77 700 ; -5 400), « vers T » y -7 100, « vers N » y -10 100), comme la tour de 7
const SO = { g: '71_UAID_40B076DF2F7924DB01_1576108771', col: { x: 77700, y: -5400 }, versT: -7100, versN: -10100, coin: { x: 77700, y: 3000 },
  monteeZ: (L) => L.Z1 + 100 - 100 * L.k, zLigne: Z_BASE + 100, ySud: 3000, xOuest: 40000 };
// --- Soufre S220 E96 (365, separation de la ligne de la tour de 7, 259 m) et S220 E91 (75) : vers le sud jusqu'en
// y -20 000, l'est (descente a 222 m), la bande est (x 78 200), repartiteur d'apport (78 200 ; -6 250) et fusionneurs
// intercales entre la montee et le « vers T » des etages 3 et 4 (comme le soufre S220 E96 de la tour de 7)
const SO2 = { g91: '71_UAID_40B076DF2F7925DB01_1453678949', y: -20000, x: 78200, spl: { x: 78200, y: -6250 }, xM: 77700, z: NIV[2].Z1 + 100 - 200, z4: NIV[3].Z1 + 100 - 300 - 50 };
// --- Eau du lac 367 (surface -93,5 m) : 2 400 m3/min (600 par etage), 8 extracteurs a 250 % (300 chacun), deux par etage.
// Montage de la tour de 7 (fusee-tour7-intrants.js, EA) : quatre tuyaux, un par etage, en deux couloirs au nord de la tour,
// A (y -14 950) e1 et e2, B (y -16 450) e3 et e4 ; extracteurs en deux rangees a l'ouest de la tour (x 44 000 a 50 060,
// points du releve acceptes), sortie vers le couloir (A : au nord, B : au sud), une colonne droite par extracteur ; les
// colonnes du tuyau haut a l'ouest. Bande est, montees et tetes aux memes positions qu'a la tour de 7, hauteurs 37 m plus
// bas (meme ecart a la base de la tour).
const EA = {
  A: { y: -14950, cap: -90, xE: 78200, tuyaux: { e2: [44000, 46020], e1: [48040, 50060] } },
  B: { y: -16450, cap: 90, xE: 78700, tuyaux: { e4: [44000, 46020], e3: [48040, 50060] } },
  z: { e1: 13000, e2: 13500, e3: 13100, e4: 13500 }, montee: { e2: -1900, e3: -2900, e4: -3900 },
  descente: { e1: [77450], e2: [78200, -7250, 77450], e3: [78700], e4: [78700] },
  yTete: -900, xRelais: { A: 75100, B: 75300 },
};
// --- Petrole du lac (1 200 m3/min pour 1 560 : 390 par etage ; les 375 du puits BP_FrackingCore7 viennent a part) :
// pompes des gisements 152_995 (pur, 600), 151 et 100 (normaux, 300), sous la tour (-90 m), a 250 %. Montage de la tour
// de 7 (fusee-tour7-intrants.js, PE), hauteurs 37 m plus bas : o1 (pompe 152) et o2 (pompes 151 et 100) par la bande
// ouest (x 53 550 / 53 050, hors de l'emprise) et le couloir nord (y -15 200 / -15 700) a 139 m, entre les couloirs
// d'eau ; la pompe 100, au bord nord, monte par sa colonne (x de sa sortie ; -15 700) dans le tuyau o2. Au dernier relais
// (x 76 500), les jonctions de o1 et o2 sont reliees du sud au nord a deux jonctions o3 (y -17 200) et o4 (y -17 700) :
// le surplus de o1 et o2 (2 x 210) passe aux etages 3 et 4. Montees au coin nord-est : e1 (77 450 ; -15 200), e2
// (77 950 ; -15 700), e3 (77 450 ; -17 200), e4 (77 450 ; -17 700). Celles de x 77 450 sont rangees du sud au nord dans
// l'ordre des etages : le tuyau d'un etage descend la bande est au-dessus des montees plus basses. Le long de la bande de
// soufre S220 E96 (x 78 200, 222 m), seule la montee e2 (arretee a 196 m). Chaque tuyau descend la bande est a la
// hauteur de sa tete et entre par l'est (Connection1, y -6 900).
const PE = {
  z: 13900, yTete: -6900, xLien: 76500,
  o1: { pompe: 'BP_ResourceNode152_995', cap: 180, xO: 53550, yN: -15200 },
  o2: { pompe: 'BP_ResourceNode151', cap: -90, yCoude: -6000, xO: 53050, yN: -15700 },
  p100: { pompe: 'BP_ResourceNode100', cap: -90 },
  liens: { o3: -17200, o4: -17700 },
  montees: { e1: { x: 77450, y: -15200 }, e2: { x: 77950, y: -15700 }, e3: { x: 77450, y: -17200 }, e4: { x: 77450, y: -17700 } },
};
// --- Atelier d'acide nitrique (280 /min : 70 par etage) : montage de l'atelier de la tour de 7 (fusee-tour7-intrants.js,
// AT7) a 10 melangeurs (280 > 270), retourne d'un demi-tour et pose au nord-ouest de la tour, au-dessus du lac : repere RA
// (coordonnees de l'atelier de la tour de 7, cap 180 par rapport a la tour de 8 ; x8 = 130 500 - xA, y8 = -37 500 - yA).
// L'azote du puits 8 arrive ainsi par le bout est du montage (ouest de la tour), l'eau et l'acide sont au bout ouest du
// montage (cote de la tour). Pile des plaques decalee d'un pas (10e melangeur). Etat a part : fusee-tour8-atelier-state.json.
// Plaques : 280 / 3 = 93,3 /min (5 constructeurs), lingots purs 140 /min (5 raffineries), minerai 75 /min, eau 280 + 43.
const RA = repere({ centre: R.monde({ x: 39500, y: -24000 }), axe: R.axe + 180, origine: { x: 91000, y: -13500 } });
const PA = poseur({ fichier: path.join(__dirname, 'fusee-tour8-atelier-state.json'), dry: DRY, nom: 'atelier tour de 8', appel: RA.call });
const AT = {
  X0: 81500, PAS: 1900, N: 10, Yb: -13500, Z: 13800,
  get xs() { return [...Array(this.N).keys()].map((j) => this.X0 + this.PAS * j); },
  yL: -12300, yA: -14740,
  pile: { xc: 102000, yc: -12300, yK: -13200, raff: { x: 102200, y: -14900 }, yM: -16900, eau: { x: 102400, y: -16200 }, n: 5, xPoteaux: 103800 },
  clocks: { blender: 280 / 300, raffinerie: (280 / 3 * 1.5 / 5) / 65, constructeur: (280 / 3 / 5) / 20 },
};
// --- Azote (1 720 : tetes 600, atelier 1 120). Puits BP_FrackingCore_8 (pressuriseur a 250 %, 6 extracteurs) : satellites
// purs 5 et 4 -> tuyau A, _2 et 2 -> tuyau B (atelier, 1 200 pour 1 120) ; satellites normaux 3 et 18_3 (300) -> tuyau H des
// tetes, avec le satellite 37 de S108 E89 (300 ; le plan en compte 75 : les 145 de surplus du puits 2 de la tour de 7 restent
// la-bas, pour eviter une liaison de 700 m autour de la tour de 7). Une colonne droite par extracteur :
//   A : 5 (sortie au nord) et 4 (au sud), colonnes en y -24 300, hauts relies, tuyau vers l'est, le nord jusqu'en y -26 700,
//       l'est jusqu'a la jonction d'azote du 10e melangeur, entree par le nord (143 m) ;
//   B : _2 et 2 (sorties a l'est), colonnes en x -9 000, hauts relies a une jonction (-9 000 ; -28 200), puis l'est le long
//       de y -28 200 jusqu'a celle du 9e melangeur, par le nord (143 m) ;
//   H : 3 et 18_3 (sorties au sud), colonnes en y -29 000, tuyau le long de y -29 000 (163 m, 7 m au sud des extracteurs du
//       lac de la tour de 7) jusqu'au coin (76 000 ; -29 000) ou arrive le satellite 37 par le nord ; le sud jusqu'en
//       y -18 500, l'est jusqu'en x 78 450 (au nord des montees du petrole), le sud jusqu'en y -10 800, colonne des tetes
//       (76 800 ; -10 800) comme a la tour de 7 (etage 1 dessous, 2 a 4 dessus).
// Satellite 37 : pressuriseur du coeur 6 et extracteur a 250 %, colonne jusqu'a 200 m, tuyau vers l'ouest puis le sud le
// long de x 76 000 (au-dessus des couloirs de la tour de 7, 167-180 m), descente a 163 m au nord du coin.
const AZ = {
  core: 'BP_FrackingCore_8', zA: 14300, zH: 16300,
  A: { 5: { cap: -90, col: (s) => ({ x: Math.round(s.x), y: -24300 }) }, 4: { cap: 90, col: (s) => ({ x: Math.round(s.x), y: -24300 }) } },
  // _2 sortie a l'ouest : vers l'est, son pied (-9 000 ; -24 936) mordait sur la marge du pressuriseur (essai a blanc)
  B: { _2: { cap: 180, col: (s) => ({ x: Math.round(s.x) - 700, y: Math.round(s.y) }) }, 2: { cap: 0, col: (s) => ({ x: -9000, y: Math.round(s.y) }) }, jonction: { x: -9000, y: -28200 } },
  H: { 3: { cap: 90, col: (s) => ({ x: Math.round(s.x), y: -29000 }) }, '18_3': { cap: 90, col: (s) => ({ x: Math.round(s.x), y: -29000 }) }, coin: { x: 76000, y: -29000 } },
  tetes: { chemin: [{ x: 76000, y: -18500 }, { x: 78450, y: -18500 }, { x: 78450, y: -10800 }], tour: { x: 76800, y: -10800 } },
  s37: { sat: 'BP_FrackingSatellite37', z: 20000, x: 76000, yDescente: -30000 },   // descente 13 m au sud des couloirs de la tour de 7
  poteauCoeur8: PRE + 'Build_PowerPoleMk3_C_2146326063', poteau37: PRE + 'Build_PowerPoleMk1_C_2147299239',
};
// --- Raccords de l'atelier dans le repere de la tour de 8 :
//   eau : deux extracteurs sous le bout est (sortie au nord, colonnes en y -24 000, x 51 000 / 53 020), hauts relies, tuyau
//         vers l'entree de la ligne d'eau (48 400 ; -25 200, 147 m) ;
//   acide : bout de la ligne (48 400 ; -22 760, 143 m) -> l'est jusqu'en x 53 300 -> le sud (entre les tuyaux o1 et o2 du
//         petrole, 4 m au-dessus, comme a la tour de 7) -> colonne (53 300 ; -10 100) : etage 1 dessous, 2 a 4 dessus ;
//         tetes K par l'ouest ;
//   fer : sortie libre du repartiteur bas de la pile de minerai NE (p1, 190 m), le sud jusqu'en y 6 000, l'ouest (au sud
//         de la ligne de soufre du cote sud), le nord en x 24 000, l'est jusqu'au bas de la colonne du minerai (28 500 ;
//         -20 600, entree ouest).
// Extracteurs au nord des lignes de l'atelier (en y -24 000, sous les melangeurs ou sur un fond trop haut : essai a
// blanc ; le fond remonte a l'est de x 51 000), colonnes en y -27 500, hauts relies d'ouest en est puis a une jonction
// (50 010 ; -26 000) qui entre par l'est dans la ligne d'eau.
const AE = { cols: [46980, 49000], y: -27500, z: 14700, jonction: { x: 50010, y: -26000 }, entree: 'atelier eau 82100' };
const AC8 = { sortie: 'atelier acide 82100', x: 53300, yT: -10100, z: 14300 };
// --- Petrole du puits BP_FrackingCore7 (375 : satellites impurs 45, 46, 47, 49, 50 a 75 ; 1,1 km a l'est) : pressuriseur a
// 250 %, deux collecteurs a 5 m de part et d'autre du coeur (A en y 2 500 : 47, 46, 50 sorties au nord ; B en y 11 000 :
// 45, 49 sorties au sud), reunis au pied de la colonne (184 800 ; 2 500), colonne jusqu'a 215 m, le nord jusqu'en
// y -13 000, l'ouest jusqu'en x 79 000 (au-dessus des restes de la pile NE et des lignes du sud de la tour de 7, 163-202 m ;
// sol a 163 m au plus), descente a 139 m au sud de la tour de 7, l'ouest jusqu'en x 78 450, le nord jusqu'en y -17 700
// (24 m sous le tuyau d'azote H), entree est du pied de la montee e4 (le surplus passe aux autres montees par les liens).
const P7 = {
  core: 'BP_FrackingCore7', A: { y: 2500, sats: { 47: -90, 46: -90, 50: -90 } }, B: { y: 11000, sats: { 45: 90, 49: 90 } },
  xB: 184000, col: { x: 184800, y: 2500 }, zC: 500, z: 21500, yO: -13000, xD: 79000, xN: 78450, yN: -17700,
  poteau: PRE + 'Build_PowerPoleMk2_C_2145246520',
};
const FE = { ySud: 6000, xOuest: 24000, yPile: -20600, z: 19000, zPile: 13900 };
const FOREUSES = path.join(__dirname, 'foreuses-tour8-state.json');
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
  // pompe de reference du decalage de la sortie : S203 de la tour de 7 (celles de la pile NE sont demontees)
  return extracteur(cle, 'Recipe_OilPump_C', T7I().actors['petrole pompe S203'], async () => {
    const at = (await call('pose', node)).location;
    return call('buildAim', 'Recipe_OilPump_C', { x: at.x, y: at.y, z: at.z + 1000 }, at, { dryRun: DRY, onActor: node, scrollRotation: capMonde - 90 });
  });
}
// extracteur d'eau au point (xy) du lac, sortie au cap local capL : la molette vaut le cap monde de la sortie + 90 deg
// (extracteurs de la pile NE : molette 270, sortie a l'ouest du monde)
async function extracteurEau(cle, xy, capL) {
  return extracteur(cle, 'Recipe_WaterPump_C', T7I().actors['eau e1 extracteur 28480'], () =>
    call('buildAim', 'Recipe_WaterPump_C', { x: xy.x, y: xy.y, z: ZW + 1000 }, { x: xy.x, y: xy.y, z: ZW - 85 }, { dryRun: DRY, onActor: volumeDe(R.monde(xy)).path, scrollRotation: Math.round(capL + R.axe + 90) }));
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
  // extracteur de puits : son debit suit le pressuriseur (a 250 %), lui reste a 100 % (regle de cadence de client.js)
  if (recipe !== 'Recipe_FrackingExtractor_C' && !(m.pendingPotential >= 2.49)) {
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
  // sortie de la foreuse encore branchee ailleurs (ancienne ligne a demonter avec l'accord de l'utilisateur) : raccord en
  // attente, le reste de la ligne est pose
  const so = S.actor && !P.isPlan(S.actor) && !st.links[nom + ' foreuse > colonne'] ? (await call('connections', S.actor)).find((x) => x.name === S.name) : null;
  if (so && so.connected) console.log(nom + ' foreuse > colonne'.padEnd(30), 'EN ATTENTE : sortie de la foreuse branchee sur', short(so.to));
  // marge souple acceptee sur ce seul convoyeur : a S225 E95 (26/11/2026), seul refus de l'essai a blanc, a la place du
  // premier convoyeur de l'ancienne ligne de la tour du lac (demontee avec l'accord de l'utilisateur)
  else await P.link(nom + ' foreuse > colonne', REC.belt, S.actor, S.name, A(key(0)), 'Input1', { ignore: ['FGCDEncroachingSoftClearance'] });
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

// relais en l'air d'un convoyeur droit en pente douce de (a, z0) a (b, z1) : fusionneurs tous les 45 m au plus
async function relaisPente(nom, a, b, z0, z1, de, nomDe) {
  const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(L / 4500)), cap = Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
  let prev = de, prevN = nomDe;
  const out = [];
  for (let i = 1; i <= n; i++) {
    const p = { x: Math.round(a.x + ((b.x - a.x) * i) / n), y: Math.round(a.y + ((b.y - a.y) * i) / n), z: Math.round(z0 + ((z1 - z0) * i) / n) };
    const M = await P.build(nom + ' ' + i, REC.merger, p, cap);
    if (prev) await P.link(nom + ' ' + (i === 1 ? 'entree' : i - 1 + ' > ' + i), REC.belt, prev, prevN, M, 'Input1');
    prev = M; prevN = 'Output1'; out.push(M);
  }
  return out;
}
// pose d'une foreuse Mk3 a 250 % sur un gisement (ou reprise d'une foreuse deja posee) ; rend sa sortie
async function foreuse8(cle, g, capMonde, existante) {
  if (!st.actors[cle] && existante) { st.actors[cle] = existante; save(); }
  if (st.actors[cle]) {
    const a = st.actors[cle], m = await call('machine', a);
    if (!DRY && !(m.pendingPotential >= 2.49)) { if ((m.powerShards || 0) < 3) await call('addShards', a, 3 - (m.powerShards || 0)); await call('setClock', a, 2.5); }
    const o = (await call('connections', a)).find((c) => /Output/.test(c.name));
    return { actor: a, name: o.name, pos: o.location, n: o.normal };
  }
  if (DRY) return sortieForeuse(g, capMonde);
  const node = PRE + 'BP_ResourceNode' + g, at = (await call('pose', node)).location;
  const r = await call('buildAim', 'Recipe_MinerMk3_C', { x: at.x, y: at.y, z: at.z + 1000 }, at, { onActor: node, scrollRotation: capMonde - 90 });
  P.report(cle, r);
  st.actors[cle] = r.actor; save();
  return foreuse8(cle, g, capMonde);
}
// chaine de poteaux relais en ligne droite du poteau (de, en deAt) a l'acteur (vers) : 50 m au plus entre deux poteaux ;
// rend les paires a cabler [neuf, precedent]
async function chaine(nom, de, deAt, vers) {
  const b = (await call('pose', vers)).location;
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - deAt.x, b.y - deAt.y, b.z - deAt.z) / 5000));
  const plan = [];
  let prev = de;
  for (let i = 1; i < n; i++) {
    const Q = await P.build(nom + ' ' + i, REC.pole, { x: Math.round(deAt.x + ((b.x - deAt.x) * i) / n), y: Math.round(deAt.y + ((b.y - deAt.y) * i) / n), z: Math.round(deAt.z + ((b.z - deAt.z) * i) / n) }, 0);
    plan.push([Q, prev]);
    prev = Q;
  }
  plan.push([prev, vers]);
  return plan;
}
// poteau de la tour le plus proche d'un point (parmi les cles qui verifient re)
async function poteauTour(re, at) {
  let best = null;
  for (const [k, a] of Object.entries(tour().actors).filter(([k]) => re.test(k))) {
    const l = (await call('pose', a)).location, d = Math.hypot(l.x - at.x, l.y - at.y, l.z - at.z);
    if (!best || d < best.d) best = { k, a, at: l, d };
  }
  return best;
}
// cables des consommateurs (cles de l'etat qui verifient re) au poteau le plus proche avec une place (10 cables, 65 m au
// plus) parmi les candidats [{a, at}] ; plan : paires deja prevues (comptees)
async function cablerConso(plan, cand, re) {
  if (DRY) return plan;
  const count = {}, pole = (x) => /PowerPole/.test(String(x));
  const nb = async (act) => (count[act] == null ? (count[act] = (await call('power', act)).wires) : count[act]);
  for (const [a, b] of plan) { await nb(a); if (pole(b)) await nb(b); }
  for (const [a, b] of plan) if (!st.wires[short(a) + ' > ' + short(b)]) { count[a]++; if (pole(b)) count[b]++; }
  for (const [key, act] of Object.entries(st.actors).filter(([k]) => re.test(k))) {
    if (Object.keys(st.wires).some((w) => w.endsWith('> ' + short(act)))) continue;
    const l = (await call('pose', act)).location;
    const cs = cand.map((c) => ({ a: c.a, d: Math.hypot(c.at.x - l.x, c.at.y - l.y, c.at.z - l.z) })).filter((c) => c.d < 6500).sort((u, v) => u.d - v.d);
    let ok = null;
    for (const c of cs) if ((await nb(c.a)) < 10) { ok = c; break; }
    if (!ok) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
    plan.push([ok.a, act]); count[ok.a]++;
  }
  return plan;
}
// colonne d'une foreuse, haut sorti dans le sens de la foreuse (nombre d'ascenseurs pair)
async function colonne8(nom, S, z, d) {
  let nL = Math.max(1, Math.ceil((z - S.pos.z) / 4700));
  if (nL % 2) nL++;
  return colonneForeuse(nom, S, z, nL, d);
}

const PHASES = {
  // charbon : sortie ouest du repartiteur de partage de la tour de 7, ligne en pente vers l'ouest, fusionneur bas (entree
  // est), montee de 4 etages, coin et relais de chaque etage jusqu'a la tete du charbon des N
  async charbon() {
    etiquettes(TAG, 'circuit:charbon-tour8', 'role:ligne');
    const src = T7I().actors['charbon partage tour 8'], at = (await call('pose', src)).location;
    const L1 = await relaisPente('charbon ligne', { x: at.x, y: at.y }, { x: CH.col.x + 1500, y: CH.col.y }, Math.round(at.z), CH.zLigne, src, 'Output3');
    const BAS = await P.build('charbon bas', REC.merger, { x: CH.col.x, y: CH.col.y, z: CH.zLigne }, 90);
    await P.link('charbon ligne > bas', REC.belt, L1[L1.length - 1], 'Output1', BAS, 'Input' + side(90, 'E'));
    etiquettes(TAG, 'circuit:charbon-tour8', 'role:montee');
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
  // soufre S225 E95 (foreuse de l'ancienne tour du lac reprise) : colonne, diagonale vers le sud-ouest de la tour, cote sud
  // (y 3 300), coin sud, face est, montee de 4 etages ; aux etages 3 et 4, fusionneur entre la montee et le « vers T »
  // (apport du soufre S220 E96 / E91, phase soufreB)
  async soufreA() {
    etiquettes(TAG, 'circuit:soufre-tour8', 'role:ligne');
    const ancienne = PRE + 'Build_MinerMk3_C_2146422574';
    const node = (await call('pose', PRE + 'BP_ResourceNode' + SO.g)).location;
    const capL = Math.round((Math.atan2(SO.ySud - node.y, SO.xOuest - node.x) * 180) / Math.PI);
    const S = await foreuse8('soufre foreuse', SO.g, Math.round(capL + R.axe), ancienne);
    console.log('sortie de la foreuse S225 E95 (repere local) : (' + Math.round(S.pos.x) + ' ; ' + Math.round(S.pos.y) + ') a ' + (S.pos.z / 100).toFixed(1) + ' m, vers (' + S.n.x.toFixed(2) + ' ; ' + S.n.y.toFixed(2) + ')');
    const C = await colonne8('soufre', S, SO.zLigne, 700);
    const CC = { x: SO.coin.x, y: SO.coin.y + 300 };
    const CO1 = await P.build('soufre coin ouest', REC.merger, { x: SO.xOuest, y: CC.y, z: SO.zLigne }, 0);
    const dl = Math.hypot(SO.xOuest - C.x, CC.y - C.y), av = { x: Math.round(SO.xOuest + ((C.x - SO.xOuest) * 1500) / dl), y: Math.round(CC.y + ((C.y - CC.y) * 1500) / dl) };
    const L1 = await relaisDroit('soufre ligne', { x: C.x, y: C.y }, av, SO.zLigne, C.top, 'Output1');
    await P.link('soufre ligne > coin ouest', REC.belt, L1[L1.length - 1], 'Output1', CO1, 'Input' + side(0, 'N'));
    const L2 = await relaisDroit('soufre sud', { x: SO.xOuest, y: CC.y }, { x: CC.x - 1500, y: CC.y }, SO.zLigne, CO1, 'Output1');
    const CO = await P.build('soufre coin sud', REC.merger, { x: CC.x, y: CC.y, z: SO.zLigne }, -90);
    await P.link('soufre sud > coin', REC.belt, L2[L2.length - 1], 'Output1', CO, 'Input' + side(-90, 'W'));
    const N = await relaisDroit('soufre face est', CC, { x: SO.col.x, y: SO.col.y + 1500 }, SO.zLigne, CO, 'Output1');
    etiquettes(TAG, 'circuit:soufre-tour8', 'role:montee');
    const M = await montee('soufre', SO.col.x, SO.col.y, SO.monteeZ);
    await P.link('soufre face est > montee e1', REC.belt, N[N.length - 1], 'Output1', A('soufre montee e1'), 'Input1');
    for (const L of NIV) {
      const c = (s) => 'soufre ' + s + ' ' + L.nom, z = L.Z1 + 100;
      const VT = await P.build(c('vers T'), REC.splitter, { x: SO.col.x, y: SO.versT, z }, -90);
      const VN = await P.build(c('vers N'), REC.splitter, { x: SO.col.x, y: SO.versN, z }, -90);
      if (L.k >= 2) {
        const MF = await P.build('soufre2 fusionneur ' + L.nom, REC.merger, { x: SO2.xM, y: SO2.spl.y, z: SO.monteeZ(L) }, -90);
        await P.link('soufre montee > fusionneur ' + L.nom, REC.belt, M[L.nom][0], M[L.nom][1], MF, 'Input1');
        await P.link('soufre fusionneur > vers T ' + L.nom, REC.belt, MF, 'Output1', VT, 'Input1');
      } else await P.link(c('montee > vers T'), REC.belt, M[L.nom][0], M[L.nom][1], VT, 'Input1');
      await P.link(c('vers T > tete'), REC.belt, VT, 'Output' + side(-90, 'W'), tete(L, 'soufre T 0'), 'Input1');
      await P.link(c('vers T > vers N'), REC.belt, VT, 'Output1', VN, 'Input1');
      await P.link(c('vers N > tete'), REC.belt, VN, 'Output' + side(-90, 'W'), tete(L, 'soufre N 0'), 'Input1');
    }
  },
  // soufre S220 E96 (365, sortie sud de la separation, 259 m) et S220 E91 (75) : vers le sud, l'est (descente a 222 m),
  // la bande est, repartiteur d'apport : ouest -> fusionneur de l'etage 3, avant -> ascenseur -> relais -> etage 4
  async soufreB() {
    etiquettes(TAG, 'circuit:soufre2-tour8', 'role:ligne');
    const SP = T7I().actors['soufre2 separation tour 8'], at = (await call('pose', SP)).location, z0 = Math.round(at.z);
    const L1 = await relaisDroit('soufre2 sud', { x: at.x, y: at.y }, { x: at.x, y: SO2.y - 1500 }, z0, SP, 'Output2');
    const C1 = await P.build('soufre2 coin nord', REC.merger, { x: Math.round(at.x), y: SO2.y, z: z0 }, 0);
    await P.link('soufre2 sud > coin', REC.belt, L1[L1.length - 1], 'Output1', C1, 'Input' + side(0, 'N'));
    const L2 = await relaisPente('soufre2 est', { x: at.x, y: SO2.y }, { x: SO2.x - 1500, y: SO2.y }, z0, SO2.z, C1, 'Output1');
    const C2 = await P.build('soufre2 coin est', REC.merger, { x: SO2.x, y: SO2.y, z: SO2.z }, 90);
    await P.link('soufre2 est > coin', REC.belt, L2[L2.length - 1], 'Output1', C2, 'Input' + side(90, 'W'));
    const L3 = await relaisDroit('soufre2 bande est', { x: SO2.x, y: SO2.y }, { x: SO2.spl.x, y: SO2.spl.y - 1500 }, SO2.z, C2, 'Output1');
    etiquettes(TAG, 'circuit:soufre2-tour8', 'role:montee');
    const SPL = await P.build('soufre2 apport', REC.splitter, { x: SO2.spl.x, y: SO2.spl.y, z: SO2.z }, 90);
    await P.link('soufre2 bande est > apport', REC.belt, L3[L3.length - 1], 'Output1', SPL, 'Input1');
    const R4 = await P.build('soufre2 apport e4', REC.merger, { x: SO2.spl.x, y: SO2.spl.y, z: SO2.z4 }, 180);
    await P.link('soufre2 apport > e4', REC.lift, SPL, 'Output1', R4, 'Input' + side(180, 'S'), { snapTolerance: 400 });
    await P.link('soufre2 apport > fusionneur e3', REC.belt, SPL, 'Output' + side(90, 'W'), A('soufre2 fusionneur e3'), 'Input' + side(-90, 'E'));
    await P.link('soufre2 apport > fusionneur e4', REC.belt, R4, 'Output1', A('soufre2 fusionneur e4'), 'Input' + side(-90, 'E'));
    // S220 E91 : foreuse, colonne, puis un coin 15 m a gauche du haut de la colonne S220 E96 de la tour de 7, et l'entree
    // laterale gauche de ce haut : le soufre de E91 suit la ligne de la tour de 7 jusqu'a la separation, qui rend le surplus a
    // la tour de 8 (26/11/2026 : une ligne a part longeait celle de la tour de 7 a 2 m, a la meme hauteur, refus du jeu).
    // Fusionneurs : Input2 a droite du cap, Input3 a gauche.
    etiquettes(TAG, 'circuit:soufre2-tour8', 'role:foreuse');
    const H7 = T7I().actors['soufre2 foreuse colonne 6'], h7 = await call('pose', H7), y7 = Math.round(h7.rotation.yaw);
    const gauche = { x: Math.cos(((y7 - 90) * Math.PI) / 180), y: Math.sin(((y7 - 90) * Math.PI) / 180) };
    const coin = { x: Math.round(h7.location.x + 1500 * gauche.x), y: Math.round(h7.location.y + 1500 * gauche.y), z: Math.round(h7.location.z) };
    const node = (await call('pose', PRE + 'BP_ResourceNode' + SO2.g91)).location;
    const capL = Math.round((Math.atan2(coin.y - node.y, coin.x - node.x) * 180) / Math.PI);
    const S = await foreuse8('soufre2 foreuse E91', SO2.g91, Math.round(capL + R.axe));
    const C = await colonne8('soufre2 E91', S, coin.z, 700);
    const CO = await P.build('soufre2 E91 coin', REC.merger, coin, y7 + 90);
    await P.link('soufre2 E91 colonne > coin', REC.belt, C.top, 'Output1', CO, 'Input2');
    await P.link('soufre2 E91 coin > tour 7', REC.belt, CO, 'Output1', H7, 'Input3');
  },
  // courant de la foreuse S220 E91 : poteau au gisement, chaine jusqu'au poteau de la foreuse S220 E96 de la tour de 7
  async soufreCourant() {
    const src = await loadArea(R.zone({ x0: -3000, y0: -79000, x1: 8000, y1: -70000 }));
    try {
      etiquettes(TAG, 'circuit:soufre2-tour8', 'role:courant');
      const fo = A('soufre2 foreuse E91'), at = (await call('pose', PRE + 'BP_ResourceNode' + SO2.g91)).location;
      const pa = { x: Math.round(at.x) - 1500, y: Math.round(at.y) + 1500, z: Math.round(at.z) + 600 };
      const PO = await P.build('poteau soufre2 E91', REC.pole, pa, 0);
      const plan = [...(await chaine('poteau soufre2 E91 relais', PO, pa, T7I().actors['poteau soufre2'])), [PO, fo]];
      await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
    } finally { await call('streamingSourceRemove', src); }
  },
  // eau : extracteurs, colonnes, couloirs A et B, bande est, montees et tetes (fusee-tour7-intrants.js, eau)
  async eau() {
    for (const C of [EA.A, EA.B]) {
      const ny = Math.sin((C.cap * Math.PI) / 180);
      for (const [e, xs] of Object.entries(C.tuyaux)) {
        const z = EA.z[e], pre = 'eau ' + e + ' ', L = NIV.find((N) => N.nom === e), zt = L.Z1 + 500, hauts = [];
        for (const x of xs) {
          etiquettes(TAG, 'circuit:eau-tour8', 'role:extracteur');
          const S = await extracteurEau(pre + 'extracteur ' + x, { x, y: C.y - ny * 680 }, C.cap);
          if (Math.abs(S.pos.x - x) > 150 || Math.abs(S.pos.y + 220 * S.n.y - C.y) > 150 || Math.abs(S.n.y - ny) > 0.1) {
            throw new Error(pre + 'extracteur ' + x + ' : sortie en (' + Math.round(S.pos.x) + ' ; ' + Math.round(S.pos.y) + ') vers ' + S.n.y.toFixed(2) + ', colonne attendue en y ' + C.y);
          }
          etiquettes(TAG, 'circuit:eau-tour8', 'role:colonne');
          const pied = { x, y: C.y, z: Math.round(S.pos.z) };
          const PD = await P.debout(pre + 'pied ' + x, pied, 'NS');
          await P.link(pre + 'extracteur > pied ' + x, REC.pipe, S.actor, S.name, PD, ny < 0 ? DEBOUT.NS.S : DEBOUT.NS.N);
          const c = await colonneDebout(pre + 'colonne ' + x, pied, pied.z, z, [PD, DEBOUT.NS.H]);
          const T = await P.debout(pre + 'haut ' + x, { x, y: C.y, z }, 'EO');
          await P.link(pre + 'colonne ' + x + ' > haut', REC.pipe, c[0], c[1], T, DEBOUT.EO.B);
          hauts.push(T);
        }
        for (let i = 1; i < hauts.length; i++) await P.link(pre + 'haut ' + xs[i - 1] + ' > ' + xs[i], REC.pipe, hauts[i - 1], DEBOUT.EO.E, hauts[i], DEBOUT.EO.O);
        etiquettes(TAG, 'circuit:eau-tour8', 'role:couloir');
        const xd = xs[xs.length - 1], yM = EA.montee[e], xR = EA.xRelais[C === EA.A ? 'A' : 'B'];
        const d = EA.descente[e], xF = d[d.length - 1], pts = [{ x: d[0], y: C.y }];
        if (d.length === 3) pts.push({ x: d[0], y: d[1] }, { x: d[2], y: d[1] });
        let fin;
        if (!yM) {
          fin = (await ligneJonctions(pre + 'couloir', [hauts[hauts.length - 1], DEBOUT.EO.E], { x: xd, y: C.y }, pts.concat([{ x: xF, y: EA.yTete }, { x: xR, y: EA.yTete }]), z, 'O')).fin;
        } else {
          const D = await ligneJonctions(pre + 'couloir', [hauts[hauts.length - 1], DEBOUT.EO.E], { x: xd, y: C.y }, pts.concat([{ x: xF, y: yM - 1500 }]), z, 'S');
          etiquettes(TAG, 'circuit:eau-tour8', 'role:montee');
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
  },
  // pompes Mk2 : chaque colonne depuis son extracteur ; montees de la bande est depuis la pompe la plus basse des hauts de
  // colonne de leur tuyau
  async eauRelais() {
    etiquettes(TAG, 'circuit:eau-tour8', 'role:pompe');
    for (const C of [EA.A, EA.B]) for (const [e, xs] of Object.entries(C.tuyaux)) {
      const pre = 'eau ' + e + ' ', hauts = [];
      for (const x of xs) {
        const pied = (await call('pose', st.actors[pre + 'pied ' + x])).location;
        // colonne d'un tuyau qui monte ensuite : poussee 40 m au-dessus du couloir (une pompe pres du haut), sinon la premiere
        // pompe de la montee n'avait que 30 cm de tuyau vertical sous la portee (26/11/2026, montee e2). Tuyau sans montee (e1,
        // couloir a la hauteur de la tete) : 40 m aussi, pour la ligne des R 17 m au-dessus de la tete (27/11/2026 : portee
        // 143 m pour une ligne des R a 147 m, R de l'etage 1 sans eau)
        await P.pompesColonne(pre + 'colonne ' + x, { x, y: C.y }, pied.z, pied.z + 1000, EA.z[e] + 4000);
        hauts.push(Math.max(...Object.entries(st.pompesZ || {}).filter(([k]) => k.startsWith(pre + 'colonne ' + x + ' pompe ')).map(([, v]) => v)));
      }
      if (EA.montee[e]) await P.pompesColonne(pre + 'montee', { x: EA.descente[e][EA.descente[e].length - 1], y: EA.montee[e] }, EA.z[e], Math.min(...hauts) + 5000, NIV.find((N) => N.nom === e).Z1 + 500);
    }
  },
  // courant : trois piles de poteaux entre les rangees du lac, reliees par une chaine au poteau de l'etage 1 de la tour le
  // plus proche ; deux poteaux a l'est des montees (depuis « poteau extrants est » de la tour) ; extracteurs et pompes au
  // poteau le plus proche avec une place
  async eauCourant() {
    etiquettes(TAG, 'circuit:eau-tour8', 'role:courant');
    const Z = [-6000, 0, 6000, 12000];
    const POS = { 'est bas': { x: 79300, y: -2500, z: 18300 }, 'est haut': { x: 79300, y: -2500, z: 24800 } };
    for (const [n, x] of [['O', 45010], ['M', 47030], ['E', 49050]]) for (const z of Z) POS['lac ' + n + ' ' + z / 100] = { x, y: -15700, z };
    for (const [k, at] of Object.entries(POS)) await P.build('poteau eau ' + k, REC.pole, at, 0);
    const p = (n) => A('poteau eau ' + n), T = tour().actors;
    const top = POS['lac E 120'], src = await poteauTour(/^poteau e1 /, top);
    console.log('courant du lac depuis', src.k, 'a', Math.round(src.d / 100), 'm');
    const plan = [...(await chaine('poteau eau relais', p('lac E 120'), top, src.a)),
      [p('lac M 120'), p('lac E 120')], [p('lac O 120'), p('lac M 120')], [p('est bas'), T['poteau extrants est']], [p('est haut'), p('est bas')]];
    for (const n of ['O', 'M', 'E']) plan.push([p('lac ' + n + ' 60'), p('lac ' + n + ' 120')], [p('lac ' + n + ' 0'), p('lac ' + n + ' 60')], [p('lac ' + n + ' -60'), p('lac ' + n + ' 0')]);
    const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
    await cablerConso(plan, cand, /^eau e\d (extracteur \d+|.*pompe \d+)$/);
    await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
  },
  async eauEssai() {
    const src = await loadArea(R.zone({ x0: 40000, y0: -20000, x1: 82000, y1: 2000 }));
    try { await PHASES.eau(); await PHASES.eauCourant(); } finally { await call('streamingSourceRemove', src); }
    if (DRY) await P.controle();
  },
  async eauPompes() {
    const src = await loadArea(R.zone({ x0: 40000, y0: -20000, x1: 82000, y1: 2000 }));
    try { await PHASES.eauRelais(); await PHASES.eauCourant(); } finally { await call('streamingSourceRemove', src); }
  },
  // petrole du lac : pompes, coudes et colonnes de la bande ouest, couloir nord, liens du dernier relais, montees du coin
  // nord-est et tuyaux de la bande est jusqu'aux tetes
  async petrole() {
    const zT = (e) => NIV.find((L) => L.nom === e).Z1 + 2200, rad = (c) => (c * Math.PI) / 180;
    etiquettes(TAG, 'circuit:petrole-tour8', 'role:pompe-petrole');
    const S = {};
    for (const [n, o] of [['152', PE.o1], ['151', PE.o2], ['100', PE.p100]]) {
      S[n] = await pompePetrole('petrole pompe ' + n, o.pompe, Math.round(o.cap + R.axe));
      const s = S[n];
      console.log('sortie de la pompe ' + n + ' (repere local) : (' + Math.round(s.pos.x) + ' ; ' + Math.round(s.pos.y) + ') a ' + (s.pos.z / 100).toFixed(1) + ' m, vers (' + s.n.x.toFixed(2) + ' ; ' + s.n.y.toFixed(2) + ')');
      if (s.n.x * Math.cos(rad(o.cap)) + s.n.y * Math.sin(rad(o.cap)) < 0.9) throw new Error('pompe ' + n + ' : sortie pas au cap local ' + o.cap);
    }
    // o1 : pompe 152 -> ouest a la hauteur de la sortie -> colonne (53 550 ; y de la sortie) -> 139 m -> nord -> est
    etiquettes(TAG, 'circuit:petrole-tour8', 'role:colonne');
    const a1 = S['152'], z1 = Math.round(a1.pos.z), y1 = Math.round(a1.pos.y);
    const C1 = await P.debout('petrole o1 coude', { x: PE.o1.xO, y: y1, z: z1 }, 'EO');
    await P.link('petrole o1 pompe > coude', REC.pipe, a1.actor, a1.name, C1, DEBOUT.EO.E);
    const c1 = await colonneDebout('petrole o1 colonne', { x: PE.o1.xO, y: y1 }, z1, PE.z, [C1, DEBOUT.EO.H]);
    const H1 = await P.debout('petrole o1 haut', { x: PE.o1.xO, y: y1, z: PE.z }, 'NS');
    await P.link('petrole o1 colonne > haut', REC.pipe, c1[0], c1[1], H1, DEBOUT.NS.B);
    etiquettes(TAG, 'circuit:petrole-tour8', 'role:couloir');
    const L1 = await ligneJonctions('petrole o1', [H1, DEBOUT.NS.N], { x: PE.o1.xO, y: y1 }, [{ x: PE.o1.xO, y: PE.o1.yN }, { x: PE.xLien, y: PE.o1.yN }], PE.z, 'E');
    // o2 : pompe 151 -> nord (coude en y -6 000) -> ouest -> colonne (53 050 ; -6 000) -> 139 m -> nord -> est ; la pompe 100
    // entre par le bas d'une jonction debout du couloir, au-dessus de sa colonne
    etiquettes(TAG, 'circuit:petrole-tour8', 'role:colonne');
    const a2 = S['151'], z2 = Math.round(a2.pos.z), x2 = Math.round(a2.pos.x), yC = PE.o2.yCoude;
    const K2 = await P.build('petrole o2 coude', REC.junction, { x: x2, y: yC, z: z2 }, 0);
    await P.link('petrole o2 pompe > coude', REC.pipe, a2.actor, a2.name, K2, 'Connection2');
    const B2 = await ligneJonctions('petrole o2 bas', [K2, 'Connection0'], { x: x2, y: yC }, [{ x: Math.round((x2 + PE.o2.xO) / 2), y: yC }], z2, 'O');
    const C2 = await P.debout('petrole o2 pied', { x: PE.o2.xO, y: yC, z: z2 }, 'EO');
    await P.link('petrole o2 bas > pied', REC.pipe, B2.fin[0], B2.fin[1], C2, DEBOUT.EO.E);
    const c2 = await colonneDebout('petrole o2 colonne', { x: PE.o2.xO, y: yC }, z2, PE.z, [C2, DEBOUT.EO.H]);
    const H2 = await P.debout('petrole o2 haut', { x: PE.o2.xO, y: yC, z: PE.z }, 'NS');
    await P.link('petrole o2 colonne > haut', REC.pipe, c2[0], c2[1], H2, DEBOUT.NS.B);
    const a3 = S['100'], z3 = Math.round(a3.pos.z), x3 = Math.round(a3.pos.x);
    const F3 = await P.debout('petrole p100 pied', { x: x3, y: PE.o2.yN, z: z3 }, 'NS');
    await P.link('petrole p100 pompe > pied', REC.pipe, a3.actor, a3.name, F3, DEBOUT.NS.S);
    const c3 = await colonneDebout('petrole p100 colonne', { x: x3, y: PE.o2.yN }, z3, PE.z, [F3, DEBOUT.NS.H]);
    etiquettes(TAG, 'circuit:petrole-tour8', 'role:couloir');
    const L2a = await ligneJonctions('petrole o2', [H2, DEBOUT.NS.N], { x: PE.o2.xO, y: yC }, [{ x: PE.o2.xO, y: PE.o2.yN }, { x: x3 - 1500, y: PE.o2.yN }], PE.z, 'E');
    const J100 = await P.debout('petrole o2 p100', { x: x3, y: PE.o2.yN, z: PE.z }, 'EO');
    await P.link('petrole o2 > p100', REC.pipe, L2a.fin[0], L2a.fin[1], J100, DEBOUT.EO.O);
    await P.link('petrole p100 colonne > o2', REC.pipe, c3[0], c3[1], J100, DEBOUT.EO.B);
    const L2 = await ligneJonctions('petrole o2 est', [J100, DEBOUT.EO.E], { x: x3, y: PE.o2.yN }, [{ x: PE.xLien, y: PE.o2.yN }], PE.z, 'E');
    // liens du dernier relais, du sud au nord : o1 -> o2 -> o3 -> o4
    const J1 = L1.aux[PE.xLien + ',' + PE.o1.yN], J2 = L2.aux[PE.xLien + ',' + PE.o2.yN];
    const J3 = await P.build('petrole o3 lien', REC.junction, { x: PE.xLien, y: PE.liens.o3, z: PE.z }, 0);
    const J4 = await P.build('petrole o4 lien', REC.junction, { x: PE.xLien, y: PE.liens.o4, z: PE.z }, 0);
    await P.link('petrole lien o1 > o2', REC.pipe, J1, 'Connection3', J2, 'Connection2');
    await P.link('petrole lien o2 > o3', REC.pipe, J2, 'Connection3', J3, 'Connection2');
    await P.link('petrole lien o3 > o4', REC.pipe, J3, 'Connection3', J4, 'Connection2');
    // montees du coin nord-est, puis la bande est vers le sud a la hauteur de chaque tete, et la tete par l'est
    etiquettes(TAG, 'circuit:petrole-tour8', 'role:montee');
    const de = { e1: J1, e2: J2, e3: J3, e4: J4 };
    for (const L of NIV) {
      const e = L.nom, xy = PE.montees[e], pre = 'petrole ' + e + ' ', z = zT(e);
      const CB = await P.debout(pre + 'pied', { x: xy.x, y: xy.y, z: PE.z }, 'EO');
      await P.link(pre + 'lien > pied', REC.pipe, de[e], 'Connection1', CB, DEBOUT.EO.O);
      const c = await colonneDebout(pre + 'montee', xy, PE.z, z, [CB, DEBOUT.EO.H]);
      const CT = await P.debout(pre + 'coin', { x: xy.x, y: xy.y, z }, 'NS');
      await P.link(pre + 'montee > coin', REC.pipe, c[0], c[1], CT, DEBOUT.NS.B);
      const D = await ligneJonctions(pre + 'est', [CT, DEBOUT.NS.S], xy, [{ x: xy.x, y: PE.yTete }], z, 'O');
      await P.link(pre + 'est > tete', REC.pipe, D.fin[0], D.fin[1], tete(L, 'petrole 73200'), 'Connection1');
    }
  },
  // pompes Mk2 : colonnes des pompes de gisement (poussee 40 m au-dessus du couloir, comme l'eau), puis montees du coin
  // nord-est depuis la plus basse des portees des colonnes
  async petroleRelais() {
    etiquettes(TAG, 'circuit:petrole-tour8', 'role:pompe');
    const zT = (e) => NIV.find((L) => L.nom === e).Z1 + 2200, pz = (k) => (st.actors[k] ? (call('pose', st.actors[k])) : null);
    const cols = [['petrole o1 colonne', 'petrole o1 coude'], ['petrole o2 colonne', 'petrole o2 pied'], ['petrole p100 colonne', 'petrole p100 pied']];
    const hauts = [];
    for (const [cle, pied] of cols) {
      const p = (await pz(pied)).location;
      await P.pompesColonne(cle, p, p.z, p.z + 1000, PE.z + 4000);
      hauts.push(Math.max(...Object.entries(st.pompesZ || {}).filter(([k]) => k.startsWith(cle + ' pompe ')).map(([, v]) => v)));
    }
    const portee = Math.min(...hauts) + 5000;
    for (const L of NIV) await P.pompesColonne('petrole ' + L.nom + ' montee', PE.montees[L.nom], PE.z, portee, zT(L.nom));
  },
  // courant : piles de poteaux a l'ouest (colonnes o1 et o2, pompes 152 et 151) et a la colonne de la pompe 100, reliees
  // aux piles du lac ; pile au coin nord-est (montees), reliee au poteau de la tour le plus proche
  async petroleCourant() {
    etiquettes(TAG, 'circuit:petrole-tour8', 'role:courant');
    const Z = [-6000, 0, 6000, 12000], POS = { gisements: { x: 56700, y: -3300, z: -6500 } };
    for (const z of Z) { POS['ouest ' + z / 100] = { x: 52300, y: -4300, z }; POS['p100 ' + z / 100] = { x: 62600, y: -15700, z }; }
    for (const z of [17000, 23000, 29000]) POS['NE ' + z / 100] = { x: 76500, y: -16450, z };
    for (const [k, at] of Object.entries(POS)) await P.build('poteau petrole ' + k, REC.pole, at, 0);
    const p = (n) => A('poteau petrole ' + n), lac = (n) => A('poteau eau lac E ' + n);
    const ne = POS['NE 170'], src = await poteauTour(/^poteau e[12] /, ne);
    console.log('courant du coin nord-est depuis', src.k, 'a', Math.round(src.d / 100), 'm');
    const plan = [...(await chaine('poteau petrole relais ouest', p('ouest 0'), POS['ouest 0'], lac('0'))),
      ...(await chaine('poteau petrole relais p100', p('p100 0'), POS['p100 0'], lac('0'))),
      ...(await chaine('poteau petrole relais NE', p('NE 170'), ne, src.a)),
      [p('gisements'), p('ouest -60')], [p('NE 230'), p('NE 170')], [p('NE 290'), p('NE 230')]];
    for (const n of ['ouest', 'p100']) plan.push([p(n + ' -60'), p(n + ' 0')], [p(n + ' 60'), p(n + ' 0')], [p(n + ' 120'), p(n + ' 60')]);
    const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
    await cablerConso(plan, cand, /^petrole (pompe \d+|.*pompe \d+)$/);
    await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
  },
  async petrolePompes() {
    const src = await loadArea(R.zone({ x0: 44000, y0: -19000, x1: 80000, y1: 0 }));
    try { await PHASES.petroleRelais(); await PHASES.petroleCourant(); } finally { await call('streamingSourceRemove', src); }
  },
  async petroleEssai() {
    const src = await loadArea(R.zone({ x0: 50000, y0: -19000, x1: 80000, y1: 0 }));
    try { await PHASES.petrole(); } finally { await call('streamingSourceRemove', src); }
    if (DRY) await P.controle();
  },
  // --- atelier d'acide (repere RA, etat a part) : machines, lignes des melangeurs, pile des plaques, colonne d'eau des
  // raffineries, courant interne (fusee-tour7-intrants.js, atelierMachines / Lignes / Pile / Eau / Courant)
  async atelierMachines() {
    etiquettes(TAG, 'circuit:acide-tour8', 'role:machine');
    const T = AT, P5 = T.pile;
    for (const [j, x] of T.xs.entries()) await PA.build('atelier melangeur ' + j, 'Recipe_Blender_C', { x, y: T.Yb, z: T.Z }, 180);
    for (let k = 0; k < P5.n; k++) {
      const z = T.Z + 3100 * k;
      await PA.build('atelier raffinerie p' + k, 'Recipe_OilRefinery_C', { x: P5.raff.x, y: P5.raff.y, z }, 180);
      await PA.build('atelier constructeur p' + k, 'Recipe_ConstructorMk1_C', { x: P5.xc, y: P5.yK, z }, 0);
    }
    if (DRY) return;
    const recette = async (k, rec, clock) => {
      const r = await call('setRecipe', PA.st.actors[k], rec);
      await call('setClock', PA.st.actors[k], clock);
      console.log(k.padEnd(44), r.recipe, 'a', Math.round(clock * 1000) / 10, '%');
    };
    for (let j = 0; j < T.N; j++) await recette('atelier melangeur ' + j, 'Recipe_NitricAcid_C', T.clocks.blender);
    for (let k = 0; k < P5.n; k++) {
      await recette('atelier raffinerie p' + k, 'Recipe_Alternate_PureIronIngot_C', T.clocks.raffinerie);
      await recette('atelier constructeur p' + k, 'Recipe_IronPlate_C', T.clocks.constructeur);
    }
  },
  async atelierLignes() {
    const T = AT, a = PA.A, m = (j) => a('atelier melangeur ' + j);
    const ligne = async (prefix, xs, y, z) => {
      for (const x of xs) await PA.build(prefix + ' ' + x, REC.junction, { x, y, z }, -90);
      for (let i = 1; i < xs.length; i++) await PA.link(prefix + ' ' + xs[i - 1] + ' > ' + xs[i], REC.pipe, a(prefix + ' ' + xs[i - 1]), 'Connection2', a(prefix + ' ' + xs[i]), 'Connection3');
      return (x) => a(prefix + ' ' + x);
    };
    etiquettes(TAG, 'circuit:acide-tour8-plaques', 'role:ligne');
    for (const [j, x] of T.xs.entries()) await PA.build('atelier plaques ' + j, REC.splitter, { x: x - 200, y: T.yL, z: T.Z + 100 }, 180);
    for (let j = T.N - 1; j > 0; j--) await PA.link('atelier plaques ' + j + ' > ' + (j - 1), REC.belt, a('atelier plaques ' + j), 'Output1', a('atelier plaques ' + (j - 1)), 'Input1');
    for (let j = 0; j < T.N; j++) await PA.link('atelier plaques > melangeur ' + j, REC.belt, a('atelier plaques ' + j), 'Output' + side(180, 'N'), m(j), 'Input0');
    etiquettes(TAG, 'circuit:acide-tour8-azote', 'role:ligne');
    const AZL = await ligne('atelier azote', T.xs.map((x) => x + 200), T.yL, T.Z + 500);
    for (const [j, x] of T.xs.entries()) await PA.link('atelier azote > melangeur ' + j, REC.pipe, AZL(x + 200), 'Connection1', m(j), 'PipeInputFactory');
    etiquettes(TAG, 'circuit:acide-tour8-eau', 'role:ligne');
    const EAU = await ligne('atelier eau', T.xs.map((x) => x + 600), T.yL, T.Z + 900);
    for (const [j, x] of T.xs.entries()) await PA.link('atelier eau > melangeur ' + j, REC.pipe, EAU(x + 600), 'Connection1', m(j), 'PipeInputFactory1');
    etiquettes(TAG, 'circuit:acide-tour8', 'role:ligne');
    const AC = await ligne('atelier acide', T.xs.map((x) => x + 600), T.yA, T.Z + 500);
    for (const [j, x] of T.xs.entries()) await PA.link('atelier melangeur ' + j + ' > acide', REC.pipe, m(j), 'PipeOutputFactory', AC(x + 600), 'Connection0');
  },
  async atelierPile() {
    etiquettes(TAG, 'circuit:acide-tour8-plaques', 'role:pile');
    const T = AT, P5 = T.pile, a = (k) => PA.A('atelier ' + k), cap = (k) => (k % 2 === 0 ? 180 : 0);
    for (let k = 0; k < P5.n; k++) {
      await PA.build('atelier minerai p' + k, REC.splitter, { x: P5.xc, y: P5.yM, z: T.Z + 3100 * k + 100 }, cap(k));
      await PA.build('atelier collecte p' + k, REC.merger, { x: P5.xc, y: P5.yc, z: T.Z + 3100 * k + 100 }, cap(k));
    }
    for (let k = 1; k < P5.n; k++) {
      await PA.link('atelier minerai p' + (k - 1) + ' > p' + k, REC.lift, a('minerai p' + (k - 1)), 'Output1', a('minerai p' + k), 'Input1', { snapTolerance: 400 });
      await PA.link('atelier collecte p' + k + ' > p' + (k - 1), REC.lift, a('collecte p' + k), 'Output1', a('collecte p' + (k - 1)), 'Input1', { snapTolerance: 400 });
    }
    for (let k = 0; k < P5.n; k++) {
      await PA.link('atelier minerai > raffinerie p' + k, REC.belt, a('minerai p' + k), 'Output' + side(cap(k), 'S'), a('raffinerie p' + k), 'Input0');
      await PA.link('atelier raffinerie > constructeur p' + k, REC.belt, a('raffinerie p' + k), 'Output1', a('constructeur p' + k), 'Input0');
      await PA.link('atelier constructeur > collecte p' + k, REC.belt, a('constructeur p' + k), 'Output0', a('collecte p' + k), 'Input' + side(cap(k), 'N'));
    }
    await PA.link('atelier collecte > plaques', REC.belt, a('collecte p0'), 'Output1', a('plaques ' + (T.N - 1)), 'Input1');
  },
  // colonne d'eau des raffineries depuis le bout est (repere RA) de la ligne d'eau ; l'eau entre par le bout ouest
  async atelierEauPile() {
    etiquettes(TAG, 'circuit:acide-tour8-eau', 'role:ligne');
    const T = AT, P5 = T.pile, a = PA.A;
    const PD = await PA.debout('atelier eau pile pied', { x: P5.eau.x, y: P5.eau.y, z: T.Z - 400 }, 'EO');
    const CD = await PA.build('atelier eau pile coude', REC.junction, { x: P5.eau.x - 1700, y: P5.eau.y, z: T.Z + 100 }, 0);
    await PA.link('atelier eau ligne > coude', REC.pipe, a('atelier eau ' + (T.xs[T.N - 1] + 600)), 'Connection2', CD, 'Connection2');
    await PA.link('atelier eau coude > pile', REC.pipe, CD, 'Connection1', PD, DEBOUT.EO.O);
    const col = [];
    for (let k = 0; k < P5.n; k++) col.push(await PA.debout('atelier eau pile p' + k, { x: P5.eau.x, y: P5.eau.y, z: T.Z + 3100 * k + 175 }, 'NS'));
    await PA.link('atelier eau pile 0', REC.pipe, PD, DEBOUT.EO.H, col[0], DEBOUT.NS.B);
    for (let k = 1; k < P5.n; k++) await PA.link('atelier eau pile ' + k, REC.pipe, col[k - 1], DEBOUT.NS.H, col[k], DEBOUT.NS.B);
    for (let k = 0; k < P5.n; k++) await PA.link('atelier eau > raffinerie p' + k, REC.pipe, col[k], DEBOUT.NS.S, a('atelier raffinerie p' + k), 'PipeInputFactory');
  },
  // courant interne : poteaux le long des lignes (repere RA y -11 500) et pile de poteaux a cote de la pile des plaques ;
  // machines au poteau le plus proche avec une place (le raccord au reseau : phase atelierRaccords)
  async atelierCourant() {
    etiquettes(TAG, 'circuit:acide-tour8', 'role:courant');
    const P5 = AT.pile, a = PA.A;
    const POS = { R0: { x: 82000, y: -11500, z: AT.Z + 1400 }, R1: { x: 88000, y: -11500, z: AT.Z + 1400 }, R2: { x: 94000, y: -11500, z: AT.Z + 1400 }, R3: { x: 100000, y: -11500, z: AT.Z + 1400 } };
    for (let k = 0; k < P5.n; k++) POS['pile ' + k] = { x: P5.xPoteaux, y: P5.raff.y, z: AT.Z + 3100 * k + 1500 };
    for (const [k, at] of Object.entries(POS)) await PA.build('poteau atelier ' + k, REC.pole, at, 0);
    const p = (n) => a('poteau atelier ' + n);
    const plan = [[p('R1'), p('R0')], [p('R2'), p('R1')], [p('R3'), p('R2')], [p('pile 0'), p('R3')]];
    for (let k = 1; k < P5.n; k++) plan.push([p('pile ' + k), p('pile ' + (k - 1))]);
    if (!DRY) {
      const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
      const count = {}, pole = (x) => /PowerPole/.test(String(x));
      const nb = async (act) => (count[act] == null ? (count[act] = (await call('power', act)).wires) : count[act]);
      for (const [u, v] of plan) { await nb(u); if (pole(v)) await nb(v); }
      for (const [u, v] of plan) if (!PA.st.wires[short(u) + ' > ' + short(v)]) { count[u]++; if (pole(v)) count[v]++; }
      for (const [key, act] of Object.entries(PA.st.actors).filter(([k]) => /^atelier (melangeur|raffinerie|constructeur) |^atelier .*pompe \d+$/.test(k))) {
        if (Object.keys(PA.st.wires).some((w) => w.endsWith('> ' + short(act)))) continue;
        const l = (await RA.call('pose', act)).location;
        const cs = cand.map((c) => ({ a: c.a, d: Math.hypot(c.at.x - l.x, c.at.y - l.y, c.at.z - l.z) })).filter((c) => c.d < 6500).sort((u, v) => u.d - v.d);
        let ok = null;
        for (const c of cs) if ((await nb(c.a)) < 10) { ok = c; break; }
        if (!ok) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
        plan.push([ok.a, act]); count[ok.a]++;
      }
    }
    await PA.cables(plan, (x) => (PA.isPlan(x) ? x.slice(5) : short(x)));
  },
  async atelierEssai() {
    const src = await loadArea(R.zone({ x0: 24000, y0: -28000, x1: 52000, y1: -18000 }));
    try {
      for (const ph of ['atelierMachines', 'atelierLignes', 'atelierPile', 'atelierEauPile', 'atelierCourant']) { console.log('=== ' + ph); await PHASES[ph](); }
    } finally { await call('streamingSourceRemove', src); }
    if (DRY) await PA.controle();
  },
  // --- azote du puits 8 : pressuriseur, extracteurs, colonnes, tuyaux A et B vers l'atelier, H vers le coin puis les tetes
  // Azote A aussi par l'autre bout de la ligne d'azote de l'atelier, l'entree nord de la jonction du melangeur 0
  // (27/11/2026 : A et B n'entraient que par les jonctions des melangeurs 9 et 8 ; la ligne Mk2, 600 m3/min, devait en
  // porter 896 vers les melangeurs 0 a 7 : ceux du bout manquaient d'azote, l'acide manquait et l'etage 4 de la tour
  // s'arretait). A prolonge de 171 m le long de y -26 700 depuis son dernier relais (A 11, au droit du melangeur 9),
  // relais tous les 45 m au plus, puis 15 m droit vers le sud dans la ligne.
  async azoteAtelierBout() {
    etiquettes(TAG, 'circuit:azote-tour8', 'role:ligne');
    const xA = AT.xs[0] + 200, x0 = 130500 - xA, x11 = 130500 - (AT.xs[AT.N - 1] + 200);
    const L = await ligneJonctions('azote A bout', [A('azote A 11'), 'Connection1'], { x: x11, y: -26700 }, [{ x: x0, y: -26700 }], AZ.zA, 'S');
    await P.link('azote A bout > atelier melangeur 0', REC.pipe, L.fin[0], L.fin[1], PA.A('atelier azote ' + xA), 'Connection0');
    if (DRY) await P.controle();
  },
  async azote() {
    const rad = (c) => (c * Math.PI) / 180, pres = async (cle, core) => {
      etiquettes(TAG, 'circuit:azote-tour8', 'role:pressuriseur');
      if (!st.actors[cle]) {
        const CORE = PRE + core, c = (await call('pose', CORE)).location;
        const r = await call('buildAim', 'Recipe_FrackingSmasher_C', { x: c.x, y: c.y, z: c.z + 1500 }, c, { dryRun: DRY, onActor: CORE, ignore: ['FGCDInvalidFloor'] });
        P.report(cle, r);
        if (DRY && r.hologram) P.PLAN[cle] = { recipe: 'Recipe_FrackingSmasher_C', at: r.hologram.location, yaw: r.hologram.rotation.yaw, blocking: r.blocking || [] };
        if (r.built) { st.actors[cle] = r.actor; save(); }
      }
      if (!DRY) { const a = st.actors[cle], m = await call('machine', a); if (!(m.pendingPotential >= 2.49)) { if ((m.powerShards || 0) < 3) await call('addShards', a, 3 - (m.powerShards || 0)); await call('setClock', a, 2.5); } }
    };
    await pres('azote pressuriseur', AZ.core);
    const tops = {}, cols = {};
    for (const [g, defs] of [['A', AZ.A], ['B', AZ.B], ['H', AZ.H]]) {
      const z = g === 'H' ? AZ.zH : AZ.zA, axeH = g === 'B' ? 'NS' : 'EO';
      for (const [sat, d] of Object.entries(defs).filter(([k]) => !['jonction', 'coin'].includes(k))) {
        etiquettes(TAG, 'circuit:azote-tour8', 'role:extracteur');
        const SAT = PRE + 'BP_FrackingSatellite' + sat, at = (await call('pose', SAT)).location;
        const S = await extracteur('azote extracteur ' + sat, 'Recipe_FrackingExtractor_C', T7I().actors['azote extracteur 13'], () =>
          call('buildAim', 'Recipe_FrackingExtractor_C', { x: at.x, y: at.y, z: at.z + 1500 }, at, { dryRun: DRY, onActor: SAT, scrollRotation: Math.round(d.cap + R.axe) }));
        const col = d.col(at), n = { x: Math.cos(rad(d.cap)), y: Math.sin(rad(d.cap)) };
        const av = (col.x - S.pos.x) * n.x + (col.y - S.pos.y) * n.y, lat = Math.abs((col.x - S.pos.x) * n.y - (col.y - S.pos.y) * n.x);
        console.log('azote ' + sat + ' : sortie (' + Math.round(S.pos.x) + ' ; ' + Math.round(S.pos.y) + ') a ' + (S.pos.z / 100).toFixed(1) + ' m, colonne a ' + Math.round(av / 100) + ' m devant');
        if (S.n.x * n.x + S.n.y * n.y < 0.9 || av < 250 || lat > 150) throw new Error('azote extracteur ' + sat + ' : sortie (' + Math.round(S.pos.x) + ' ; ' + Math.round(S.pos.y) + ') vers (' + S.n.x.toFixed(2) + ' ; ' + S.n.y.toFixed(2) + '), colonne attendue en (' + col.x + ' ; ' + col.y + ')');
        etiquettes(TAG, 'circuit:azote-tour8', 'role:colonne');
        const axe = Math.abs(n.x) > 0.5 ? 'EO' : 'NS', pied = { x: col.x, y: col.y, z: Math.round(S.pos.z) };
        const entree = axe === 'EO' ? (n.x > 0 ? DEBOUT.EO.O : DEBOUT.EO.E) : (n.y < 0 ? DEBOUT.NS.S : DEBOUT.NS.N);
        const PD = await P.debout('azote ' + sat + ' pied', pied, axe);
        await P.link('azote ' + sat + ' extracteur > pied', REC.pipe, S.actor, S.name, PD, entree);
        const c = await colonneDebout('azote ' + sat + ' colonne', col, pied.z, z, [PD, DEBOUT[axe].H]);
        tops[sat] = await P.debout('azote ' + sat + ' haut', { x: col.x, y: col.y, z }, axeH);
        cols[sat] = col;
        await P.link('azote ' + sat + ' colonne > haut', REC.pipe, c[0], c[1], tops[sat], DEBOUT[axeH].B);
      }
    }
    etiquettes(TAG, 'circuit:azote-tour8', 'role:ligne');
    const x8 = (xA) => 130500 - xA, yL8 = -37500 - AT.yL;
    // A : 5 -> 4 -> l'est, le nord, l'est, entree nord de la jonction d'azote du 10e melangeur
    await P.link('azote A haut 5 > 4', REC.pipe, tops[5], DEBOUT.EO.E, tops[4], DEBOUT.EO.O);
    const xa = x8(AT.xs[AT.N - 1] + 200), LA = await ligneJonctions('azote A', [tops[4], DEBOUT.EO.E], cols[4], [{ x: cols[4].x + 1500, y: cols[4].y }, { x: cols[4].x + 1500, y: -26700 }, { x: xa, y: -26700 }], AZ.zA, 'S');
    await P.link('azote A > atelier', REC.pipe, LA.fin[0], LA.fin[1], PA.A('atelier azote ' + (AT.xs[AT.N - 1] + 200)), 'Connection0');
    // B : _2 et 2 -> jonction (-9 000 ; -28 200) -> l'est le long de y -28 200 -> entree nord de celle du 9e melangeur
    const JB = await P.build('azote B jonction', REC.junction, { x: AZ.B.jonction.x, y: AZ.B.jonction.y, z: AZ.zA }, 0);
    await P.link('azote B haut _2 > jonction', REC.pipe, tops._2, DEBOUT.NS.N, JB, 'Connection2');
    await P.link('azote B haut 2 > jonction', REC.pipe, tops[2], DEBOUT.NS.S, JB, 'Connection3');
    const xb = x8(AT.xs[AT.N - 2] + 200), LB = await ligneJonctions('azote B', [JB, 'Connection1'], AZ.B.jonction, [{ x: xb, y: AZ.B.jonction.y }], AZ.zA, 'S');
    await P.link('azote B > atelier', REC.pipe, LB.fin[0], LB.fin[1], PA.A('atelier azote ' + (AT.xs[AT.N - 2] + 200)), 'Connection0');
    if (Math.abs(yL8 + 25200) > 1) throw new Error('ligne d\'azote de l\'atelier attendue en y -25 200');
    // H : 3 -> 18_3 -> l'est le long de y -29 000 -> coin (arrivee du satellite 37 par le nord) -> tetes
    await P.link('azote H haut 3 > 18_3', REC.pipe, tops[3], DEBOUT.EO.E, tops['18_3'], DEBOUT.EO.O);
    const LH = await ligneJonctions('azote H', [tops['18_3'], DEBOUT.EO.E], cols['18_3'], [AZ.H.coin], AZ.zH, 'S');
    etiquettes(TAG, 'circuit:azote-tour8', 'role:montee');
    const LT = await ligneJonctions('azote tetes', LH.fin, AZ.H.coin, AZ.tetes.chemin, AZ.zH, 'O');
    const T0 = await P.debout('azote tour', { x: AZ.tetes.tour.x, y: AZ.tetes.tour.y, z: AZ.zH }, 'EO');
    await P.link('azote tetes > tour', REC.pipe, LT.fin[0], LT.fin[1], T0, DEBOUT.EO.E);
    const E1 = await P.debout('azote tete e1', { x: AZ.tetes.tour.x, y: AZ.tetes.tour.y, z: NIV[0].Z1 + 500 }, 'EO');
    await P.link('azote tour > e1', REC.pipe, T0, DEBOUT.EO.B, E1, DEBOUT.EO.H);
    await P.link('azote e1 > tete', REC.pipe, E1, DEBOUT.EO.O, tete(NIV[0], 'azote N 74400'), 'Connection1');
    let bas = [T0, DEBOUT.EO.H], z0 = AZ.zH;
    for (const Lv of NIV.slice(1)) {
      const z = Lv.Z1 + 500, cc = await colonneDebout('azote tour ' + Lv.nom, AZ.tetes.tour, z0, z, bas);
      const E = await P.debout('azote tete ' + Lv.nom, { x: AZ.tetes.tour.x, y: AZ.tetes.tour.y, z }, 'EO');
      await P.link('azote tour > ' + Lv.nom, REC.pipe, cc[0], cc[1], E, DEBOUT.EO.B);
      await P.link('azote ' + Lv.nom + ' > tete', REC.pipe, E, DEBOUT.EO.O, tete(Lv, 'azote N 74400'), 'Connection1');
      bas = [E, DEBOUT.EO.H]; z0 = z;
    }
  },
  // satellite 37 (S108 E89) : pressuriseur du coeur le plus proche, extracteur (sortie a l'ouest), colonne jusqu'a 200 m,
  // l'ouest jusqu'en x 76 000, le sud jusqu'en y -30 000, descente a 163 m, entree nord du coin du tuyau H
  async azote37() {
    const S7 = AZ.s37, SAT = PRE + S7.sat, at = (await call('pose', SAT)).location;
    // coeur du satellite : champ « core » de data/mapObjects.json (le scan des coeurs ne rend rien autour de S108 E89) ; sa
    // position est relue en jeu
    const MO = require('../../../../data/mapObjects.json'), fm = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => fm(x, d + 1)) : []);
    const wm = fm(MO.options.find((t) => t.tabId === 'resource_wells')).find((m) => m.pathName.endsWith('.' + S7.sat));
    if (!wm || !wm.core) throw new Error('coeur du satellite 37 introuvable dans mapObjects.json');
    const core = wm.core.split('.').pop(), cl = (await call('pose', PRE + core)).location;
    console.log('coeur du satellite 37 :', core, 'a', Math.round(Math.hypot(cl.x - at.x, cl.y - at.y) / 100), 'm');
    etiquettes(TAG, 'circuit:azote-tour8', 'role:pressuriseur');
    if (!st.actors['azote pressuriseur 37']) {
      const CORE = PRE + core, c = (await call('pose', CORE)).location;
      const r = await call('buildAim', 'Recipe_FrackingSmasher_C', { x: c.x, y: c.y, z: c.z + 1500 }, c, { dryRun: DRY, onActor: CORE, ignore: ['FGCDInvalidFloor'] });
      P.report('azote pressuriseur 37', r);
      if (DRY && r.hologram) P.PLAN['azote pressuriseur 37'] = { recipe: 'Recipe_FrackingSmasher_C', at: r.hologram.location, yaw: r.hologram.rotation.yaw, blocking: r.blocking || [] };
      if (r.built) { st.actors['azote pressuriseur 37'] = r.actor; save(); }
    }
    if (!DRY) { const a = st.actors['azote pressuriseur 37'], m = await call('machine', a); if (!(m.pendingPotential >= 2.49)) { if ((m.powerShards || 0) < 3) await call('addShards', a, 3 - (m.powerShards || 0)); await call('setClock', a, 2.5); } }
    etiquettes(TAG, 'circuit:azote-tour8', 'role:extracteur');
    const S = await extracteur('azote extracteur 37', 'Recipe_FrackingExtractor_C', T7I().actors['azote extracteur 13'], () =>
      call('buildAim', 'Recipe_FrackingExtractor_C', { x: at.x, y: at.y, z: at.z + 1500 }, at, { dryRun: DRY, onActor: SAT, scrollRotation: Math.round(180 + R.axe) }));
    if (S.n.x > -0.9) throw new Error('azote extracteur 37 : sortie vers (' + S.n.x.toFixed(2) + ' ; ' + S.n.y.toFixed(2) + ')');
    etiquettes(TAG, 'circuit:azote-tour8', 'role:colonne');
    const pied = { x: Math.round(S.pos.x - 700), y: Math.round(S.pos.y), z: Math.round(S.pos.z) };
    const PD = await P.debout('azote 37 pied', pied, 'EO');
    await P.link('azote 37 extracteur > pied', REC.pipe, S.actor, S.name, PD, DEBOUT.EO.E);
    const c = await colonneDebout('azote 37 colonne', pied, pied.z, S7.z, [PD, DEBOUT.EO.H]);
    const HT = await P.debout('azote 37 haut', { x: pied.x, y: pied.y, z: S7.z }, 'EO');
    await P.link('azote 37 colonne > haut', REC.pipe, c[0], c[1], HT, DEBOUT.EO.B);
    etiquettes(TAG, 'circuit:azote-tour8', 'role:ligne');
    const L = await ligneJonctions('azote 37', [HT, DEBOUT.EO.O], pied, [{ x: S7.x, y: pied.y }, { x: S7.x, y: S7.yDescente - 1500 }], S7.z, 'S');
    const DH = await P.debout('azote 37 descente', { x: S7.x, y: S7.yDescente, z: S7.z }, 'NS');
    await P.link('azote 37 > descente', REC.pipe, L.fin[0], L.fin[1], DH, DEBOUT.NS.N);
    const DB = await P.debout('azote 37 bas', { x: S7.x, y: S7.yDescente, z: AZ.zH }, 'NS');
    await P.link('azote 37 descente > bas', REC.pipe, DH, DEBOUT.NS.B, DB, DEBOUT.NS.H);
    // coin : derniere jonction du tuyau H (phase azote, relue dans l'etat)
    const cle = Object.keys(st.actors).filter((k) => /^azote H \d+$/.test(k)).sort((u, v) => +v.split(' ').pop() - +u.split(' ').pop())[0];
    await P.link('azote 37 bas > coin', REC.pipe, DB, DEBOUT.NS.S, cle ? st.actors[cle] : null, 'Connection3');
  },
  // eau de l'atelier : deux extracteurs, colonnes, hauts relies, entree de la ligne d'eau
  async atelierEau() {
    const hauts = [];
    for (const x of AE.cols) {
      etiquettes(TAG, 'circuit:acide-tour8-eau', 'role:extracteur');
      const S = await extracteurEau('atelier eau extracteur ' + x, { x, y: AE.y + 680 }, -90);
      if (Math.abs(S.pos.x - x) > 150 || S.n.y > -0.9) throw new Error('atelier eau extracteur ' + x + ' : sortie (' + Math.round(S.pos.x) + ' ; ' + Math.round(S.pos.y) + ') vers ' + S.n.y.toFixed(2));
      etiquettes(TAG, 'circuit:acide-tour8-eau', 'role:colonne');
      const pied = { x, y: AE.y, z: Math.round(S.pos.z) };
      const PD = await P.debout('atelier eau pied ' + x, pied, 'NS');
      await P.link('atelier eau extracteur > pied ' + x, REC.pipe, S.actor, S.name, PD, DEBOUT.NS.S);
      const c = await colonneDebout('atelier eau colonne ' + x, pied, pied.z, AE.z, [PD, DEBOUT.NS.H]);
      const T = await P.debout('atelier eau haut ' + x, { x, y: AE.y, z: AE.z }, 'EO');
      await P.link('atelier eau colonne ' + x + ' > haut', REC.pipe, c[0], c[1], T, DEBOUT.EO.B);
      hauts.push(T);
    }
    etiquettes(TAG, 'circuit:acide-tour8-eau', 'role:ligne');
    const J = await P.build('atelier eau jonction', REC.junction, { x: AE.jonction.x, y: AE.jonction.y, z: AE.z }, 0);
    await P.link('atelier eau haut ' + AE.cols[0] + ' > ' + AE.cols[1], REC.pipe, hauts[0], DEBOUT.EO.E, hauts[1], DEBOUT.EO.O);
    await P.link('atelier eau haut ' + AE.cols[1] + ' > jonction', REC.pipe, hauts[1], DEBOUT.EO.E, J, 'Connection0');
    await P.link('atelier eau > ligne', REC.pipe, J, 'Connection2', PA.A(AE.entree), 'Connection3');
  },
  // acide : bout ouest (repere RA) de la ligne -> l'est -> le sud en x 53 300 -> colonne des tetes K
  async atelierAcide() {
    etiquettes(TAG, 'circuit:acide-tour8', 'role:couloir');
    const yA8 = -37500 - AT.yA, xA8 = 130500 - (AT.xs[0] + 600);
    const L = await ligneJonctions('atelier acide couloir', [PA.A(AC8.sortie), 'Connection3'], { x: xA8, y: yA8 }, [{ x: AC8.x, y: yA8 }, { x: AC8.x, y: AC8.yT - 1500 }], AC8.z, 'S');
    etiquettes(TAG, 'circuit:acide-tour8', 'role:montee');
    const C0 = await P.debout('atelier acide tour', { x: AC8.x, y: AC8.yT, z: AC8.z }, 'EO');
    await P.link('atelier acide couloir > tour', REC.pipe, L.fin[0], L.fin[1], C0, DEBOUT.EO.O);
    const kh = (Lv) => tete(Lv, 'nitrique K 58400');
    const E1 = await P.debout('atelier acide e1', { x: AC8.x, y: AC8.yT, z: NIV[0].Z1 + 900 }, 'EO');
    await P.link('atelier acide tour > e1', REC.pipe, C0, DEBOUT.EO.B, E1, DEBOUT.EO.H);
    await P.link('atelier acide e1 > tete', REC.pipe, E1, DEBOUT.EO.E, kh(NIV[0]), 'Connection0');
    let bas = [C0, DEBOUT.EO.H], z0 = AC8.z;
    for (const Lv of NIV.slice(1)) {
      const zt = Lv.Z1 + 900, c = await colonneDebout('atelier acide colonne ' + Lv.nom, { x: AC8.x, y: AC8.yT }, z0, zt, bas);
      const E = await P.debout('atelier acide ' + Lv.nom, { x: AC8.x, y: AC8.yT, z: zt }, 'EO');
      await P.link('atelier acide colonne > ' + Lv.nom, REC.pipe, c[0], c[1], E, DEBOUT.EO.B);
      await P.link('atelier acide ' + Lv.nom + ' > tete', REC.pipe, E, DEBOUT.EO.E, kh(Lv), 'Connection0');
      bas = [E, DEBOUT.EO.H]; z0 = zt;
    }
  },
  // fer : p1 -> le sud -> l'ouest -> le nord -> l'est -> bas de la colonne du minerai de l'atelier
  async atelierFer() {
    etiquettes(TAG, 'circuit:acide-tour8-fer', 'role:ligne');
    const src = NE().actors['atelier minerai p1'], at = (await call('pose', src)).location;
    const libres = (await call('connections', src)).filter((c) => !c.connected && /Output/.test(c.name));
    const o = libres.sort((u, v) => v.normal.y - u.normal.y)[0];   // la plus tournee vers le sud
    if (!o) throw new Error('p1 : aucune sortie libre');
    console.log('p1 : sortie', o.name, 'vers (' + o.normal.x.toFixed(2) + ' ; ' + o.normal.y.toFixed(2) + ') a', Math.round(at.z / 100), 'm');
    const d0 = { x: Math.round(at.x + 1500 * o.normal.x), y: Math.round(at.y + 1500 * o.normal.y) };
    const M0 = await P.build('atelier fer depart', REC.merger, { x: d0.x, y: d0.y, z: FE.z }, Math.round((Math.atan2(FE.ySud - d0.y, 0) * 180) / Math.PI));
    await P.link('atelier fer p1 > depart', REC.belt, src, o.name, M0, 'Input' + (o.normal.x > 0 ? side(90, 'W') : side(90, 'E')));
    const S1 = await relaisDroit('atelier fer sud', d0, { x: d0.x, y: FE.ySud - 1500 }, FE.z, M0, 'Output1');
    const C1 = await P.build('atelier fer coin sud', REC.merger, { x: d0.x, y: FE.ySud, z: FE.z }, 180);
    await P.link('atelier fer sud > coin', REC.belt, S1[S1.length - 1], 'Output1', C1, 'Input' + side(180, 'N'));
    const O1 = await relaisDroit('atelier fer ouest', { x: d0.x, y: FE.ySud }, { x: FE.xOuest + 1500, y: FE.ySud }, FE.z, C1, 'Output1');
    const C2 = await P.build('atelier fer coin ouest', REC.merger, { x: FE.xOuest, y: FE.ySud, z: FE.z }, -90);
    await P.link('atelier fer ouest > coin', REC.belt, O1[O1.length - 1], 'Output1', C2, 'Input' + side(-90, 'E'));
    const N1 = await relaisPente('atelier fer nord', { x: FE.xOuest, y: FE.ySud }, { x: FE.xOuest, y: FE.yPile + 1500 }, FE.z, FE.zPile, C2, 'Output1');
    const C3 = await P.build('atelier fer coin pile', REC.merger, { x: FE.xOuest, y: FE.yPile, z: FE.zPile }, 0);
    await P.link('atelier fer nord > coin', REC.belt, N1[N1.length - 1], 'Output1', C3, 'Input' + side(0, 'S'));
    const xP = 130500 - AT.pile.xc;
    const E1 = await relaisDroit('atelier fer est', { x: FE.xOuest, y: FE.yPile }, { x: xP - 1600, y: FE.yPile }, FE.zPile, C3, 'Output1');
    await P.link('atelier fer > colonne', REC.belt, E1[E1.length - 1], 'Output1', PA.A('atelier minerai p0'), 'Input1');
  },
  // pompes Mk2 : colonnes du puits 8 (celles de H poussent 40 m au-dessus du tuyau, pour la colonne des tetes), colonne
  // des tetes, colonnes de l'eau de l'atelier (poussee 40 m au-dessus, pour la colonne des raffineries), colonne de l'acide
  // (poussee des melangeurs, 10 m) ; la colonne des raffineries est dans le repere de l'atelier (atelierPilePompes)
  async azoteRelais() {
    etiquettes(TAG, 'circuit:azote-tour8', 'role:pompe');
    const pz = async (k) => (await call('pose', st.actors[k])).location, hautDe = (cle) => Math.max(...Object.entries(st.pompesZ || {}).filter(([k]) => k.startsWith(cle + ' pompe ')).map(([, v]) => v));
    const hH = [];
    for (const [g, defs] of [['A', AZ.A], ['B', AZ.B], ['H', AZ.H]]) for (const sat of Object.keys(defs).filter((k) => !['jonction', 'coin'].includes(k))) {
      const p = await pz('azote ' + sat + ' pied'), cle = 'azote ' + sat + ' colonne';
      await P.pompesColonne(cle, p, p.z, p.z + 1000, g === 'H' ? AZ.zH + 4000 : AZ.zA);
      if (g === 'H') hH.push(hautDe(cle));
    }
    await P.pompesColonne('azote tour', AZ.tetes.tour, AZ.zH, Math.min(...hH) + 5000, NIV[3].Z1 + 500);
    if (st.actors['azote 37 pied']) { const p = await pz('azote 37 pied'); await P.pompesColonne('azote 37 colonne', p, p.z, p.z + 1000, AZ.s37.z); }
    etiquettes(TAG, 'circuit:acide-tour8-eau', 'role:pompe');
    for (const x of AE.cols) { const p = await pz('atelier eau pied ' + x); await P.pompesColonne('atelier eau colonne ' + x, p, p.z, p.z + 1000, AE.z + 4000); }
    etiquettes(TAG, 'circuit:acide-tour8', 'role:pompe');
    await P.pompesColonne('atelier acide colonne', { x: AC8.x, y: AC8.yT }, AC8.z, AC8.z + 1000, NIV[3].Z1 + 900);
  },
  async atelierPilePompes() {
    etiquettes(TAG, 'circuit:acide-tour8-eau', 'role:pompe');
    const portee = Math.min(...AE.cols.map((x) => Math.max(...Object.entries(st.pompesZ || {}).filter(([k]) => k.startsWith('atelier eau colonne ' + x + ' pompe ')).map(([, v]) => v)))) + 5000;
    await PA.pompesColonne('atelier eau pile', AT.pile.eau, AT.Z - 400, portee, AT.Z + 3100 * (AT.pile.n - 1) + 175);
  },
  // courant : pile au puits 8 (chaine depuis un poteau de l'ancienne tour du lac), poteaux de l'eau de l'atelier, raccord
  // de l'atelier au lac, poteaux de la colonne de l'acide ; pompes et pressuriseur au poteau le plus proche avec une place
  async azoteCourant() {
    etiquettes(TAG, 'circuit:azote-tour8', 'role:courant');
    const T = tour().actors, POS = {};
    // deux piles au puits 8 (6 colonnes, 23 pompes et le pressuriseur : une seule pile manquait de places)
    for (const z of [3000, 9000, 15000]) { POS['coeur8 ' + z / 100] = { x: -6500, y: -27000, z }; POS['coeur8 ouest ' + z / 100] = { x: -11500, y: -27500, z }; }
    for (const z of [-6000, 0, 6000, 12000]) POS['atelier eau ' + z / 100] = { x: 48000, y: -28500, z };
    POS['acide A0'] = { x: 52000, y: -8000, z: 14500 }; POS['acide A1'] = { x: 52000, y: -10100, z: 20500 }; POS['acide A2'] = { x: 52000, y: -10100, z: 26500 };
    for (const [k, at] of Object.entries(POS)) await P.build('poteau ' + k, REC.pole, at, 0);
    const p = (n) => A('poteau ' + n), r0 = PA.A('poteau atelier R0'), r0at = (await call('pose', r0)).location;
    const plan = [...(await chaine('poteau coeur8 relais', p('coeur8 30'), POS['coeur8 30'], AZ.poteauCoeur8)),
      ...(await chaine('poteau atelier relais', r0, r0at, A('poteau eau lac E 120'))),
      [p('coeur8 90'), p('coeur8 30')], [p('coeur8 150'), p('coeur8 90')],
      [p('coeur8 ouest 30'), p('coeur8 30')], [p('coeur8 ouest 90'), p('coeur8 ouest 30')], [p('coeur8 ouest 150'), p('coeur8 ouest 90')],
      [p('atelier eau 120'), r0], [p('atelier eau 60'), p('atelier eau 120')], [p('atelier eau 0'), p('atelier eau 60')], [p('atelier eau -60'), p('atelier eau 0')],
      [p('acide A0'), A('poteau petrole ouest 120')], [p('acide A1'), p('acide A0')], [p('acide A2'), p('acide A1')]];
    const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
    if (!DRY) for (const k of ['poteau e1 F', 'poteau e2 F', 'poteau e3 F', 'poteau e4 F']) cand.push({ a: T[k], at: (await call('pose', T[k])).location });
    if (!DRY) for (const k of ['NE 170', 'NE 230', 'NE 290']) cand.push({ a: A('poteau petrole ' + k), at: (await call('pose', A('poteau petrole ' + k))).location });
    await cablerConso(plan, cand, /^(azote pressuriseur|azote (?!37).*pompe \d+|atelier .*pompe \d+|atelier eau extracteur \d+)$/);
    await P.cables(plan, (x) => (P.isPlan(x) || PA.isPlan(x) ? x.slice(5) : short(x)));
  },
  // courant du satellite 37 : pile a la colonne, raccord au poteau Mk1 voisin (72 m)
  async azote37Courant() {
    etiquettes(TAG, 'circuit:azote-tour8', 'role:courant');
    const pied = (await call('pose', st.actors['azote 37 pied'])).location, POS = {};
    for (const z of [11000, 16000, 21000]) POS['s37 ' + z / 100] = { x: Math.round(pied.x) - 1200, y: Math.round(pied.y) - 1200, z };
    for (const [k, at] of Object.entries(POS)) await P.build('poteau ' + k, REC.pole, at, 0);
    const p = (n) => A('poteau ' + n);
    const plan = [...(await chaine('poteau s37 relais', p('s37 110'), POS['s37 110'], AZ.poteau37)), [p('s37 160'), p('s37 110')], [p('s37 210'), p('s37 160')]];
    const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
    await cablerConso(plan, cand, /^(azote pressuriseur 37|azote 37 .*pompe \d+)$/);
    await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
  },
  // petrole du puits 7 : pressuriseur, extracteurs, collecteurs, colonne, tuyau a 215 m, descente, pied de la montee e4
  async petrole7() {
    etiquettes(TAG, 'circuit:petrole7-tour8', 'role:pressuriseur');
    if (!st.actors['petrole7 pressuriseur']) {
      const CORE = PRE + P7.core, c = (await call('pose', CORE)).location;
      console.log('coeur 7 (repere local) : (' + Math.round(c.x) + ' ; ' + Math.round(c.y) + ') a ' + Math.round(c.z / 100) + ' m');
      const r = await call('buildAim', 'Recipe_FrackingSmasher_C', { x: c.x, y: c.y, z: c.z + 1500 }, c, { dryRun: DRY, onActor: CORE, ignore: ['FGCDInvalidFloor'] });
      P.report('petrole7 pressuriseur', r);
      if (DRY && r.hologram) P.PLAN['petrole7 pressuriseur'] = { recipe: 'Recipe_FrackingSmasher_C', at: r.hologram.location, yaw: r.hologram.rotation.yaw, blocking: r.blocking || [] };
      if (r.built) { st.actors['petrole7 pressuriseur'] = r.actor; save(); }
    }
    if (!DRY) { const a = st.actors['petrole7 pressuriseur'], m = await call('machine', a); if (!(m.pendingPotential >= 2.49)) { if ((m.powerShards || 0) < 3) await call('addShards', a, 3 - (m.powerShards || 0)); await call('setClock', a, 2.5); } }
    const J = {};
    for (const [g, C] of [['A', P7.A], ['B', P7.B]]) for (const [sat, cap] of Object.entries(C.sats)) {
      etiquettes(TAG, 'circuit:petrole7-tour8', 'role:extracteur');
      const SAT = PRE + 'BP_FrackingSatellite' + sat, at = (await call('pose', SAT)).location;
      const S = await extracteur('petrole7 extracteur ' + sat, 'Recipe_FrackingExtractor_C', T7I().actors['azote extracteur 13'], () =>
        call('buildAim', 'Recipe_FrackingExtractor_C', { x: at.x, y: at.y, z: at.z + 1500 }, at, { dryRun: DRY, onActor: SAT, scrollRotation: Math.round(cap + R.axe) }));
      if (S.n.y * Math.sin((cap * Math.PI) / 180) < 0.9) throw new Error('petrole7 extracteur ' + sat + ' : sortie vers (' + S.n.x.toFixed(2) + ' ; ' + S.n.y.toFixed(2) + ')');
      etiquettes(TAG, 'circuit:petrole7-tour8', 'role:collecteur');
      J[sat] = await P.build('petrole7 collecteur ' + sat, REC.junction, { x: Math.round(S.pos.x), y: C.y, z: P7.zC }, 0);
      await P.link('petrole7 extracteur > collecteur ' + sat, REC.pipe, S.actor, S.name, J[sat], cap < 0 ? 'Connection2' : 'Connection3');
      J[sat + 'x'] = Math.round(S.pos.x);
    }
    const ord = (C) => Object.keys(C.sats).sort((u, v) => J[v + 'x'] - J[u + 'x']);
    for (const C of [P7.A, P7.B]) { const o = ord(C); for (let i = 1; i < o.length; i++) await P.link('petrole7 collecteur ' + o[i - 1] + ' > ' + o[i], REC.pipe, J[o[i - 1]], 'Connection0', J[o[i]], 'Connection1'); }
    etiquettes(TAG, 'circuit:petrole7-tour8', 'role:colonne');
    const PD = await P.debout('petrole7 pied', { x: P7.col.x, y: P7.col.y, z: P7.zC }, 'EO');
    const oA = ord(P7.A), oB = ord(P7.B);
    await P.link('petrole7 collecteur A > pied', REC.pipe, J[oA[oA.length - 1]], 'Connection0', PD, DEBOUT.EO.E);
    const LB = await ligneJonctions('petrole7 B', [J[oB[oB.length - 1]], 'Connection0'], { x: J[oB[oB.length - 1] + 'x'], y: P7.B.y }, [{ x: P7.xB, y: P7.B.y }, { x: P7.xB, y: P7.A.y }], P7.zC, 'E');
    await P.link('petrole7 collecteur B > pied', REC.pipe, LB.fin[0], LB.fin[1], PD, DEBOUT.EO.O);
    const c = await colonneDebout('petrole7 colonne', P7.col, P7.zC, P7.z, [PD, DEBOUT.EO.H]);
    const HT = await P.debout('petrole7 haut', { x: P7.col.x, y: P7.col.y, z: P7.z }, 'NS');
    await P.link('petrole7 colonne > haut', REC.pipe, c[0], c[1], HT, DEBOUT.NS.B);
    etiquettes(TAG, 'circuit:petrole7-tour8', 'role:couloir');
    const L = await ligneJonctions('petrole7', [HT, DEBOUT.NS.N], P7.col, [{ x: P7.col.x, y: P7.yO }, { x: P7.xD + 1500, y: P7.yO }], P7.z, 'O');
    // descente de 215 a 139 m en deux tuyaux (56 m au plus chacun)
    const DH = await P.debout('petrole7 descente', { x: P7.xD, y: P7.yO, z: P7.z }, 'EO');
    await P.link('petrole7 > descente', REC.pipe, L.fin[0], L.fin[1], DH, DEBOUT.EO.E);
    const DM = await P.debout('petrole7 descente relais', { x: P7.xD, y: P7.yO, z: Math.round((P7.z + PE.z) / 2) }, 'EO');
    await P.link('petrole7 descente > relais', REC.pipe, DH, DEBOUT.EO.B, DM, DEBOUT.EO.H);
    const DB = await P.debout('petrole7 descente bas', { x: P7.xD, y: P7.yO, z: PE.z }, 'EO');
    await P.link('petrole7 descente relais > bas', REC.pipe, DM, DEBOUT.EO.B, DB, DEBOUT.EO.H);
    const LN = await ligneJonctions('petrole7 bas', [DB, DEBOUT.EO.O], { x: P7.xD, y: P7.yO }, [{ x: P7.xN, y: P7.yO }, { x: P7.xN, y: P7.yN }], PE.z, 'O');
    await P.link('petrole7 > montee e4', REC.pipe, LN.fin[0], LN.fin[1], A('petrole e4 pied'), DEBOUT.EO.E);
  },
  async petrole7Relais() {
    etiquettes(TAG, 'circuit:petrole7-tour8', 'role:pompe');
    await P.pompesColonne('petrole7 colonne', P7.col, P7.zC, P7.zC + 1000, P7.z);
  },
  async petrole7Courant() {
    etiquettes(TAG, 'circuit:petrole7-tour8', 'role:courant');
    const POS = {};
    for (const z of [3000, 9000, 15000, 21000]) POS['petrole7 ' + z / 100] = { x: P7.col.x - 1200, y: P7.col.y + 1500, z };
    for (const [k, at] of Object.entries(POS)) await P.build('poteau ' + k, REC.pole, at, 0);
    const p = (n) => A('poteau ' + n);
    const plan = [...(await chaine('poteau petrole7 relais', p('petrole7 30'), POS['petrole7 30'], P7.poteau)),
      [p('petrole7 90'), p('petrole7 30')], [p('petrole7 150'), p('petrole7 90')], [p('petrole7 210'), p('petrole7 150')]];
    const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
    // le pressuriseur est au coeur, a ~40 m de la pile : poteau a cote de lui
    if (!DRY) { const c = (await call('pose', st.actors['petrole7 pressuriseur'])).location; const PC = await P.build('poteau petrole7 coeur', REC.pole, { x: Math.round(c.x) - 1300, y: Math.round(c.y), z: Math.round(c.z) + 300 }, 0); plan.push([PC, p('petrole7 30')]); cand.push({ a: PC, at: { x: c.x - 1300, y: c.y, z: c.z + 300 } }); }
    await cablerConso(plan, cand, /^(petrole7 pressuriseur|petrole7 .*pompe \d+)$/);
    await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
  },
  async petrole7Essai() {
    const src = await loadArea(R.zone({ x0: 76000, y0: -19000, x1: 193000, y1: 12500 }));
    try { await PHASES.petrole7(); if (!DRY) { await PHASES.petrole7Relais(); await PHASES.petrole7Courant(); } } finally { await call('streamingSourceRemove', src); }
    if (DRY) await P.controle();
  },
  async azoteEssai() {
    const src = await loadArea(R.zone({ x0: -12000, y0: -31000, x1: 80000, y1: -9000 }));
    try {
      for (const ph of ['azote', 'atelierEau', 'atelierAcide']) { console.log('=== ' + ph); await PHASES[ph](); }
    } finally { await call('streamingSourceRemove', src); }
    if (DRY) await P.controle();
  },
  async azote37Essai() {
    const src = await loadArea(R.zone({ x0: 74000, y0: -146000, x1: 94000, y1: -28000 }));
    try { await PHASES.azote37(); } finally { await call('streamingSourceRemove', src); }
    if (DRY) await P.controle();
  },
  async ferEssai() {
    const src = await loadArea(R.zone({ x0: 22000, y0: -22000, x1: 131000, y1: 8000 }));
    try { await PHASES.atelierFer(); } finally { await call('streamingSourceRemove', src); }
    if (DRY) await P.controle();
  },
  // charbon et soufre, zone des lignes chargee (rochers et relief a 256 m d'une source de streaming)
  async essai() {
    const src = await loadArea(R.zone({ x0: -3000, y0: -79000, x1: 99000, y1: 4500 }));
    try {
      for (const ph of ['charbon', 'soufreA', 'soufreB']) { console.log('=== ' + ph); await PHASES[ph](); }
    } finally { await call('streamingSourceRemove', src); }
    if (DRY) await P.controle();
  },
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
  console.error('usage : node fusee-tour8-intrants.js <' + Object.keys(PHASES).join('|') + '> [--dry]');
  process.exit(2);
}
PHASES[phase]().then(() => save()).catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });