'use strict';
/**
 * garesJeu.js
 *
 * Gares de chargement de la partie, lues dans la base de l'usine (tools/re/frida/plans/cache/usine.sqlite, base.js), pour
 * optimizeStationsMulti.js (fixeJson=) : position, et contenu de chaque quai d'après les étiquettes de la gare
 * (« q1 fer 2400/min », « q2 cuivre 1200/min + caterium 600/min », « q4 vide »).
 *
 * Quais (du plus proche de la gare au plus loin = q1..q4) :
 *   { res, load }   quai d'un seul minerai desservi (fer, cuivre, bauxite) : le solveur peut le compléter
 *   { libre: true } quai de marchandises sans étiquette ou « vide » : le solveur peut l'attribuer à un minerai
 *   { autre }       quai pris : fluide, autre produit, ou plusieurs produits mêlés
 * Retenues : les gares de départ d'une tournée (nom avec « -> ») qui ont au moins un quai de minerai ou un quai libre.
 * Les autres (gares d'arrivée et étages du hub, gares de produits finis ou de fluides) sont listées et ignorées : pour
 * le solveur, le hub n'est qu'un point d'arrivée (dest=), et les niveaux ne comptent pas (calcul à plat).
 *
 * Écrit aussi le réseau ferré en service (tous les rails de la base, tracés par leurs points de courbe) : pour le
 * solveur (reseauJson=), une nouvelle gare n'a qu'à s'y raccorder, les trajets existants roulent déjà.
 *
 * Usage: node garesJeu.js [--libere "<gare>:q<n>[;<gare>:q<n>...]"]
 *   --libere : quais à considérer comme libres pour le calcul, quelle que soit leur étiquette (projet : produit retiré
 *              du quai, ses foreuses démontées), ex. --libere "S150 O169:q2" ; les gisements de ses foreuses sont rendus
 *              au calcul (champ freed de la gare : optimizeStationsMulti.js ne les compte plus comme exploités)
 * Pour chaque quai de marchandises, sources = foreuses qui l'alimentent (raccords de convoyeur de la base remontés
 * depuis les entrées du quai, à travers convoyeurs, ascenseurs, fusionneurs, répartiteurs et conteneurs).
 * Sorties: data/gares_jeu.json, data/reseau_jeu.json ({ rails: [[[x, y], ...], ...] }, UU)
 */

const fs = require('fs');
const path = require('path');

const DATA = path.join(__dirname, '..', '..', 'data');
const OUTPUT = path.join(DATA, 'gares_jeu.json');
const OUTPUT_RESEAU = path.join(DATA, 'reseau_jeu.json');
const DB = path.join(__dirname, '..', 're', 'frida', 'plans', 'cache', 'usine.sqlite');
const RES = { fer: 'iron', cuivre: 'copper', bauxite: 'bauxite' };
const DOCK_RADIUS = 7000; // UU : quais à moins de 70 m de la gare, au même niveau
const DOCK_DZ = 300;
const argv = (n) => { const i = process.argv.indexOf('--' + n); return i >= 0 ? process.argv[i + 1] : null; };
// --libere "S150 O169:q2;N248 E258:q4" -> { 'S150 O169': [2], ... }
const LIBERE = {};
for (const item of (argv('libere') || '').split(';').map((s) => s.trim()).filter(Boolean)) {
  const m = /^(.*):q(\d)$/.exec(item);
  if (!m) throw new Error('--libere : attendu <gare>:q<n>, reçu ' + item);
  (LIBERE[m[1].trim()] = LIBERE[m[1].trim()] || []).push(Number(m[2]));
}

// node:sqlite est marqué expérimental (Node 24) : avertissement tu
const emit = process.emitWarning;
process.emitWarning = function (w, ...rest) { if (/SQLite/.test(String((w && w.message) || w))) return; return emit.call(process, w, ...rest); };
const { DatabaseSync } = require('node:sqlite');
process.emitWarning = emit;

/** Étiquette « q2 cuivre 1200/min + caterium 600/min » -> { q: 2, items: [{ nom: 'cuivre', debit: 1200 }, ...] } */
function parseQuai(tag) {
  const m = /^q(\d)\s+(.*)$/.exec(tag);
  if (!m) return null;
  const items = m[2].split('+').map((s) => s.trim()).filter(Boolean).map((s) => {
    const r = /^(.*?)\s+([\d.]+)\s*(m3)?\/min$/.exec(s);
    return r ? { nom: r[1].trim(), debit: Number(r[2]), fluide: !!r[3] } : { nom: s, debit: null };
  });
  return { q: Number(m[1]), items };
}

const PURETE = ['RP_Inpure', 'RP_Normal', 'RP_Pure']; // gisement.purete de la base (0, 1, 2)

