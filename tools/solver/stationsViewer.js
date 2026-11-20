'use strict';
/**
 * stationsViewer.js
 *
 * Page HTML locale pour explorer les réseaux de gares calculés par optimizeStationsMulti.js (sorties out=<nom> :
 * data/stations_multi_<nom>.json) : carte, voies, gares, gisements et convoyeurs, avec un sélecteur de résultat.
 * L'affectation des gisements aux gares est recalculée comme dans l'optimiseur (gare la plus proche ayant de la
 * capacité), à partir des gares et capacités du JSON.
 * Calque « modules » : emprise des modules de l'usine en service (bancs de centrales de la base usine.sqlite, nommés par
 * leurs étiquettes module:<nom>). Calque « reste de l'usine » : autres bâtiments regroupés en sites. Calque « projets » :
 * esquisses de data/projets_viewer.json s'il existe.
 *
 * Usage: node stationsViewer.js [nom ...]   (défaut : tous les data/stations_multi_*.json)
 * Sortie: data/stations_viewer.html (le fond de carte data/map.jpg est lu à côté)
 */

const fs = require('fs');
const path = require('path');

const DATA = path.join(__dirname, '..', '..', 'data');
const OUTPUT = path.join(DATA, 'stations_viewer.html');
// Mêmes constantes que optimizeStationsMulti.js (carte 5000 px, débits des foreuses Mk3 à 250 %)
const GAME_X_MIN = -324698.832031, GAME_X_MAX = 425301.832031, GAME_Y_MIN = -375000, GAME_Y_MAX = 375000, MAP_SIZE = 5000;
const THROUGHPUT = { RP_Inpure: 300, RP_Normal: 600, RP_Pure: 1200 };
const RES_TYPES = { copper: 'Desc_OreCopper_C', iron: 'Desc_OreIron_C', bauxite: 'Desc_OreBauxite_C' };
const RES_ORDER = ['copper', 'iron', 'bauxite']; // ordre de l'optimiseur (ALL_RESOURCES)

// Tous les gisements de la carte (identifiant court par type), pour montrer aussi ceux que le calcul n'a pas pris
const MAP_TYPES = {
  Desc_OreCopper_C: 'copper', Desc_OreIron_C: 'iron', Desc_OreBauxite_C: 'bauxite', Desc_Stone_C: 'limestone',
  Desc_Coal_C: 'coal', Desc_OreGold_C: 'caterium', Desc_LiquidOil_C: 'oil', Desc_Sulfur_C: 'sulfur',
  Desc_RawQuartz_C: 'quartz', Desc_OreUranium_C: 'uranium', Desc_SAM_C: 'sam',
};
// Gisements exploités, tous minerais : gisement des extracteurs présents dans la base de l'usine (base.js), par nom de nœud
const USINE_DB = path.join(__dirname, '..', 're', 'frida', 'plans', 'cache', 'usine.sqlite');
let EXPLOITED_NAMES = null;
function exploitedNames() {
  if (EXPLOITED_NAMES) return EXPLOITED_NAMES;
  EXPLOITED_NAMES = new Set();
  if (!fs.existsSync(USINE_DB)) { console.log('base de l\'usine absente : gisements exploités des autres minerais inconnus'); return EXPLOITED_NAMES; }
  // node:sqlite est marqué expérimental (Node 24) : avertissement tu
  const emit = process.emitWarning;
  process.emitWarning = function (w, ...rest) { if (/SQLite/.test(String((w && w.message) || w))) return; return emit.call(process, w, ...rest); };
  const { DatabaseSync } = require('node:sqlite');
  process.emitWarning = emit;
  const db = new DatabaseSync(USINE_DB, { readOnly: true });
  for (const r of db.prepare("select distinct gisement from piece where gisement is not null and gisement <> '' and retire_t is null").all()) {
    EXPLOITED_NAMES.add(String(r.gisement).split('.').pop());
  }
  db.close();
  return EXPLOITED_NAMES;
}
/** Modules de l'usine en service : un module = un banc de centrales (générateurs nucléaires ou au carburant de la base).
 *  Les rangées de générateurs d'une classe (même y) restent ensemble tant que l'écart entre deux rangées ne dépasse pas
 *  l'écart habituel (médiane des écarts × 1,05) ; un écart plus grand sépare deux modules. Les étiquettes « module:<nom> »
 *  sont surtout portées par les liaisons (tuyaux, vannes, convoyeurs) et débordent sur les lignes qui partent du module :
 *  elles servent seulement à nommer le banc (étiquette dont la plus grande part des pièces est dans son emprise, à 30 m
 *  près). */
