// Pile de convoyeurs sur poteaux empilables le long d'un axe (utilisateur, 24/10/2026 : « il faut vraiment que tu
// apprennes a utiliser les stack de convoyeur », puis 25/10 : « ecris l'outil et mets les trois en pile ») : plusieurs
// lignes sur les memes colonnes, une par etage. Une ligne entre dans la pile a une colonne (depuis un connecteur) et en
// sort a une autre (vers un connecteur) ; chaque ligne garde son etage : aucun croisement a gerer.
// Faits du jeu (essai du 25/10/2026 au pied de la falaise de S13 E101, pile existante en (-100 745 ; 46 636)) :
//  - poteau empilable : 2 m par etage, point d'accroche (SnapOnly0) 3 m au-dessus de sa base, tourne dans le sens de
//    marche ; deux convoyeurs se raccordent l'un a l'autre a l'accroche, le poteau ne fait que porter ;
//  - empiler : point touche fabrique sur le poteau du dessous (AFGStackablePoleHologram::TrySnapToActor : le nouveau a sa
//    position + 2 m, meme rotation) ; un rayon reel ne le touche pas loin du joueur (pas de collision) : le poteau se
//    posait debout sur le sommet du premier, au cap 0 ;
//  - accrocher un convoyeur a un etage : point touche fabrique sur le poteau de l'etage, 30 cm avant l'accroche du cote
//    d'arrivee ;
//  - degagement souple des poteaux de la pile (FGCDEncroachingSoftClearance) : le convoyeur ne fait ignorer que les
//    batiments de ses deux accroches (AFGConveyorBeltHologram::GetIgnoredClearanceActors), ni le poteau d'ou il part
//    (accroche au bout du troncon precedent), ni l'etage au-dessus de son arrivee. Accepte seul, apres verification a
//    blanc qu'aucun autre refus ne s'y ajoute.
//
// Plan (JSON) : { "nom", "colonnes": [{ "x", "y", "socle"?, "base"? }], "lignes": [{ "id", "etage", "de": "<acteur>.<connecteur>",
//   "entree": <colonne>, "sortie": <colonne>, "a": "<acteur>.<connecteur>", "plan"?: ["<cle>", ...] }] }
//   plan : lignes du plan de la carte portees (cles de plan.js, ex. Uranium:S52O76>S165O195 ; [] : ligne interne) ; chaque
//   troncon recoit l'etiquette ligne:<cle> (plan.js etiqueter les pose sur les bouts)
//   colonnes dans le sens de marche (accroches tournees de la precedente vers la suivante) ; socle : poteaux vides sous
//   l'etage 1, pour passer au-dessus d'une ligne existante ; base : hauteur (uu) du pied du premier poteau, pose en l'air
//   (couloir principal du nucleaire, 30/10/2026 : pile a 48-88 m au-dessus de l'eau, sans colonne depuis le sol).
//   Ligne a contre-sens : entree > sortie (la ligne parcourt les colonnes de la derniere vers la premiere).
//   "a": "vide" : la ligne finit sur sa colonne de sortie (consommateurs sur ses troncons, par repartiteurs).
//   Lignes d'une pile a l'autre : "a": "pile:<plan.json>" (le dernier troncon s'accroche a la colonne d'entree de la meme
//   ligne dans l'autre pile, a son etage) ; "de": "pile:<plan.json>" (la ligne repart du dernier troncon de la meme ligne
//   dans l'autre pile, deja accroche a sa colonne d'entree).
// node pile-convoyeurs.js <plan.json> axe|colonnes|convoyeurs|retire|verifie [--dry] [--ligne <id>] [--recette <convoyeur>]
//   axe        : controle hors du jeu, sur le relief et les batiments releves par tracer.js : pente entre colonnes,
//                etage le plus bas degage du relief, colonnes et convoyeurs de tous les etages libres de batiments et de
//                surplombs (un convoyeur etranger a un etage d'ecart passe) ;
//   colonnes   : poteaux de chaque colonne, du sol a son etage le plus haut ;
//   convoyeurs : troncons de chaque ligne, du connecteur de depart a celui d'arrivee ;
//   retire     : (--ligne obligatoire) demonte les troncons de la ligne, puis les poteaux au-dessus de l'etage le plus
//                haut du plan ; pour changer une ligne d'etage : plan modifie, retire, colonnes, convoyeurs ;
//   verifie    : raccords de chaque ligne, bout a bout.
// Etat : plans/pile-<nom>-state.json (poteaux par colonne, troncons par ligne) ; chaque phase reprend ou elle s'est arretee.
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
const POLE = 'Recipe_ConveyorPoleStackable_C';
const BELT = opt('recette', 'Recipe_ConveyorBeltMk6_C');
const LEVEL = 200, SNAP = 300; // etage de 2 m ; accroche 3 m au-dessus de la base du poteau
const SOFT = 'FGCDEncroachingSoftClearance';
const SLOPE = 0.55, CLEAR = 30; // memes regles que tracer.js (BELT.SLOPE, BELT.CLEAR)
const full = (a) => (a.includes('/') ? a : PRE + a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r0 = (p) => `(${Math.round(p.x)} ; ${Math.round(p.y)} ; ${(p.z / 100).toFixed(1)} m)`;
// raccords du couloir principal (couloir-principal.js) : "couloir:<cle>.<role>" -> "<acteur>.<connecteur>", table refs de
// son etat, remplie a la pose de chaque piece (repartiteurs, relais d'arrivee des entrees)
const COULOIR = path.join(__dirname, 'couloir-principal-state.json');
const resoudre = (ref) => {
  if (!ref.startsWith('couloir:')) return ref;
  const r = fs.existsSync(COULOIR) && (JSON.parse(fs.readFileSync(COULOIR, 'utf8')).refs || {})[ref.slice(8)];
  if (!r) throw new Error('raccord ' + ref + ' : piece pas encore posee (couloir-principal.js)');
  return r;
};
const conn = (ref) => { ref = resoudre(ref); const i = ref.lastIndexOf('.'); return { path: full(ref.slice(0, i)), name: ref.slice(i + 1) }; };

if (!planFile || !phase) throw new Error('usage : node pile-convoyeurs.js <plan.json> axe|colonnes|convoyeurs|retire|verifie [--dry] [--ligne <id>]');
const plan = JSON.parse(fs.readFileSync(path.resolve(__dirname, planFile), 'utf8'));
const C = plan.colonnes, L = plan.lignes;
for (const l of L) if (!(l.entree >= 0 && l.sortie >= 0 && l.entree < C.length && l.sortie < C.length && l.etage >= 1)) throw new Error('ligne ' + l.id + ' : entree, sortie ou etage hors de la pile');
// lignes a contre-sens et lignes chainees a une autre pile
// sens d'une ligne dans sa pile ; ligne d'une seule colonne (entree = sortie) : champ « sens » (-1 : a contre-sens), sinon
// dans le sens de la pile (sorties de N146 vers le nucleaire nord-est, 02/12/2026 : ligne enchainee du canyon a c6 du tronc
// et repartant de c6 vers l'entree, a contre-sens)
const sens = (l) => (l.entree === l.sortie && l.sens ? Math.sign(l.sens) : l.sortie >= l.entree ? 1 : -1);
// sens de marche d'une ligne a une colonne
const dirL = (j, l) => { const d = dirAt(j), s = sens(l); return { x: s * d.x, y: s * d.y }; };
const chaine = (ref) => typeof ref === 'string' && ref.startsWith('pile:');
// ligne qui part a vide de sa colonne d'entree ("de": "vide") : premier troncon accroche au poteau, les sources la rejoignent par des
// fusionneurs poses sur ses troncons (utilisateur, 30/11/2026 : « prolonge le couloir », ligne de fer du tronc partie de c2)
const vide = (ref) => ref === 'vide';
const autre = (ref) => {
  const p = JSON.parse(fs.readFileSync(path.resolve(path.dirname(path.resolve(__dirname, planFile)), ref.slice(5)), 'utf8'));
  const f = path.join(__dirname, 'pile-' + p.nom + '-state.json');
  return { plan: p, st: fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { colonnes: [], lignes: {} } };
};
const lo = (l) => Math.min(l.entree, l.sortie), hi = (l) => Math.max(l.entree, l.sortie);
const SF = path.join(__dirname, 'pile-' + plan.nom + '-state.json');
const st = fs.existsSync(SF) ? JSON.parse(fs.readFileSync(SF, 'utf8')) : { colonnes: [], lignes: {} };
const save = () => { if (!DRY) fs.writeFileSync(SF, JSON.stringify(st, null, 1)); };

// sens de marche a une colonne : de la precedente a la suivante
// (pile d'une seule colonne : son champ dir, { x, y })
function dirAt(j) {
  if (C.length === 1) { if (!C[0].dir) throw new Error('pile d\'une colonne sans dir'); return C[0].dir; }
  const a = C[Math.max(0, j - 1)], b = C[Math.min(C.length - 1, j + 1)];
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
}
const yawAt = (j) => { const d = dirAt(j); return (Math.atan2(d.y, d.x) * 180) / Math.PI; };
const socle = (j) => C[j].socle || 0;
// lignes presentes a une colonne, et sur le troncon j -> j + 1
const linesAt = (j) => L.filter((l) => lo(l) <= j && j <= hi(l));
const linesOn = (j) => L.filter((l) => lo(l) <= j && j + 1 <= hi(l));
// poteaux d'une colonne : socle + etage le plus haut qui y passe
const height = (j) => socle(j) + Math.max(0, ...linesAt(j).map((l) => l.etage));
const groundAt = async (x, y) => (await call('relief', x, y, 1, 1, 100, 30000, -5000)).z[0];
const snapOf = async (pole) => (await call('connections', pole)).find((c) => c.name === 'SnapOnly0');
const freeEnd = async (belt) => (await call('connections', belt)).find((c) => /ConveyorAny1/.test(c.name));

// --- axe : controle hors du jeu ---------------------------------------------------------------------------------------
async function axe() {
  const xs = C.map((c) => c.x), ys = C.map((c) => c.y);
  const box = { x0: Math.min(...xs) - 3000, x1: Math.max(...xs) + 3000, y0: Math.min(...ys) - 3000, y1: Math.max(...ys) + 3000 };
  const R = await T.relief(box, 400);
  // la pile deja posee ne compte pas comme obstacle, ni les pieces a demonter avant la pose (--ignorer <etat.json> : son
  // champ ignorer, noms courts ; couloir-principal.js les y ecrit)
  const own = new Set([].concat(...st.colonnes, ...Object.values(st.lignes)).filter(Boolean).map(short));
  if (opt('ignorer')) for (const n of JSON.parse(fs.readFileSync(path.resolve(__dirname, opt('ignorer')), 'utf8')).ignorer || []) own.add(n);
  const W = { box, relief: R };
  W.near = T.index(await T.obstacles(box, own));
  // Convoyeurs etrangers entre deux colonnes : refuses a moins d'un etage de la ligne, acceptes a un etage d'ecart (ecart
  // normal de la pile). Le tube de tracer.js (1 m + 50 cm de marge, teste de 60 cm sous la ligne a 1 m au-dessus)
  // attrapait un convoyeur 2 m plus bas : faux refus du 12/11/2026, soufre-4 a l'etage 24 du tronc au-dessus de la
  // sortie des dissipateurs de m3 (92 m, entre c22 et c23), ou le jeu n'oppose que le degagement souple (essai a blanc).
  const estConvoyeur = (o) => o.kind === 'seg' && /ConveyorBelt/.test(o.what);
  const Wsc = { box, relief: R, near: (x, y) => W.near(x, y).filter((o) => !estConvoyeur(o)) };
  const convoyeurEtranger = (x, y, ze) => {
    for (const o of W.near(x, y)) {
      if (!estConvoyeur(o)) continue;
      const ab = { x: o.b.x - o.a.x, y: o.b.y - o.a.y }, L2 = ab.x * ab.x + ab.y * ab.y;
      const t = L2 ? Math.max(0, Math.min(1, ((x - o.a.x) * ab.x + (y - o.a.y) * ab.y) / L2)) : 0;
      const pz = o.a.z + (o.b.z - o.a.z) * t;
      // 10 cm de tolerance : les points echantillonnes d'un convoyeur a plat ne tombent pas pile sur sa hauteur
      if (Math.hypot(x - o.a.x - ab.x * t, y - o.a.y - ab.y * t) <= o.r + 50 && Math.abs(pz - ze) < LEVEL - 10) return o.what;
    }
    return null;
  };
  const g = C.map((c) => (c.base != null ? c.base : T.hAt(R, c.x, c.y)));
  const z = (j, etage) => g[j] + SNAP + LEVEL * (socle(j) + etage - 1);
  let bad = 0;
  for (let j = 0; j < C.length; j++) {
    const top = g[j] + SNAP + LEVEL * (height(j) - 1) + 100;
    const h = T.hitColumn(W, C[j].x, C[j].y, g[j], top, Infinity);
    const on = linesOn(j);
    let why = null;
    if (j + 1 < C.length && on.length) {
      const lo = Math.min(...on.map((l) => l.etage)), hi = Math.max(...on.map((l) => l.etage));
      const a = C[j], b = C[j + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len > 5600) why = 'portee de ' + Math.round(len / 100) + ' m (56 au plus)';
      else if (Math.abs(z(j + 1, lo) - z(j, lo)) / len > SLOPE) why = 'pente ' + (Math.abs(z(j + 1, lo) - z(j, lo)) / len).toFixed(2);
      // convoyeur par convoyeur (un etage vide laisse passer une ligne existante en travers de la pile)
      const etages = [...new Set(on.map((l) => l.etage))];
      for (let s = 1; !why && s < Math.ceil(len / 200); s++) {
        const t = s / Math.ceil(len / 200), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        const z1 = z(j, lo) + (z(j + 1, lo) - z(j, lo)) * t;
        if (T.hAt(R, x, y) > z1 - CLEAR) why = 'relief en ' + Math.round(x) + ',' + Math.round(y);
        for (const e of etages) {
          if (why) break;
          const ze = z(j, e) + (z(j + 1, e) - z(j, e)) * t;
          const o = T.hitColumn(Wsc, x, y, ze - 60, ze + 100, Infinity) || convoyeurEtranger(x, y, ze);
          if (o) why = o + ' en ' + Math.round(x) + ',' + Math.round(y) + ' a l\'etage ' + e + ' (' + (ze / 100).toFixed(0) + ' m)';
        }
      }
    }
    if (h || why) bad++;
    console.log(('c' + j).padEnd(4), String(Math.round(C[j].x)).padStart(7), String(Math.round(C[j].y)).padStart(7), 'sol', (g[j] / 100).toFixed(1).padStart(6), 'm',
      height(j), 'poteaux', socle(j) ? '(socle ' + socle(j) + ')' : '', '| etages', linesAt(j).map((l) => l.etage + ':' + l.id).join(' '),
      h ? '| COLONNE : ' + h : '', why ? '| VERS c' + (j + 1) + ' : ' + why : '');
  }
  // entrees et sorties de pile : un convoyeur entre le connecteur et l'accroche de la colonne, approche par une courbe
  // d'Hermite (tangentes de la longueur de la corde, dans le sens de marche aux deux bouts) ; les batiments des deux
  // bouts ne comptent pas
  const curve = (p0, d0, p1, d1, skip) => {
    const len = Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
    const Wc = { box, relief: R, near: (x, y) => W.near(x, y).filter((o) => !skip.has(o.what)) };
    let slope = 0, why = null, prev = null;
    const n = Math.max(4, Math.ceil(len / 100)), pts = [];
    for (let s = 0; s <= n && !why; s++) {
      const t = s / n, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
      const q = { x: h[0] * p0.x + h[1] * d0.x * len + h[2] * p1.x + h[3] * d1.x * len, y: h[0] * p0.y + h[1] * d0.y * len + h[2] * p1.y + h[3] * d1.y * len, z: h[0] * p0.z + h[2] * p1.z };
      if (prev) slope = Math.max(slope, Math.abs(q.z - prev.z) / (Math.hypot(q.x - prev.x, q.y - prev.y) || 1));
      prev = q; pts.push(q);
      if (t * len < 100 || (1 - t) * len < 100) continue; // bras droits du jeu aux deux bouts
      if (T.hAt(R, q.x, q.y) > q.z - CLEAR) why = 'relief en ' + Math.round(q.x) + ',' + Math.round(q.y);
      else { const o = T.hitColumn(Wc, q.x, q.y, q.z - 60, q.z + 100, Infinity); if (o) why = o + ' en ' + Math.round(q.x) + ',' + Math.round(q.y); }
    }
    return { len, slope, why, pts };
  };
  const snapPos = (j, etage) => ({ x: C[j].x, y: C[j].y, z: z(j, etage) });
  const courbes = []; // convoyeurs d'entree et de sortie, pour les croisements entre eux
  for (const l of L) {
    for (const [label, ref, j, out] of [['entree', l.de, l.entree, true], ['sortie', l.a, l.sortie, false]]) {
      if (vide(ref)) { console.log(('ligne ' + l.id).padEnd(10), label.padEnd(7), 'c' + j, '| part a vide'); continue; }
      if (chaine(ref) && out) { console.log(('ligne ' + l.id).padEnd(10), label.padEnd(7), 'c' + j, '| raccord a', ref); continue; }
      if (chaine(ref)) {
        // vers une autre pile : de l'accroche de la colonne de sortie a celle de la colonne d'entree de l'autre pile
        const ob = autre(ref), lb = ob.plan.lignes.find((x) => x.id === l.id), OC = ob.plan.colonnes;
        if (!lb || OC[lb.entree].base == null) { console.log(('ligne ' + l.id).padEnd(10), label.padEnd(7), 'c' + j, '| raccord a', ref); continue; }
        const cb = OC[lb.entree], a = OC[Math.max(0, lb.entree - 1)], b = OC[Math.min(OC.length - 1, lb.entree + 1)], s = sens(lb);
        const dl = Math.hypot(b.x - a.x, b.y - a.y) || 1, d1 = OC.length > 1 ? { x: (s * (b.x - a.x)) / dl, y: (s * (b.y - a.y)) / dl } : dirAt(j);
        const p1 = { x: cb.x, y: cb.y, z: cb.base + SNAP + LEVEL * ((cb.socle || 0) + lb.etage - 1) };
        const r = curve(snapPos(j, l.etage), dirL(j, l), p1, d1, new Set());
        courbes.push({ label: l.id + ' ' + label, pts: r.pts });
        const steep = r.slope > 0.6;
        if (r.why || steep || r.len > 5600) bad++;
        console.log(('ligne ' + l.id).padEnd(10), label.padEnd(7), 'c' + j, 'etage', l.etage, '| vers', ob.plan.nom, 'c' + lb.entree, 'etage', lb.etage, '|', (r.len / 100).toFixed(1), 'm, pente max', r.slope.toFixed(2),
          r.len > 5600 ? '| TROP LONG (56 m au plus)' : '', steep ? '| TROP RAIDE' : '', r.why ? '| ' + r.why : '');
        continue;
      }
      let c;
      try { c = conn(ref); } catch (e) { console.log(('ligne ' + l.id).padEnd(10), label.padEnd(7), 'c' + j, '|', e.message); continue; }
      const k = (await call('connections', c.path)).find((x) => x.name === c.name);
      if (!k) { bad++; console.log(l.id, label, ': connecteur introuvable', ref); continue; }
      const skip = new Set([short(c.path)]);
      // sortie d'un batiment : on part dans le sens de sa normale ; entree : on arrive a l'oppose
      const r = out ? curve(k.location, k.normal, snapPos(j, l.etage), dirL(j, l), skip)
        : curve(snapPos(j, l.etage), dirL(j, l), k.location, { x: -k.normal.x, y: -k.normal.y }, skip);
      courbes.push({ label: l.id + ' ' + label, pts: r.pts });
      const steep = r.slope > 0.6;
      if (r.why || steep || r.len > 5600) bad++;
      console.log(('ligne ' + l.id).padEnd(10), label.padEnd(7), 'c' + j, 'etage', l.etage, '|', (r.len / 100).toFixed(1), 'm, pente max', r.slope.toFixed(2),
        r.len > 5600 ? '| TROP LONG (56 m au plus)' : '', steep ? '| TROP RAIDE' : '', r.why ? '| ' + r.why : '');
    }
  }
  // croisements : deux convoyeurs d'entree ou de sortie a moins de 1,8 m l'un de l'autre (2 m entre etages d'une colonne)
  for (let a = 0; a < courbes.length; a++) for (let b = a + 1; b < courbes.length; b++) {
    let m = Infinity, at = null;
    for (const p of courbes[a].pts) for (const q of courbes[b].pts) { const d = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); if (d < m) { m = d; at = p; } }
    if (m < 180) { bad++; console.log('CROISEMENT', courbes[a].label, '/', courbes[b].label, ':', (m / 100).toFixed(1), 'm en', Math.round(at.x) + ',' + Math.round(at.y) + ',' + (at.z / 100).toFixed(0) + ' m'); }
  }
  console.log(bad ? bad + ' probleme(s)' : 'axe libre');
}

