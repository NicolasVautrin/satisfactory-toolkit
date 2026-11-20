// Reseaux d'une piece, lus dans la base de l'usine ou en jeu (utilisateur, 11/11/2026 : « commence la commande reseau par
// les fluides », puis « passe aux convoyeurs dans la base »). Exigences : chaque reseau est un graphe, producteurs et
// consommateurs en sont les feuilles, une feuille peut etre un reseau, graphes possiblement cycliques, sans racine ;
// tampons, trieurs, pompes, vannes traverses sans etre decrits ; partir de la piece pointee. Fluides, convoyeurs,
// electricite (« passe a l'electricite », meme jour) et voies (« les rails ? »).
//
// Fluides : le graphe se lit de raccord en raccord depuis la piece (connections : connecteur d'en face, numero de reseau
// mPipeNetworkID ; la liste des pieces que le jeu tient pour chaque reseau n'est remplie qu'a la sauvegarde). Noeuds :
// les pieces du reseau ; aretes : les raccords ; feuilles : les pieces dont un raccord du reseau est consommateur ou
// producteur (machines, extracteurs, generateurs, quais fluides). Une piece n'est visitee qu'une fois (cycles).
// Convoyeurs : un reseau n'a pas de numero en jeu. C'est l'ensemble des pieces reliees de raccord en raccord par les
// convoyeurs, convoyeurs verticaux, repartiteurs (intelligents, programmables), groupeurs et conteneurs, traverses ; il
// s'arrete aux machines, foreuses, generateurs, plateformes de gare, broyeurs, qui en sont les feuilles (raccord d'entree :
// consommateur ; de sortie : producteur). Une machine dont les entrees viennent de plusieurs reseaux ne compte dans chacun
// que pour les objets que les producteurs de ce reseau y mettent (la recette ne dit pas quelle entree recoit quoi).
// Debits theoriques, a la cadence de chaque machine :
//  - machine a recette : recette x cadence (fluides en litres dans les recettes ; objets solides sur les convoyeurs) ;
//    0 si en pause ;
//  - extracteur, foreuse : mItemsPerCycle / mExtractCycleTime x purete du gisement (0,5 / 1 / 2) x cadence ; objet d'une
//    foreuse : celui de son gisement ;
//  - generateur : carburant = puissance x cadence / energie du combustible (pour un combustible solide, celui qui brule,
//    lu en jeu) ; eau = puissance x cadence x rapport ; dechets d'une centrale = combustible brule x dechets par unite ;
//  - plateforme de gare : etiquette qN de sa gare (« qN <produit> <debit>/min », plusieurs produits relies par « + » ;
//    « m3/min » pour un fluide) ; produit rapproche par son nom des objets du reseau ; feuille-reseau : le reseau de la
//    plateforme de meme rang de la gare couplee (« A -> B » / « B <- A ») ;
//  - broyeur : absorbe tout ce qui arrive, sans debit theorique.
// Noms : ceux du jeu en francais (documentation du jeu, Docs/fr.json).
//
// Base de l'usine (usine-db.js, base.js) : graphe et machines lus dans la base (quelques millisecondes ; cadence absente
// de la sauvegarde = 100 %, valeur par defaut non ecrite par le jeu) ; extracteurs, generateurs et quais relus en jeu une
// fois (memo). --frais, ou reseau de fluide marque « a verifier » par le suivi (fusion, retrait), ou base absente : tout
// est relu en jeu (un appel par piece), et le reseau est recopie dans la base.
//
// Electricite : voir « electricite » plus bas ; circuit en detail pour une piece du reseau electrique ou avec --electricite,
// sinon une ligne de bilan.
//
// Voies : voir « voies » plus bas ; reseau en detail pour un rail, une gare, un signal, un levier, un butoir ou avec
// --voies, une ligne pour une plateforme.
//
// usage : node reseau.js [<piece>] [--detail] [--frais] [--electricite] [--voies] [--json <fichier>]
//   sans piece : la piece visee au pistolet (mode demontage), ou a defaut la piece selectionnee
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short } = require('./client');
const base = require('./usine-db');

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const DETAIL = argv.includes('--detail');
const db = base.exists() ? base.open() : null;
const LV = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const full = (p) => (String(p).includes('/') ? String(p) : LV + p);
const actorOf = (comp) => String(comp).split('.').slice(0, -1).join('.');
const classOf = (p) => short(p).replace(/_\d+$/, '');
const MAX_PIECES = 20000;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const r1 = (x) => Math.round(x * 10) / 10;
const num = (s) => Number(String(s).replace(/ /g, '').replace(',', '.'));
const lc = (s) => String(s).charAt(0).toLowerCase() + String(s).slice(1);

// --- noms du jeu --------------------------------------------------------------------------------------------------------
// Documentation du jeu en francais (CommunityResources/Docs/fr.json, celle que lib/generateClearanceData.js lit en
// anglais) : nom des objets, des batiments et des recettes, classe native, forme des objets. Gardee dans la base (memo)
// tant que le fichier ne change pas (mise a jour du jeu). SATISFACTORY_DIR : dossier du jeu s'il n'est pas a l'endroit
// par defaut de Steam (le meme que generateClearanceData.js).
const JEU = process.env.SATISFACTORY_DIR || 'C:/Program Files (x86)/Steam/steamapps/common/Satisfactory';
const FORMES = { RF_SOLID: 'solide', RF_LIQUID: 'liquide', RF_GAS: 'gaz' };
// puissances (MW) : consommation et ses exposants (cadence, amplification), production, puissance variable d'une recette,
// capacite d'un stockage (MWh) ; valeurs non nulles seulement
const PUISSANCE = { c: 'mPowerConsumption', e: 'mPowerConsumptionExponent', be: 'mProductionBoostPowerConsumptionExponent', p: 'mPowerProduction',
  vc: 'mVariablePowerConsumptionConstant', vf: 'mVariablePowerConsumptionFactor', s: 'mPowerStoreCapacity' };