function modulesFromBase() {
  if (!fs.existsSync(USINE_DB)) return [];
  exploitedNames(); // charge node:sqlite sans son avertissement
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(USINE_DB, { readOnly: true });
  const KINDS = [{ classe: 'Build_GeneratorNuclear_C', type: 'nucléaire' }, { classe: 'Build_GeneratorFuel_C', type: 'carburant' }];
  const tagged = db.prepare("select x, y, etiquettes from piece where retire_t is null and etiquettes like '%\"module:%'").all()
    .map((r) => ({ x: r.x, y: r.y, tags: JSON.parse(r.etiquettes || '[]').filter((t) => /^module:/.test(t)) }));
  const tagCount = {};
  for (const t of tagged) for (const tag of t.tags) tagCount[tag] = (tagCount[tag] || 0) + 1;
  const BOX = 1500, VOTE = 3000; // UU : marge autour des générateurs (dessin), puis pour le vote des étiquettes
  const out = [];
  for (const k of KINDS) {
    const gens = db.prepare('select x, y, z from piece where retire_t is null and classe = ?').all(k.classe);
    if (!gens.length) continue;
    const rows = [...new Set(gens.map((g) => Math.round(g.y)))].sort((a, b) => a - b);
    const gaps = rows.slice(1).map((y, i) => y - rows[i]).sort((a, b) => a - b);
    const limit = gaps.length ? gaps[Math.floor(gaps.length / 2)] * 1.05 : 0;
    const bands = [[rows[0], rows[0]]];
    for (let i = 1; i < rows.length; i++) if (rows[i] - rows[i - 1] > limit) bands.push([rows[i], rows[i]]); else bands[bands.length - 1][1] = rows[i];
    for (const [ya, yb] of bands) {
      const g = gens.filter((p) => Math.round(p.y) >= ya && Math.round(p.y) <= yb);
      const xs = g.map((p) => p.x), ys = g.map((p) => p.y);
      const x0 = Math.min(...xs) - BOX, x1 = Math.max(...xs) + BOX, y0 = Math.min(...ys) - BOX, y1 = Math.max(...ys) + BOX;
      // vote : part des pièces de l'étiquette dans l'emprise (un gros module aux longues lignes ne prend pas le voisin)
      const votes = {};
      for (const t of tagged) {
        if (t.x < x0 - VOTE || t.x > x1 + VOTE || t.y < y0 - VOTE || t.y > y1 + VOTE) continue;
        for (const tag of t.tags) votes[tag] = (votes[tag] || 0) + 1 / tagCount[tag];
      }
      const tag = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0] || null;
      const nom = tag ? tag.slice('module:'.length) : null;
      out.push({ tag, type: k.type, label: !nom ? k.type + ' (sans étiquette)' : /^\d+$/.test(nom) ? k.type + ' ' + nom : nom.replace('-', ' '),
        n: g.length, niveaux: [...new Set(g.map((p) => Math.round(p.z / 100)))].sort((a, b) => a - b),
        x0: Math.round(x0), x1: Math.round(x1), y0: Math.round(y0), y1: Math.round(y1), px0: px(x0), px1: px(x1), py0: py(y0), py1: py(y1) });
    }
  }
  db.close();
  return out;
}
/** Le reste de l'usine en service, hors modules : bâtiments de la base (sans les liaisons : convoyeurs, tuyaux, câbles,
 *  rails, poteaux, supports, ascenseurs, répartiteurs) regroupés en sites par cases de 50 m voisines ; emprise au sol,
 *  genre (gare, extraction, atelier) et nom (étiquette plan: ou circuit: la plus portée, sinon nom de gare, sinon le
 *  bâtiment le plus nombreux). Les bâtiments dans l'emprise d'un module (à 30 m près) sont laissés au module. */