/** Foreuses en amont de chaque pièce : remontée des raccords de convoyeur (entrée <- sortie) */
function sourcesFinder(db) {
  const pieceOf = (conn) => conn.slice(0, conn.lastIndexOf('.'));
  const amont = new Map();
  for (const r of db.prepare("select piece, vers from raccord where genre = 'convoyeur' and sens = 'entree' and vers is not null and vers <> ''").all()) {
    if (!amont.has(r.piece)) amont.set(r.piece, new Set());
    amont.get(r.piece).add(pieceOf(r.vers));
  }
  const pieces = new Map(db.prepare('select path, classe, ressource, gisement, cadence from piece where retire_t is null').all().map((p) => [p.path, p]));
  const gis = new Map(db.prepare('select path, ressource, purete from gisement').all().map((g) => [g.path, g]));
  const data = JSON.parse(fs.readFileSync(path.join(DATA, 'mapObjects.json'), 'utf8'));
  const tab = data.options.find((o) => o.tabId === 'resource_nodes');
  const markers = (o, k = 0) => (k > 5 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => markers(x, k + 1)) : []);
  const carte = new Map(markers(tab).map((m) => [String(m.pathName).split('.').pop(), m]));
  return (start) => {
    const seen = new Set([start]), file = [start], out = [];
    while (file.length) {
      for (const q of amont.get(file.shift()) || []) {
        if (seen.has(q)) continue;
        seen.add(q);
        const pc = pieces.get(q);
        if (!pc || /TrainDocking|TrainStation/.test(pc.classe)) continue;
        if (!/Miner/.test(pc.classe)) { file.push(q); continue; }
        const g = gis.get(pc.gisement), noeud = String(pc.gisement || '').split('.').pop(), m = carte.get(noeud);
        out.push({ foreuse: pc.path.split('.').pop(), noeud, res: (pc.ressource || (g && g.ressource) || '').replace(/^Desc_Ore|^Desc_|_C$/g, '').toLowerCase(),
          purete: g ? PURETE[g.purete] : null, cadence: pc.cadence, x: m ? Math.round(m.x) : null, y: m ? Math.round(m.y) : null });
      }
    }
    return out;
  };
}

function main() {
  const db = new DatabaseSync(DB, { readOnly: true });
  const sourcesOf = sourcesFinder(db);
  const gares = db.prepare('select g.path, g.nom, g.x, g.y, g.z, p.etiquettes from gare g left join piece p on p.path = g.path').all();
  const quais = db.prepare("select path, classe, x, y, z from piece where classe like 'Build_TrainDockingStation%' and retire_t is null").all();
  const out = [];
  for (const g of gares) {
    if (!/->/.test(g.nom)) { console.log(`  ignorée : ${g.nom}`); continue; }
    const tags = JSON.parse(g.etiquettes || '[]');
    const parsed = Object.fromEntries(tags.map(parseQuai).filter(Boolean).map((p) => [p.q, p.items]));
    const qs = quais.filter((q) => Math.abs(q.z - g.z) < DOCK_DZ && Math.hypot(q.x - g.x, q.y - g.y) < DOCK_RADIUS)
      .sort((a, b) => Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y));
    const docks = qs.map((q, i) => {
      const items = parsed[i + 1];
      if (/Liquid/.test(q.classe)) return { autre: 'fluide' + (items ? ' : ' + items.map((it) => it.nom).join(' + ') : '') };
      const sources = sourcesOf(q.path);
      if (!items || (items.length === 1 && items[0].nom === 'vide')) return { libre: true, sources };
      if (items.length === 1 && RES[items[0].nom] && items[0].debit != null) return { res: RES[items[0].nom], load: items[0].debit, sources };
      return { autre: items.map((it) => it.nom + (it.debit != null ? ' ' + it.debit : '')).join(' + '), sources };
    });
    const nom = g.nom.split('->')[0].trim();
    const freed = [];
    for (const q of LIBERE[nom] || []) {
      if (!docks[q - 1]) throw new Error(`--libere : ${nom} n'a pas de quai q${q}`);
      if (/fluide/.test(docks[q - 1].autre || '')) throw new Error(`--libere : ${nom} q${q} est un quai de fluide`);
      const was = docks[q - 1];
      docks[q - 1] = { libre: true, libere: was.res || was.autre || 'libre', sources: [] };
      for (const s of was.sources || []) if (s.x != null) freed.push({ x: s.x, y: s.y, res: s.res, noeud: s.noeud, purete: s.purete });
    }
    if (!docks.some((d) => d.res || d.libre)) { console.log(`  ignorée : ${g.nom} (aucun quai de minerai ni quai libre)`); continue; }
    out.push({ label: nom, nom: g.nom, x: Math.round(g.x), y: Math.round(g.y), z: Math.round(g.z), docks, freed });
    const src = (d) => (d.sources && d.sources.length ? ' <- ' + d.sources.map((s) => `${s.res} ${(s.purete || '?').replace('RP_', '')}`).join(' + ') : '');
    console.log(`${nom} (${Math.round(g.x)}, ${Math.round(g.y)}) : ` + docks.map((d, i) => `q${i + 1} ` + (d.res ? `${d.res} ${d.load}` : d.libre ? (d.libere ? `libéré (${d.libere})` : 'libre') : d.autre) + src(d)).join(' | ')
      + (freed.length ? ` ; gisements rendus : ${freed.map((f) => `${f.res} ${(f.purete || '?').replace('RP_', '')} ${f.noeud}`).join(', ')}` : ''));
  }
  fs.writeFileSync(OUTPUT, JSON.stringify(out, null, 1), 'utf8');
  console.log(OUTPUT);

  // Réseau ferré : points de courbe des rails (décalages en axes du monde depuis la position du rail, cap toujours 0
  // pour les rails ; tourné par le cap sinon)
  const rails = db.prepare(`select p.x, p.y, p.cap, c.points from piece p join courbe c on c.piece = p.path
    where p.classe = 'Build_RailroadTrack_C' and p.retire_t is null`).all();
  const lines = rails.map((r) => {
    const a = (r.cap || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    return JSON.parse(r.points).map((p) => [Math.round(r.x + p[0] * ca - p[1] * sa), Math.round(r.y + p[0] * sa + p[1] * ca)]);
  });
  db.close();
  fs.writeFileSync(OUTPUT_RESEAU, JSON.stringify({ date: new Date().toISOString(), rails: lines }), 'utf8');
  console.log(`${OUTPUT_RESEAU} : ${lines.length} rails`);
}

main();