let DOCS = {}; // classe -> [nom, classe native, forme, puissances]
async function chargerDocs() {
  const f = path.join(JEU, 'CommunityResources', 'Docs', 'fr.json');
  let t;
  try { t = Math.round(fs.statSync(f).mtimeMs); } catch (e) { console.log('(documentation du jeu introuvable : ' + f + ' ; noms des classes a la place)'); return {}; }
  const lire = () => {
    const raw = fs.readFileSync(f);
    let txt = raw.toString(raw[0] === 0xff && raw[1] === 0xfe ? 'utf16le' : 'utf8');
    if (txt.charCodeAt(0) === 0xfeff) txt = txt.slice(1);
    const out = {};
    for (const g of JSON.parse(txt)) {
      const natif = String(g.NativeClass || '').replace(/^.*\.|'$/g, '');
      for (const c of g.Classes || []) {
        if (!c.ClassName || !c.mDisplayName) continue;
        const pw = {};
        for (const [k, f] of Object.entries(PUISSANCE)) { const v = Number(c[f]); if (c[f] !== undefined && v) pw[k] = v; }
        out[c.ClassName] = [c.mDisplayName, natif, FORMES[c.mForm] || null, Object.keys(pw).length ? pw : null];
      }
    }
    return out;
  };
  if (!db) return lire();
  const cle = 'docs-fr2:' + t; // 2 : puissances ajoutees
  db.prepare("delete from memo where cle like 'docs-fr%' and cle <> ?").run(cle);
  return base.memo(db, cle, lire);
}
// a defaut de documentation
const PIECES = [
  [/WaterPump/, "extracteur d'eau"], [/FrackingExtractor/, 'satellite de puits'], [/OilPump/, 'pompe a petrole'],
  [/PipelinePump/i, 'pompe'], [/Valve/i, 'vanne'], [/Junction/i, 'jonction'], [/Pipeline(MK\d)?_C$|Build_Pipeline_C$/i, 'tuyau'],
  [/IndustrialTank|PipeStorageTank/i, 'reservoir'], [/Blender/, 'melangeur'], [/OilRefinery/, 'raffinerie'], [/Packager/, 'conditionneur'],
  [/GeneratorFuel/, 'generateur a carburant'], [/GeneratorNuclear/, 'centrale nucleaire'], [/GeneratorCoal/, 'generateur a charbon'],
  [/TrainDockingStationLiquid/, 'quai fluide'], [/TrainDockingStation/, 'quai'], [/HadronCollider/, 'accelerateur'], [/Converter/, 'convertisseur'],
  [/QuantumEncoder/, 'encodeur quantique'], [/Manufacturer/, 'fabricant'], [/Foundry/, 'fonderie avancee'], [/Assembler/, 'assembleuse'],
  [/Constructor/, 'constructeur'], [/Smelter/, 'fonderie'], [/ConveyorLift/, 'convoyeur vertical'], [/ConveyorBelt/, 'convoyeur'],
  [/SplitterSmart|SplitterProgrammable/, 'repartiteur intelligent'], [/Splitter/, 'repartiteur'], [/Merger/, 'groupeur'],
  [/StorageContainer/, 'conteneur'], [/Miner/, 'foreuse'], [/ResourceSink/, 'broyeur'],
];
const label = (cls) => (DOCS[cls] ? lc(DOCS[cls][0]) : (PIECES.find(([re]) => re.test(cls)) || [null, cls])[1]);
const natif = (cls) => (DOCS[cls] ? DOCS[cls][1] : '');
const nomObjet = (item) => {
  if (String(item).startsWith('mot:')) return '« ' + String(item).slice(4) + ' »';
  const k = short(item);
  return DOCS[k] ? DOCS[k][0] : String(k || '?').replace(/^Desc_|_C$/g, '');
};
const fluidName = (cls) => lc(nomObjet(cls));
const nomRecette = (r) => { const k = short(r); return DOCS[k] ? DOCS[k][0] : k.replace(/^Recipe_(Alternate_)?|_C$/g, ''); };
const cdo = (cls) => String(cls).replace(/\.([^.]+)$/, '.Default__$1');

// --- piece de depart -----------------------------------------------------------------------------------------------------
async function pieceVisee() {
  const gun = (await call('scan', 'BP_BuildGun_C', null, 0, 1, {})).items[0];
  if (!gun) throw new Error('pistolet du joueur introuvable');
  const state = gun.path + '.' + gun.path.split('.').pop() + '_DismantleState';
  const d = await call('dump', state, 1, 200, ['mCurrentlyAimedAtActor', 'mCurrentlySelectedActor']);
  const p = [d.mCurrentlyAimedAtActor, d.mCurrentlySelectedActor].find((x) => x && x !== 'None');
  if (!p) throw new Error('aucune piece visee : viser la piece au pistolet en mode demontage, ou donner son nom');
  return String(p);
}

// --- graphe d'un reseau de fluide -----------------------------------------------------------------------------------------
const pipeConns = async (a) => (await call('connections', a)).filter((c) => /^tuyau/.test(c.direction));
async function graphe(start, network) {
  const nodes = new Map(), edges = [], seen = new Set(), queue = [start];
  while (queue.length) {
    const a = queue.shift();
    if (nodes.has(a)) continue;
    if (nodes.size >= MAX_PIECES) throw new Error('reseau ' + network + ' : plus de ' + MAX_PIECES + ' pieces, parcours arrete');
    const cs = (await pipeConns(a)).filter((c) => c.network === network);
    nodes.set(a, { path: a, cls: classOf(a), conns: cs.map((c) => ({ name: c.name, role: c.direction, to: c.to || null })) });
    for (const c of cs) {
      if (!c.to) continue;
      const k = [a + '.' + c.name, c.to].sort().join('|');
      if (!seen.has(k)) { seen.add(k); edges.push({ from: a + '.' + c.name, to: c.to }); }
      const b = actorOf(c.to);
      if (!nodes.has(b)) queue.push(b);
    }
  }
  return { nodes, edges };
}

// graphe d'un reseau lu dans la base : pieces ayant un raccord du reseau, raccords d'en face
function grapheBase(network) {
  // pieces retirees (gardees a traiter) ignorees
  // cross join : raccords du reseau d'abord (sinon SQLite peut partir de l'index des retraits)
  const rows = db.prepare("select r.piece, r.nom, r.sens, r.vers, p.classe from raccord r cross join piece p on p.path = r.piece where r.reseau = ? and r.genre = 'tuyau' and p.retire_t is null").all(network);
  const nodes = new Map(), edges = [], seen = new Set();
  const SENS = { consommateur: 'tuyau-consommateur', producteur: 'tuyau-producteur' };
  for (const r of rows) {
    if (!nodes.has(r.piece)) nodes.set(r.piece, { path: r.piece, cls: r.classe || classOf(r.piece), conns: [] });
    nodes.get(r.piece).conns.push({ name: r.nom, role: SENS[r.sens] || 'tuyau', to: r.vers });
    if (r.vers) { const k = [r.piece + '.' + r.nom, r.vers].sort().join('|'); if (!seen.has(k)) { seen.add(k); edges.push({ from: r.piece + '.' + r.nom, to: r.vers }); } }
  }
  return { nodes, edges };
}
// reseau relu en jeu : recopie dans la base (raccords des pieces visitees, reseau verifie)
function recopier(network, fluid, g) {
  base.tx(db, () => {
    const ir = db.prepare("insert into raccord(piece, nom, genre, sens, reseau, vers) values (?, ?, 'tuyau', ?, ?, ?) on conflict(piece, nom) do update set sens = excluded.sens, reseau = excluded.reseau, vers = excluded.vers");
    const S = { 'tuyau-consommateur': 'consommateur', 'tuyau-producteur': 'producteur', tuyau: 'tuyau' };
    for (const n of g.nodes.values()) for (const c of n.conns) ir.run(n.path, c.name, S[c.role] || 'tuyau', network, c.to);
    db.prepare('insert into reseau(id, fluide, pieces, a_verifier) values (?, ?, ?, 0) on conflict(id) do update set fluide = excluded.fluide, pieces = excluded.pieces, a_verifier = 0')
      .run(network, fluid, g.nodes.size);
    // numeros que plus aucun raccord ne porte (reseau absorbe par une fusion) : retires
    db.exec("delete from reseau where id not in (select distinct reseau from raccord where genre = 'tuyau' and reseau is not null)");
  });
}

// --- donnees des feuilles -------------------------------------------------------------------------------------------------
const cache = { recipes: {}, stations: null, tracks: {} };
// recettes : lues en jeu une fois, gardees dans la base
async function recipe(r) {
  if (cache.recipes[r]) return cache.recipes[r];
  const k = short(r);
  const row = db && db.prepare('select json from recette where nom = ?').get(k);
  if (row) return (cache.recipes[r] = JSON.parse(row.json));
  const v = await call('recipe', k);
  if (db) db.prepare('insert or replace into recette(nom, json) values (?, ?)').run(k, JSON.stringify(v));
  return (cache.recipes[r] = v);
}
// donnees fixes lues une fois en jeu et gardees dans la base (memo), sinon le temps de la commande
const memo = (key, compute) => (db ? base.memo(db, key, compute) : compute());
const energy = (fuel) => memo('energie:' + short(fuel), async () => {
  try { return (await call('dump', cdo(fuel), 1, 1, ['mEnergyValue'])).mEnergyValue; } catch (e) { return null; }
});
// forme d'un objet : documentation, a defaut lue en jeu (mForm : 1 solide, 2 liquide, 3 gaz)
const forme = (item) => {
  const k = short(item);
  if (DOCS[k]) return DOCS[k][2];
  return memo('forme:' + k, async () => { try { return { 1: 'solide', 2: 'liquide', 3: 'gaz' }[(await call('dump', 'Default__' + k, 1, 1, ['mForm'])).mForm] || null; } catch (e) { return null; } });
};
const PURETE = { 0: 0.5, 1: 1, 2: 2 };
// cadence, pause : base quand le reseau en vient (absentes de la sauvegarde = 100 %, en marche), sinon en jeu
async function etat(n) {
  const row = n.fromBase && db.prepare('select recette, cadence, pause from piece where path = ?').get(n.path);
  if (row) return { recipe: row.recette, currentPotential: row.cadence === null ? 1 : row.cadence, paused: row.pause === 1 };
  try { return await call('machine', n.path); } catch (e) { return { recipe: null, currentPotential: 1, paused: false }; }
}
const pct = (m) => Math.round((m.currentPotential || 1) * 100) + ' %' + (m.paused ? ', en pause' : '');
const classeGenerateur = (n) => memo('classe:' + n.cls, async () => {
  const d = await call('dump', n.path, 1, 1, ['mPowerProduction', 'mSupplementalResourceClass', 'mSupplementalToPowerRatio']);
  return { mw: d.mPowerProduction, supp: d.mSupplementalResourceClass && d.mSupplementalResourceClass !== 'None' ? short(d.mSupplementalResourceClass) : null, ratio: d.mSupplementalToPowerRatio };
});
// extracteur : unites par minute (litres pour l'eau et le petrole, objets pour une foreuse)
async function extracteur(n) {
  const c = await memo('classe:' + n.cls, async () => { const d = await call('dump', n.path, 1, 1, ['mItemsPerCycle', 'mExtractCycleTime']); return { items: d.mItemsPerCycle, cycle: d.mExtractCycleTime }; });
  const f = await memo('purete:' + n.path, async () => {
    const d = await call('dump', n.path, 1, 1, ['mExtractableResource']);
    if (!d.mExtractableResource || d.mExtractableResource === 'None') return 1;
    try { const p = (await call('dump', d.mExtractableResource, 1, 1, ['mPurity'])).mPurity; return PURETE[p] !== undefined ? PURETE[p] : 1; } catch (e) { return 1; } // plan d'eau : pas de purete
  });
  const m = await etat(n);
  return { parMin: m.paused ? 0 : (c.items / c.cycle) * 60 * f * (m.currentPotential || 1), detail: 'purete x' + f + ' a ' + pct(m) };
}

// --- feuilles d'un reseau de fluide -----------------------------------------------------------------------------------------
async function machineLeaf(n, fluid, role) {
  const m = await etat(n);
  if (!m.recipe) return { debit: 0, detail: 'sans recette' };
  const r = await recipe(m.recipe);
  const list = role === 'producteur' ? r.products : r.ingredients;
  const perMin = list.filter((x) => x.item === short(fluid)).reduce((s, x) => s + x.perMinute, 0) / 1000;
  return { debit: m.paused ? 0 : perMin * (m.currentPotential || 1), detail: nomRecette(m.recipe) + ' a ' + pct(m) };
}
async function extractorLeaf(n) {
  const x = await extracteur(n);
  return { debit: x.parMin / 1000, detail: x.detail };
}
async function generatorLeaf(n, fluid) {
  const c = await classeGenerateur(n);
  const m = await etat(n);
  const mw = c.mw * (m.currentPotential || 1);
  if (c.supp && c.supp === short(fluid)) return { debit: m.paused ? 0 : mw * c.ratio * 60 / 1000, detail: Math.round(mw) + ' MW (eau)' };
  // carburant : le fluide du reseau (un generateur ne brule que ce qui lui arrive)
  const e = await energy(fluid);
  if (!e) return { debit: null, detail: 'energie du carburant illisible' };
  return { debit: m.paused ? 0 : mw / e * 60 / 1000, detail: Math.round(mw) + ' MW' };
}

// plateforme de gare : gare (la plus proche dont une voie integree est celle de la plateforme), rang, etiquette
async function stations() {
  if (!cache.stations) { const r = await call('stations', {}); cache.stations = r.stations || r; }
  return cache.stations;
}
async function stationTracks(station) {
  if (cache.tracks[station]) return cache.tracks[station];
  const out = [];
  let track = (await call('dump', station, 1, 1, ['mRailroadTrack'])).mRailroadTrack, from = null;
  while (track && out.length < 16) {
    const r = await call('rails', track);
    out.push(track);
    const c0 = r.connections.find((c) => c.name === 'TrackConnection0'), c1 = r.connections.find((c) => c.name === 'TrackConnection1');
    const next = (from === 'TrackConnection0' ? c1 : c0).connections.filter((x) => /RailroadTrackIntegrated/.test(x.track));
    if (next.length !== 1) break;
    from = next[0].name; track = next[0].track;
  }
  return (cache.tracks[station] = out);
}
async function stationOfPlatform(platform) {
  const at = (await call('pose', platform)).location;
  const track = (await call('dump', platform, 1, 1, ['mRailroadTrack'])).mRailroadTrack;
  const near = (await stations()).filter((s) => dist(s.location, at) < 15000).sort((a, b) => dist(a.location, at) - dist(b.location, at));
  for (const s of near) { const k = (await stationTracks(s.station)).indexOf(track); if (k > 0) return { station: s.station, name: s.name, k }; }
  return null;
}
async function platformOf(station, k, cls) {
  const track = (await stationTracks(station.station))[k];
  if (!track) return null;
  for (const it of (await call('scan', cls, station.location, 15000, 20)).items) {
    if ((await call('dump', it.path, 1, 1, ['mRailroadTrack'])).mRailroadTrack === track) return it.path;
  }
  return null;
}
// etiquettes de la gare : base (releve + journal), sinon en jeu
async function etiquettesGare(n, at) {
  const row = n.fromBase && db.prepare('select etiquettes from piece where path = ?').get(at.station);
  return row ? JSON.parse(row.etiquettes || '[]') : (await call('tags', at.station)).tags || [];
}
const detailQuai = (at, tag) => 'quai q' + at.k + ' de « ' + at.name + ' »' + (tag ? ' (etiquette « ' + tag + ' »)' : ' (sans etiquette)');
// plateforme de meme rang de la gare couplee (« A -> B » / « B <- A »)
async function partenaire(n, at) {
  const u = /^(.+) <- (.+)$/.exec(at.name), l = /^(.+) -> (.+)$/.exec(at.name);
  const nom = u ? u[2] + ' -> ' + u[1] : l ? l[2] + ' <- ' + l[1] : null;
  if (!nom) return null;
  const p = await memo('quai-couple:' + n.path, async () => {
    const partner = (await stations()).find((s) => s.name === nom);
    return partner ? { path: await platformOf(partner, at.k, n.cls) } : { absente: true };
  });
  return Object.assign({ gare: nom, quai: 'q' + at.k }, p);
}
async function platformLeaf(n, fluid, role) {
  const at = await memo('quai:' + n.path, () => stationOfPlatform(n.path));
  if (!at) return { debit: null, detail: 'gare introuvable' };
  const tag = (await etiquettesGare(n, at)).find((t) => new RegExp('^q' + at.k + ' ').test(t)) || null;
  const m = tag && /([\d ]+(?:[.,]\d+)?)\s*m3\/min/.exec(tag);
  const leaf = { debit: m ? num(m[1]) : null, detail: detailQuai(at, tag) };
  // feuille-reseau : reseau de la plateforme couplee
  const p = await partenaire(n, at);
  if (!p) return leaf;
  if (p.absente) { leaf.reseau = { gare: p.gare, absente: true }; return leaf; }
  const want = role === 'producteur' ? 'consommateur' : 'producteur';
  let nets = n.fromBase && p.path ? db.prepare("select distinct reseau from raccord where piece = ? and genre = 'tuyau' and reseau >= 0 and sens = ?").all(p.path, want).map((x) => x.reseau) : [];
  if (!nets.length && p.path) nets = [...new Set((await pipeConns(p.path)).filter((c) => c.network >= 0 && c.direction !== 'tuyau-' + role).map((c) => c.network))];
  leaf.reseau = { gare: p.gare, quai: p.quai, reseaux: nets };
  return leaf;
}

// pieces traversees : leurs raccords d'entree et de sortie sont types comme ceux d'une machine (pompes), mais elles ne
// produisent ni ne consomment
const TRAVERSEES = /PipelinePump|Valve|Junction|Pipeline(MK\d)?_C$|IndustrialTank|PipeStorageTank/i;

async function leafOf(n, fluid) {
  if (TRAVERSEES.test(n.cls)) return null;
  const roles = new Set(n.conns.map((c) => c.role).filter((r) => r !== 'tuyau'));
  if (!roles.size) return null;
  const out = [];
  for (const r of roles) {
    const role = r === 'tuyau-producteur' ? 'producteur' : 'consommateur';
    let d;
    if (/TrainDockingStationLiquid/.test(n.cls)) d = await platformLeaf(n, fluid, r.replace('tuyau-', ''));
    else if (/Generator/.test(n.cls)) d = await generatorLeaf(n, fluid);
    else if (/WaterPump|FrackingExtractor|OilPump/.test(n.cls)) d = await extractorLeaf(n);
    else d = await machineLeaf(n, fluid, role);
    out.push(Object.assign({ path: n.path, cls: n.cls, role }, d));
  }
  return out;
}

// --- convoyeurs : graphe ------------------------------------------------------------------------------------------------------
// pieces traversees, par leur classe native (documentation), a defaut par leur nom
const PASSANT = /^FGBuildable(ConveyorBelt|ConveyorLift|AttachmentSplitter|AttachmentMerger|SplitterSmart|MergerPriority|Storage)$/;
const passant = (cls) => (DOCS[cls] ? PASSANT.test(DOCS[cls][1]) : /ConveyorBelt|ConveyorLift|ConveyorAttachment|StorageContainer/.test(cls));
const SENS_JEU = { input: 'entree', output: 'sortie', any: 'any' };
const oppose = (s) => (s === 'sortie' ? 'entree' : s === 'entree' ? 'sortie' : 'any');
const roleDe = (sens) => (sens === 'sortie' ? 'producteur' : sens === 'entree' ? 'consommateur' : 'inconnu');

// raccords de convoyeur d'une piece, lus dans la base ; un lien connu d'un seul cote (raccord d'en face pas encore relu)
// est complete par l'index des connecteurs d'en face ; pieces retirees ignorees
let q = null;
function liensBase(a) {
  q = q || {
    liens: db.prepare("select nom, sens, vers from raccord where piece = ? and genre = 'convoyeur' and sens in ('entree', 'sortie', 'any')"),
    // sans jointure : avec celle des pieces, SQLite partait de l'index des retraits (2 s par piece, constate le 11/11/2026)
    enFace: db.prepare("select piece, nom, sens, vers from raccord where vers >= ? and vers < ? and genre = 'convoyeur'"),
    retire: db.prepare('select 1 from piece where path = ? and retire_t is not null'),
  };
  const out = q.liens.all(a).map((r) => ({ name: r.nom, sens: r.sens, to: r.vers }));
  for (const r of q.enFace.all(a + '.', a + '/')) {
    if (q.retire.get(r.piece)) continue;
    const nm = r.vers.slice(a.length + 1), c = out.find((x) => x.name === nm);
    if (!c) out.push({ name: nm, sens: oppose(r.sens), to: r.piece + '.' + r.nom });
    else if (!c.to) c.to = r.piece + '.' + r.nom;
  }
  for (const c of out) if (c.to && q.retire.get(actorOf(c.to))) c.to = null;
  return out;
}
async function liensJeu(a) {
  return (await call('connections', a)).filter((c) => SENS_JEU[c.direction]).map((c) => ({ name: c.name, sens: SENS_JEU[c.direction], to: c.to || null }));
}

// parcours depuis une piece traversee ; une feuille ne garde que ses raccords du reseau, vus du cote traverse
async function grapheConvoyeurs(seed, liens) {
  const nodes = new Map(), edges = [], seen = new Set(), queue = [seed];
  const node = (p) => { if (!nodes.has(p)) nodes.set(p, { path: p, cls: classOf(p), conns: [], feuille: !passant(classOf(p)) }); return nodes.get(p); };
  node(seed);
  while (queue.length) {
    const n = nodes.get(queue.shift());
    if (n.lu) continue;
    n.lu = true;
    if (nodes.size >= MAX_PIECES) throw new Error('reseau de convoyeurs : plus de ' + MAX_PIECES + ' pieces, parcours arrete');
    for (const c of await liens(n.path)) {
      n.conns.push(c);
      if (!c.to) continue;
      const k = [n.path + '.' + c.name, c.to].sort().join('|');
      if (!seen.has(k)) { seen.add(k); edges.push({ from: n.path + '.' + c.name, to: c.to }); }
      const m = node(actorOf(c.to));
      if (m.feuille) { const nm = short(c.to); if (!m.conns.some((x) => x.name === nm)) m.conns.push({ name: nm, sens: oppose(c.sens), to: n.path + '.' + c.name }); }
      else if (!m.lu) queue.push(m.path);
    }
  }
  return { nodes, edges };
}
// reseaux de convoyeurs d'une piece : le sien si elle est traversee ; sinon un par raccord (une machine en touche
// plusieurs), deux raccords dans le meme reseau ne le comptant qu'une fois
async function reseauxConvoyeurs(start, liens) {
  if (passant(classOf(start))) return [await grapheConvoyeurs(start, liens)];
  const nets = [];
  for (const c of await liens(start)) {
    if (!c.to || nets.some((g) => g.nodes.has(start) && g.nodes.get(start).conns.some((x) => x.name === c.name))) continue;
    const b = actorOf(c.to);
    const g = passant(classOf(b)) ? await grapheConvoyeurs(b, liens)
      : { nodes: new Map([[b, { path: b, cls: classOf(b), feuille: true, conns: [{ name: short(c.to), sens: oppose(c.sens), to: start + '.' + c.name }] }]]), edges: [{ from: start + '.' + c.name, to: c.to }] };
    if (!g.nodes.has(start)) g.nodes.set(start, { path: start, cls: classOf(start), feuille: true, conns: [] });
    const s = g.nodes.get(start);
    if (!s.conns.some((x) => x.name === c.name)) s.conns.push(c);
    nets.push(g);
  }
  return nets;
}
// reseau relu en jeu : raccords recopies dans la base
function recopierConvoyeurs(g) {
  base.tx(db, () => {
    const ir = db.prepare("insert into raccord(piece, nom, genre, sens, reseau, vers) values (?, ?, 'convoyeur', ?, null, ?) on conflict(piece, nom) do update set sens = excluded.sens, vers = excluded.vers");
    for (const n of g.nodes.values()) for (const c of n.conns) ir.run(n.path, c.name, c.sens, c.to);
  });
}

// --- convoyeurs : feuilles ----------------------------------------------------------------------------------------------------
// raccords d'une piece relies a un convoyeur, dans un sens
async function raccordes(n, sens) {
  if (n.fromBase) return db.prepare("select count(*) c from raccord where piece = ? and genre = 'convoyeur' and sens = ? and vers is not null").get(n.path, sens).c;
  return (await liensJeu(n.path)).filter((c) => c.sens === sens && c.to).length;
}
async function machineConvoyeur(n, role, m) {
  const r = await recipe(m.recipe);
  const solides = [];
  for (const x of role === 'producteur' ? r.products : r.ingredients) if ((await forme(x.item)) === 'solide') solides.push(x);
  const sens = role === 'producteur' ? 'sortie' : 'entree';
  const partiel = n.conns.filter((c) => c.sens === sens).length < (await raccordes(n, sens));
  if (!solides.length) return [{ item: null, debit: null, detail: nomRecette(m.recipe) + ' : aucun objet solide' }];
  return solides.map((x) => ({ item: x.item, debit: m.paused ? 0 : x.perMinute * (m.currentPotential || 1), detail: nomRecette(m.recipe) + ' a ' + pct(m), partiel }));
}
async function foreuseLeaf(n) {
  const x = await extracteur(n);
  const item = await memo('ressource:' + n.path, async () => {
    const d = await call('dump', n.path, 1, 1, ['mExtractableResource']);
    if (!d.mExtractableResource || d.mExtractableResource === 'None') return null;
    const r = await call('dump', d.mExtractableResource, 1, 1, ['mResourceClass']);
    return r.mResourceClass && r.mResourceClass !== 'None' ? short(r.mResourceClass) : null;
  });
  return [{ item, debit: x.parMin, detail: x.detail }];
}
// generateur a combustible solide : celui qui brule (lu en jeu) ; dechets en sortie (centrale nucleaire)
async function generateurConvoyeur(n, role) {
  const c = await classeGenerateur(n);
  const m = await etat(n);
  const cur = (await call('dump', n.path, 1, 1, ['mCurrentFuelClass'])).mCurrentFuelClass;
  if (!cur || cur === 'None') return [{ item: null, debit: null, detail: 'combustible inconnu (a l\'arret ?)' }];
  const e = await energy(cur);
  const mw = c.mw * (m.currentPotential || 1);
  if (!e) return [{ item: short(cur), debit: null, detail: 'energie du combustible illisible' }];
  const brule = m.paused ? 0 : mw / e * 60;
  if (role === 'consommateur') return [{ item: short(cur), debit: brule, detail: Math.round(mw) + ' MW' }];
  const w = await memo('dechet:' + short(cur), async () => {
    const d = await call('dump', cdo(cur), 1, 1, ['mSpentFuelClass', 'mAmountOfWaste']);
    return d.mSpentFuelClass && d.mSpentFuelClass !== 'None' ? { item: short(d.mSpentFuelClass), n: d.mAmountOfWaste } : { item: null };
  });
  if (!w.item) return [{ item: null, debit: null, detail: 'sortie sans dechet' }];
  return [{ item: w.item, debit: brule * w.n, detail: Math.round(mw) + ' MW, ' + w.n + ' par ' + lc(nomObjet(cur)) }];
}
async function quaiConvoyeur(n) {
  const at = await memo('quai:' + n.path, () => stationOfPlatform(n.path));
  if (!at) return [{ item: null, debit: null, detail: 'gare introuvable' }];
  const tag = (await etiquettesGare(n, at)).find((t) => new RegExp('^q' + at.k + ' ').test(t)) || null;
  const p = await partenaire(n, at);
  const reseau = p ? (p.absente ? { gare: p.gare, absente: true } : { gare: p.gare, quai: p.quai, piece: p.path }) : undefined;
  const produits = tag ? tag.replace(/^q\d+\s+/, '').split(/\s+\+\s+/).map((s) => /^(.*?)\s+(\d[\d ]*(?:[.,]\d+)?)\s*(?:m3)?\s*\/min$/i.exec(s.trim())).filter(Boolean) : [];
  const detail = detailQuai(at, tag);
  if (!produits.length) return [{ item: null, debit: null, detail, reseau }];
  return produits.map((x) => ({ item: null, mot: x[1], debit: num(x[2]), detail, reseau }));
}
async function feuilleConvoyeur(n, role) {
  if (role === 'inconnu') return [{ item: null, debit: null, detail: 'raccord sans sens' }];
  const nat = natif(n.cls);
  if (/TrainPlatformCargo/.test(nat) || /TrainDockingStation/.test(n.cls)) return quaiConvoyeur(n);
  if (/ResourceExtractor/.test(nat) || /^Build_Miner/.test(n.cls)) return foreuseLeaf(n);
  if (/Generator/.test(nat) || /Generator/.test(n.cls)) return generateurConvoyeur(n, role);
  if (/ResourceSink/.test(nat) || /ResourceSink/.test(n.cls)) return [{ item: null, debit: null, detail: 'absorbe tout ce qui arrive' }];
  const m = await etat(n);
  if (m && m.recipe) return machineConvoyeur(n, role, m);
  return [{ item: null, debit: null, detail: 'debit inconnu' }];
}

// produit d'une etiquette de gare (« fer », « lingots d'acier ») rapproche d'un objet : mots du produit (sans accents ni
// pluriel) tous dans le nom de l'objet, d'abord parmi les objets du reseau ; a egalite, le nom exact, puis la ressource
// brute (« fer » : Minerai de fer)
const mots = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "' ")
  .split(/[^a-z0-9']+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/[sx]$/, '') : w));
function objetDuMot(mot, objets) {
  const w = mots(mot);
  const va = (k) => { const nw = mots(DOCS[k][0]); return w.every((x) => nw.includes(x)); };
  const choisir = (ks) => {
    if (ks.length <= 1) return ks[0] || null;
    const exact = ks.filter((k) => mots(DOCS[k][0]).join(' ') === w.join(' '));
    if (exact.length === 1) return exact[0];
    const brut = ks.filter((k) => /ResourceDescriptor/.test(DOCS[k][1]));
    return brut.length === 1 ? brut[0] : null;
  };
  const ici = [...objets].filter((k) => DOCS[k] && va(k));
  if (ici.length) return choisir(ici);
  return choisir(Object.keys(DOCS).filter((k) => DOCS[k][2] === 'solide' && /Descriptor/.test(DOCS[k][1]) && va(k)));
}

async function feuillesConvoyeurs(g) {
  const entries = [];
  for (const n of g.nodes.values()) {
    if (!n.feuille) continue;
    for (const role of new Set(n.conns.map((c) => roleDe(c.sens)))) {
      let list;
      try { list = await feuilleConvoyeur(n, role); } catch (e) { list = [{ item: null, debit: null, detail: 'illisible (' + e.message.slice(0, 60) + ')' }]; }
      for (const x of list) entries.push(Object.assign({ path: n.path, cls: n.cls, role }, x));
    }
  }
  // produits des plateformes rapproches des objets du reseau
  const objets = new Set(entries.filter((e) => e.item).map((e) => e.item));
  for (const e of entries) if (e.mot && !e.item) e.item = objetDuMot(e.mot, objets) || 'mot:' + e.mot;
  // machine dont les entrees viennent aussi d'autres reseaux : les seuls objets que les producteurs du reseau y mettent
  const produits = new Set(entries.filter((e) => e.role === 'producteur' && e.item).map((e) => e.item));
  const out = [], partiels = new Map();
  for (const e of entries) {
    if (!(e.partiel && e.role === 'consommateur')) { out.push(e); continue; }
    if (!partiels.has(e.path)) partiels.set(e.path, []);
    partiels.get(e.path).push(e);
  }
  for (const list of partiels.values()) {
    const ici = list.filter((e) => produits.has(e.item));
    if (ici.length) out.push(...ici);
    else out.push(Object.assign({}, list[0], { item: null, debit: null, detail: list[0].detail + ', entrees sur plusieurs reseaux : ' + list.map((e) => nomObjet(e.item)).join(' ou ') + ' ?' }));
  }
  for (const e of out) { delete e.partiel; delete e.mot; }
  return out;
}

// --- electricite ---------------------------------------------------------------------------------------------------------------
// Un circuit est numerote par le jeu (mCircuitID, sauve ; change quand deux circuits fusionnent ou qu'un circuit se coupe).
// Noeuds : les pieces dont un connecteur electrique est dans le circuit ; aretes : cables et liaisons cachees (prise murale
// double...) ; les voies ferrees portent le courant par un « troisieme rail » (composant du RailroadSubsystem), compte
// avec les locomotives parmi les composants hors batiments. Poteaux, tours, prises, disjoncteurs traverses. Puissances
// theoriques (documentation du jeu, verifiees contre mMaximumTargetConsumption et mDynamicProductionCapacity le
// 11/11/2026) : consommation = puissance x cadence ^ exposant (1,32) x amplification ^ 2 ; puissance variable (accelerateur,
// convertisseur, encodeur) : moyenne de la recette (constante + facteur / 2) ; production = puissance x cadence ; 0 en pause.
// En jeu : capacite, production et consommation du circuit (lues, pas theoriques), disjoncteur.
const SUB = LV + 'CircuitSubsystem';
const TRAVERSE_ELEC = /^FGBuildable(PowerPole|CircuitSwitch|PriorityPowerSwitch|Wire)/;
const traverseElec = (cls) => (DOCS[cls] ? TRAVERSE_ELEC.test(DOCS[cls][1]) : /PowerPole|PowerTower|PowerSwitch|PowerLine/.test(cls));
const INFRA_ELEC = /^FGBuildable(PowerPole|CircuitSwitch|PriorityPowerSwitch|Wire|Generator|PowerStorage)/;
const STATS = ['mPowerProductionCapacity', 'mPowerProduced', 'mPowerConsumed', 'mMaximumPowerConsumption', 'mHasPower', 'mIsFuseTriggered',
  'mHasBatteries', 'mBatterySumPowerStore', 'mBatterySumPowerStoreCapacity'];

// circuit lu en jeu : connecteurs (mComponents est tenu a jour en jeu, contrairement a la liste des pieces d'un reseau de
// fluide) et chiffres du circuit
async function circuitJeu(id, avecComposants) {
  const c = await call('circuit', SUB, id);
  if (!c.path) return null;
  return call('dump', c.path, 1, 100000, avecComposants ? ['mComponents', ...STATS] : STATS);
}
// circuit relu en jeu : recopie dans la base (circuit des connecteurs, composants hors batiments)
function recopierCircuit(id, comps) {
  const autres = {};
  base.tx(db, () => {
    const connue = db.prepare('select 1 from piece where path = ? and retire_t is null');
    const up = db.prepare("insert into raccord(piece, nom, genre, sens, reseau, vers) values (?, ?, 'electricite', 'electricite', ?, null) on conflict(piece, nom) do update set reseau = excluded.reseau");
    const dedans = new Set();
    for (const comp of comps) {
      const owner = actorOf(comp);
      if (connue.get(owner)) { up.run(owner, short(comp), id); dedans.add(comp); } else { const k = base.classeAutre(owner); autres[k] = (autres[k] || 0) + 1; }
    }
    // connecteurs sortis du circuit (coupure) : circuit inconnu, relu en jeu a la prochaine demande
    const off = db.prepare('update raccord set reseau = null where piece = ? and nom = ?');
    for (const r of db.prepare("select piece, nom from raccord where reseau = ? and genre = 'electricite'").all(id)) if (!dedans.has(r.piece + '.' + r.nom)) off.run(r.piece, r.nom);
    db.prepare('insert into circuit(id, composants, autres, a_verifier) values (?, ?, ?, 0) on conflict(id) do update set composants = excluded.composants, autres = excluded.autres, a_verifier = 0')
      .run(id, comps.length, JSON.stringify(autres));
  });
}
// circuits d'une piece : base (circuit verifie), sinon en jeu ; un cable n'a pas de connecteur : circuit de ses bouts
async function circuitsDe(start, frais) {
  let rows = frais ? [] : db.prepare("select nom, reseau from raccord where piece = ? and genre = 'electricite'").all(start);
  if (!frais && !rows.length) {
    const c = db.prepare('select de from cable where piece = ?').get(start);
    if (c) rows = db.prepare("select nom, reseau from raccord where piece = ? and nom = ? and genre = 'electricite'").all(actorOf(c.de), short(c.de));
  }
  const ids = [...new Set(rows.map((r) => r.reseau).filter((x) => x !== null))];
  const perime = rows.some((r) => r.reseau === null) || ids.some((id) => { const r = db.prepare('select a_verifier from circuit where id = ?').get(id); return !r || r.a_verifier; });
  const inconnue = !frais && !rows.length && !db.prepare('select 1 from piece where path = ?').get(start);
  if (!frais && !perime && !inconnue) return { ids, perime: false }; // piece connue sans connecteur electrique : aucun
  const st = await call('power', start);
  return { ids: st.connector ? [st.circuitId] : [], perime: true };
}
function grapheElec(id) {
  const rows = db.prepare("select r.piece, r.nom, p.classe, p.cadence, p.pause, p.recette, p.boost from raccord r cross join piece p on p.path = r.piece "
    + "where r.reseau = ? and r.genre = 'electricite' and p.retire_t is null").all(id);
  const nodes = new Map(), comps = new Set();
  for (const r of rows) {
    comps.add(r.piece + '.' + r.nom);
    if (!nodes.has(r.piece)) nodes.set(r.piece, { path: r.piece, cls: r.classe, conns: [], m: { recipe: r.recette, currentPotential: r.cadence === null ? 1 : r.cadence, paused: r.pause === 1, boost: r.boost === null ? 1 : r.boost } });
    nodes.get(r.piece).conns.push({ name: r.nom });
  }
  const edges = db.prepare('select de, vers, piece from cable').all().filter((c) => comps.has(c.de) || comps.has(c.vers)).map((c) => ({ from: c.de, to: c.vers, cable: c.piece }));
  return { nodes, edges };
}
function feuilleElec(n) {
  if (traverseElec(n.cls)) return null;
  const d = DOCS[n.cls], nat = d ? d[1] : '', pw = (d && d[3]) || {}, m = n.m, pot = m.currentPotential || 1;
  if (/^FGBuildableGenerator/.test(nat) || (!d && /Generator/.test(n.cls))) {
    return pw.p ? { role: 'producteur', debit: m.paused ? 0 : pw.p * pot, detail: 'a ' + pct(m), pause: m.paused } : { role: 'producteur', debit: null, detail: 'production inconnue (absente de la documentation)' };
  }
  if (/PowerStorage/.test(nat)) return { role: 'stockage', debit: null, detail: (pw.s || '?') + ' MWh' };
  let mw = pw.c || 0, note = '';
  if (/VariablePower/.test(nat) && m.recipe) {
    const rp = (DOCS[short(m.recipe)] && DOCS[short(m.recipe)][3]) || {};
    mw = (rp.vc || 0) + (rp.vf || 0) / 2;
    note = ', ' + nomRecette(m.recipe) + ' (varie de ' + (rp.vc || 0) + ' a ' + ((rp.vc || 0) + (rp.vf || 0)) + ' MW a 100 % : moyenne)';
  }
  if (!mw) return null; // sans consommation (satellite de puits, centrale nucleaire elle-meme...)
  const boost = m.boost || 1;
  return { role: 'consommateur', debit: m.paused ? 0 : mw * Math.pow(pot, pw.e || 1.321929) * Math.pow(boost, pw.be || 2),
    detail: 'a ' + pct(m) + (boost > 1 ? ', amplifie x' + r1(boost) : '') + note, pause: m.paused };
}
const MW = (x) => Math.round(x).toLocaleString('fr-FR') + ' MW';
const locomotive = () => memo('locomotive-mw', async () => { try { return (await call('dump', 'Default__BP_Locomotive_C', 1, 5, ['mPowerConsumption'])).mPowerConsumption; } catch (e) { return null; } });

async function rapportElec(id, g, leaves, autres, jeu, complet) {
  const p = leaves.filter((l) => l.role === 'producteur').reduce((s, l) => s + (l.debit || 0), 0);
  const c = leaves.filter((l) => l.role === 'consommateur').reduce((s, l) => s + (l.debit || 0), 0);
  const locos = autres.BP_Locomotive_C || 0;
  let lm = null;
  if (locos) { const v = await locomotive(); lm = v && (v.Min !== undefined || v.min !== undefined) ? { min: v.Min !== undefined ? v.Min : v.min, max: v.Max !== undefined ? v.Max : v.max } : null; }
  const locoTxt = locos ? ' ; en plus ' + locos + ' connecteur' + (locos > 1 ? 's' : '') + ' de locomotive' + (lm ? ' (' + lm.min + ' a ' + lm.max + ' MW chacune selon la marche)' : '') : '';
  const enJeu = jeu ? 'en jeu : capacite ' + MW(jeu.mPowerProductionCapacity) + ', produits ' + MW(jeu.mPowerProduced) + ', consommes ' + MW(jeu.mPowerConsumed)
    + ', maximum ' + MW(jeu.mMaximumPowerConsumption) + (jeu.mIsFuseTriggered ? ', DISJONCTEUR SAUTE' : '')
    + (jeu.mHasBatteries ? ', batteries ' + MW(jeu.mBatterySumPowerStore) + 'h / ' + MW(jeu.mBatterySumPowerStoreCapacity) + 'h' : '') : 'en jeu : agent injoignable';
  const bilan = 'theorique ' + MW(p) + ' produits, ' + MW(c) + ' consommes, ' + (p - c >= 0 ? '+' : '') + MW(p - c);
  if (!complet) { console.log('Electricite : circuit ' + id + ', ' + g.nodes.size + ' pieces ; ' + bilan + locoTxt + ' ; ' + enJeu + ' (detail : --electricite)'); return; }
  const counts = {};
  for (const n of g.nodes.values()) counts[label(n.cls)] = (counts[label(n.cls)] || 0) + 1;
  const sortes = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const cables = g.edges.filter((e) => e.cable).length;
  const AUTRES = { RailroadSubsystem: 'troisieme rail des voies', BP_DropPod: 'capsule', BP_DropPod_C: 'capsule', Equip_HoverPack_C: 'hoverpack du joueur' };
  const nAutres = {};
  for (const [k, v] of Object.entries(autres)) { if (k === 'BP_Locomotive_C') continue; const nm = AUTRES[k.replace(/_?\d+$/, '')] || k; nAutres[nm] = (nAutres[nm] || 0) + v; }
  const autresTxt = Object.entries(nAutres).map(([k, v]) => v + ' ' + k).join(', ');
  console.log('Circuit ' + id + ' : ' + g.nodes.size + ' pieces (' + sortes.slice(0, 15).map(([k, v]) => v + ' ' + k).join(', ')
    + (sortes.length > 15 ? ', et ' + (sortes.length - 15) + ' autres sortes' : '') + '), ' + g.edges.length + ' liaisons (' + cables + ' cables)'
    + (autresTxt ? ' ; hors batiments : ' + autresTxt : ''));
  montrerNoms(g);
  for (const role of ['producteur', 'consommateur', 'stockage']) {
    const ls = leaves.filter((l) => l.role === role);
    if (!ls.length && role === 'stockage') continue;
    const total = ls.reduce((s, l) => s + (l.debit || 0), 0);
    console.log((role === 'producteur' ? 'Production' : role === 'consommateur' ? 'Consommation' : 'Stockage') + ' : ' + ls.length + ' piece' + (ls.length > 1 ? 's' : '')
      + (role === 'stockage' ? '' : ', ' + MW(total)) + (role === 'consommateur' ? locoTxt : ''));
    // en pause : une ligne
    const pause = ls.filter((l) => l.pause);
    lignes(ls.filter((l) => !l.pause), role, 'MW', '  ', true);
    if (pause.length) {
      const n = {};
      for (const l of pause) n[label(l.cls)] = (n[label(l.cls)] || 0) + 1;
      console.log('         0  en pause : ' + Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => v + ' ' + k).join(', '));
      if (DETAIL) for (const l of pause) console.log('            ' + short(l.path));
    }
  }
  console.log('Bilan ' + bilan);
  console.log(enJeu.charAt(0).toUpperCase() + enJeu.slice(1));
}

async function electricite(start, frais, complet) {
  if (!db) {
    const st = await call('power', start);
    if (!st.connector) return [];
    const jeu = await circuitJeu(st.circuitId, false);
    console.log('Electricite : circuit ' + st.circuitId + ' (base absente : chiffres du jeu seulement) ; capacite ' + MW(jeu.mPowerProductionCapacity) + ', consommes ' + MW(jeu.mPowerConsumed));
    return [{ genre: 'electricite', circuit: st.circuitId, jeu }];
  }
  const { ids, perime } = await circuitsDe(start, frais);
  const out = [];
  for (const id of ids) {
    let jeu = null;
    const row = db.prepare('select a_verifier from circuit where id = ?').get(id);
    try {
      if (frais || perime || !row || row.a_verifier) { jeu = await circuitJeu(id, true); if (jeu && Array.isArray(jeu.mComponents)) recopierCircuit(id, jeu.mComponents); }
      else jeu = await circuitJeu(id, false);
    } catch (e) { jeu = null; }
    const crow = db.prepare('select autres, a_verifier from circuit where id = ?').get(id);
    const g = grapheElec(id);
    const leaves = [];
    for (const n of g.nodes.values()) { const l = feuilleElec(n); if (l) leaves.push(Object.assign({ path: n.path, cls: n.cls }, l)); }
    if (complet) console.log('(' + (jeu && jeu.mComponents ? 'circuit relu en jeu, base mise a jour' : 'base, releve ' + base.meta(db, 'releve_source') + ' + journal') + ')\n');
    await rapportElec(id, g, leaves, crow && crow.autres ? JSON.parse(crow.autres) : {}, jeu, complet);
    if (complet) console.log('');
    out.push({ genre: 'electricite', circuit: id, noeuds: [...g.nodes.values()].map(({ path, cls, conns }) => ({ path, cls, conns })), aretes: g.edges, feuilles: leaves,
      jeu: jeu ? Object.fromEntries(STATS.map((k) => [k, jeu[k]])) : null });
  }
  return out;
}

// --- voies --------------------------------------------------------------------------------------------------------------------
// Un reseau de voies est numerote par le jeu (mTrackGraphID, sauve ; change aux fusions et coupures) : ici c'est
// l'ensemble des rails relies de connecteur en connecteur dans la base (liaisons de voie), le numero du jeu sert
// d'etiquette. Noeuds : rails (rails de gare compris), butoirs ; aretes : liaisons de voie (plusieurs depuis un connecteur
// a un aiguillage). Rattaches : gares, plateformes, signaux, leviers. Feuilles : les gares, regroupees en tournees par les
// horaires des trains (trains lus en jeu, a defaut ceux de la sauvegarde) ; produits d'une tournee = etiquettes qN de sa
// gare de chargement. Courant : circuit du troisieme rail du reseau.
const INFRA_VOIE = /^Build_(Railroad(Track|EndStop|BlockSignal|PathSignal|SwitchControl)|TrainStation)_/;
const VOIE_PIECE = /^Build_(Railroad|Train(Station|DockingStation|PlatformEmpty))/;
let qv = null;
const qVoie = () => (qv = qv || {
  conns: db.prepare("select nom, reseau from raccord where piece = ? and genre = 'voie'"),
  de: db.prepare('select vers as autre from voie where de = ?'),
  vers: db.prepare('select de as autre from voie where vers = ?'),
  retire: db.prepare('select 1 from piece where path = ? and retire_t is not null'),
});
function railsDe(start) {
  if (/^Build_RailroadTrack/.test(classOf(start))) return [start];
  const a = db.prepare('select rail from attache where piece = ?').all(start).map((r) => r.rail);
  if (a.length) return a;
  return db.prepare("select vers from raccord where piece = ? and genre = 'voie' and vers is not null").all(start).map((r) => actorOf(r.vers)); // butoir
}
function grapheVoies(seed) {
  const Q = qVoie(), nodes = new Map(), edges = [], seen = new Set(), queue = [seed];
  while (queue.length) {
    const a = queue.shift();
    if (nodes.has(a) || Q.retire.get(a)) continue;
    const n = { path: a, cls: classOf(a), conns: [] };
    nodes.set(a, n);
    for (const c of Q.conns.all(a)) {
      const comp = a + '.' + c.nom;
      const autres = [...Q.de.all(comp), ...Q.vers.all(comp)].map((r) => r.autre).filter((x) => !Q.retire.get(actorOf(x)));
      n.conns.push({ name: c.nom, graphe: c.reseau, liens: autres.length });
      for (const o of autres) {
        const k = [comp, o].sort().join('|');
        if (!seen.has(k)) { seen.add(k); edges.push({ from: comp, to: o }); }
        if (!nodes.has(actorOf(o))) queue.push(actorOf(o));
      }
    }
  }
  return { nodes, edges };
}
// plateformes d'une gare dans l'ordre : de rail de gare en rail de gare, depuis celui de la gare
function plateformes(railGare, quaiDe) {
  const Q = qVoie(), out = [], vus = new Set([railGare]);
  let front = [railGare];
  while (front.length && out.length < 16) {
    const suivants = [];
    for (const r of front) for (const c of Q.conns.all(r)) for (const x of [...Q.de.all(r + '.' + c.nom), ...Q.vers.all(r + '.' + c.nom)]) {
      const t = actorOf(x.autre);
      if (!vus.has(t) && quaiDe.has(t)) { vus.add(t); suivants.push(t); }
    }
    if (suivants.length !== 1) break;
    out.push(quaiDe.get(suivants[0]));
    front = suivants;
  }
  return out;
}
const QUAI = { Build_TrainDockingStation_C: 'fret', Build_TrainDockingStationLiquid_C: 'fluide', Build_TrainPlatformEmpty_C: 'vide' };
const produitsGare = (tags) => tags.filter((t) => /^q\d+ /.test(t));

async function voies(start, complet) {
  if (!db) return [];
  const seeds = railsDe(start);
  if (!seeds.length) return [];
  const g = grapheVoies(seeds[0]);
  if (!g.nodes.size) return [];
  // numero du jeu : le plus frequent parmi les rails
  const freq = {};
  for (const n of g.nodes.values()) for (const c of n.conns) if (c.graphe !== null && c.graphe !== undefined) freq[c.graphe] = (freq[c.graphe] || 0) + 1;
  const ids = Object.entries(freq).sort((a, b) => b[1] - a[1]).map(([k]) => Number(k));
  const id = ids.length ? ids[0] : '?';
  // rails, longueurs, aiguillages, bouts libres, butoirs
  const lon = db.prepare('select longueur from piece where path = ?');
  let rails = 0, railsGare = 0, km = 0, kmGare = 0, aiguillages = 0, libres = 0, butoirs = 0;
  for (const n of g.nodes.values()) {
    const L = (lon.get(n.path) || {}).longueur || 0;
    if (/Integrated/.test(n.cls)) { railsGare++; kmGare += L; } else if (/RailroadTrack/.test(n.cls)) { rails++; km += L; } else if (/EndStop/.test(n.cls)) butoirs++;
    for (const c of n.conns) { if (c.liens >= 2) aiguillages++; if (c.liens === 0 && /RailroadTrack/.test(n.cls)) libres++; }
  }
  const att = db.prepare('select a.piece, a.rail, a.genre, p.classe, p.etiquettes, p.chargement, p.retire_t from attache a cross join piece p on p.path = a.piece').all()
    .filter((a) => g.nodes.has(a.rail) && a.retire_t === null);
  const signaux = att.filter((a) => a.genre === 'signal'), leviers = att.filter((a) => a.genre === 'levier').length;
  const bloc = signaux.filter((a) => /Block/.test(a.classe)).length;
  const quaiDe = new Map(att.filter((a) => a.genre === 'quai').map((a) => [a.rail, a]));
  const gares = att.filter((a) => a.genre === 'gare').map((a) => {
    const row = db.prepare('select nom, identifiant from gare where path = ?').get(a.piece) || {};
    return { path: a.piece, nom: row.nom || short(a.piece), identifiant: row.identifiant, etiquettes: JSON.parse(a.etiquettes || '[]'), quais: plateformes(a.rail, quaiDe) };
  });
  // courant : circuit du troisieme rail, et ses generateurs
  const rc = typeof id === 'number' ? db.prepare('select circuit from rail_circuit where graphe = ?').get(id) : null;
  let courant = 'courant : troisieme rail inconnu';
  if (rc) {
    const gen = db.prepare("select count(*) n from raccord r cross join piece p on p.path = r.piece where r.genre = 'electricite' and r.reseau = ? and p.classe like 'Build_Generator%' and p.retire_t is null").get(rc.circuit).n;
    courant = 'courant : circuit ' + rc.circuit + (gen ? '' : ', SANS GENERATEUR');
  }
  // trains : en jeu (etat, horaire) ; a defaut ceux de la sauvegarde
  const nomsGares = new Set(gares.map((x) => x.nom)), cheminsGares = new Set(gares.map((x) => x.path));
  let trains = null, source = 'en jeu';
  try {
    trains = (await call('trains', {})).map((t) => ({ path: t.path, nom: t.name, autonome: t.selfDriving, etat: t.status, erreur: t.error, deraille: t.derailed,
      a: t.dockedAt, vitesse: t.speed, arrets: ((t.timetable && t.timetable.stops) || []).map((s) => (s.station ? { nom: s.station.name, path: s.station.station } : null)).filter(Boolean),
      locos: t.vehicles.filter((v) => /Locomotive/.test(v.class)).length, wagons: t.vehicles.filter((v) => !/Locomotive/.test(v.class)).length, rail: null }));
  } catch (e) {
    source = 'sauvegarde';
    const parId = new Map(db.prepare('select path, nom, identifiant from gare').all().map((r) => [r.identifiant, r]));
    trains = db.prepare('select * from train').all().map((t) => ({ path: t.path, nom: t.nom, autonome: t.autonome === 1, arrets: JSON.parse(t.arrets || '[]').map((i) => parId.get(i)).filter(Boolean).map((r) => ({ nom: r.nom, path: r.path })),
      locos: t.locomotives, wagons: t.wagons, rail: t.rail }));
  }
  const railTrain = new Map(db.prepare('select path, rail from train').all().map((r) => [r.path, r.rail]));
  const ici = trains.filter((t) => t.arrets.some((s) => cheminsGares.has(s.path) || nomsGares.has(s.nom)) || (!t.arrets.length && g.nodes.has(t.rail || railTrain.get(t.path))));
  // tournees : memes gares desservies
  const tournees = new Map();
  for (const t of ici) {
    const k = t.arrets.length ? [...new Set(t.arrets.map((s) => '« ' + s.nom + ' »'))].join(' puis ') : '(sans horaire)';
    if (!tournees.has(k)) tournees.set(k, []);
    tournees.get(k).push(t);
  }
  const autonomes = ici.filter((t) => t.autonome).length;
  const resume = 'reseau de voies ' + id + ' : ' + rails + ' rails (' + r1(km / 1000) + ' km), ' + gares.length + ' gares, ' + ici.length + ' trains (' + autonomes + ' en automatique) ; ' + courant;
  if (!complet) { console.log('Voies : ' + resume + ' (detail : --voies)'); return [{ genre: 'voies', reseau: id, rails, gares: gares.length, trains: ici.length }]; }
  console.log('(base, releve ' + base.meta(db, 'releve_source') + ' + journal ; trains ' + source + ')\n');
  console.log('Reseau de voies ' + id + (ids.length > 1 ? ' (numeros du jeu : ' + ids.join(', ') + ')' : '') + ' : ' + rails + ' rails, ' + r1(km / 1000) + ' km, et ' + railsGare + ' rails de gare ; '
    + aiguillages + ' aiguillages (' + leviers + ' leviers), ' + signaux.length + ' signaux (' + bloc + ' de bloc, ' + (signaux.length - bloc) + ' de chemin)'
    + (butoirs ? ', ' + butoirs + ' butoir' + (butoirs > 1 ? 's' : '') : '') + ', ' + libres + ' bout' + (libres > 1 ? 's' : '') + ' libre' + (libres > 1 ? 's' : '') + ' ; ' + courant);
  montrerNoms(g);
  console.log('Gares : ' + gares.length);
  for (const x of gares.sort((a, b) => a.nom.localeCompare(b.nom))) {
    // plateformes : sortes (fret, fluide, vide) et mode, en une ligne quand toutes ont le meme
    const sortes = {};
    for (const p of x.quais) sortes[QUAI[p.classe] || '?'] = (sortes[QUAI[p.classe] || '?'] || 0) + 1;
    const modes = new Set(x.quais.filter((p) => p.classe !== 'Build_TrainPlatformEmpty_C').map((p) => (p.chargement === 1 ? 'chargement' : p.chargement === 0 ? 'dechargement' : 'mode inconnu')));
    const q = Object.entries(sortes).map(([k, v]) => v + ' ' + k).join(', ') + (modes.size === 1 ? ', ' + [...modes][0] : modes.size ? ', ' + x.quais.map((p) => (p.chargement === 1 ? 'C' : p.chargement === 0 ? 'D' : '-')).join('') : '');
    const pr = produitsGare(x.etiquettes);
    console.log('  « ' + x.nom + ' » : ' + x.quais.length + ' plateforme' + (x.quais.length > 1 ? 's' : '') + (x.quais.length ? ' (' + q + ')' : '') + (x.etiquettes.includes('regulation') ? ', regulee' : '')
      + (pr.length ? ' ; ' + pr.join(', ') : ''));
    if (DETAIL) console.log('        ' + short(x.path));
  }
  console.log('Tournees : ' + tournees.size + ', ' + ici.length + ' trains (' + autonomes + ' en automatique)');
  const parNom = new Map(gares.map((x) => [x.nom, x]));
  for (const [k, ts] of [...tournees].sort((a, b) => b[1].length - a[1].length)) {
    // produits : etiquettes de la gare de chargement (plateformes en chargement), a defaut de la premiere gare etiquetee
    const ga = ts[0].arrets.map((s) => parNom.get(s.nom)).filter((x) => x && produitsGare(x.etiquettes).length);
    const chargement = ga.find((x) => x.quais.some((p) => p.chargement === 1)) || ga[0];
    const etats = {};
    for (const t of ts) { const e = t.deraille ? 'DERAILLE' : t.erreur && t.erreur !== 'SDLE_NoError' ? t.erreur.replace(/^SDLE_/, '') : !t.autonome ? 'manuel' : null; if (e) etats[e] = (etats[e] || 0) + 1; }
    console.log('  ' + k + ' : ' + ts.length + ' train' + (ts.length > 1 ? 's' : '') + ' (' + ts.map((t) => t.locos + '+' + t.wagons).filter((v, i, l) => l.indexOf(v) === i).join(', ') + ')'
      + (Object.keys(etats).length ? ', ' + Object.entries(etats).map(([e, n]) => n + ' ' + e).join(', ') : '')
      + (chargement ? ' ; ' + produitsGare(chargement.etiquettes).map((t) => t.replace(/^q\d+ /, '')).join(', ') : ''));
    if (DETAIL) for (const t of ts) console.log('        ' + short(t.path) + ' « ' + t.nom + ' »' + (t.etat ? ' ' + t.etat : '') + (t.a ? ' a quai ' + t.a : ''));
  }
  console.log('');
  return [{ genre: 'voies', reseau: id, numeros: ids, noeuds: [...g.nodes.values()], aretes: g.edges, gares, tournees: [...tournees].map(([k, ts]) => ({ gares: k, trains: ts.map((t) => t.path) })) }];
}

// --- noms d'un reseau ---------------------------------------------------------------------------------------------------------
// registre (registre.js) : reseaux nommes dont une ancre est dans le reseau, ensembles dont l'etiquette est sur une de
// ses pieces ; etiquettes circuit: de ses pieces (posees par les scripts de construction), par nombre de pieces
const etiquetteVa = (regle, t) => (regle.endsWith('*') ? t.startsWith(regle.slice(0, -1)) : t === regle);
function nomsDe(nodes) {
  if (!db) return null;
  const has = (p) => (nodes.has ? nodes.has(p) : false);
  const reg = [...new Set(db.prepare('select nom, piece from ancre').all().filter((a) => has(a.piece)).map((a) => a.nom))];
  const ensembles = db.prepare("select nom, regle from registre where genre = 'ensemble' and regle is not null").all();
  const q = db.prepare('select etiquettes from piece where path = ?');
  const tags = {}, ens = new Set();
  for (const p of nodes.keys()) {
    const r = q.get(p);
    if (!r || !r.etiquettes || r.etiquettes === '[]') continue;
    for (const t of JSON.parse(r.etiquettes)) {
      if (/^circuit:/.test(t)) tags[t.slice(8)] = (tags[t.slice(8)] || 0) + 1;
      for (const e of ensembles) if (etiquetteVa(e.regle, t)) ens.add(e.nom);
    }
  }
  const parts = [];
  const tous = [...reg, ...[...ens].filter((n) => !reg.includes(n))];
  if (tous.length) parts.push('« ' + tous.join(' », « ') + ' » (registre)');
  const tl = Object.entries(tags).sort((a, b) => b[1] - a[1]);
  if (tl.length) parts.push('circuits : ' + tl.slice(0, 6).map(([k, v]) => k + ' (' + v + ')').join(', ') + (tl.length > 6 ? ', et ' + (tl.length - 6) + ' autres' : ''));
  return parts.length ? 'Noms : ' + parts.join(' ; ') : null;
}
const montrerNoms = (g) => { const nm = nomsDe(g.nodes); if (nm) console.log(nm); };

// --- rapports -------------------------------------------------------------------------------------------------------------
function compte(g) {
  const counts = {};
  for (const n of g.nodes.values()) counts[label(n.cls)] = (counts[label(n.cls)] || 0) + 1;
  const loops = g.edges.length - g.nodes.size + 1; // nombre cyclomatique d'un graphe connexe
  return g.nodes.size + ' pieces (' + Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => v + ' ' + k).join(', ') + '), '
    + g.edges.length + ' raccords, ' + loops + ' boucle' + (loops > 1 ? 's' : '');
}
// feuilles regroupees (meme batiment, meme detail, meme debit) ; trier : groupes par debit total decroissant
function lignes(ls, role, unite, indent, trier) {
  const groups = new Map();
  for (const l of ls) {
    const k = label(l.cls) + '|' + (l.reseau ? l.path : l.detail) + '|' + l.debit;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(l);
  }
  const liste = [...groups.values()];
  if (trier) liste.sort((a, b) => (b[0].debit || 0) * b.length - (a[0].debit || 0) * a.length);
  for (const gr of liste) {
    const l = gr[0], d = l.debit === null ? '?' : r1(l.debit * gr.length);
    console.log(indent + String(d).padStart(8) + '  ' + (gr.length > 1 ? gr.length + ' x ' : '') + label(l.cls) + ', ' + l.detail
      + (gr.length > 1 && l.debit !== null ? ' (' + r1(l.debit) + ' chacun)' : ''));
    const fl = role === 'producteur' ? '<- ' : '-> ';
    if (l.reseau && l.reseau.absente) console.log(indent + '          ' + fl + '? (gare couplee « ' + l.reseau.gare + ' » introuvable)');
    else if (l.reseau && l.reseau.reseaux) console.log(indent + '          ' + fl + 'reseau ' + (l.reseau.reseaux.join(', ') || '?') + ' au quai ' + l.reseau.quai + ' de « ' + l.reseau.gare + ' »');
    else if (l.reseau) console.log(indent + '          ' + fl + 'convoyeurs du quai ' + l.reseau.quai + ' de « ' + l.reseau.gare + ' » (' + (l.reseau.piece ? short(l.reseau.piece) : 'plateforme introuvable') + ')');
    if (DETAIL) for (const x of gr) console.log(indent + '          ' + short(x.path));
  }
}

