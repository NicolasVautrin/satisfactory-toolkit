// Moniteurs de debit des tours de carburant pour fusees (utilisateur, 26/11/2026 : « tu peux foutre des monitors sur les
// belts qu'on soit exhaustif sur les mesures », puis « tags les monitors avec leur debit theorique comme ca les diags seront
// rapides »). Lignes mesurees, tours de 7 et de 8 :
//  - par etage, l'arrivee de chaque chaine de repartiteurs (soufre T, soufre N, charbon N) et le depart de chaque chaine de
//    fusionneurs (charbon compacte, caoutchouc) ;
//  - aux ateliers d'acide nitrique, l'arrivee du minerai de fer et celle des plaques ;
//  - chaque foreuse qui alimente ces arrivees (trouvee en remontant les lignes), a la sortie de sa colonne.
// Debit theorique, en etiquette theorique:<n>/min : arrivee = consommation des machines en aval (recette lue en jeu x
// cadence, a travers repartiteurs, fusionneurs et ascenseurs) ; depart = production des machines en amont ; foreuse =
// 60 / cycle x objets par cycle x purete x cadence, plafonne par le convoyeur de sortie. Recalcule a chaque passe.
// Moniteur sur le premier convoyeur de 3 m au moins, a partir de la chaine, que le jeu accepte (la courbe d'arrivee a une
// tete est refusee) ; un moniteur deja pose sur l'un des 12 premiers convoyeurs de la ligne est repris, etiquettes mises a
// jour. Fenetre de 10 min reglee par client.js a la pose. EN_ATTENTE : foreuses laissees de cote (sortie pas encore sur
// une ligne des tours).
// node moniteurs-carburant.js pose [--dry] | mesures
// Etat : moniteurs-carburant-state.json
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short } = require('./client');

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'moniteurs-carburant-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { moniteurs: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// lectures seulement : l'hote ne traite qu'un appel a la fois (suivi de la base en fond), un appel refuse est repris
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable|inconnu/.test(e.message)) throw e; await sleep(1500); } } }
const lire = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));

const MONITEUR = 'Recipe_ConveyorMonitor_C';
const EN_ATTENTE = /^$/;                                             // aucune depuis le raccord de S225 E95 (26/11/2026)
const TOURS = [
  { nom: 'tour7', tag: 'module:carburant-tour7', tour: 'fusee-tour7-state.json', atelier: 'fusee-tour7-intrants-state.json' },
  { nom: 'tour8', tag: 'module:carburant-tour8', tour: 'fusee-tour8-state.json', atelier: 'fusee-tour8-atelier-state.json' },
];
// [cle, membres de la chaine, objet, sens] ; arrivee : chaine de repartiteurs, depart : chaine de fusionneurs
const CHAINES = [
  ['soufre T', /^soufre T \d+$/, 'Desc_Sulfur_C', 'arrivee'],
  ['soufre N', /^soufre N \d+$/, 'Desc_Sulfur_C', 'arrivee'],
  ['charbon N', /^charbon N \d+$/, 'Desc_Coal_C', 'arrivee'],
  ['compacte', /^compacte \d+$/, 'Desc_CompactedCoal_C', 'depart'],
  ['caoutchouc', /^caoutchouc (relais )?\d+$/, 'Desc_Rubber_C', 'depart'],
];
const CHAINES_ATELIER = [
  ['atelier minerai', /^atelier minerai p\d+$/, 'Desc_OreIron_C', 'arrivee'],
  ['atelier plaques', /^atelier plaques \d+$/, 'Desc_IronPlate_C', 'arrivee'],
];
const CONVOYEUR = { 1: 60, 2: 120, 3: 270, 4: 480, 5: 780, 6: 1200 };
// EResourcePurity : RP_Inpure 0, RP_Normal 1, RP_Pure 2 (le dump rend le numero)
const PURETE = { RP_Inpure: 0.5, RP_Impure: 0.5, RP_Normal: 1, RP_Pure: 2, 0: 0.5, 1: 1, 2: 2 };