// --- colonnes ---------------------------------------------------------------------------------------------------------
async function colonnes() {
  for (let j = 0; j < C.length; j++) {
    const col = (st.colonnes[j] = st.colonnes[j] || []);
    const n = height(j);
    etiquettes('pile:' + plan.nom, 'role:poteau', 'colonne:' + j); // posees par client.js sur chaque poteau construit
    for (let i = col.length; i < n; i++) {
      let r;
      if (i === 0 && C[j].base != null) r = await call('build', POLE, { x: C[j].x, y: C[j].y, z: C[j].base }, yawAt(j), { dryRun: DRY, ignore: ['FGCDInvalidFloor'] });
      else if (i === 0) r = await call('build', POLE, { x: C[j].x, y: C[j].y, z: await groundAt(C[j].x, C[j].y) }, yawAt(j), { dryRun: DRY });
      else {
        const top = (await call('pose', col[i - 1])).location.z + SNAP;
        const vise = [{ x: C[j].x, y: C[j].y, z: top + 1000 }, { x: C[j].x, y: C[j].y, z: top }];
        r = await call('buildAim', POLE, ...vise, { onActor: col[i - 1], dryRun: DRY });
        // degagement souple seul en cause (poteau pres d'un convoyeur ou d'un relais voisin, 12/11/2026 : etage 25 du
        // tronc, colonnes 5-13) : accepte apres essai a blanc sans autre refus, comme pour les convoyeurs
        if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
          const t = await call('buildAim', POLE, ...vise, { onActor: col[i - 1], dryRun: true, ignore: [SOFT] });
          if (!(t.blocking && t.blocking.length)) { console.log('c' + j + ' poteau ' + (i + 1), 'degagement souple seul en cause, accepte'); r = DRY ? t : await call('buildAim', POLE, ...vise, { onActor: col[i - 1], ignore: [SOFT] }); }
        }
      }
      const label = 'c' + j + ' poteau ' + (i + 1) + '/' + n;
      console.log(label.padEnd(18), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai' : 'NON construit', r.blocking && r.blocking.length ? JSON.stringify(r.blocking) : '');
      if (!r.built) { if (DRY) break; throw new Error(label + ' : non construit'); }
      const p = await call('pose', r.actor);
      // un poteau qui ne s'est pas empile (cap ou hauteur) casserait toute la colonne
      if (i > 0) {
        const below = await call('pose', col[i - 1]);
        if (Math.abs(p.location.z - below.location.z - LEVEL) > 5 || Math.abs(p.rotation.yaw - below.rotation.yaw) > 0.5) throw new Error(label + ' : pas empile (base ' + r0(p.location) + ', cap ' + Math.round(p.rotation.yaw) + ')');
      }
      col.push(r.actor); save();
    }
  }
  console.log('colonnes posees :', st.colonnes.filter((c, j) => c && c.length === height(j)).length, '/', C.length);
}