function report(net, fluid, g, leaves) {
  console.log('Reseau ' + net + ' : ' + fluidName(fluid) + ', ' + compte(g));
  montrerNoms(g);
  for (const role of ['producteur', 'consommateur']) {
    const ls = leaves.filter((l) => l.role === role);
    const total = ls.reduce((s, l) => s + (l.debit || 0), 0), inconnus = ls.filter((l) => l.debit === null).length;
    console.log((role === 'producteur' ? 'Producteurs' : 'Consommateurs') + ' : ' + ls.length + ', ' + r1(total) + ' m3/min' + (inconnus ? ' (+ ' + inconnus + ' debit inconnu)' : ''));
    lignes(ls, role, 'm3/min', '  ');
  }
  const p = leaves.filter((l) => l.role === 'producteur').reduce((s, l) => s + (l.debit || 0), 0);
  const c = leaves.filter((l) => l.role === 'consommateur').reduce((s, l) => s + (l.debit || 0), 0);
  console.log('Bilan theorique : ' + r1(p) + ' produits, ' + r1(c) + ' consommes, ' + (p - c >= 0 ? '+' : '') + r1(p - c) + ' m3/min');
}

// convoyeurs : bilan par objet
function rapportConvoyeurs(titre, g, leaves) {
  console.log('Reseau de convoyeurs' + titre + ' : ' + compte(g));
  montrerNoms(g);
  const parObjet = new Map(), sans = [];
  for (const l of leaves) {
    if (!l.item) { sans.push(l); continue; }
    if (!parObjet.has(l.item)) parObjet.set(l.item, []);
    parObjet.get(l.item).push(l);
  }
  const somme = (ls, role) => ls.filter((l) => l.role === role).reduce((s, l) => s + (l.debit || 0), 0);
  const items = [...parObjet].sort((a, b) => somme(b[1], 'producteur') - somme(a[1], 'producteur') || somme(b[1], 'consommateur') - somme(a[1], 'consommateur'));
  if (!items.length) console.log('Aucun objet de debit connu');
  for (const [item, ls] of items) {
    const p = somme(ls, 'producteur'), c = somme(ls, 'consommateur'), inconnus = ls.filter((l) => l.debit === null).length;
    console.log(nomObjet(item) + ' : ' + r1(p) + ' produits, ' + r1(c) + ' consommes, ' + (p - c >= 0 ? '+' : '') + r1(p - c) + ' /min'
      + (inconnus ? ' (+ ' + inconnus + ' debit inconnu)' : ''));
    for (const role of ['producteur', 'consommateur']) {
      const lr = ls.filter((l) => l.role === role);
      if (!lr.length) continue;
      console.log('  ' + (role === 'producteur' ? 'producteurs' : 'consommateurs') + ' :');
      lignes(lr, role, '/min', '  ');
    }
  }
  if (sans.length) {
    console.log('Sans debit theorique :');
    for (const role of ['producteur', 'consommateur', 'inconnu']) { const lr = sans.filter((l) => l.role === role); if (lr.length) { console.log('  ' + role + 's :'); lignes(lr, role, '/min', '  '); } }
  }
}

