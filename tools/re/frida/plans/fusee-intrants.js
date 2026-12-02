// Intrants de la tour de carburant pour fusees du lac 367 (fusee-tour.js). Premiere version le 21-22/11/2026 (« on amene
// les intrants, mais propre, on stack les pipes et les belts tout en prevoyant les futur amas voisin et leurs besoins »,
// « go pour les trois couloirs et l'atelier d'acide ») ; refaite le 22/11/2026 pour la tour a 3 etages (utilisateur :
// « on refait les niveaux machines 5 -> 3, et on remonte tout le reste » ; regle : au-dessus d'un point d'eau, un niveau
// libre pour les extracteurs d'eau). Rien au ras de l'eau hors les extracteurs : tout passe au-dessus de -77 m (sommet
// d'un extracteur ~-78,5 m).
// Sources du plan juge-up-ns1 (lignes dimensionnees pour tout ce que le plan prend a chaque source, voisins compris) :
//  - petrole : 3 pompes a 250 % a l'est (100 normal 300, 151 normal 300, 152_995 pur 600) ; tour 975 ;
//  - soufre : foreuse du gisement pur S225 E95 (foreuses.js) ; tour 1 025 ; charbon : foreuse S250 E151 ; tour 250 ;
//  - azote : puits BP_FrackingCore_8, 4 satellites purs : tour 375 (satellites 5 et 4), atelier d'acide 700 (_2 et 2) ;
//  - fer : foreuse du gisement pur S238 E165 (87,5 minerais pour les plaques de l'atelier).
// Montage :
//  - montees au nord-est de la tour (memes x, y qu'avant), une sortie par etage aux hauteurs des tetes (etages 1-2 : modules
//    complets, 3 : demi-module) : soufre (repartiteurs et ascenseurs), charbon, azote (prises debout), petrole A (etage 1,
//    390) et B (etages 2-3, 585) ;
//  - couloir sud : pile layouts/pile-fusee-sud.json (meme trace) remontee, pied a -77,5 m : soufre etage 1 (-74,5), fer
//    3 (-70,5, a contre-sens vers l'atelier), charbon 6 (-64,5) ; le soufre y descend d'un seul ascenseur depuis le
//    relais de sa ligne (-49,5 m), le charbon y arrive en droite ligne (-61 m), le fer (foreuse au ras du sol) y monte
//    par un repartiteur de pied et un ascenseur ;
//  - petrole : chaque pompe monte par sa colonne (jonctions debout, pompe Mk1) a -72 m, collecteur nord-sud (x 174 500),
//    puis vers l'ouest aux pieds des montees A et B ; azote de la tour a -77 m au-dessus du lac (meme trace) ;
//  - atelier d'acide dans la moitie ouest libre de l'etage 3 de la tour (+21,4 m) : 6 melangeurs en colonne nord-sud
//    (x 148 000, cap 90 : entrees a l'est, sortie a l'ouest), lignes nord-sud a l'est (plaques +1, azote +5, eau +9), acide
//    a l'ouest (+5) vers une colonne (146 760 ; 216 900) qui descend aux tetes ouest des K des etages 1 et 2, relais vers
//    celle de l'etage 3 ; pile des plaques (3 fonderies + 3 constructeurs) au sud de la tour (y 229 000) ; fer par la pile
//    du couloir sud puis une colonne d'ascenseurs (152 200 ; 231 000) ; eau d'un 6e extracteur sous la tour (x 149 000) ;
//    azote des satellites _2 et 2 par une colonne au pied du puits (pompe Mk2) et une ligne a 45 m qui redescend sur le
//    bout nord de la ligne d'azote des melangeurs.
// usage : node fusee-intrants.js <phase> [--dry]      (tout --dry : toutes les phases a blanc, puis le controle du plan)
//   demontage : inventaire de l'ancien montage (montees, couloirs au ras de l'eau, pile du couloir sud, poteaux bas) ->
//               bulle-intrants-367.json (bulle.js surligner / demolir) ; purge : retire de l'etat ce qui est demonte.
// Etat : fusee-intrants-state.json (non versionne) ; pile : pile-fusee-sud-state.json (pile-convoyeurs.js).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC: R0, DEBOUT, side } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FICHIER = path.join(__dirname, 'fusee-intrants-state.json');
const P = poseur({ fichier: FICHIER, dry: DRY, nom: 'intrants' });
const { st, save } = P;
const REC = Object.assign({}, R0, { oilPump: 'Recipe_OilPump_C', smasher: 'Recipe_FrackingSmasher_C', fracking: 'Recipe_FrackingExtractor_C',
  blender: 'Recipe_Blender_C', smelterB: 'Recipe_SmelterBasicMk1_C', constructorB: 'Recipe_ConstructorMk1_C', extractor: 'Recipe_WaterPump_C' });
const TAG = 'module:carburant-tour';

// Pieces de la premiere version gardees : extraction (pompes a petrole, pressuriseur, extracteurs et collecteurs d'azote
// au pied du puits), relais d'arrivee des foreuses (a terre), chaine des poteaux du sud a terre.
// Le reste de l'ancien etat est a demonter (phase demontage) ; tant qu'il est dans l'etat, la pose reelle est refusee,
// et a blanc il est ignore (memes cles que le nouveau montage).
const GARDE_ACTEUR = /^(pompe petrole |pressuriseur$|extracteur azote |azote collecteur (tour|atelier)$|azote atelier relais _2$|fer arrivee$|poteau sud S([1-9]|1[0-7])$)/;
const GARDE_LIEN = /^(extracteur (5|4|_2|2) > |extracteur _2 > relais$|relais _2 > collecteur$)/;
if (!(st.migrations && st.migrations.v2) && DRY) {
  for (const k of Object.keys(st.actors)) if (!GARDE_ACTEUR.test(k)) delete st.actors[k];
  for (const k of Object.keys(st.links)) if (!GARDE_LIEN.test(k)) delete st.links[k];
  const gardes = new Set(Object.values(st.actors).map(short));
  for (const k of Object.keys(st.wires)) { const [a, b] = k.split(' > '); if (!gardes.has(a) || !gardes.has(b)) delete st.wires[k]; }
}
const exigeV2 = () => { if (!DRY && !(st.migrations && st.migrations.v2)) throw new Error('ancien montage encore dans l\'etat : demontage, bulle.js demolir, puis purge'); };
const A = (k) => P.A(k);
const build = async (...a) => { if (!st.actors[a[0]]) exigeV2(); return P.build(...a); };
const link = async (...a) => { if (!st.links[a[0]]) exigeV2(); return P.link(...a); };
const debout = async (...a) => { if (!st.actors[a[0]]) exigeV2(); return P.debout(...a); };
const junctionLine = (...a) => P.junctionLine(...a);

// pompes a petrole : sortie a l'ouest (scrollRotation 90 : 0 sud, 90 ouest, 180 nord, 270 est)
const POMPES = [
  { key: 'pompe petrole 100', node: 'BP_ResourceNode100', cap: 90, k: 100 },
  { key: 'pompe petrole 151', node: 'BP_ResourceNode151', cap: 90, k: 151 },
  { key: 'pompe petrole 152', node: 'BP_ResourceNode152_995', cap: 90, k: 152 },
];
const CORE = PREFIX + 'BP_FrackingCore_8';
const SATELLITES = ['BP_FrackingSatellite5', 'BP_FrackingSatellite4', 'BP_FrackingSatellite_2', 'BP_FrackingSatellite2']; // purs

// --- Tour (fusee-tour.js) : etages et tetes d'entree ---------------------------------------------------------------
const ZW = -9355, PAS = 4900, Z_BASE = ZW + 1700;
const NIV = ['complet', 'complet', 'demi'].map((t, k) => { const Z1 = Z_BASE + PAS * k; return { k, nom: 'e' + (k + 1), t, Z1, Z0: Z1 + 1700 }; });
const N = NIV.length;
let TOUR = null;
const tete = (L, cle) => { TOUR = TOUR || require('./fusee-tour-state.json').actors; const a = TOUR[L.nom + ' ' + cle]; if (!a) throw new Error('tour : ' + L.nom + ' ' + cle + ' absent'); return a; };
const TETES = { petrole: ['petrole 163200', 'Connection1'], soufreT: ['soufre T 0', 'Input1'], soufreN: ['soufre N 0', 'Input1'], charbon: ['charbon N 0', 'Input1'], azote: ['azote N 164400', 'Connection1'] };
const TETE_ACIDE = (L) => [L.t === 'complet' ? 'nitrique K 148400' : 'nitrique K 156000', 'Connection0'];
const poteauTour = (nm) => { TOUR = TOUR || require('./fusee-tour-state.json').actors; const a = TOUR['poteau ' + nm]; if (!a) throw new Error('tour : poteau ' + nm + ' absent'); return a; };