function sitesFromBase(modules) {
  if (!fs.existsSync(USINE_DB)) return [];
  exploitedNames(); // charge node:sqlite sans son avertissement
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(USINE_DB, { readOnly: true });
  const LIN = /Conveyor|Pipeline|PipeHyper|PowerLine|Railroad|Pole|Wire|Support|Lift|Valve|Junction|Splitter|Merger|Flow|Sign|Light|Beacon|Ladder|Stair|Walkway|Catwalk|Foundation|Wall|Ramp|Pillar|Beam|Fence|Roof|Frame/;
  const EXTR = /Miner|WaterPump|OilPump|Fracking|Resource/;
  const gareNom = new Map(db.prepare('select path, nom from gare').all().map((g) => [g.path, g.nom]));
  const M = 3000;
  const inModule = (p) => modules.some((m) => p.x >= m.x0 - M && p.x <= m.x1 + M && p.y >= m.y0 - M && p.y <= m.y1 + M);
  const ps = db.prepare('select path, classe, x, y, etiquettes from piece where retire_t is null and x is not null').all()
    .filter((p) => !LIN.test(p.classe) && !inModule(p));
  db.close();
  const CELL = 5000, cells = new Map();
  for (const p of ps) { const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.y / CELL); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  const seen = new Set(), out = [];
  for (const k0 of cells.keys()) {
    if (seen.has(k0)) continue;
    seen.add(k0);
    const file = [k0], pts = [];
    while (file.length) {
      const k = file.shift();
      pts.push(...cells.get(k));
      const [i, j] = k.split(',').map(Number);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const n = (i + di) + ',' + (j + dj);
        if (!seen.has(n) && cells.has(n)) { seen.add(n); file.push(n); }
      }
    }
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const tags = {}, cls = {};
    let extr = 0, rail = 0, gare = null;
    for (const p of pts) {
      for (const t of JSON.parse(p.etiquettes || '[]')) if (/^(plan|circuit):/.test(t)) tags[t] = (tags[t] || 0) + 1;
      const c = p.classe.replace(/^Build_|_C$/g, '');
      cls[c] = (cls[c] || 0) + 1;
      if (EXTR.test(p.classe)) extr++;
      if (/TrainDocking|TrainStation|StorageContainer/.test(p.classe)) rail++; // gare : quais, bâtiment et tampons
      if (!gare && gareNom.has(p.path)) gare = gareNom.get(p.path);
    }
    const tag = Object.keys(tags).sort((a, b) => tags[b] - tags[a])[0];
    const top = Object.keys(cls).sort((a, b) => cls[b] - cls[a]);
    const genre = gare && rail * 2 >= pts.length ? 'gare' : extr * 2 >= pts.length ? 'extraction' : 'atelier';
    out.push({ genre, label: genre === 'gare' ? gare : tag ? tag.replace(/^(plan|circuit):/, '') : `${top[0]} ×${cls[top[0]]}`, gare, n: pts.length,
      contenu: top.slice(0, 4).map((c) => `${c} ${cls[c]}`).join(', '),
      x0: Math.round(Math.min(...xs) - 1000), x1: Math.round(Math.max(...xs) + 1000), y0: Math.round(Math.min(...ys) - 1000), y1: Math.round(Math.max(...ys) + 1000) });
  }
  for (const s of out) Object.assign(s, { px0: px(s.x0), px1: px(s.x1), py0: py(s.y0), py1: py(s.y1) });
  return out;
}
let MAP_NODES = null;
function mapNodes() {
  if (MAP_NODES) return MAP_NODES;
  const data = JSON.parse(fs.readFileSync(path.join(DATA, 'mapObjects.json'), 'utf8'));
  const tab = data.options.find((o) => o.tabId === 'resource_nodes');
  const markers = (o, k = 0) => (k > 5 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => markers(x, k + 1)) : []);
  MAP_NODES = markers(tab).filter((m) => MAP_TYPES[m.type])
    .map((m) => ({ x: m.x, y: m.y, z: m.z, res: MAP_TYPES[m.type], purity: m.purity, tp: THROUGHPUT[m.purity] || 0,
      name: String(m.pathName).split('.').pop() }));
  return MAP_NODES;
}