// --- reseaux de la piece ----------------------------------------------------------------------------------------------------
async function fluides(start, frais) {
  // reseaux de la piece : base d'abord (piece connue), sinon en jeu
  let conns = !frais ? db.prepare("select nom as name, reseau as network from raccord where piece = ? and genre = 'tuyau' and reseau >= 0").all(start) : [];
  // numero de reseau perime (fusion, retrait : « a verifier ») : raccords relus en jeu, numeros actuels (le 11/11/2026, une
  // fusion avait change le numero du reservoir de h3 ; suivre l'ancien ne donnait que lui)
  const stale = conns.some((c) => { const r = db.prepare('select a_verifier from reseau where id = ?').get(c.network); return !r || r.a_verifier; });
  // piece sans raccord de tuyau dans la base : relue en jeu si elle n'y est pas du tout
  const inconnue = !frais && !conns.length && !db.prepare('select 1 from raccord where piece = ?').get(start);
  if (frais || stale || inconnue) conns = (await pipeConns(start)).filter((c) => c.network >= 0);
  if (!conns.length) return [];
  const nets = [...new Set(conns.map((c) => c.network))];
  console.log(nets.length + ' reseau' + (nets.length > 1 ? 'x' : '') + ' de fluide');
  const out = [];
  for (const net of nets) {
    const known = !frais && db.prepare('select fluide, a_verifier from reseau where id = ?').get(net);
    const fromBase = known && !known.a_verifier;
    const c0 = conns.find((c) => c.network === net);
    const fluid = fromBase ? known.fluide : (await call('dump', start + '.' + c0.name, 1, 1, ['mFluidDescriptor'])).mFluidDescriptor;
    let g;
    if (fromBase) { g = grapheBase(net); for (const n of g.nodes.values()) n.fromBase = true; }
    else { g = await graphe(start, net); if (db) recopier(net, fluid, g); }
    console.log('(' + (fromBase ? 'base, releve ' + base.meta(db, 'releve_source') + ' + journal' : known && known.a_verifier ? 'relu en jeu : reseau a verifier' : 'relu en jeu') + ')');
    const leaves = [];
    for (const n of g.nodes.values()) { const l = await leafOf(n, fluid); if (l) leaves.push(...l); }
    console.log('');
    report(net, fluid, g, leaves);
    console.log('');
    out.push({ genre: 'fluide', reseau: net, fluide: fluid, noeuds: [...g.nodes.values()], aretes: g.edges, feuilles: leaves });
  }
  return out;
}