const own = (c) => c.slice(0, c.lastIndexOf('.'));
const nomC = (c) => c.slice(c.lastIndexOf('.') + 1);
const genre = (p) => (/ConveyorBelt/.test(p) ? 'belt' : /ConveyorLift/.test(p) ? 'lift' : /Splitter/.test(p) ? 'rep' : /Merger/.test(p) ? 'fus'
  : /Miner/.test(p) ? 'foreuse' : /ResourceSink/.test(p) ? 'broyeur' : /Storage/.test(p) ? 'stockage' : 'machine');
const arrondi = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);

const cacheC = new Map(), cacheM = new Map(), cacheR = new Map();
async function conns(o) { if (!cacheC.has(o)) cacheC.set(o, await rpc('connections', o)); return cacheC.get(o); }
async function machine(o) { if (!cacheM.has(o)) cacheM.set(o, await rpc('machine', o)); return cacheM.get(o); }
async function recette(r) { if (!cacheR.has(r)) cacheR.set(r, await rpc('recipe', r)); return cacheR.get(r); }

// Ligne a partir du connecteur <nom> de <owner> : convoyeurs et ascenseurs traverses (dans l'ordre), puis la piece au bout
// et le connecteur par lequel on y entre
async function ligne(owner, nom) {
  const pieces = [];
  for (let k = 0; k < 800; k++) {
    const x = (await conns(owner)).find((y) => y.name === nom);
    if (!x || !x.connected || !x.to) return { pieces, bout: null };
    const o = own(x.to), g = genre(o);
    if (g !== 'belt' && g !== 'lift') return { pieces, bout: o, entree: nomC(x.to) };
    pieces.push(o);
    const autre = (await conns(o)).find((y) => y.name !== nomC(x.to) && /Conveyor/.test(y.name));
    if (!autre) return { pieces, bout: null };
    owner = o; nom = autre.name;
  }
  throw new Error('ligne de plus de 800 pieces depuis ' + short(owner));
}

// Debit d'une foreuse : 60 / cycle x objets par cycle x purete du gisement x cadence, plafonne par le convoyeur de sortie
async function debitForeuse(f) {
  const d = await rpc('dump', f, 1, 1, ['mExtractableResource', 'mExtractCycleTime', 'mItemsPerCycle']);
  const n = await rpc('dump', d.mExtractableResource, 1, 1, ['mPurity']);
  const pur = PURETE[String(n.mPurity).replace(/^.*::/, '')];
  if (pur == null) throw new Error('purete illisible sur ' + short(d.mExtractableResource) + ' : ' + JSON.stringify(n.mPurity));
  const m = await machine(f);
  const brut = (60 / d.mExtractCycleTime) * d.mItemsPerCycle * pur * m.currentPotential;
  const sortie = (await conns(f)).find((c) => c.direction === 'output' && /Conveyor|Output/.test(c.name));
  const l = sortie ? await ligne(f, sortie.name) : { pieces: [] };
  const belt = l.pieces.find((p) => genre(p) === 'belt'), mk = belt && /ConveyorBeltMk(\d)/.exec(belt);
  const cap = mk ? CONVOYEUR[mk[1]] : Infinity;
  return { debit: Math.min(brut, cap), brut, cap, sortie: sortie && sortie.name };
}

// Consommation en aval du connecteur de sortie <nom> de <owner> (objet <item>)
async function aval(owner, nom, item, vu, notes) {
  const { bout, entree } = await ligne(owner, nom);
  if (!bout) { notes.add('bout libre en aval'); return 0; }
  const g = genre(bout);
  if (g === 'rep' || g === 'fus') {
    if (vu.has(bout)) return 0;
    vu.add(bout);
    let s = 0;
    for (const c of (await conns(bout)).filter((x) => x.direction === 'output' && x.connected)) s += await aval(bout, c.name, item, vu, notes);
    return s;
  }
  if (g === 'machine') {
    const m = await machine(bout);
    if (!m.recipe) { notes.add(short(bout) + ' sans recette'); return 0; }
    const ing = (await recette(m.recipe)).ingredients.find((i) => i.item === item);
    if (!ing) { notes.add(short(bout) + ' (' + entree + ') ne consomme pas ' + item); return 0; }
    if (m.paused) notes.add(short(bout) + ' en pause');
    return ing.perMinute * m.currentPotential;
  }
  notes.add(g + ' en aval (' + short(bout) + ')');
  return 0;
}