const px = (x) => +((x - GAME_X_MIN) / (GAME_X_MAX - GAME_X_MIN) * MAP_SIZE).toFixed(1);
const py = (y) => +((y - GAME_Y_MIN) / (GAME_Y_MAX - GAME_Y_MIN) * MAP_SIZE).toFixed(1);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function loadNodes(resources) {
  const data = JSON.parse(fs.readFileSync(path.join(DATA, 'mapObjects.json'), 'utf8'));
  const tab = data.options.find((o) => o.tabId === 'resource_nodes');
  const nodes = [];
  for (const id of RES_ORDER.filter((r) => resources.includes(r))) {
    const res = tab.options.find((o) => o.type === RES_TYPES[id]);
    if (!res) continue;
    for (const pg of res.options) {
      for (const m of pg.markers) nodes.push({ x: m.x, y: m.y, purity: m.purity, tp: THROUGHPUT[m.purity] || 0, res: id });
    }
  }
  return nodes;
}

// Copie de assignNodes (optimizeStationsMulti.js) : plus proche avec capacité, puis débordement au plus proche
function assign(nodes, stations) {
  const asg = new Array(nodes.length).fill(-1), loads = new Array(stations.length).fill(0);
  const idx = nodes.map((n, i) => ({ i, d: Math.min(...stations.map((s) => dist(n, s))) })).sort((a, b) => a.d - b.d);
  for (const { i } of idx) {
    let best = -1, bd = Infinity;
    stations.forEach((s, k) => {
      if (s.allow && !s.allow.includes(nodes[i].res)) return;
      if (loads[k] + nodes[i].tp > s.cap) return;
      const d = dist(nodes[i], s);
      if (d < bd) { bd = d; best = k; }
    });
    if (best >= 0) { asg[i] = best; loads[best] += nodes[i].tp; }
  }
  nodes.forEach((n, i) => {
    if (asg[i] >= 0) return;
    let best = 0, bd = Infinity;
    stations.forEach((s, k) => { if (s.allow && !s.allow.includes(n.res)) return; const d = dist(n, s); if (d < bd) { bd = d; best = k; } });
    asg[i] = best;
  });
  return asg;
}

function loadResult(name) {
  const r = JSON.parse(fs.readFileSync(path.join(DATA, `stations_multi_${name}.json`), 'utf8'));
  // affectation enregistree par l'optimiseur (gisements affectes d'office compris), sinon recalculee
  const nodes = r.nodes ? r.nodes.map((n) => ({ x: n.x, y: n.y, purity: n.purity, tp: n.tp, res: n.res, forced: n.forced })) : loadNodes(r.resources);
  const asg = r.nodes ? r.nodes.map((n) => n.st) : assign(nodes, r.stations);
  const index = Object.fromEntries(r.stations.map((s, k) => [s.label, k]));
  const dests = r.dests || [{ label: r.stations.find((s) => s.fixed).label, res: r.resources }];
  // gisements hors calcul : déjà exploités (exploitesJson du calcul, chemin relatif à tools/solver) ou autre minerai
  let exploited = [];
  if (r.args && r.args.exploitesJson) {
    const f = path.resolve(__dirname, r.args.exploitesJson);
    if (fs.existsSync(f)) exploited = JSON.parse(fs.readFileSync(f, 'utf8'));
  }
  const near = (list, m) => list.some((e) => (e.res === undefined || e.res === m.res) && Math.hypot(e.x - m.x, e.y - m.y) < 100);
  // réseau ferré en service (reseauJson du calcul) et embranchements à construire
  let network = null, branches = null;
  if (r.args && r.args.reseauJson) {
    const f = path.resolve(__dirname, r.args.reseauJson);
    if (fs.existsSync(f)) network = JSON.parse(fs.readFileSync(f, 'utf8')).rails.map((l) => l.map(([x, y]) => [px(x), py(y)]));
  }
  if (r.stations.some((s) => s.branch)) {
    branches = r.stations.filter((s) => s.branch).map((s) => ({ a: index[s.label], b: s.branch.to ? index[s.branch.to] : null,
      px: px(s.branch.x), py: py(s.branch.y), len: s.branch.len }));
  }
  const zOf = (n) => { const m = mapNodes().find((k) => k.res === n.res && Math.hypot(k.x - n.x, k.y - n.y) < 100); return m ? Math.round(m.z) : null; };
  const others = mapNodes().filter((m) => !near(nodes, m)).map((m) => ({
    px: px(m.x), py: py(m.y), x: Math.round(m.x), y: Math.round(m.y), z: Math.round(m.z), res: m.res, purity: m.purity, tp: m.tp,
    ex: exploitedNames().has(m.name) || near(exploited.map((e) => ({ x: e.x, y: e.y })), m),
  }));
  return {
    name, date: r.date, args: r.args, resources: r.resources, dests: dests.map((d) => ({ label: d.label, res: d.res })),
    trainKm: +r.trainKm.toFixed(1), beltKm: +r.beltKm.toFixed(1),
    railKm: r.newRailKm != null ? +r.newRailKm.toFixed(1) : +(r.edges.reduce((s, e) => s + e[2], 0) / 1000).toFixed(1),
    newRail: r.newRailKm != null, network, branches,
    stations: r.stations.map((s) => ({
      label: s.label, x: s.x, y: s.y, px: px(s.x), py: py(s.y), fixed: s.fixed && !s.imposed, imposed: !!s.imposed, allow: s.allow || null,
      load: s.load, cap: s.cap, docks: s.docks || null, existingDocks: s.existingDocks || null, branch: s.branch || null,
      rt: typeof s.rtMin === 'object' ? s.rtMin : { [dests[0].label]: s.rtMin },
    })),
    edges: r.edges.map(([a, b, len]) => [index[a], index[b], len]),
    nodes: nodes.map((n, i) => ({ px: px(n.x), py: py(n.y), x: Math.round(n.x), y: Math.round(n.y), z: zOf(n), res: n.res, purity: n.purity, tp: n.tp, st: asg[i], forced: !!n.forced,
      d: Math.round(dist(n, r.stations[asg[i]]) / 100) })),
    others,
  };
}