async function convoyeurs(start, frais) {
  // base, sauf --frais ou piece absente de la base (posee depuis le releve sans que le suivi l'ait vue)
  const enJeu = frais || !db.prepare('select 1 from raccord where piece = ?').get(start);
  const nets = await reseauxConvoyeurs(start, enJeu ? liensJeu : liensBase);
  if (!nets.length) return [];
  console.log(nets.length + ' reseau' + (nets.length > 1 ? 'x' : '') + ' de convoyeurs (' + (enJeu ? 'relu' + (nets.length > 1 ? 's' : '') + ' en jeu' : 'base, releve ' + base.meta(db, 'releve_source') + ' + journal') + ')');
  const out = [];
  let i = 0;
  for (const g of nets) {
    i++;
    if (enJeu && db) recopierConvoyeurs(g);
    for (const n of g.nodes.values()) n.fromBase = !enJeu;
    const leaves = await feuillesConvoyeurs(g);
    const s = g.nodes.get(start);
    const par = s && s.feuille ? ', par ' + s.conns.map((c) => c.name).join(' et ') : '';
    console.log('');
    rapportConvoyeurs((nets.length > 1 ? ' ' + i + '/' + nets.length : '') + par, g, leaves);
    console.log('');
    out.push({ genre: 'convoyeurs', noeuds: [...g.nodes.values()].map(({ path, cls, conns, feuille }) => ({ path, cls, feuille, conns })), aretes: g.edges, feuilles: leaves });
  }
  return out;
}