// Production en amont du connecteur d'entree <nom> de <owner> (objet <item>)
async function amont(owner, nom, item, vu, notes) {
  const { bout } = await ligne(owner, nom);
  if (!bout) { notes.add('bout libre en amont'); return 0; }
  const g = genre(bout);
  if (g === 'fus') {
    if (vu.has(bout)) return 0;
    vu.add(bout);
    let s = 0;
    for (const c of (await conns(bout)).filter((x) => x.direction === 'input' && x.connected)) s += await amont(bout, c.name, item, vu, notes);
    return s;
  }
  if (g === 'machine') {
    const m = await machine(bout);
    const p = m.recipe && (await recette(m.recipe)).products.find((i) => i.item === item);
    if (!p) { notes.add(short(bout) + ' ne produit pas ' + item); return 0; }
    if (m.paused) notes.add(short(bout) + ' en pause');
    return p.perMinute * m.currentPotential;
  }
  if (g === 'foreuse') return (await debitForeuse(bout)).debit;
  notes.add(g + ' en amont (' + short(bout) + ')');
  return 0;
}

// Foreuses en amont d'un connecteur d'entree, a travers fusionneurs et repartiteurs
async function foreusesEnAmont(owner, nom, vu, out) {
  const { bout } = await ligne(owner, nom);
  if (!bout || vu.has(bout)) return;
  vu.add(bout);
  const g = genre(bout);
  if (g === 'foreuse') { out.add(bout); return; }
  if (g === 'fus' || g === 'rep') for (const c of (await conns(bout)).filter((x) => x.direction === 'input' && x.connected)) await foreusesEnAmont(bout, c.name, vu, out);
}

// Lignes a mesurer : { cle, tags, item, owner, nom (connecteur de depart de la ligne, vers l'exterieur), theorique, notes }
async function lignes() {
  const out = [], foreuses = new Map();
  for (const T of TOURS) {
    const groupes = [];
    const tour = lire(T.tour).actors;
    for (const e of ['e1', 'e2', 'e3', 'e4']) for (const [cle, re, item, sens] of CHAINES) {
      groupes.push([e + ' ' + cle, Object.entries(tour).filter(([k]) => k.startsWith(e + ' ') && re.test(k.slice(e.length + 1))).map(([, a]) => a), item, sens]);
    }
    const at = lire(T.atelier).actors;
    for (const [cle, re, item, sens] of CHAINES_ATELIER) groupes.push([cle, Object.entries(at).filter(([k]) => re.test(k)).map(([, a]) => a), item, sens]);
    for (const [cle, membres, item, sens] of groupes) {
      if (!membres.length) continue;
      const set = new Set(membres), ext = [];
      for (const a of membres) for (const c of (await conns(a)).filter((x) => x.connected && x.direction === (sens === 'arrivee' ? 'input' : 'output'))) {
        const l = await ligne(a, c.name);
        if (l.bout && set.has(l.bout)) continue;
        ext.push({ a, c: c.name, l });
      }
      if (!ext.length) { console.log(T.nom, cle.padEnd(20), 'aucune ligne exterieure'); continue; }
      for (let i = 0; i < ext.length; i++) {
        const { a, c, l } = ext[i], notes = new Set();
        let theorique = 0;
        if (sens === 'arrivee') {
          // consommation de toute la chaine (et au-dela) : depuis la tete, toutes ses sorties
          const vu = new Set([a]);
          for (const o of (await conns(a)).filter((x) => x.direction === 'output' && x.connected)) theorique += await aval(a, o.name, item, vu, notes);
          const fs_ = new Set();
          await foreusesEnAmont(a, c, new Set(), fs_);
          for (const f of fs_) { if (!foreuses.has(f)) foreuses.set(f, new Set()); foreuses.get(f).add(T.tag); }
        } else {
          const vu = new Set([a]);
          for (const o of (await conns(a)).filter((x) => x.direction === 'input' && x.connected)) theorique += await amont(a, o.name, item, vu, notes);
        }
        out.push({ cle: T.nom + ' ' + cle + (ext.length > 1 ? ' ' + i : ''), tags: [T.tag], item, owner: a, nom: c, pieces: l.pieces, theorique, notes: [...notes] });
      }
    }
  }
  for (const [f, tags] of foreuses) {
    if (EN_ATTENTE.test(f)) { console.log('foreuse', short(f), 'en attente (sortie sur l\'ancienne ligne de la tour du lac) : pas de moniteur'); continue; }
    const d = await debitForeuse(f);
    const l = d.sortie ? await ligne(f, d.sortie) : { pieces: [] };
    const notes = d.brut > d.cap ? ['foreuse ' + arrondi(d.brut) + '/min plafonnee par le convoyeur'] : [];
    out.push({ cle: 'foreuse ' + short(f), tags: [...tags], item: null, owner: f, nom: d.sortie, pieces: l.pieces, theorique: d.debit, notes });
  }
  return out;
}

