// Moniteurs de debit aux arrivees du couloir principal (utilisateur, 31/10/2026 : « go pose les moniteurs », apres le
// moniteur qu'il a pose sur la ligne soufre 3) : un moniteur (Conveyor Monitor) sur le dernier convoyeur de chaque ligne
// avant sa tete, 11 par module (U1c 0-2, U1b 0-2, U2c 0, PuC 0, PuB 0-2). Le debit se lit par l'agent
// (mCalculatedItemsPerMinute, moyenne glissante sur 60 s) : mesure reelle du couloir, les objets etant gardes dans les
// chaines de convoyeurs depuis la 1.0. Etiquettes : circuit:<ligne>, role:moniteur, module:<n>, tete:<rangee+arrivee>.
// node moniteurs-couloir.js pose [--dry] | mesures
// Etat : moniteurs-couloir-state.json
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'moniteurs-couloir-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable/.test(e.message)) throw e; await sleep(1500); } } }
const pile = (nom) => JSON.parse(fs.readFileSync(path.join(__dirname, 'pile-couloir-' + nom + '-state.json'), 'utf8'));
const couloir = JSON.parse(fs.readFileSync(path.join(__dirname, 'couloir-principal-state.json'), 'utf8'));
const MONITEUR = 'Recipe_ConveyorMonitor_C';
// base de l'usine (12/11/2026 : moniteurs des tetes U1b du module 3 partis avec les convoyeurs remplaces par le partage
// 2/3 - 1/3, dont un pose a la main par l'utilisateur) : moniteur retire, convoyeur qui arrive a une tete
const DB = path.join(__dirname, 'cache', 'usine.sqlite');
const db = fs.existsSync(DB) ? new (require('node:sqlite').DatabaseSync)(DB, { readOnly: true }) : null;
const retire = (a) => { const r = db && db.prepare('select retire_t from piece where path = ?').get(a); return !!(r && r.retire_t != null); };
// convoyeur raccorde a l'entree ouest (Input1) de la tete <rangee> <arrivee> du module n
function arriveeBase(n, g, f) {
  const ps = JSON.parse(fs.readFileSync(path.join(__dirname, 'module' + n + '-' + g + '-pile-state.json'), 'utf8'));
  const head = ps.parts['arrivee ' + f + ' pile 0'];
  const r = db && head && db.prepare("select vers from raccord where piece = ? and nom = 'Input1'").get(head);
  return r && r.vers ? r.vers.slice(0, r.vers.lastIndexOf('.')) : null;
}
const tete = (n, id, f) => couloir.links['partage ' + id + ' m' + n + ' > tete'] || couloir.links['rep ' + id + ' m' + n + ' > tete'] || arriveeBase(n, 'U1b', f);