// --- convoyeurs -------------------------------------------------------------------------------------------------------
// troncons d'une ligne : [depart -> colonne d'entree] (sauf ligne repartant d'une autre pile), colonne -> colonne,
// colonne de sortie -> arrivee (connecteur, ou colonne d'entree de la meme ligne dans l'autre pile)
// ligne qui finit a vide ("a": "vide", N68, 02/12/2026) : dernier troncon accroche a la colonne de sortie, les consommateurs
// la prennent par des repartiteurs poses sur ses troncons
const nTroncons = (l) => Math.abs(l.sortie - l.entree) + (chaine(l.de) || vide(l.de) ? 0 : 1) + (vide(l.a) ? 0 : 1);
// point d'accroche vise sur un poteau, du cote d'arrivee (s : sens de la ligne dans sa pile)
async function viser(pole, s) {
  const sn = await snapOf(pole);
  return { x: sn.location.x - s * sn.normal.x * 30, y: sn.location.y - s * sn.normal.y * 30, z: sn.location.z };
}
async function convoyeurs() {
  for (const l of L.filter((x) => !opt('ligne') || x.id === opt('ligne'))) {
    const segs = (st.lignes[l.id] = st.lignes[l.id] || []);
    const s = sens(l), n = Math.abs(l.sortie - l.entree), cin = chaine(l.de), total = nTroncons(l);
    // circuit : la ligne, sans le module des lignes partagees (em-u>2 -> em-u) ; ligne:<cle> pour chaque ligne du plan de
    // la carte declaree dans le champ « plan » de la ligne (plan.js, 29/11/2026)
    etiquettes('pile:' + plan.nom, 'circuit:' + l.id.replace(/>\d+$/, ''), 'role:pile', ...(l.plan || []).map((k) => 'ligne:' + k));
    for (let k = segs.length; k < total; k++) {
      let from;
      if (k > 0) from = { path: segs[k - 1], name: (await freeEnd(segs[k - 1])).name };
      else if (cin) {
        const prev = (autre(l.de).st.lignes[l.id] || []).slice(-1)[0];
        if (!prev) throw new Error('ligne ' + l.id + ' : aucun troncon dans ' + l.de + ' (poser cette pile d\'abord)');
        from = { path: prev, name: (await freeEnd(prev)).name };
      } else if (vide(l.de)) {
        const p = st.colonnes[l.entree] && st.colonnes[l.entree][socle(l.entree) + l.etage - 1];
        if (!p) throw new Error('ligne ' + l.id + ' : colonne c' + l.entree + ' sans etage ' + l.etage + ' (phase colonnes)');
        from = { path: full(p), name: 'SnapOnly0' };
      } else from = conn(l.de);
      const rg = cin || vide(l.de) ? k + 1 : k; // rang de la colonne visee dans la ligne (0 : colonne d'entree)
      let to, o = {}, cible;
      if (rg <= n) {
        const j = l.entree + s * rg, pole = st.colonnes[j] && st.colonnes[j][socle(j) + l.etage - 1];
        if (!pole) throw new Error('ligne ' + l.id + ' : colonne c' + j + ' sans etage ' + l.etage + ' (phase colonnes)');
        to = await viser(pole, s); o = { endOnActor: pole }; cible = 'c' + j;
      } else if (chaine(l.a)) {
        const ob = autre(l.a), lb = ob.plan.lignes.find((x) => x.id === l.id);
        if (!lb) throw new Error('ligne ' + l.id + ' absente de ' + l.a);
        const cb = ob.plan.colonnes[lb.entree], pole = ob.st.colonnes[lb.entree] && ob.st.colonnes[lb.entree][(cb.socle || 0) + lb.etage - 1];
        if (!pole) throw new Error('ligne ' + l.id + ' : colonne d\'entree de ' + l.a + ' non posee');
        to = await viser(pole, sens(lb)); o = { endOnActor: pole }; cible = ob.plan.nom + ' c' + lb.entree;
      } else { to = conn(l.a); cible = 'arrivee'; }
      const label = l.id + ' ' + (k === 0 && !cin && !vide(l.de) ? 'depart' : 'c' + (l.entree + s * (rg - 1))) + ' > ' + cible;
      const pre = await call('belt', BELT, from.path, from.name, to, Object.assign({ dryRun: true }, o));
      const other = (pre.blocking || []).filter((d) => d !== SOFT);
      if (other.length) throw new Error(label + ' : refuse ' + JSON.stringify(other));
      if (DRY) { console.log(label.padEnd(24), 'essai', JSON.stringify(pre.blocking || [])); break; }
      const r = await call('belt', BELT, from.path, from.name, to, Object.assign({ ignore: [SOFT] }, o));
      console.log(label.padEnd(24), r.built ? 'construit ' + short(r.actor) : 'NON construit', JSON.stringify(pre.blocking || []));
      if (!r.built) throw new Error(label + ' : non construit');
      segs.push(r.actor); save();
      await sleep(300);
    }
  }
}