function main() {
  const names = process.argv.slice(2).length ? process.argv.slice(2)
    : fs.readdirSync(DATA).filter((f) => /^stations_multi_.+\.json$/.test(f)).map((f) => f.slice(15, -5)).sort();
  if (!names.length) throw new Error('aucun data/stations_multi_<nom>.json (optimizeStationsMulti.js out=<nom>)');
  const results = names.map(loadResult);
  const template = fs.readFileSync(path.join(__dirname, 'stationsViewer.html'), 'utf8');
  const modules = modulesFromBase();
  const sites = sitesFromBase(modules);
  // esquisses de projets (data/projets_viewer.json : [{ nom, resume, equivalences, rects: [{ x0, y0, x1, y1, role, label }] }])
  const fp = path.join(DATA, 'projets_viewer.json');
  const projets = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')).map((p) => ({ ...p,
    rects: p.rects.map((r) => ({ ...r, px0: px(Math.min(r.x0, r.x1)), px1: px(Math.max(r.x0, r.x1)), py0: py(Math.min(r.y0, r.y1)), py1: py(Math.max(r.y0, r.y1)) })) })) : [];
  fs.writeFileSync(OUTPUT, template.replace('__DATA__', JSON.stringify(results)).replace('__MODULES__', JSON.stringify(modules))
    .replace('__SITES__', JSON.stringify(sites)).replace('__PROJETS__', JSON.stringify(projets)), 'utf8');
  for (const m of modules) console.log(`  ${m.label} : ${m.n} générateurs, x ${m.x0}..${m.x1} y ${m.y0}..${m.y1}, niveaux ${m.niveaux.join(', ')} m`);
  const parGenre = {};
  for (const s of sites) parGenre[s.genre] = (parGenre[s.genre] || 0) + 1;
  console.log(`  sites hors modules : ${sites.length} (${Object.entries(parGenre).map(([g, n]) => `${n} ${g}`).join(', ')}) ; les plus gros :`);
  for (const s of [...sites].sort((a, b) => b.n - a.n).slice(0, 15)) console.log(`    ${s.genre} « ${s.label} » ${s.n} bâtiments, ${Math.round((s.x1 - s.x0) / 100)} × ${Math.round((s.y1 - s.y0) / 100)} m : ${s.contenu}`);
  console.log(`${results.length} résultat(s) : ${names.join(', ')} ; ${modules.length} module(s)\n${OUTPUT}`);
}

main();
