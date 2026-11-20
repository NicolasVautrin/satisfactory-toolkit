// Pile de tuyaux sur supports empilables le long d'un axe (utilisateur, 31/10/2026 : « il va falloir que tu apprennes a
// stacker les pipes aussi », « on est sense faire 5 modules rocket fuel ici, si c'est pas plus propre on va pas s'en
// sortir », « il faut vraiment raisonner en terme de couloir de distribution », « go ecris pile-tuyaux ») : meme principe
// que pile-convoyeurs.js, plusieurs lignes sur les memes colonnes, une par etage ; une ligne entre dans la pile a une
// colonne (depuis un connecteur) et en sort a une autre (vers un connecteur), chaque ligne garde son etage.
// Faits du jeu (essai du 31/10/2026 au bord ouest des modules de carburant, deux colonnes de 3 etages et une suite) :
//  - support empilable Recipe_PipeSupportStackable_C : accroche SnapOnly0 3,75 m au-dessus du pied, tournee dans le cap
//    du support ; empiler : buildAim vise le haut du support du dessous (onActor) -> le nouveau 2 m plus haut, meme cap ;
//  - le tuyau se raccorde face a face a l'accroche : le support est tourne CONTRE le sens de marche (yawAt). Tourne dans
//    le sens de marche, chaque tuyau depasse le support d'un metre et revient en boucle (couloir est du carburant,
//    31/10/2026 : 24 m de tuyau pour 20 m ; « c'est quoi ca ? » de l'utilisateur sur la capture du noeud) ;
//  - tuyau : belt (recette de tuyau) d'un connecteur, ou du bout libre du tuyau precedent, au SnapOnly0 du support
//    suivant ; les deux bouts s'accrochent, deux tuyaux qui se suivent se raccordent a l'accroche ;
//  - seul refus : degagement souple des supports voisins (FGCDEncroachingSoftClearance), accepte seul apres un essai a
//    blanc sans autre refus.
// Un tuyau n'a pas de pente imposee : pas de controle de pente, seulement la portee (56 m au plus) et les obstacles.
//
// Plan (JSON) : { "nom", "colonnes": [{ "x", "y", "socle"?, "base"? }], "lignes": [{ "id", "etage", "de": "<acteur>.<connecteur>",
//   "entree": <colonne>, "sortie": <colonne>, "a": "<acteur>.<connecteur>" }] }
//   colonnes dans le sens de marche ; socle : supports vides sous l'etage 1 (passer au-dessus d'une ligne existante) ;
//   base : hauteur (uu) du pied du premier support, pose en l'air (sinon au sol, lu sur le relief).
//   Ligne a contre-sens : entree > sortie. D'une pile a l'autre : "a": "pile:<plan.json>" (le dernier tuyau s'accroche
//   a la colonne d'entree de la meme ligne dans l'autre pile, a son etage) ; "de": "pile:<plan.json>" (la ligne repart
//   du dernier tuyau de la meme ligne dans l'autre pile).
// node pile-tuyaux.js <plan.json> axe|colonnes|tuyaux|verifie [--dry] [--ligne <id>] [--recette <tuyau>] [--zone]
//   --zone : colonnes et tuyaux poses avec l'emprise de la pile chargee en jeu (pile au sol loin du joueur) ;
//   plan trace par tracer-tuyau.js (A* en base geographique) plutot que colonne par colonne a la main
//   axe      : controle hors du jeu (relief et batiments releves par tracer.js) : colonnes libres, portee et obstacles
//              des tuyaux de chaque etage, tuyaux d'entree et de sortie ;
//   colonnes : supports de chaque colonne, du pied a son etage le plus haut ;
//   tuyaux   : troncons de chaque ligne, du connecteur de depart a celui d'arrivee ;
//   verifie  : raccords de chaque ligne, bout a bout.
// Etat : plans/pile-tuyaux-<nom>-state.json ; chaque phase reprend ou elle s'est arretee.
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const T = require('./tracer');