// dernier convoyeur DROIT avant chaque tete : [cle, circuit, tete, convoyeur]. Le dernier convoyeur d'une ligne est la
// courbe d'arrivee a la tete, refusee (FGCDConveyorAttachmentTooSharpTurn) : avant-dernier tronçon du tronc (entre
// deux colonnes, comme le moniteur de l'utilisateur sur soufre 3) et de la pile u2c, dernier tronçon droit de la bande
// du module pour le beton et les lignes du plutonium (les piles puc et pub n'ont qu'une colonne, donc que la courbe)
function arrivees() {
  const out = [], tronc = pile('tronc'), dernier = (p, id) => { const s = p.lignes[id]; return s && s[s.length - 2]; };
  for (const n of [1, 2, 3]) {
    out.push(['m' + n + ' U1c0', 'filactif-a-' + n, 'U1c0', dernier(tronc, 'filactif-a-' + n)]);
    out.push(['m' + n + ' U1c1', 'silice-' + n, 'U1c1', dernier(tronc, 'silice-' + n)]);
    out.push(['m' + n + ' U1c2', 'soufre-' + n, 'U1c2', dernier(tronc, 'soufre-' + n)]);
    out.push(['m' + n + ' U1b0', 'em-u', 'U1b0', tete(n, 'em-u', 0)]);
    out.push(['m' + n + ' U1b1', 'oscillateurs', 'U1b1', tete(n, 'oscillateurs', 1)]);
    out.push(['m' + n + ' U1b2', 'rotors', 'U1b2', tete(n, 'rotors', 2)]);
    out.push(['m' + n + ' U2c0', 'filactif-b-' + n, 'U2c0', dernier(pile('u2c-m' + n), 'filactif-b-' + n)]);
    out.push(['m' + n + ' PuC0', 'beton-' + n, 'PuC0', dernier(pile('bande-m' + n), 'beton-' + n)]);
    out.push(['m' + n + ' PuB0', 'poutres', 'PuB0', dernier(pile('bande-m' + n), 'poutres')]);
    out.push(['m' + n + ' PuB1', 'em-pu', 'PuB1', dernier(pile('bande-m' + n), 'em-pu')]);
    out.push(['m' + n + ' PuB2', 'dissipateurs', 'PuB2', dernier(pile('bande-m' + n), 'dissipateurs')]);
  }
  return out;
}
// point au milieu du convoyeur (point de spline du milieu, en monde)
async function milieu(belt) {
  const pose = await rpc('pose', belt), o = (pose[0] || pose).location, yaw = ((pose[0] || pose).rotation.yaw * Math.PI) / 180;
  const pts = (await rpc('dump', belt, 3, 60, ['mSplineData'])).mSplineData || [];
  if (!pts.length) throw new Error('spline illisible : ' + short(belt));
  const p = pts[Math.floor(pts.length / 2)].Location, c = Math.cos(yaw), s = Math.sin(yaw);
  // deux points de spline voisins au milieu : moyenne quand il y en a un nombre pair
  const q = pts.length % 2 === 0 ? pts[pts.length / 2 - 1].Location : p;
  const lx = (p.X + q.X) / 2, ly = (p.Y + q.Y) / 2, lz = (p.Z + q.Z) / 2;
  return { x: o.x + lx * c - ly * s, y: o.y + lx * s + ly * c, z: o.z + lz };
}

async function poser() {
  let ok = 0;
  for (const [k, circuit, tete, belt] of arrivees()) {
    if (st.actors[k] && retire(st.actors[k])) { console.log(k.padEnd(10), 'moniteur retire (base) :', short(st.actors[k]), '-> repose'); delete st.actors[k]; save(); }
    if (st.actors[k]) { ok++; continue; }
    if (!belt) { console.log(k.padEnd(10), 'convoyeur introuvable dans les etats'); continue; }
    const at = await milieu(belt), n = k[1];
    etiquettes('circuit:' + circuit, 'role:moniteur', 'module:' + n, 'tete:' + tete);
    const from = { x: at.x, y: at.y, z: at.z + 800 };
    let r = await rpc('buildAim', MONITEUR, from, at, { onActor: belt, dryRun: DRY });
    // degagement souple seul en cause (poteau de la pile) : accepte apres essai a blanc sans autre refus
    if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === 'FGCDEncroachingSoftClearance') {
      const t = await rpc('buildAim', MONITEUR, from, at, { onActor: belt, dryRun: true, ignore: ['FGCDEncroachingSoftClearance'] });
      if (!(t.blocking && t.blocking.length)) r = DRY ? t : await rpc('buildAim', MONITEUR, from, at, { onActor: belt, ignore: ['FGCDEncroachingSoftClearance'] });
    }
    console.log(k.padEnd(10), circuit.padEnd(14), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai ' + JSON.stringify(r.blocking || []) : 'NON construit ' + JSON.stringify(r.blocking || []));
    if (r.built) { st.actors[k] = r.actor; save(); ok++; }
    else if (!DRY) throw new Error(k + ' : non construit');
  }
  console.log(DRY ? 'essai termine' : 'moniteurs poses : ' + ok + ' / 33');
}

async function mesures() {
  for (const [k, circuit] of arrivees()) {
    const a = st.actors[k];
    if (!a) { console.log(k.padEnd(10), circuit.padEnd(14), 'pas de moniteur'); continue; }
    const d = await rpc('dump', a, 1, 1, ['mCalculatedItemsPerMinute', 'mSnappedSplineBuildable']);
    console.log(k.padEnd(10), circuit.padEnd(14), String(d.mCalculatedItemsPerMinute).padStart(5), '/min');
  }
}

(async () => {
  const ph = { pose: poser, mesures }[argv[0]];
  if (!ph) throw new Error('phase : pose [--dry] | mesures');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