// point au milieu d'un convoyeur (point de spline du milieu, en monde) et sa longueur entre ses deux connecteurs
async function milieu(belt) {
  const pose = await rpc('pose', belt), o = (pose[0] || pose).location, yaw = ((pose[0] || pose).rotation.yaw * Math.PI) / 180;
  const pts = (await rpc('dump', belt, 3, 60, ['mSplineData'])).mSplineData || [];
  if (!pts.length) throw new Error('spline illisible : ' + short(belt));
  const p = pts[Math.floor(pts.length / 2)].Location, q = pts.length % 2 === 0 ? pts[pts.length / 2 - 1].Location : p;
  const c = Math.cos(yaw), s = Math.sin(yaw), lx = (p.X + q.X) / 2, ly = (p.Y + q.Y) / 2, lz = (p.Z + q.Z) / 2;
  return { x: o.x + lx * c - ly * s, y: o.y + lx * s + ly * c, z: o.z + lz };
}
async function longueur(belt) {
  const cs = await conns(belt), a = cs.find((x) => x.name === 'ConveyorAny0'), b = cs.find((x) => x.name === 'ConveyorAny1');
  return a && b ? Math.hypot(b.location.x - a.location.x, b.location.y - a.location.y, b.location.z - a.location.z) : 0;
}

const etiquettesLigne = (L) => [...L.tags, 'role:moniteur', 'ligne:' + L.cle.replace(/\s+/g, '-'),
  ...(L.item ? ['objet:' + L.item.replace(/^Desc_|_C$/g, '')] : []), 'theorique:' + arrondi(L.theorique) + '/min'];