// utilise comme module par registre.js : parcours et noms des pieces, sans rapport
module.exports = {
  init: async () => { DOCS = await chargerDocs(); return DOCS; }, docs: () => DOCS, pieceVisee, label, natif, nomObjet, classOf, actorOf, full,
  passant, TRAVERSEES, traverseElec, liensBase, grapheElec, feuilleElec, grapheVoies, railsDe, nomsDe,
};

if (require.main === module) (async () => {
  DOCS = await chargerDocs();
  const startArg = argv.find((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1] === '--json'));
  const start = full(startArg || (await pieceVisee()));
  const t0 = Date.now();
  const FRAIS = argv.includes('--frais') || !db;
  const gone = db && db.prepare('select retire_t from piece where path = ? and retire_t is not null').get(start);
  if (gone) throw new Error(short(start) + ' : piece retiree le ' + new Date(gone.retire_t).toLocaleString('fr-FR') + ' (node base.js a-traiter)');
  const perimee = db && base.meta(db, 'base_perimee');
  if (perimee) console.log('ATTENTION : base perimee (' + perimee + ') : resultats de l\'ancien releve');
  console.log(short(start) + ' (' + label(classOf(start)) + ')');
  const out = [...(await fluides(start, FRAIS)), ...(await convoyeurs(start, FRAIS))];
  // circuit en detail pour une piece du reseau electrique (poteau, cable, generateur...), ou sur demande ; sinon une ligne
  const infra = INFRA_ELEC.test(natif(classOf(start))) || /PowerPole|PowerTower|PowerLine|PowerSwitch|Generator/.test(classOf(start));
  // voies en detail pour un rail, une gare, un signal, un levier, un butoir, ou sur demande ; une ligne pour une plateforme
  if (VOIE_PIECE.test(classOf(start))) out.push(...(await voies(start, argv.includes('--voies') || INFRA_VOIE.test(classOf(start)))));
  out.push(...(await electricite(start, FRAIS, argv.includes('--electricite') || infra || out.length === 0)));
  if (!out.length) throw new Error(short(start) + ' : aucun raccord de tuyau, de convoyeur, de voie ni electrique relie');
  if (opt('json')) { fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1) + '\n'); console.log('graphe ecrit :', opt('json')); }
  console.log('en', ((Date.now() - t0) / 1000).toFixed(1), 's');
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