// --- Hauteurs au-dessus du niveau des extracteurs ----------------------------------------------------------------
const Z_AZ = -7700;         // azote de la tour au-dessus du lac, 2,5 m sous le soufre de la pile
const Z_PET = -7200;        // petrole : collecteur, alimentation des pieds (au-dessus du soufre de la pile, sous le charbon)
const Z_PILE = -7750;       // pied des poteaux de la pile du couloir sud : etages 1 -74,5 m, 3 -70,5 m, 6 -64,5 m
const ZE = (etage) => Z_PILE + 300 + 200 * (etage - 1);

// --- Montees ------------------------------------------------------------------------------------------------------
const MS = { x: 167200, y: 211600 }, Y_VERS_N = 216900, Y_VERS_T = 219900;               // soufre
const MC = { x: 169200, y: 212400 }, COIN_C = { x: 169200, y: 217100 }, X_RELAIS_C = 165900; // charbon
const MA = { x: 170400, y: 216900 }, X_RELAIS_A = 166500;                                 // azote
const MPA = { x: 170400, y: 220100 }, MPB = { x: 170400, y: 221400 }, X_RELAIS_P = 166800;  // petrole
const capMontee = (k) => (k % 2 === 0 ? 180 : 0);                                         // entree du pied a l'est
const sudMontee = (k) => 'Output' + side(capMontee(k), 'S');
const PETROLE = [['A', MPA, [0]], ['B', MPB, [1, 2]]];                                     // colonnes : etages servis

// --- Couloir du petrole : colonne de chaque pompe (4 m a l'ouest de sa sortie), collecteur, relais ------------------
const XC_PET = 174500, X_RELAIS_PET = 179000;
const YS_PET = [206096, 210000, 214442, 217102, MPA.y, MPB.y];

// --- Couloir sud : relais des foreuses (a terre) et colonne du fer vers l'atelier -------------------------------------
const SUD = {
  // soufre : la ligne de la foreuse arrive a -49,5 m sur son relais (fusee-soufre-sol, troncon 22) ; un seul ascenseur
  // descend de la sortie du relais a l'etage 1 de la pile (-74,5 m), pied tourne a l'est : depart de la ligne de la pile
  // (la descente au sol a -89 m puis la remontee sont retirees : utilisateur, 22/11/2026)
  soufreDescente: { x: 145247, y: 233337, z: ZE(1) },
  // charbon : arrivee a l'etage 6, nourrie en droite ligne par le dernier troncon de la ligne de la foreuse (-61 m ; la
  // descente au pied a -88,5 m puis la remontee par ascenseur sont retirees : utilisateur, 22/11/2026, « t'as pas moyen de
  // faire plus simple sur cette ligne »)
  charbonArrivee: { x: 150000, y: 235500, z: ZE(6), cap: -90 },
  ferPied: { x: 162000, y: 234500, z: ZW + 850, cap: -90 },     // au nord de l'arrivee du fer, sortie est
  ferHaut: { x: 162000, y: 234500, z: ZE(3), cap: 180 },
};
const PILE_LAYOUT = path.join(__dirname, 'layouts', 'pile-fusee-sud.json');

// --- Atelier d'acide (moitie ouest de l'etage 3) ---------------------------------------------------------------------
const E3 = NIV[2];
const AT = {
  KJ: [0, 1, 2, 3, 4, 5], X: 148000, Y: (j) => 218500 + 1900 * j, Z: E3.Z1,             // melangeurs, cap 90
  XL: 149200, XA: 146760,                                                                  // lignes est / acide ouest
  // pile des plaques (cap 90 : entree a l'est), au sud de la tour
  XR: 152200, XS: 151300, XC: 150100, XM: 149200, YP: 229000,
  NIV: [0, 1, 2].map((k) => ({ k, nom: 'p' + (k + 1), z: E3.Z1 + 1400 * k })),
  capR: (k) => (k % 2 === 0 ? -90 : 90), capM: (k) => (k % 2 === 0 ? -90 : 90),
  FER: { x: 152200, y: 231000, z: [ZE(3), ZE(3) + 4800, E3.Z1 + 100], cap: [-90, 90, -90] },   // colonne du fer
  EAU: { x: 149000, yExt: 225920, yCol: 226700, entree: 226700 },                          // 6e extracteur
  AZ: { pied: { x: 127700, y: 254500 }, z: 4500, entree: 217300 },                         // azote de l'atelier
  COL: { x: 146760, y: 216900 }, RELAIS_E3: 151400,                                        // acide
};
const Z_A = ZW + 240;