async function poser() {
  const tous = (await rpc('scan', 'FGBuildableConveyorMonitor', null, 0, 10000, {})).items || [];
  const surConvoyeur = new Map();
  for (const m of tous) {
    const d = await rpc('dump', m.path, 1, 1, ['mSnappedSplineBuildable']).catch(() => ({}));
    if (d.mSnappedSplineBuildable) surConvoyeur.set(d.mSnappedSplineBuildable, m.path);
  }
  const L = await lignes();
  let poses = 0, repris = 0, echecs = 0;
  for (const l of L) {
    const tags = etiquettesLigne(l), info = String(arrondi(l.theorique)).padStart(6) + '/min' + (l.notes.length ? ' | ' + l.notes.join(' ; ') : '');
    const deja = l.pieces.slice(0, 12).map((p) => surConvoyeur.get(p)).find(Boolean) || (st.moniteurs[l.cle] && tous.some((m) => m.path === st.moniteurs[l.cle].moniteur) && st.moniteurs[l.cle].moniteur);
    if (deja) {
      if (!DRY) {
        const anciens = ((await rpc('tags', deja)).tags || []).filter((t) => !/^theorique:/.test(t));
        await call('tags', deja, [...new Set([...anciens, ...tags])]);
        st.moniteurs[l.cle] = { moniteur: deja, theorique: arrondi(l.theorique), item: l.item, notes: l.notes }; save();
      }
      repris++;
      console.log(l.cle.padEnd(34), 'repris  ', short(deja).padEnd(40), info);
      continue;
    }
    let fait = null, dernier = null;
    for (const b of l.pieces.filter((p) => genre(p) === 'belt').slice(0, 40)) {
      if ((await longueur(b)) < 300) continue;
      const at = await milieu(b), from = { x: at.x, y: at.y, z: at.z + 800 };
      let t = await call('buildAim', MONITEUR, from, at, { onActor: b, dryRun: true });
      let ignore;
      if (t.blocking && t.blocking.length === 1 && t.blocking[0] === 'FGCDEncroachingSoftClearance') {
        ignore = ['FGCDEncroachingSoftClearance'];
        t = await call('buildAim', MONITEUR, from, at, { onActor: b, dryRun: true, ignore });
      }
      if (t.blocking && t.blocking.length) { dernier = short(b) + ' ' + JSON.stringify(t.blocking); continue; }
      if (DRY) { fait = { essai: short(b) }; break; }
      const r = await call('buildAim', MONITEUR, from, at, Object.assign({ onActor: b, tags }, ignore ? { ignore } : {}));
      if (!r.built) { dernier = short(b) + ' NON construit ' + JSON.stringify(r.blocking || r).slice(0, 150); continue; }
      fait = { moniteur: r.actor, convoyeur: b };
      break;
    }
    if (!fait) { echecs++; console.log(l.cle.padEnd(34), 'AUCUN convoyeur accepte', dernier ? '(dernier refus : ' + dernier + ')' : '(aucun convoyeur de 3 m)', info); continue; }
    if (DRY) { console.log(l.cle.padEnd(34), 'essai ok', fait.essai.padEnd(40), info); poses++; continue; }
    st.moniteurs[l.cle] = { moniteur: fait.moniteur, convoyeur: fait.convoyeur, theorique: arrondi(l.theorique), item: l.item, notes: l.notes }; save();
    surConvoyeur.set(fait.convoyeur, fait.moniteur);
    poses++;
    console.log(l.cle.padEnd(34), 'pose    ', short(fait.moniteur).padEnd(40), info);
  }
  console.log((DRY ? 'essai : ' : '') + 'lignes ' + L.length + ', moniteurs poses ' + poses + ', repris ' + repris + ', sans moniteur ' + echecs);
}

async function mesures() {
  for (const [cle, m] of Object.entries(st.moniteurs)) {
    let d;
    try { d = await rpc('dump', m.moniteur, 1, 1, ['mCalculatedItemsPerMinute', 'mConfidence']); } catch (e) { console.log(cle.padEnd(34), 'moniteur illisible :', e.message); continue; }
    const v = d.mCalculatedItemsPerMinute, pct = m.theorique ? Math.round((100 * v) / m.theorique) : null;
    console.log(cle.padEnd(34), String(Math.round(v * 10) / 10).padStart(7), '/', String(m.theorique).padStart(6), '/min', pct == null ? '' : String(pct).padStart(4) + ' %', '| confiance', Math.round((d.mConfidence || 0) * 100) + ' %');
  }
}

(async () => {
  const ph = { pose: poser, mesures }[argv[0]];
  if (!ph) throw new Error('phase : pose [--dry] | mesures');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