// --- retire -----------------------------------------------------------------------------------------------------------
// Changer une ligne d'etage (12/11/2026, soufre-4 du tronc redescendue de 25 a 24) : plan modifie, puis retire (troncons
// de la ligne, du dernier au premier, et poteaux du haut des colonnes au-dessus de l'etage le plus haut du plan), puis
// colonnes et convoyeurs. Les poteaux ne portent que : aucun convoyeur ne s'y raccorde (accroche entre deux troncons).
async function retire() {
  const id = opt('ligne');
  if (!id) throw new Error('retire : --ligne <id> obligatoire');
  // les noms de l'etat peuvent changer au rechargement : on ne demonte que ce qui porte les etiquettes de la pile
  const garde = async (a, attendues) => {
    const t = (await call('tags', full(a))).tags || [];
    const manque = attendues.filter((e) => !t.includes(e));
    if (manque.length) throw new Error(short(a) + ' : etiquettes ' + manque.join(', ') + ' absentes (nom perime ?), rien demonte de plus');
  };
  const segs = st.lignes[id] || [];
  console.log('ligne', id, ':', segs.length, 'troncon(s) a demonter');
  for (let k = segs.length - 1; k >= 0; k--) {
    await garde(segs[k], ['pile:' + plan.nom, 'circuit:' + id.replace(/>\d+$/, '')]);
    if (DRY) { console.log('  demonterait', short(segs[k])); continue; }
    const r = await call('dismantle', full(segs[k]), true);
    console.log('  demonte', short(segs[k]), JSON.stringify(r).slice(0, 120));
    segs.pop(); save();
    await sleep(200);
  }
  for (let j = 0; j < C.length; j++) {
    const col = st.colonnes[j] || [];
    // poteaux en trop : du haut vers le bas, jusqu'a la hauteur que demande le plan
    for (let i = col.length - 1; i >= height(j); i--) {
      await garde(col[i], ['pile:' + plan.nom, 'colonne:' + j]);
      if (DRY) { console.log('  c' + j, 'demonterait le poteau', i + 1, short(col[i])); continue; }
      const r = await call('dismantle', full(col[i]), true);
      console.log('  c' + j, 'poteau', i + 1, 'demonte', short(col[i]), JSON.stringify(r).slice(0, 120));
      col.pop(); save();
      await sleep(200);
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
      for (const c of cs) if (!c.connected && !(c.name === 'ConveyorAny1' && b === segs[segs.length - 1] && (segs.length < total || chaine(l.a) || vide(l.a))) && !(c.name === 'ConveyorAny0' && b === segs[0] && vide(l.de))) pb.push(short(b) + '.' + c.name + ' libre');
    }
    if (!chaine(l.de) && !vide(l.de)) { const d = conn(l.de); if (!(await call('connections', d.path)).find((c) => c.name === d.name).connected) pb.push('depart ' + d.name + ' libre'); }
    if (!chaine(l.a) && !vide(l.a) && segs.length >= total) { const a = conn(l.a); if (!(await call('connections', a.path)).find((c) => c.name === a.name).connected) pb.push('arrivee ' + a.name + ' libre'); }
    if (pb.length) bad++;
    console.log(('ligne ' + l.id).padEnd(12), 'etage', l.etage, '|', segs.length + '/' + total, 'troncons |', pb.length ? pb.join(', ') : 'raccordee de bout en bout');
  }
  console.log(bad ? bad + ' ligne(s) a reprendre' : 'toutes les lignes raccordees');
}

(async () => {
  const ph = { axe, colonnes, convoyeurs, retire, verifie }[phase];
  if (!ph) throw new Error('phase : axe | colonnes | convoyeurs | retire | verifie');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