const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv[i + 1]; };
const DRY = argv.includes('--dry');
const [planFile, phase] = argv;
const SUPPORT = 'Recipe_PipeSupportStackable_C';
const PIPE = opt('recette', 'Recipe_PipelineMK2_C');
const LEVEL = 200, SNAP = 375; // etage de 2 m ; accroche 3,75 m au-dessus du pied du support
const SOFT = 'FGCDEncroachingSoftClearance', CLEAR = 30, PORTEE = 5600;
const full = (a) => (a.includes('/') ? a : PRE + a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r0 = (p) => `(${Math.round(p.x)} ; ${Math.round(p.y)} ; ${(p.z / 100).toFixed(1)} m)`;
const conn = (ref) => { const i = ref.lastIndexOf('.'); return { path: full(ref.slice(0, i)), name: ref.slice(i + 1) }; };

if (!planFile || !phase) throw new Error('usage : node pile-tuyaux.js <plan.json> axe|colonnes|tuyaux|verifie [--dry] [--ligne <id>]');
const plan = JSON.parse(fs.readFileSync(path.resolve(__dirname, planFile), 'utf8'));
const C = plan.colonnes, L = plan.lignes;
for (const l of L) if (!(l.entree >= 0 && l.sortie >= 0 && l.entree < C.length && l.sortie < C.length && l.etage >= 1)) throw new Error('ligne ' + l.id + ' : entree, sortie ou etage hors de la pile');
const sens = (l) => (l.sortie >= l.entree ? 1 : -1);
const chaine = (ref) => typeof ref === 'string' && ref.startsWith('pile:');
const autre = (ref) => {
  const p = JSON.parse(fs.readFileSync(path.resolve(path.dirname(path.resolve(__dirname, planFile)), ref.slice(5)), 'utf8'));
  const f = path.join(__dirname, 'pile-tuyaux-' + p.nom + '-state.json');
  return { plan: p, st: fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { colonnes: [], lignes: {} } };
};
const lo = (l) => Math.min(l.entree, l.sortie), hi = (l) => Math.max(l.entree, l.sortie);
const SF = path.join(__dirname, 'pile-tuyaux-' + plan.nom + '-state.json');
const st = fs.existsSync(SF) ? JSON.parse(fs.readFileSync(SF, 'utf8')) : { colonnes: [], lignes: {} };
const save = () => { if (!DRY) fs.writeFileSync(SF, JSON.stringify(st, null, 1)); };

// sens de marche a une colonne : de la precedente a la suivante (pile d'une seule colonne : son champ dir, { x, y })
function dirAt(j) {
  if (C.length === 1) { if (!C[0].dir) throw new Error('pile d\'une colonne sans dir'); return C[0].dir; }
  const a = C[Math.max(0, j - 1)], b = C[Math.min(C.length - 1, j + 1)];
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
}
// cap des supports : contre le sens de marche (voir l'en-tete)
const yawAt = (j) => { const d = dirAt(j); return (Math.atan2(d.y, d.x) * 180) / Math.PI + 180; };
const socle = (j) => C[j].socle || 0;
const linesAt = (j) => L.filter((l) => lo(l) <= j && j <= hi(l));
const linesOn = (j) => L.filter((l) => lo(l) <= j && j + 1 <= hi(l));
const height = (j) => socle(j) + Math.max(0, ...linesAt(j).map((l) => l.etage));
const groundAt = async (x, y) => (await call('relief', x, y, 1, 1, 100, 30000, -5000)).z[0];
const freeEnd = async (pipe) => (await call('connections', pipe)).find((c) => /PipelineConnection/.test(c.name) && !c.connected);

// --- axe : controle hors du jeu ---------------------------------------------------------------------------------------
async function axe() {
  const xs = C.map((c) => c.x), ys = C.map((c) => c.y);
  const box = { x0: Math.min(...xs) - 3000, x1: Math.max(...xs) + 3000, y0: Math.min(...ys) - 3000, y1: Math.max(...ys) + 3000 };
  const R = await T.relief(box, 400);
  const own = new Set([].concat(...st.colonnes, ...Object.values(st.lignes)).filter(Boolean).map(short));
  const W = { box, relief: R };
  W.near = T.index(await T.obstacles(box, own));
  const g = C.map((c) => (c.base != null ? c.base : T.hAt(R, c.x, c.y)));
  const z = (j, etage) => g[j] + SNAP + LEVEL * (socle(j) + etage - 1);
  let bad = 0;
  for (let j = 0; j < C.length; j++) {
    const top = g[j] + SNAP + LEVEL * (height(j) - 1) + 100;
    // 20 cm au-dessus du pied : ce qui porte le support (fondation sous un pied pose par "base") n'est pas un obstacle
    // (12/11/2026, conduite acide-h3-nuke posee sur une ligne de fondations : toutes les colonnes signalees a tort)
    const h = T.hitColumn(W, C[j].x, C[j].y, g[j] + 20, top, Infinity);
    const on = linesOn(j);
    let why = null;
    if (j + 1 < C.length && on.length) {
      const a = C[j], b = C[j + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len > PORTEE) why = 'portee de ' + Math.round(len / 100) + ' m (56 au plus)';
      const etages = [...new Set(on.map((l) => l.etage))], low = Math.min(...etages);
      for (let s = 1; !why && s < Math.ceil(len / 200); s++) {
        const t = s / Math.ceil(len / 200), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        const z1 = z(j, low) + (z(j + 1, low) - z(j, low)) * t;
        if (T.hAt(R, x, y) > z1 - CLEAR) why = 'relief en ' + Math.round(x) + ',' + Math.round(y);
        for (const e of etages) {
          if (why) break;
          const ze = z(j, e) + (z(j + 1, e) - z(j, e)) * t, o = T.hitColumn(W, x, y, ze - 60, ze + 100, Infinity);
          if (o) why = o + ' en ' + Math.round(x) + ',' + Math.round(y) + ' a l\'etage ' + e + ' (' + (ze / 100).toFixed(0) + ' m)';
        }
      }
    }
    if (h || why) bad++;
    console.log(('c' + j).padEnd(4), String(Math.round(C[j].x)).padStart(7), String(Math.round(C[j].y)).padStart(7), 'pied', (g[j] / 100).toFixed(1).padStart(6), 'm',
      height(j), 'supports', socle(j) ? '(socle ' + socle(j) + ')' : '', '| etages', linesAt(j).map((l) => l.etage + ':' + l.id).join(' '),
      h ? '| COLONNE : ' + h : '', why ? '| VERS c' + (j + 1) + ' : ' + why : '');
  }
  // tuyaux d'entree et de sortie : courbe d'Hermite du connecteur a l'accroche (tangentes de la longueur de la corde) ;
  // les batiments des deux bouts ne comptent pas
  const curve = (p0, d0, p1, d1, skip) => {
    const len = Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
    const Wc = { box, relief: R, near: (x, y) => W.near(x, y).filter((o) => !skip.has(o.what)) };
    let why = null;
    const n = Math.max(4, Math.ceil(len / 100));
    for (let s = 0; s <= n && !why; s++) {
      const t = s / n, t2 = t * t, t3 = t2 * t, hh = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
      const q = { x: hh[0] * p0.x + hh[1] * d0.x * len + hh[2] * p1.x + hh[3] * d1.x * len, y: hh[0] * p0.y + hh[1] * d0.y * len + hh[2] * p1.y + hh[3] * d1.y * len, z: hh[0] * p0.z + hh[2] * p1.z };
      if (t * len < 100 || (1 - t) * len < 100) continue;
      if (T.hAt(R, q.x, q.y) > q.z - CLEAR) why = 'relief en ' + Math.round(q.x) + ',' + Math.round(q.y);
      else { const o = T.hitColumn(Wc, q.x, q.y, q.z - 60, q.z + 100, Infinity); if (o) why = o + ' en ' + Math.round(q.x) + ',' + Math.round(q.y); }
    }
    return { len, why };
  };
  const snapPos = (j, etage) => ({ x: C[j].x, y: C[j].y, z: z(j, etage) });
  for (const l of L) {
    for (const [label, ref, j, out] of [['entree', l.de, l.entree, true], ['sortie', l.a, l.sortie, false]]) {
      if (chaine(ref)) { console.log(('ligne ' + l.id).padEnd(10), label.padEnd(7), 'c' + j, '| raccord a', ref); continue; }
      const c = conn(ref);
      const k = (await call('connections', c.path)).find((x) => x.name === c.name);
      if (!k) { bad++; console.log(l.id, label, ': connecteur introuvable', ref); continue; }
      if (k.connected) { bad++; console.log(l.id, label, ': connecteur deja pris', ref); continue; }
      const skip = new Set([short(c.path)]);
      const r = out ? curve(k.location, k.normal, snapPos(j, l.etage), dirAt(j), skip)
        : curve(snapPos(j, l.etage), dirAt(j), k.location, { x: -k.normal.x, y: -k.normal.y }, skip);
      if (r.why || r.len > PORTEE) bad++;
      console.log(('ligne ' + l.id).padEnd(10), label.padEnd(7), 'c' + j, 'etage', l.etage, '|', (r.len / 100).toFixed(1), 'm',
        r.len > PORTEE ? '| TROP LONG (56 m au plus)' : '', r.why ? '| ' + r.why : '');
    }
  }
  console.log(bad ? bad + ' probleme(s)' : 'axe libre');
}

// --- colonnes ---------------------------------------------------------------------------------------------------------
// --zone (13/11/2026, conduite d'azote de 1,3 km tracee par tracer-tuyau.js, jusqu'a 1,25 km du joueur) : emprise de la
// pile chargee en jeu par une source de streaming le temps de la pose (pieds au sol loin du joueur : sol lu et pose sur un
// relief charge ; regle de l'utilisateur : charger une zone seulement pour poser au sol loin du joueur)
async function avecZone(fn) {
  if (!argv.includes('--zone') || DRY && !argv.includes('--zone-essai')) return fn();
  const xs = C.map((c) => c.x), ys = C.map((c) => c.y);
  const src = await T.loadArea({ x0: Math.min(...xs) - 2000, y0: Math.min(...ys) - 2000, x1: Math.max(...xs) + 2000, y1: Math.max(...ys) + 2000 });
  try { return await fn(); } finally { if (src && src.length) await call('streamingSourceRemove', src); }
}
async function colonnes() {
  return avecZone(colonnesPose);
}
async function colonnesPose() {
  for (let j = 0; j < C.length; j++) {
    const col = (st.colonnes[j] = st.colonnes[j] || []);
    const n = height(j);
    etiquettes('pile-tuyaux:' + plan.nom, 'role:support-tuyaux', 'colonne:' + j);
    for (let i = col.length; i < n; i++) {
      let at, aim = null;
      if (i === 0) at = { x: C[j].x, y: C[j].y, z: C[j].base != null ? C[j].base : await groundAt(C[j].x, C[j].y) };
      else {
        const top = (await call('pose', col[i - 1])).location.z + LEVEL;
        aim = { x: C[j].x, y: C[j].y, z: top };
      }
      const essai = (o) => (aim ? call('buildAim', SUPPORT, { x: aim.x, y: aim.y, z: aim.z + 1000 }, aim, Object.assign({ onActor: col[i - 1] }, o))
        : call('build', SUPPORT, at, yawAt(j), Object.assign({ ignore: C[j].base != null ? ['FGCDInvalidFloor'] : [] }, o)));
      let r = await essai({ dryRun: true });
      const other = (r.blocking || []).filter((d) => d !== SOFT && d !== 'FGCDInvalidFloor');
      const label = 'c' + j + ' support ' + (i + 1) + '/' + n;
      if (other.length) { console.log(label.padEnd(20), 'refuse', JSON.stringify(r.blocking)); if (DRY) break; throw new Error(label + ' : refuse ' + JSON.stringify(other)); }
      if (DRY) { console.log(label.padEnd(20), 'essai', JSON.stringify(r.blocking || [])); break; }
      const ign = [SOFT].concat(C[j].base != null || aim ? ['FGCDInvalidFloor'] : []);
      r = await essai(aim ? { ignore: ign } : { ignore: ign });
      console.log(label.padEnd(20), r.built ? 'construit ' + short(r.actor) : 'NON construit', r.blocking && r.blocking.length ? JSON.stringify(r.blocking) : '');
      if (!r.built) throw new Error(label + ' : non construit');
      if (i > 0) {
        const p = await call('pose', r.actor), below = await call('pose', col[i - 1]);
        if (Math.abs(p.location.z - below.location.z - LEVEL) > 5 || Math.abs(p.rotation.yaw - below.rotation.yaw) > 0.5) throw new Error(label + ' : pas empile (pied ' + r0(p.location) + ', cap ' + Math.round(p.rotation.yaw) + ')');
      }
      col.push(r.actor); save();
    }
  }
  console.log('colonnes posees :', st.colonnes.filter((c, j) => c && c.length === height(j)).length, '/', C.length);
}

// --- tuyaux -----------------------------------------------------------------------------------------------------------
// troncons d'une ligne : [depart -> colonne d'entree] (sauf ligne repartant d'une autre pile), colonne -> colonne,
// colonne de sortie -> arrivee (connecteur, ou colonne d'entree de la meme ligne dans l'autre pile)
const nTroncons = (l) => Math.abs(l.sortie - l.entree) + (chaine(l.de) ? 0 : 1) + 1;
async function tuyaux() {
  for (const l of L.filter((x) => !opt('ligne') || x.id === opt('ligne'))) {
    const segs = (st.lignes[l.id] = st.lignes[l.id] || []);
    const s = sens(l), n = Math.abs(l.sortie - l.entree), cin = chaine(l.de), total = nTroncons(l);
    etiquettes('pile-tuyaux:' + plan.nom, 'circuit:' + l.id, 'role:pile-tuyaux');
    for (let k = segs.length; k < total; k++) {
      let from;
      if (k > 0) from = { path: segs[k - 1], name: (await freeEnd(segs[k - 1])).name };
      else if (cin) {
        const prev = (autre(l.de).st.lignes[l.id] || []).slice(-1)[0];
        if (!prev) throw new Error('ligne ' + l.id + ' : aucun troncon dans ' + l.de + ' (poser cette pile d\'abord)');
        from = { path: prev, name: (await freeEnd(prev)).name };
      } else from = conn(l.de);
      const rg = cin ? k + 1 : k;
      let to, cible;
      if (rg <= n) {
        const j = l.entree + s * rg, sup = st.colonnes[j] && st.colonnes[j][socle(j) + l.etage - 1];
        if (!sup) throw new Error('ligne ' + l.id + ' : colonne c' + j + ' sans etage ' + l.etage + ' (phase colonnes)');
        to = { path: sup, name: 'SnapOnly0' }; cible = 'c' + j;
      } else if (chaine(l.a)) {
        const ob = autre(l.a), lb = ob.plan.lignes.find((x) => x.id === l.id);
        if (!lb) throw new Error('ligne ' + l.id + ' absente de ' + l.a);
        const cb = ob.plan.colonnes[lb.entree], sup = ob.st.colonnes[lb.entree] && ob.st.colonnes[lb.entree][(cb.socle || 0) + lb.etage - 1];
        if (!sup) throw new Error('ligne ' + l.id + ' : colonne d\'entree de ' + l.a + ' non posee');
        to = { path: sup, name: 'SnapOnly0' }; cible = ob.plan.nom + ' c' + lb.entree;
      } else { to = conn(l.a); cible = 'arrivee'; }
      const label = l.id + ' ' + (k === 0 && !cin ? 'depart' : 'c' + (l.entree + s * (rg - 1))) + ' > ' + cible;
      const pre = await call('belt', PIPE, from.path, from.name, to, { dryRun: true });
      const other = (pre.blocking || []).filter((d) => d !== SOFT);
      if (other.length) throw new Error(label + ' : refuse ' + JSON.stringify(other));
      if (DRY) { console.log(label.padEnd(26), 'essai', JSON.stringify(pre.blocking || [])); break; }
      const r = await call('belt', PIPE, from.path, from.name, to, { ignore: [SOFT] });
      console.log(label.padEnd(26), r.built ? 'construit ' + short(r.actor) : 'NON construit', JSON.stringify(pre.blocking || []));
      if (!r.built) throw new Error(label + ' : non construit');
      if (!r.snapped || r.snapped.some((x) => x === null)) throw new Error(label + ' : bout non accroche ' + JSON.stringify(r.snapped));
      segs.push(r.actor); save();
      await sleep(300);
    }
  }
}

// --- verifie ----------------------------------------------------------------------------------------------------------
async function verifie() {
  let bad = 0;
  for (const l of L) {
    const segs = st.lignes[l.id] || [];
    const total = nTroncons(l);
    const pb = [];
    if (segs.length < total) pb.push((total - segs.length) + ' troncon(s) manquant(s)');
    for (const b of segs) {
      const cs = await call('connections', b);
      // le bout du dernier troncon d'une ligne chainee en sortie attend la pile suivante
      for (const c of cs) if (/PipelineConnection/.test(c.name) && !c.connected && !(b === segs[segs.length - 1] && (segs.length < total || chaine(l.a)))) pb.push(short(b) + '.' + c.name + ' libre');
    }
    if (!chaine(l.de)) { const d = conn(l.de); if (!(await call('connections', d.path)).find((c) => c.name === d.name).connected) pb.push('depart ' + d.name + ' libre'); }
    if (!chaine(l.a) && segs.length === total) { const a = conn(l.a); if (!(await call('connections', a.path)).find((c) => c.name === a.name).connected) pb.push('arrivee ' + a.name + ' libre'); }
    if (pb.length) bad++;
    console.log(('ligne ' + l.id).padEnd(12), 'etage', l.etage, '|', segs.length + '/' + total, 'troncons |', pb.length ? pb.join(', ') : 'raccordee de bout en bout');
  }
  console.log(bad ? bad + ' ligne(s) a reprendre' : 'toutes les lignes raccordees');
}

(async () => {
  const ph = { axe, colonnes, tuyaux: () => avecZone(tuyaux), verifie }[phase];
  if (!ph) throw new Error('phase : axe | colonnes | tuyaux | verifie');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