const PHASES = {
  // --- extraction (posee le 21-22/11, gardee) ---
  async petrole() {
    etiquettes(TAG, 'circuit:petrole-tour', 'role:pompe-petrole');
    for (const p of POMPES) {
      if (!st.actors[p.key]) {
        const node = PREFIX + p.node, at = (await call('pose', node)).location;
        const r = await call('buildAim', REC.oilPump, { x: at.x, y: at.y, z: at.z + 1000 }, at, { dryRun: DRY, onActor: node, scrollRotation: p.cap });
        P.report(p.key, r);
        if (r.built) { st.actors[p.key] = r.actor; save(); }
      }
      await cadence250(p.key);
    }
  },
  async pressuriseur() {
    etiquettes(TAG, 'circuit:azote-tour', 'role:pressuriseur');
    if (!st.actors.pressuriseur) {
      const c = (await call('pose', CORE)).location;
      const r = await call('buildAim', REC.smasher, { x: c.x, y: c.y, z: c.z + 1500 }, c, { dryRun: DRY, onActor: CORE, ignore: ['FGCDInvalidFloor'] });
      P.report('pressuriseur', r);
      if (r.built) { st.actors.pressuriseur = r.actor; save(); }
    }
    await cadence250('pressuriseur');
  },

  // --- Demontage de l'ancien montage --------------------------------------------------------------------------------
  // Inventaire (sans rien demonter) : pieces de l'etat hors GARDE, pile du couloir sud, et pieces relevees en jeu dans les
  // volumes des montees et du couloir du petrole que l'etat ne connait pas (moities de tuyaux coupes par les pompes) ;
  // convoyeurs et tuyaux dont tous les bouts sont dans l'inventaire
  async demontage() {
    if (st.migrations && st.migrations.v2) throw new Error('deja fait (nouveau montage dans l\'etat)');
    const PS = require('./pile-fusee-sud-state.json');
    const garde = new Set(), out = new Map();
    for (const [k, v] of Object.entries(st.actors)) if (GARDE_ACTEUR.test(k)) garde.add(v);
    for (const [k, v] of Object.entries(st.links)) if (GARDE_LIEN.test(k)) garde.add(v);
    const ajoute = async (p, cle) => { if (garde.has(p) || out.has(p)) return; try { const l = (await call('pose', p)).location; out.set(p, { path: p, class: p.split('.').pop().replace(/_\d+$/, ''), location: l, cle }); } catch (e) { /* deja parti */ } };
    for (const t of ['actors', 'links']) for (const [k, v] of Object.entries(st[t])) if (!(t === 'actors' ? GARDE_ACTEUR : GARDE_LIEN).test(k)) await ajoute(v, 'intrants ' + k);
    for (const [j, col] of (PS.colonnes || []).entries()) for (const p of col) await ajoute(p, 'pile fusee-sud colonne ' + j);
    for (const [id, ts] of Object.entries(PS.lignes || {})) for (const p of (Array.isArray(ts) ? ts : Object.values(ts))) if (typeof p === 'string') await ajoute(p, 'pile fusee-sud ligne ' + id);
    // pieces hors etat dans les volumes des montees et du couloir du petrole (autres etats exclus ; x 166 900 et plus : les
    // colonnes de carburant de la tour, en x 166 100 et 166 600, ont aussi des moities de tuyaux hors etat)
    const autres = new Set();
    for (const f of fs.readdirSync(__dirname).filter((n) => /-state\.json$/.test(n) && !/^(fusee-intrants|pile-fusee-sud)-state/.test(n))) {
      try { const o = JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8')); for (const t of ['actors', 'links']) for (const v of Object.values(o[t] || {})) if (typeof v === 'string') autres.add(v); } catch (e) { /* autre format */ }
    }
    for (const V of [{ x0: 166900, x1: 176000, y0: 205000, y1: 224000, z0: ZW - 300, z1: 13000 }, { x0: 176000, x1: 186000, y0: 204000, y1: 219000, z0: ZW - 300, z1: -7000 }]) {
      const c = { x: (V.x0 + V.x1) / 2, y: (V.y0 + V.y1) / 2, z: (V.z0 + V.z1) / 2 }, r = Math.hypot(V.x1 - c.x, V.y1 - c.y, V.z1 - c.z) + 100;
      for (const a of (await call('bubble', c, r, [])).actors) {
        const l = a.location;
        if (l.x < V.x0 || l.x > V.x1 || l.y < V.y0 || l.y > V.y1 || l.z < V.z0 || l.z > V.z1) continue;
        if (/PowerLine|FlowIndicator/.test(a.class) || garde.has(a.path) || out.has(a.path) || autres.has(a.path)) continue;
        if (!/Pipeline|Conveyor/.test(a.class)) continue;                  // seulement le transport hors etat
        out.set(a.path, { path: a.path, class: a.class, location: l, cle: '(hors etat : moitie de tuyau coupe par une pompe)' });
      }
    }
    // convoyeurs et tuyaux hors inventaire dont tous les bouts raccordes y sont
    let ajoutes = 0;
    for (const a of [...out.values()]) {
      if (/Pole|PowerLine/.test(a.class)) continue;
      let cs; try { cs = await call('connections', a.path); } catch (e) { continue; }
      for (const cn of cs) {
        if (!cn.connected || !cn.to) continue;
        const own = cn.to.slice(0, cn.to.lastIndexOf('.'));
        if (out.has(own) || garde.has(own) || !/ConveyorBelt|ConveyorLift|PipelineMK/.test(own)) continue;
        const cs2 = await call('connections', own);
        if (cs2.every((c2) => !c2.connected || !c2.to || out.has(c2.to.slice(0, c2.to.lastIndexOf('.'))))) { await ajoute(own, '(hors etat : tous ses bouts dans l\'inventaire)'); ajoutes++; }
      }
    }
    const inv = [...out.values()], parClasse = {};
    for (const a of inv) parClasse[a.class.replace(/^Build_|_C$/g, '')] = (parClasse[a.class.replace(/^Build_|_C$/g, '')] || 0) + 1;
    const f = path.join(__dirname, 'bulle-intrants-367.json');
    fs.writeFileSync(f, JSON.stringify({ date: new Date().toISOString(), note: 'intrants de la tour du lac 367, ancien montage (fusee-intrants.js demontage)', actors: inv, lightweight: [] }, null, 1));
    console.log(JSON.stringify({ fichier: f, a_demonter: inv.length, raccords_orphelins: ajoutes, par_classe: parClasse }, null, 1));
  },
  // Apres la demolition : retire de l'etat les pieces demontees, remet a zero l'etat de la pile, passe a la v2
  async purge() {
    if (DRY) throw new Error('purge : pas d\'essai a blanc');
    const inv = JSON.parse(fs.readFileSync(path.join(__dirname, 'bulle-intrants-367.json'), 'utf8'));
    const restent = [];
    for (const a of inv.actors) { try { await call('pose', a.path); restent.push(a); } catch (e) { /* demonte */ } }
    if (restent.length) { console.log('encore en jeu :', restent.length, restent.slice(0, 20).map((a) => a.cle + ' ' + short(a.path))); throw new Error('demolition incomplete'); }
    let n = 0;
    for (const t of ['actors', 'links']) for (const k of Object.keys(st[t])) if (!(t === 'actors' ? GARDE_ACTEUR : GARDE_LIEN).test(k)) { delete st[t][k]; n++; }
    const gardes = new Set(Object.values(st.actors).map(short)), partis = new Set(inv.actors.map((a) => short(a.path)));
    let w = 0;
    for (const k of Object.keys(st.wires)) { const [a, b] = k.split(' > '); if (partis.has(a) || partis.has(b) || !gardes.has(a)) { delete st.wires[k]; w++; } }
    for (const k of Object.keys(st.pompesZ || {})) if (!st.actors[k]) delete st.pompesZ[k];
    st.migrations = { v2: true };
    save();
    fs.writeFileSync(path.join(__dirname, 'pile-fusee-sud-state.json'), JSON.stringify({ colonnes: [], lignes: {} }, null, 1) + '\n');
    console.log('intrants :', n, 'cles retirees,', w, 'cables ;', Object.keys(st.actors).length, 'acteurs gardes ; etat de la pile remis a zero');
  },

  // --- Montees ------------------------------------------------------------------------------------------------------
  async montees() {
    const src = await require('./tracer').loadArea({ x0: 160000, y0: 208000, x1: 174000, y1: 224000 });
    try {
      for (const ph of ['monteeSoufre', 'monteeCharbon', 'monteeAzote', 'monteePetrole']) { console.log('=== ' + ph); await PHASES[ph](); }
    } finally { await call('streamingSourceRemove', src); }
  },
  async monteeSoufre() {
    etiquettes(TAG, 'circuit:soufre-tour', 'role:montee');
    for (const L of NIV) await build('montee soufre ' + L.nom, REC.splitter, { x: MS.x, y: MS.y, z: L.Z1 + 100 - 100 * L.k }, capMontee(L.k));
    for (let k = 1; k < N; k++) await link('montee soufre ' + NIV[k - 1].nom + ' > ' + NIV[k].nom, REC.lift, A('montee soufre ' + NIV[k - 1].nom), 'Output1', A('montee soufre ' + NIV[k].nom), 'Input1', { snapTolerance: 400 });
    for (const L of NIV) {
      const c = (s) => 'soufre ' + s + ' ' + L.nom;
      const VN = await build(c('vers N'), REC.splitter, { x: MS.x, y: Y_VERS_N, z: L.Z1 + 100 }, 90);
      const VT = await build(c('vers T'), REC.splitter, { x: MS.x, y: Y_VERS_T, z: L.Z1 + 100 }, 90);
      await link(c('montee > vers N'), REC.belt, A('montee soufre ' + L.nom), sudMontee(L.k), VN, 'Input1');
      await link(c('vers N > tete'), REC.belt, VN, 'Output' + side(90, 'W'), tete(L, TETES.soufreN[0]), TETES.soufreN[1]);
      await link(c('vers N > vers T'), REC.belt, VN, 'Output1', VT, 'Input1');
      await link(c('vers T > tete'), REC.belt, VT, 'Output' + side(90, 'W'), tete(L, TETES.soufreT[0]), TETES.soufreT[1]);
    }
  },
  async monteeCharbon() {
    etiquettes(TAG, 'circuit:charbon-tour', 'role:montee');
    for (const L of NIV) await build('montee charbon ' + L.nom, REC.splitter, { x: MC.x, y: MC.y, z: L.Z1 + 1300 - 100 * L.k }, capMontee(L.k));
    for (let k = 1; k < N; k++) await link('montee charbon ' + NIV[k - 1].nom + ' > ' + NIV[k].nom, REC.lift, A('montee charbon ' + NIV[k - 1].nom), 'Output1', A('montee charbon ' + NIV[k].nom), 'Input1', { snapTolerance: 400 });
    for (const L of NIV) {
      const c = (s) => 'charbon ' + s + ' ' + L.nom;
      const CO = await build(c('coin'), REC.merger, { x: COIN_C.x, y: COIN_C.y, z: L.Z1 + 1300 }, 180);
      const RE = await build(c('relais'), REC.merger, { x: X_RELAIS_C, y: COIN_C.y, z: L.Z1 + 1300 }, 180);
      await link(c('montee > coin'), REC.belt, A('montee charbon ' + L.nom), sudMontee(L.k), CO, 'Input' + side(180, 'N'));
      await link(c('coin > relais'), REC.belt, CO, 'Output1', RE, 'Input1');
      await link(c('relais > tete'), REC.belt, RE, 'Output1', tete(L, TETES.charbon[0]), TETES.charbon[1]);
    }
  },
  // colonne d'azote : une prise debout (est-ouest) par etage ; pied debout sous la prise de l'etage 1 (entree a l'est, la
  // ligne de la tour)
  async monteeAzote() {
    etiquettes(TAG, 'circuit:azote-tour', 'role:montee');
    for (const L of NIV) await debout('montee azote ' + L.nom, { x: MA.x, y: MA.y, z: L.Z1 + 500 }, 'EO');
    for (let k = 1; k < N; k++) await link('montee azote ' + NIV[k - 1].nom + ' > ' + NIV[k].nom, REC.pipe, A('montee azote ' + NIV[k - 1].nom), DEBOUT.EO.H, A('montee azote ' + NIV[k].nom), DEBOUT.EO.B);
    for (const L of NIV) {
      const R = await build('azote relais ' + L.nom, REC.junction, { x: X_RELAIS_A, y: MA.y, z: L.Z1 + 500 }, 0);
      await link('azote prise > relais ' + L.nom, REC.pipe, A('montee azote ' + L.nom), DEBOUT.EO.O, R, 'Connection1');
      await link('azote relais > tete ' + L.nom, REC.pipe, R, 'Connection0', tete(L, TETES.azote[0]), TETES.azote[1]);
    }
    const PD = await debout('azote pied', { x: MA.x, y: MA.y, z: Z_AZ }, 'EO');
    await link('azote pied > prise e1', REC.pipe, PD, DEBOUT.EO.H, A('montee azote e1'), DEBOUT.EO.B);
  },
  // colonnes de petrole : pied debout (entree a l'est), prises aux etages servis, relais debout aux autres hauteurs
  // d'etage ; relais d'etage commun aux deux colonnes
  async monteePetrole() {
    etiquettes(TAG, 'circuit:petrole-tour', 'role:montee');
    for (const [col, at, servis] of PETROLE) {
      const haut = Math.max(...servis), pts = [{ cle: 'montee petrole ' + col + ' pied', z: Z_PET }]
        .concat(NIV.filter((L) => L.k <= haut).map((L) => ({ cle: 'montee petrole ' + col + ' ' + L.nom, z: L.Z0 + 500, L })));
      for (const p of pts) await debout(p.cle, { x: at.x, y: at.y, z: p.z }, 'EO');
      for (let i = 1; i < pts.length; i++) await link(pts[i].cle + ' tuyau', REC.pipe, A(pts[i - 1].cle), DEBOUT.EO.H, A(pts[i].cle), DEBOUT.EO.B);
      for (const p of pts.filter((q) => q.L && servis.includes(q.L.k))) {
        const R = await build('petrole relais ' + p.L.nom, REC.junction, { x: X_RELAIS_P, y: MPA.y, z: p.L.Z0 + 500 }, 0);
        await link('petrole prise > relais ' + p.L.nom, REC.pipe, A(p.cle), DEBOUT.EO.O, R, 'Connection1');
        await link('petrole relais > tete ' + p.L.nom, REC.pipe, R, 'Connection0', tete(p.L, TETES.petrole[0]), TETES.petrole[1]);
      }
    }
  },

  // --- Couloir du petrole -------------------------------------------------------------------------------------------
  // Colonne de chaque pompe a 4 m a l'ouest de sa sortie (pied debout a la hauteur de la sortie, haut debout a -72 m),
  // collecteur nord-sud (x 174 500, -72 m), relais a x 179 000 pour les pompes 151 et 152 (tuyaux de 56 m au plus), puis
  // un tuyau droit vers l'ouest au pied de chaque montee
  // doublage du collecteur (22/11/2026, utilisateur : « comment se comporte la tour 1 », « go ») : tout le petrole des 3
  // pompes passait par le seul tuyau 217 102 -> 220 100 du collecteur, plein a 600 m3/min pour 975 demandes (etage 3 a sec,
  // etage 2 a moitie) ; tuyau direct du relais de la pompe 152 (pur, 600) vers la face est de la jonction de la montee B
  async petroleDoublage() {
    etiquettes(TAG, 'circuit:petrole-tour', 'role:collecteur');
    const R = st.actors['relais petrole 152'], C = st.actors['collecteur petrole ' + MPB.y];
    if (!R || !C) throw new Error('relais petrole 152 ou collecteur de la montee B absent');
    const src = await require('./tracer').loadArea({ x0: 172000, y0: 214000, x1: 182000, y1: 224000 });
    try {
      const J = await P.build('doublage petrole ' + MPB.y, REC.junction, { x: X_RELAIS_PET, y: MPB.y, z: Z_PET }, 0);
      await P.link('relais 152 > doublage', REC.pipe, R, 'Connection2', J, 'Connection3');
      await P.link('doublage > montee B', REC.pipe, J, 'Connection0', C, 'Connection1');
    } finally { await call('streamingSourceRemove', src); }
  },
  async petroleDoublageEssai() { await PHASES.petroleDoublage(); if (DRY) await P.controle(); },
  async petroleCollecteur() {
    etiquettes(TAG, 'circuit:petrole-tour', 'role:collecteur');
    const src = await require('./tracer').loadArea({ x0: 170000, y0: 204000, x1: 188000, y1: 224000 });
    try {
      const sorted = [...YS_PET].sort((a, b) => a - b);
      for (const y of sorted) await build('collecteur petrole ' + y, REC.junction, { x: XC_PET, y, z: Z_PET }, 0);
      for (let i = 1; i < sorted.length; i++) await link('collecteur petrole ' + sorted[i - 1] + ' > ' + sorted[i], REC.pipe, A('collecteur petrole ' + sorted[i - 1]), 'Connection2', A('collecteur petrole ' + sorted[i]), 'Connection3');
      for (const p of POMPES) {
        const s = (await call('connections', st.actors[p.key])).find((c) => /Pipe/.test(c.name)), x = Math.round(s.location.x - 400), y = Math.round(s.location.y);
        const PD = await debout('petrole pied ' + p.k, { x, y, z: Math.round(s.location.z) }, 'EO');
        const PH = await debout('petrole haut ' + p.k, { x, y, z: Z_PET }, 'EO');
        await link('pompe ' + p.k + ' > pied', REC.pipe, st.actors[p.key], s.name, PD, DEBOUT.EO.E);
        await link('petrole ' + p.k + ' colonne', REC.pipe, PD, DEBOUT.EO.H, PH, DEBOUT.EO.B);
        if (x - XC_PET > 5500) {
          const R = await build('relais petrole ' + p.k, REC.junction, { x: X_RELAIS_PET, y, z: Z_PET }, 0);
          await link('petrole ' + p.k + ' > relais', REC.pipe, PH, DEBOUT.EO.O, R, 'Connection1');
          await link('relais ' + p.k + ' > collecteur', REC.pipe, R, 'Connection0', A('collecteur petrole ' + y), 'Connection1');
        } else await link('petrole ' + p.k + ' > collecteur', REC.pipe, PH, DEBOUT.EO.O, A('collecteur petrole ' + y), 'Connection1');
      }
      await link('collecteur > montee A', REC.pipe, A('collecteur petrole ' + MPA.y), 'Connection0', A('montee petrole A pied'), DEBOUT.EO.E);
      await link('collecteur > montee B', REC.pipe, A('collecteur petrole ' + MPB.y), 'Connection0', A('montee petrole B pied'), DEBOUT.EO.E);
    } finally { await call('streamingSourceRemove', src); }
  },

  // --- Ligne d'azote de la tour : collecteur (garde) -> descente au-dessus du relief -> au-dessus du lac a -77 m ---------
  // (meme trace que la premiere version : au sud du couloir sud en y 230 700, le long du bord est en x 173 500, puis au
  // pied de la colonne par l'est)
  async azoteLigne() {
    etiquettes(TAG, 'circuit:azote-tour', 'role:ligne');
    const geo = require('./geo-agent');
    const C0 = (await call('pose', st.actors['azote collecteur tour'])).location, FIN = { x: 148000, y: 233500, z: Z_AZ };
    const NS = 28, ech = [...Array(NS + 1).keys()].map((i) => ({ x: C0.x + ((FIN.x - C0.x) * i) / NS, y: C0.y + ((FIN.y - C0.y) * i) / NS }));
    const gz = ((r) => r.z || r)(await geo.call('reliefPoints', ech, 300000, -150000)).map((z) => (z == null ? -Infinity : z));
    // jonctions tous les 4 echantillons (~40 m) : hauteur lineaire, relevee a 3 m au-dessus du plus haut relief voisin
    const J = [];
    for (let i = 4; i <= NS; i += 4) {
      const lin = C0.z + ((FIN.z - C0.z) * i) / NS, haut = Math.max(...gz.slice(i - 2, Math.min(NS, i + 2) + 1)) + 300;
      J.push({ x: Math.round(ech[i].x), y: Math.round(ech[i].y), z: Math.round(i === NS ? Math.max(FIN.z, haut) : Math.max(lin, haut)) });
    }
    const chemin = [{ x: C0.x, y: C0.y, z: C0.z }].concat(J);
    for (let tour = 0, faute = true; faute && tour < 50; tour++) {
      faute = false;
      for (let k = 1; k < chemin.length; k++) for (let s = 1; s < 4; s++) {
        const i = (k - 1) * 4 + s, a = chemin[k - 1], b = chemin[k], z = a.z + ((b.z - a.z) * s) / 4, d = gz[i] + 100 - z;
        if (d > 0) { faute = true; if (k > 1) a.z += Math.ceil(d); if (k < chemin.length - 1) b.z += Math.ceil(d); }
      }
      if (faute && tour === 49) throw new Error('azote : pas de profil au-dessus du relief');
    }
    // au-dessus du lac : traversee du couloir sud en x 148 000 (sous la ligne de soufre de la pile, a l'est de son
    // ascenseur), puis y 230 700, x 173 500 et le pied par l'est, tout a -77 m
    const LAC = [[148000, 230900], [151000, 230700], [154000, 230700], [157000, 230700], [161000, 230700], [165000, 230700], [168500, 230700], [171000, 229350],
      [173500, 228000], [173500, 224000], [173500, 222600], [173500, 216900]].map(([x, y]) => ({ x, y, z: Z_AZ }));
    const pts = J.concat(LAC);
    console.log('azote : profil', pts.map((p) => (p.z / 100).toFixed(1)).join(' > '), 'm');
    const src = await require('./tracer').loadArea({ x0: 132000, y0: 214000, x1: 176000, y1: 258000 });
    try {
      const cle = (i) => 'azote ligne ' + i;
      for (const [i, p] of pts.entries()) await build(cle(i), REC.junction, p, 0);
      // connecteurs : axe dominant du troncon (0 ouest, 1 est, 2 sud, 3 nord)
      const cote = (a, b) => (Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? (b.x > a.x ? ['Connection1', 'Connection0'] : ['Connection0', 'Connection1']) : (b.y > a.y ? ['Connection2', 'Connection3'] : ['Connection3', 'Connection2']));
      const prev = [{ a: st.actors['azote collecteur tour'], p: { x: C0.x, y: C0.y } }].concat(pts.map((p, i) => ({ a: A(cle(i)), p })));
      for (let i = 1; i < prev.length; i++) {
        const [de, a] = cote(prev[i - 1].p, prev[i].p);
        await link('azote ligne ' + (i - 1) + ' > ' + i, REC.pipe, prev[i - 1].a, i === 1 ? 'Connection1' : de, prev[i].a, a);
      }
      await link('azote ligne > pied', REC.pipe, A(cle(pts.length - 1)), 'Connection0', A('azote pied'), DEBOUT.EO.E);
    } finally { await call('streamingSourceRemove', src); }
  },

  // --- Couloir sud : relais des foreuses et pile ---------------------------------------------------------------------
  // soufre : un ascenseur du relais de la ligne de la foreuse (-49,5 m) a l'etage 1 de la pile ; charbon :
  // arrivee a l'etage 6, en droite ligne depuis la ligne de la foreuse ; fer : repartiteur au nord de l'arrivee (sortie est) ->
  // ascenseur -> fusionneur haut (etage 3)
  async relaisSud() {
    const src = await require('./tracer').loadArea({ x0: 144000, y0: 230000, x1: 166000, y1: 238000 });
    try {
      etiquettes(TAG, 'circuit:soufre-tour', 'role:relais');
      if (!st.links['soufre descente']) {
        exigeV2();
        const RS = require('./fusee-soufre-sol-state.json').segments['22'].relay, D = SUD.soufreDescente;
        let ok = null;
        for (const scroll of [180, 0, 90, 270]) {                    // pied de l'ascenseur tourne a l'est
          const r = await call('belt', REC.lift, RS, 'Output1', D, { endZ: D.z, snapTolerance: 400, endScroll: scroll, dryRun: DRY });
          P.report('soufre descente (molette ' + scroll + ')', r);
          if (DRY || !r.built) { if (DRY) break; continue; }
          const f = (await call('connections', r.actor)).find((c) => !c.connected && /Conveyor/.test(c.name));
          if (f && f.normal.x > 0.9) { ok = r.actor; break; }
          await call('dismantle', r.actor, true);
          await new Promise((z) => setTimeout(z, 1500));
        }
        if (!DRY && !ok) throw new Error('soufre descente : pied jamais tourne a l\'est');
        if (ok) { st.links['soufre descente'] = ok; save(); }
      }
      etiquettes(TAG, 'circuit:charbon-tour', 'role:relais');
      const CA = await build('charbon arrivee', REC.merger, SUD.charbonArrivee, SUD.charbonArrivee.cap);
      const LC = require('./fusee-charbon-sol-state.json').segments['4'].belt;     // dernier troncon de la ligne de la foreuse
      await link('charbon ligne > arrivee', REC.belt, LC, 'ConveyorAny1', CA, 'Input1');
      etiquettes(TAG, 'circuit:acide-fer', 'role:relais');
      const FP = await build('fer pied', REC.splitter, SUD.ferPied, SUD.ferPied.cap);
      const FH = await build('fer haut', REC.merger, SUD.ferHaut, SUD.ferHaut.cap);
      await link('fer arrivee > pied', REC.belt, st.actors['fer arrivee'], 'Output1', FP, 'Input1');
      await link('fer pied > haut', REC.lift, FP, 'Output' + side(-90, 'E'), FH, 'Input1', { snapTolerance: 400 });
    } finally { await call('streamingSourceRemove', src); }
  },
  // Plan de la pile du couloir sud (pile-convoyeurs.js) : meme trace, pied a -77,5 m ; departs et arrivees des lignes
  // (relais poses, montees, colonne du fer) ; ensuite : node pile-convoyeurs.js layouts/pile-fusee-sud.json colonnes, puis
  // convoyeurs, puis verifie
  async pile() {
    const L = JSON.parse(fs.readFileSync(PILE_LAYOUT, 'utf8'));
    for (const c of L.colonnes) c.base = Z_PILE;
    const r = (k, cn) => { const a = st.actors[k]; if (!a) { if (DRY) return 'PLAN:' + k + '.' + cn; throw new Error(k + ' absent'); } return short(a) + '.' + cn; };
    const SD = st.links['soufre descente'], sd = SD ? short(SD) + '.ConveyorAny1' : DRY ? 'PLAN:soufre descente.ConveyorAny1' : null;
    if (!sd) throw new Error('soufre descente absente');
    const lig = { soufre: [sd, r('montee soufre e1', 'Input1')], charbon: [r('charbon arrivee', 'Output1'), r('montee charbon e1', 'Input1')], fer: [r('fer haut', 'Output1'), r('fer montee 0', 'Input1')] };
    for (const l of L.lignes) { l.de = lig[l.id][0]; l.a = lig[l.id][1]; }
    L.note = 'Couloir sud de la tour de carburant pour fusees (fusee-intrants.js, refait le 22/11/2026 au-dessus du niveau des extracteurs) : de la rive sud du lac (150 000 ; 232 000) vers l est le long de la tour, coin en deux colonnes a 45 deg, puis au nord en x 172 000 jusqu aux montees du nord-est ; pied en l air a -77,5 m. Etage 1 soufre (-74,5 m), 3 fer (-70,5 m, a contre-sens vers la colonne du fer de l atelier d acide), 6 charbon (-64,5 m) ; 2, 4 et 5 libres pour les voisins.';
    if (DRY) { console.log(JSON.stringify(L.lignes)); return; }
    fs.writeFileSync(PILE_LAYOUT, JSON.stringify(L, null, 1) + '\n');
    console.log('plan de la pile ecrit :', PILE_LAYOUT);
  },

  // --- Atelier d'acide ----------------------------------------------------------------------------------------------
  async atelier() {
    const src = await require('./tracer').loadArea({ x0: 140000, y0: 212000, x1: 160000, y1: 236000 });
    try {
      for (const ph of ['atelierMachines', 'atelierLignes', 'atelierPile', 'atelierFer', 'atelierEau', 'atelierAcide']) { console.log('=== ' + ph); await PHASES[ph](); }
    } finally { await call('streamingSourceRemove', src); }
  },
  async atelierMachines() {
    etiquettes(TAG, 'circuit:acide-tour', 'role:machine');
    for (const j of AT.KJ) await build('atelier melangeur ' + j, REC.blender, { x: AT.X, y: AT.Y(j), z: AT.Z }, 90);
    for (const L of AT.NIV) {
      await build('atelier fonderie ' + L.nom, REC.smelterB, { x: AT.XS, y: AT.YP, z: L.z }, 90);
      await build('atelier constructeur ' + L.nom, REC.constructorB, { x: AT.XC, y: AT.YP, z: L.z }, 90);
    }
    if (!st.actors['atelier extracteur']) {
      exigeV2();
      const r = await call('buildAim', REC.extractor, { x: AT.EAU.x, y: AT.EAU.yExt, z: ZW + 1000 }, { x: AT.EAU.x, y: AT.EAU.yExt, z: ZW - 85 }, { dryRun: DRY, onActor: PREFIX + 'FGWaterVolume52_2', scrollRotation: 180 });
      P.report('atelier extracteur', r);
      if (DRY && r.hologram) P.PLAN['atelier extracteur'] = { recipe: REC.extractor, at: r.hologram.location, yaw: r.hologram.rotation.yaw, blocking: r.blocking || [] };
      if (r.built) { st.actors['atelier extracteur'] = r.actor; save(); }
    }
    if (DRY) return;
    for (const j of AT.KJ) await recette('atelier melangeur ' + j, 'Recipe_NitricAcid_C', 175 / 180);
    for (const L of AT.NIV) { await recette('atelier fonderie ' + L.nom, 'Recipe_IngotIron_C', 87.5 / 90); await recette('atelier constructeur ' + L.nom, 'Recipe_IronPlate_C', 87.5 / 90); }
    await cadence250('atelier extracteur');
  },
  // lignes nord-sud a l'est des melangeurs (x 149 200) : plaques +1 (repartiteurs cap -90, du sud au nord), azote +5, eau
  // +9 (jonctions chainees nord-sud, branche ouest vers le melangeur) ; acide a l'ouest (x 146 760, +5), vers le nord
  async atelierLignes() {
    const a = (k) => A('atelier ' + k), m = (j) => a('melangeur ' + j);
    const ligneNS = async (prefix, ys, x, z) => {
      const sorted = [...new Set(ys)].sort((u, v) => u - v);              // du nord au sud
      for (const y of sorted) await build(prefix + ' ' + y, REC.junction, { x, y, z }, 0);
      for (let i = 1; i < sorted.length; i++) await link(prefix + ' ' + sorted[i - 1] + ' > ' + sorted[i], REC.pipe, A(prefix + ' ' + sorted[i - 1]), 'Connection2', A(prefix + ' ' + sorted[i]), 'Connection3');
      return (y) => A(prefix + ' ' + y);
    };
    etiquettes(TAG, 'circuit:acide-plaques', 'role:ligne');
    for (const j of AT.KJ) await build('atelier plaques ' + j, REC.splitter, { x: AT.XL, y: AT.Y(j) + 200, z: AT.Z + 100 }, -90);
    for (let j = AT.KJ.length - 1; j > 0; j--) await link('atelier plaques ' + j + ' > ' + (j - 1), REC.belt, a('plaques ' + j), 'Output1', a('plaques ' + (j - 1)), 'Input1');
    for (const j of AT.KJ) await link('atelier plaques > melangeur ' + j, REC.belt, a('plaques ' + j), 'Output' + side(-90, 'W'), m(j), 'Input0');
    etiquettes(TAG, 'circuit:acide-azote', 'role:ligne');
    const AZ = await ligneNS('atelier azote', AT.KJ.map((j) => AT.Y(j) - 200), AT.XL, AT.Z + 500);
    for (const j of AT.KJ) await link('atelier azote > melangeur ' + j, REC.pipe, AZ(AT.Y(j) - 200), 'Connection0', m(j), 'PipeInputFactory');
    etiquettes(TAG, 'circuit:acide-eau', 'role:ligne');
    const EA = await ligneNS('atelier eau', AT.KJ.map((j) => AT.Y(j) - 600).concat([AT.EAU.entree]), AT.XL, AT.Z + 900);
    for (const j of AT.KJ) await link('atelier eau > melangeur ' + j, REC.pipe, EA(AT.Y(j) - 600), 'Connection0', m(j), 'PipeInputFactory1');
    etiquettes(TAG, 'circuit:acide-nitrique', 'role:ligne');
    const AC = await ligneNS('atelier acide', AT.KJ.map((j) => AT.Y(j) - 600), AT.XA, AT.Z + 500);
    for (const j of AT.KJ) await link('atelier melangeur ' + j + ' > acide', REC.pipe, m(j), 'PipeOutputFactory', AC(AT.Y(j) - 600), 'Connection1');
  },
  // pile des plaques : colonne du minerai (repartiteurs, entree du pied au sud), fonderie, constructeur, colonne des
  // plaques (fusionneurs) ; caps alternes pour que les ascenseurs relient des connecteurs empiles du meme cote
  async atelierPile() {
    etiquettes(TAG, 'circuit:acide-plaques', 'role:pile');
    const a = (k) => A('atelier ' + k);
    for (const L of AT.NIV) {
      await build('atelier minerai ' + L.nom, REC.splitter, { x: AT.XR, y: AT.YP, z: L.z + 100 }, AT.capR(L.k));
      await build('atelier collecte ' + L.nom, REC.merger, { x: AT.XM, y: AT.YP, z: L.z + 100 }, AT.capM(L.k));
    }
    for (let k = 1; k < AT.NIV.length; k++) {
      const b = AT.NIV[k - 1].nom, h = AT.NIV[k].nom;
      await link('atelier minerai ' + b + ' > ' + h, REC.lift, a('minerai ' + b), 'Output1', a('minerai ' + h), 'Input1', { snapTolerance: 400 });
      await link('atelier collecte ' + h + ' > ' + b, REC.lift, a('collecte ' + h), 'Output1', a('collecte ' + b), 'Input1', { snapTolerance: 400 });
    }
    for (const L of AT.NIV) {
      await link('atelier minerai > fonderie ' + L.nom, REC.belt, a('minerai ' + L.nom), 'Output' + side(AT.capR(L.k), 'W'), a('fonderie ' + L.nom), 'Input0');
      await link('atelier fonderie > constructeur ' + L.nom, REC.belt, a('fonderie ' + L.nom), 'Output2', a('constructeur ' + L.nom), 'Input0');
      await link('atelier constructeur > collecte ' + L.nom, REC.belt, a('constructeur ' + L.nom), 'Output0', a('collecte ' + L.nom), 'Input' + side(AT.capM(L.k), 'E'));
    }
    await link('atelier collecte > plaques', REC.belt, a('collecte ' + AT.NIV[0].nom), 'Output1', a('plaques ' + (AT.KJ.length - 1)), 'Input1');
  },
  // colonne du fer : fusionneurs empiles (caps alternes), le bas recoit la ligne du fer de la pile (etage 3), le haut sort
  // au nord vers le pied de la colonne du minerai
  async atelierFer() {
    etiquettes(TAG, 'circuit:acide-fer', 'role:montee');
    const F = AT.FER;
    for (const [i, z] of F.z.entries()) await build('fer montee ' + i, REC.merger, { x: F.x, y: F.y, z }, F.cap[i]);
    for (let i = 1; i < F.z.length; i++) await link('fer montee ' + (i - 1) + ' > ' + i, REC.lift, A('fer montee ' + (i - 1)), 'Output1', A('fer montee ' + i), 'Input1', { snapTolerance: 400 });
    await link('fer montee > minerai', REC.belt, A('fer montee ' + (F.z.length - 1)), 'Output1', A('atelier minerai ' + AT.NIV[0].nom), 'Input1');
  },
  // eau de l'atelier : 6e extracteur sous la bande sud de la tour (sortie au sud), colonne droite (relais debout a +30 m
  // au-dessus de la base des etages 1 et 2) jusqu'au cote ouest de la jonction d'entree de la ligne d'eau
  async atelierEau() {
    etiquettes(TAG, 'circuit:acide-eau', 'role:colonne');
    const E = AT.EAU, zs = [Z_A, NIV[0].Z1 + 3000, NIV[1].Z1 + 3000], keys = zs.map((z, i) => 'atelier eau relais ' + i);
    for (const [i, z] of zs.entries()) await debout(keys[i], { x: E.x, y: E.yCol, z }, 'NS');
    await link('atelier extracteur > relais', REC.pipe, A('atelier extracteur'), 'FGPipeConnectionFactory', A(keys[0]), DEBOUT.NS.N);
    for (let i = 1; i < keys.length; i++) await link('atelier eau colonne ' + i, REC.pipe, A(keys[i - 1]), DEBOUT.NS.H, A(keys[i]), DEBOUT.NS.B);
    await link('atelier eau colonne > ligne', REC.pipe, A(keys[keys.length - 1]), DEBOUT.NS.H, A('atelier eau ' + E.entree), 'Connection0');
  },
  // acide : bout nord de la ligne -> haut de la colonne (debout nord-sud) -> prises debout des etages 2 et 1 -> tetes
  // ouest des K ; du haut de la colonne, relais vers la tete ouest des K de l'etage 3
  async atelierAcide() {
    etiquettes(TAG, 'circuit:acide-nitrique', 'role:montee');
    const C = AT.COL, nord = Math.min(...AT.KJ.map((j) => AT.Y(j) - 600));
    const H = await debout('acide haut', { x: C.x, y: C.y, z: AT.Z + 500 }, 'NS');
    await link('atelier acide > haut', REC.pipe, A('atelier acide ' + nord), 'Connection3', H, DEBOUT.NS.S);
    let prev = H, prevCn = DEBOUT.NS.B;
    for (const L of [NIV[1], NIV[0]]) {
      const PR = await debout('acide prise ' + L.nom, { x: C.x, y: C.y, z: L.Z1 + 900 }, 'EO');
      await link('acide colonne > ' + L.nom, REC.pipe, prev, prevCn, PR, DEBOUT.EO.H);
      const [k, cn] = TETE_ACIDE(L);
      await link('acide prise > tete ' + L.nom, REC.pipe, PR, DEBOUT.EO.E, tete(L, k), cn);
      prev = PR; prevCn = DEBOUT.EO.B;
    }
    const R3 = await build('acide relais e3', REC.junction, { x: AT.RELAIS_E3, y: C.y, z: E3.Z1 + 900 }, 0);
    await link('acide haut > relais e3', REC.pipe, H, DEBOUT.NS.N, R3, 'Connection0');
    const [k3, cn3] = TETE_ACIDE(E3);
    await link('acide relais > tete e3', REC.pipe, R3, 'Connection1', tete(E3, k3), cn3);
  },
  // azote de l'atelier : collecteur des satellites _2 et 2 (garde, au pied du puits) -> colonne debout (pompe) -> ligne
  // droite a 45 m -> descente debout au-dessus de l'entree, au bout nord de la ligne d'azote des melangeurs
  async azoteAtelier() {
    etiquettes(TAG, 'circuit:acide-azote', 'role:ligne');
    const geo = require('./geo-agent');
    const C = st.actors['azote collecteur atelier'], c0 = (await call('pose', C)).location;
    const PDa = { x: AT.AZ.pied.x, y: AT.AZ.pied.y, z: Math.round(c0.z) }, HT = { x: PDa.x, y: PDa.y, z: AT.AZ.z };
    const DESC = { x: AT.XL, y: AT.AZ.entree, z: AT.AZ.z }, ENT = { x: AT.XL, y: AT.AZ.entree, z: AT.Z + 500 };
    const n = Math.ceil(Math.hypot(DESC.x - HT.x, DESC.y - HT.y) / 5000), pts = [];
    for (let i = 1; i < n; i++) pts.push({ x: Math.round(HT.x + ((DESC.x - HT.x) * i) / n), y: Math.round(HT.y + ((DESC.y - HT.y) * i) / n), z: AT.AZ.z });
    // relief sous la ligne (tous les 10 m) : 3 m de garde au moins
    const ech = [], NE = Math.ceil(Math.hypot(DESC.x - HT.x, DESC.y - HT.y) / 1000);
    for (let i = 0; i <= NE; i++) ech.push({ x: HT.x + ((DESC.x - HT.x) * i) / NE, y: HT.y + ((DESC.y - HT.y) * i) / NE });
    const gz = ((r) => r.z || r)(await geo.call('reliefPoints', ech, 300000, -150000)).map((z) => (z == null ? -Infinity : z));
    const maxSol = Math.max(...gz);
    console.log('azote atelier : relief le plus haut sous la ligne', (maxSol / 100).toFixed(1), 'm, ligne a', AT.AZ.z / 100, 'm');
    if (maxSol + 300 > AT.AZ.z) throw new Error('azote atelier : relief a ' + (maxSol / 100).toFixed(1) + ' m sous la ligne');
    const src = await require('./tracer').loadArea({ x0: 124000, y0: 214000, x1: 152000, y1: 258000 });
    try {
      const PD = await debout('azote atelier pied', PDa, 'EO');
      const PH = await debout('azote atelier haut', HT, 'EO');
      await link('azote collecteur > pied', REC.pipe, C, 'Connection1', PD, DEBOUT.EO.O);
      await link('azote atelier colonne', REC.pipe, PD, DEBOUT.EO.H, PH, DEBOUT.EO.B);
      const cle = (i) => 'azote atelier ' + i;
      for (const [i, p] of pts.entries()) await build(cle(i), REC.junction, p, 0);
      const DS = await debout('azote atelier descente', DESC, 'NS');
      const EN = await debout('azote atelier entree', ENT, 'NS');
      const cote = (a, b) => (Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? (b.x > a.x ? ['Connection1', 'Connection0'] : ['Connection0', 'Connection1']) : (b.y > a.y ? ['Connection2', 'Connection3'] : ['Connection3', 'Connection2']));
      const suite = [{ a: PH, p: HT, cn: DEBOUT.EO.E }].concat(pts.map((p, i) => ({ a: A(cle(i)), p })));
      for (let i = 1; i < suite.length; i++) {
        const [de, ar] = cote(suite[i - 1].p, suite[i].p);
        await link('azote atelier ' + (i - 1) + ' > ' + i, REC.pipe, suite[i - 1].a, suite[i - 1].cn || de, suite[i].a, ar);
      }
      const last = suite[suite.length - 1];
      await link('azote atelier > descente', REC.pipe, last.a, last.cn || cote(last.p, DESC)[0], DS, DEBOUT.NS.N);
      await link('azote atelier descente > entree', REC.pipe, DS, DEBOUT.NS.B, EN, DEBOUT.NS.H);
      await link('azote atelier entree > ligne', REC.pipe, EN, DEBOUT.NS.S, A('atelier azote ' + Math.min(...AT.KJ.map((j) => AT.Y(j) - 200))), 'Connection3');
    } finally { await call('streamingSourceRemove', src); }
  },

  // --- Pompes (apres la pose des tuyaux) ----------------------------------------------------------------------------
  async pompes() {
    etiquettes(TAG, 'role:pompe');
    if (DRY) { console.log('pompes : posees sur les tuyaux construits'); return; }
    // colonnes des pompes a petrole : Mk1 au plus bas (la pompe a petrole pousse ~10 m)
    for (const p of POMPES) {
      const key = 'petrole ' + p.k + ' pompe';
      if (st.actors[key]) continue;
      const pd = (await call('pose', A('petrole pied ' + p.k))).location;
      let z = null;
      for (const t of (await P.tuyauxEn(pd.x, pd.y, (pd.z + Z_PET) / 2)).filter((u) => u.z0 <= pd.z + 800)) { z = await P.pompeHaut(key, REC.pump1, t.pipe, pd.z + 200, pd.z + 800, true); if (z !== null) break; }
      if (z === null) throw new Error(key + ' : aucun point accepte');
    }
    await P.pompesColonne('montee petrole A', MPA, Z_PET, Z_PET + 1000, NIV[0].Z0 + 500);
    await P.pompesColonne('montee petrole B', MPB, Z_PET, Z_PET + 1000, NIV[2].Z0 + 500);
    await P.pompesColonne('montee azote', MA, Z_AZ, NIV[0].Z1 + 2000, NIV[N - 1].Z1 + 500);
    await P.pompesColonne('atelier eau', { x: AT.EAU.x, y: AT.EAU.yCol }, Z_A, Z_A + 1000, AT.Z + 900);
    await P.pompesColonne('azote atelier', AT.AZ.pied, (await call('pose', A('azote atelier pied'))).location.z, (await call('pose', A('azote atelier pied'))).location.z + 1000, AT.AZ.z);
  },

  // --- Courant ------------------------------------------------------------------------------------------------------
  //  - montees : un poteau Mk3 par etage (171 400 ; 218 500 ; +25 m), relie au poteau F de l'etage de la tour et a celui du
  //    dessous ; P0, P1, P2 (pompes a petrole) refaits a -73,5 m, P0 rattache aux montees ;
  //  - sud : S0 refait au-dessus du niveau des extracteurs, relie au S de l'etage 1 de la tour et a S1 (foreuses,
  //    pressuriseur) ;
  //  - atelier : PA relie au poteau Hw de l'etage 2 de la tour (41 m) ; PB (melangeurs 0-2), PC (3-5), PD (pile des
  //    plaques) ; « atelier eau » au-dessus des extracteurs (6e extracteur), relie au poteau d'arrivee 9 de la tour (34 m ; le
  //    poteau « eau bas » a ses 10 cables) ;
  //  - pompes : au poteau le plus proche qui a une place.
  async courant() {
    etiquettes(TAG, 'role:courant');
    const POS = {};
    for (const L of NIV) POS['poteau montees ' + L.nom] = { x: 171400, y: 218500, z: L.Z1 + 2500 };
    Object.assign(POS, {
      // P0 : a l'ecart du collecteur (x 174 500 : l'ancien P0 etait sur son axe, a -76 m) et des tuyaux des pompes
      'poteau petrole P0': { x: 176500, y: 218800, z: ZW + 2000 }, 'poteau petrole P1': { x: 179000, y: 213600, z: ZW + 2000 }, 'poteau petrole P2': { x: 177000, y: 209000, z: ZW + 2000 },
      'poteau sud S0': { x: 160800, y: 230000, z: ZW + 2000 },
      'poteau atelier PA': { x: 151500, y: 221400, z: E3.Z1 + 900 }, 'poteau atelier PB': { x: 150300, y: 219500, z: E3.Z1 + 2500 },
      'poteau atelier PC': { x: 150300, y: 225000, z: E3.Z1 + 2500 }, 'poteau atelier PD': { x: 151000, y: 230500, z: E3.Z1 + 2500 },
      'poteau atelier eau': { x: 150000, y: AT.EAU.yCol, z: ZW + 1600 },
    });
    const src = await require('./tracer').loadArea({ x0: 140000, y0: 204000, x1: 182000, y1: 236000 });
    try {
      for (const [k, at] of Object.entries(POS)) await build(k, REC.pole, at, 0);
      const p = (k) => A('poteau ' + k), a = (k) => A('atelier ' + k);
      const plan = [];
      for (const L of NIV) { plan.push([p('montees ' + L.nom), poteauTour(L.nom + ' F')]); if (L.k > 0) plan.push([p('montees ' + L.nom), p('montees ' + NIV[L.k - 1].nom)]); }
      plan.push([p('petrole P0'), p('montees e1')], [p('petrole P1'), p('petrole P0')], [p('petrole P2'), p('petrole P1')],
        [p('petrole P1'), st.actors['pompe petrole 151']], [p('petrole P1'), st.actors['pompe petrole 152']], [p('petrole P2'), st.actors['pompe petrole 100']]);
      plan.push([p('sud S0'), poteauTour('e1 S')], [st.actors['poteau sud S1'], p('sud S0')]);
      plan.push([p('atelier PA'), poteauTour('e2 Hw')], [p('atelier PB'), p('atelier PA')], [p('atelier PC'), p('atelier PB')], [p('atelier PD'), p('atelier PC')],
        [p('atelier eau'), poteauTour('arrivee 9')], [p('atelier eau'), a('extracteur')]);
      for (const j of AT.KJ) plan.push([j < 3 ? p('atelier PB') : p('atelier PC'), a('melangeur ' + j)]);
      for (const L of AT.NIV) plan.push([p('atelier PD'), a('fonderie ' + L.nom)], [p('atelier PD'), a('constructeur ' + L.nom)]);
      // pompes : poteau le plus proche avec une place (cables en jeu + plan)
      const cand = Object.keys(POS).filter((k) => /montees|petrole|atelier eau|sud S0|atelier P[BCD]/.test(k)).concat(['poteau sud S7']);
      const count = {};
      const nb = async (act) => (count[act] != null ? count[act] : (count[act] = (P.isPlan(act) ? 0 : (await call('power', act)).wires)));
      for (const [x, y] of plan) { await nb(x); count[x]++; if (y && /PowerPole/.test(y)) { await nb(y); count[y]++; } }
      if (!DRY) {
        for (const [key, act] of Object.entries(st.actors).filter(([k]) => / pompe( \d+)?$/.test(k))) {
          if (Object.keys(st.wires).some((w) => w.endsWith(' > ' + short(act)))) continue;
          const l = (await call('pose', act)).location;
          const cs = [];
          for (const k of cand) {
            const pa = k === 'poteau sud S7' ? st.actors[k] : A(k); if (!pa) continue;
            const at = POS[k] || (await call('pose', pa)).location, d = Math.hypot(at.x - l.x, at.y - l.y, at.z - l.z);
            if (d < 6500 && (await nb(pa)) < 10) cs.push({ pa, d });
          }
          cs.sort((u, v) => u.d - v.d);
          if (!cs.length) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
          plan.push([cs[0].pa, act]); count[cs[0].pa]++;
        }
      }
      const over = Object.entries(count).filter(([, v]) => v > 10);
      if (over.length) throw new Error('poteaux trop charges : ' + JSON.stringify(over.map(([k, v]) => short(k) + ' ' + v)));
      await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
    } finally { await call('streamingSourceRemove', src); }
  },

  // Toutes les phases dans l'ordre (la pile se pose ensuite par pile-convoyeurs.js) ; a blanc, puis le controle du plan
  async tout() {
    const ORDRE = ['montees', 'petroleCollecteur', 'azoteLigne', 'relaisSud', 'atelier', 'azoteAtelier', 'pile', 'pompes', 'courant'];
    for (const ph of ORDRE) { console.log('=== ' + ph); await PHASES[ph](); }
    if (DRY) await P.controle();
  },
  async controle() { await P.controle(); },
  async verifie() {
    let libres = 0;
    for (const [key, a] of Object.entries(st.actors)) {
      const conns = await call('connections', a);
      const free = conns.filter((c) => !c.connected && !/Power/.test(c.name)).map((c) => c.name);
      libres += free.length;
      if (free.length) console.log(key.padEnd(44), 'libres :', free.join(' '));
    }
    console.log(Object.keys(st.actors).length, 'acteurs,', Object.keys(st.links).length, 'liaisons,', libres, 'connecteurs libres');
  },
};

// recette et cadence calee sur le debit (machines de production : 100 % au plus)
async function recette(key, rec, clock) {
  const a = st.actors[key];
  if (!a || DRY) return;
  const r = await call('setRecipe', a, rec);
  if (clock !== 1) await call('setClock', a, clock);
  console.log(key.padEnd(44), r.recipe, 'a', Math.round(clock * 1000) / 10, '%');
}
// 3 eclats et 250 % (pompes a petrole, pressuriseurs, extracteurs : regle de l'utilisateur)
async function cadence250(key) {
  const a = st.actors[key];
  if (!a || DRY) return;
  const m = await call('machine', a);
  if (m.pendingPotential >= 2.49) return;
  if ((m.powerShards || 0) < 3) await call('addShards', a, 3 - (m.powerShards || 0));
  const s = await call('setClock', a, 2.5);
  console.log(key.padEnd(44), 'cadence', s.pendingPotential, 'eclats', s.powerShards);
}

const phase = process.argv[2];
if (!PHASES[phase]) { console.error('usage : node fusee-intrants.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[phase]().then(() => save()).catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
