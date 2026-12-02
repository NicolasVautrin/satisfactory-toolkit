// Pose du couloir sud (couloir-sud-plan.js : trace, paliers, hologramme « couloir-sud ») pour le charbon compacte de la
// tour de 8 vers S181 O168 (cc:S207E187>S181O168, 43,2 /min) ; utilisateur, 29/11/2026 : « option 2 » (seul le charbon
// compacte, dans une pile qui garde la place des autres lignes du plan), puis « go » sur l'hologramme.
// Montage (comme couloir-n80-s113.js) :
//  - une pile par palier (pile-convoyeurs.js), en l'air (pied = palier), charbon compacte a l'etage 1 (pied + 3 m) ; les
//    autres lignes du plan s'empileront au-dessus ; colonnes tous les 48 m au plus et a chaque coude du trace ;
//  - relais (fusionneurs) de tete et de bout a 8 m du point de changement de palier, tournes au cap cardinal du trace ;
//  - entre deux paliers : colonne d'ascenseurs bras contre bras au point de changement (trajet-lib) ; au depart : relais
//    10 m a l'ouest de l'export de la tour (126 m), colonne jusqu'a la pile du flanc ouest (85 m) ; a l'arrivee : la
//    derniere pile entre dans la tete de la pile s181-s227 (fusionneur 2145985881, Input1, 91 m) dans l'axe de l'entree.
// Phases : relais (relais + plans de pile layouts/pile-couloir-sud-<k>.json) | transitions [k...] ; piles :
//   node pile-convoyeurs.js layouts/pile-couloir-sud-<k>.json colonnes|convoyeurs|verifie
// Etat : couloir-sud-state.json (non versionne). Etiquettes : module:couloir-sud, circuit:couloir-sud, ligne:<cle>.
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'couloir-sud-state.json'), dry: DRY, nom: 'couloir sud', appel: call });
const TAG = 'module:couloir-sud', CIRC = 'circuit:couloir-sud', CLE = 'cc:S207E187>S181O168';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, DIR = { E: { x: 1, y: 0 }, S: { x: 0, y: 1 }, O: { x: -1, y: 0 }, N: { x: 0, y: -1 } };
const OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const card = (d) => (Math.abs(d.x) > Math.abs(d.y) ? (d.x > 0 ? 'E' : 'O') : (d.y > 0 ? 'S' : 'N'));
const unit = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); return { x: dx / l, y: dy / l }; };
const add = (p, d, m) => ({ x: Math.round(p.x + d.x * m * 100), y: Math.round(p.y + d.y * m * 100) });
const EXPORT = { actor: '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_ConveyorAttachmentSplitterSmart_C_2146080201', x: 175160, y: 210481, z: 12600 };
const TETE_S181 = { actor: 'Build_ConveyorAttachmentMerger_C_2145985881', connecteur: 'Input1', x: -142222, y: 219268, n: { x: 0.3746, y: 0.9272 } };
const PAS = 48;

// --- geometrie : paliers de couloir-sud-plan-state.json ----------------------------------------------------------------
function geometrie() {
  const S = JSON.parse(fs.readFileSync(path.join(__dirname, 'couloir-sud-plan-state.json'), 'utf8'));
  const F = S.frame, W = (u, v) => ({ x: F.x + u * 100, y: F.y + v * 100 });
  const piles = [];
  for (let k = 0; k < S.paliers.length; k++) {
    const B = S.blocs.filter((b) => b.palier === k && !b.colonne);
    if (!B.length) continue;
    const pts = [];
    for (const b of B) {
      const a = (b.yaw * Math.PI) / 180, c = { x: Math.cos(a), y: Math.sin(a) };
      for (const p of [W(b.u - b.lu * c.x, b.v - b.lu * c.y), W(b.u + b.lu * c.x, b.v + b.lu * c.y)]) {
        const q = pts[pts.length - 1];
        if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 100) pts.push({ x: Math.round(p.x), y: Math.round(p.y) });
      }
    }
    piles.push({ k, base: S.paliers[k].base, pts });
  }
  // piles numerotees 1..n dans l'ordre du trace ; changement de palier = debut de chaque pile
  return piles.map((p, i) => {
    const first = i === 0, last = i === piles.length - 1, n = p.pts.length;
    const d0 = unit(p.pts[0], p.pts[1]), d1 = unit(p.pts[n - 2], p.pts[n - 1]);
    // point de changement en tete (depart : 10 m a l'ouest de l'export) et relais de tete 8 m plus loin
    const C0 = first ? { x: EXPORT.x - 1000, y: EXPORT.y } : p.pts[0];
    const tete = add(C0, DIR[card(d0)], 8);
    // fin : relais de bout 8 m avant le changement suivant ; derniere pile : deux colonnes dans l'axe de l'entree de la tete
    const C1 = p.pts[n - 1], bout = last ? null : add(C1, DIR[card(d1)], -8);
    // colonnes : abscisses le long de la polyligne, de 20 m apres le relais de tete a 20 m avant le relais de bout
    const L = [0]; for (let j = 1; j < n; j++) L.push(L[j - 1] + Math.hypot(p.pts[j].x - p.pts[j - 1].x, p.pts[j].y - p.pts[j - 1].y) / 100);
    const tot = L[n - 1];
    const proj = (q) => { let best = { s: 0, d: Infinity }; for (let j = 1; j < n; j++) { const a = p.pts[j - 1], b = p.pts[j], vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy; const f = Math.max(0, Math.min(1, ((q.x - a.x) * vx + (q.y - a.y) * vy) / l2)); const dd = Math.hypot(q.x - a.x - f * vx, q.y - a.y - f * vy); if (dd < best.d) best = { s: L[j - 1] + f * (L[j] - L[j - 1]), d: dd }; } return best.s; };
    const s0 = Math.max(proj(tete), 0) + 20, s1 = last ? tot - 70 : tot - 28;
    const at = (s) => { for (let j = 1; j < n; j++) if (s <= L[j] + 1e-6) { const f = (s - L[j - 1]) / (L[j] - L[j - 1]); return { x: Math.round(p.pts[j - 1].x + (p.pts[j].x - p.pts[j - 1].x) * f), y: Math.round(p.pts[j - 1].y + (p.pts[j].y - p.pts[j - 1].y) * f) }; } return p.pts[n - 1]; };
    const anc = [s0, ...L.slice(1, n - 1).filter((s) => s > s0 + 5 && s < s1 - 5), s1];
    const S2 = [anc[0]];
    for (let j = 1; j < anc.length; j++) { const m = Math.ceil((anc[j] - anc[j - 1]) / PAS); for (let q = 1; q <= m; q++) S2.push(anc[j - 1] + ((anc[j] - anc[j - 1]) * q) / m); }
    const cols = S2.map(at);
    if (last) { const T = TETE_S181; cols.push({ x: Math.round(T.x + T.n.x * 6000), y: Math.round(T.y + T.n.y * 6000) }, { x: Math.round(T.x + T.n.x * 2500), y: Math.round(T.y + T.n.y * 2500) }); }
    return { i: i + 1, palier: p.k, base: p.base, z: (p.base + 3) * 100, pts: p.pts, d0, d1, C0, tete, C1, bout, cols, long: Math.round(tot) };
  });
}

const PHASES = {
  // relais de tete et de bout, puis plans de pile avec les vrais raccords
  async relais() {
    const G = geometrie();
    etiquettes(TAG, CIRC, 'role:relais', 'ligne:' + CLE);
    for (const g of G) {
      await P.build('tete ' + g.i, REC.merger, { x: g.tete.x, y: g.tete.y, z: g.z }, CAP[card(g.d0)]);
      if (g.bout) await P.build('bout ' + g.i, REC.merger, { x: g.bout.x, y: g.bout.y, z: g.z }, CAP[card(g.d1)]);
    }
    for (const g of G) {
      const pl = { nom: 'couloir-sud-' + g.i, colonnes: g.cols.map((c) => ({ x: c.x, y: c.y, base: g.base * 100 })),
        lignes: [{ id: 'cc', etage: 1, de: short(String(P.A('tete ' + g.i))) + '.Output1', entree: 0, sortie: g.cols.length - 1,
          a: g.bout ? short(String(P.A('bout ' + g.i))) + '.Input1' : TETE_S181.actor + '.' + TETE_S181.connecteur, plan: [CLE] }] };
      console.log('pile', g.i, '(palier', g.palier + ')', g.base, 'm,', g.long, 'm,', g.cols.length, 'colonnes | tete', card(g.d0), g.bout ? '| bout ' + card(g.d1) : '| tete s181-s227');
      if (!DRY) fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-' + pl.nom + '.json'), JSON.stringify(pl, null, 1) + '\n');
    }
  },
  // colonnes d'ascenseurs : depart (export -> tete 1) et changements de palier (bout k -> tete k+1)
  async transitions() {
    const T = require('./trajet-lib')({ P, call, REC });
    const G = geometrie(), only = argv.slice(1).filter((a) => /^\d+$/.test(a)).map(Number);
    etiquettes(TAG, CIRC, 'role:colonne', 'ligne:' + CLE);
    // loin du joueur, un ascenseur ne trouve rien sous son point d'arrivee (« rien sous le point ni sous le joueur », 29/11) :
    // sources de streaming aux colonnes le temps de la pose (relief et collisions charges, comme tracer.js loadArea)
    const vise = G.filter((g) => !only.length || only.includes(g.i));
    const sources = DRY ? [] : await call('streamingSourceAdd', vise.map((g) => ({ x: g.C0.x, y: g.C0.y, z: g.z })));
    try {
      for (const t0 = Date.now(); sources.length;) {
        const s = (await call('streamingSources')).filter((q) => sources.includes(q.path));
        if (s.length && s.every((q) => q.completed)) break;
        if (Date.now() - t0 > 600000) throw new Error('chargement des colonnes pas fini apres 10 min');
        await new Promise((r) => setTimeout(r, 1000));
      }
      await new Promise((r) => setTimeout(r, 5000)); // collisions des batiments, quelques secondes apres le relief
      await poserColonnes(T, G, vise);
    } finally {
      if (sources.length) await call('streamingSourceRemove', sources);
    }
  },
  // geometrie seule (controle)
  async voir() {
    for (const g of geometrie()) console.log('pile', g.i, g.base, 'm', g.long, 'm |', g.cols.length, 'colonnes | changement', JSON.stringify(g.C0), '| tete', JSON.stringify(g.tete), card(g.d0), '| bout', JSON.stringify(g.bout), g.bout ? card(g.d1) : '', '| fin', JSON.stringify(g.C1));
  },
};
// courant le long du trace pour l'inspection en hoverpack (utilisateur, 29/11/2026 : « tu pourras electrifier le parcours
// histoire que je puisse inspecter le long ») : poteaux Mk3 en l'air a 7 m a droite de l'axe (hors du volume de 10 m du
// couloir complet), au pied de chaque pile, tous les 85 m au plus ; aux changements de palier, poteaux a la verticale tous
// les 80 m de hauteur au plus ; chaine raccordee au poteau alimente le plus proche de l'export de la tour de 8.
// node couloir-sud.js courant [k...]   (k : piles ; la chaine se poursuit d'une pile a la suivante)
PHASES.courant = async () => {
  const G = geometrie(), only = argv.slice(1).filter((a) => /^\d+$/.test(a)).map(Number);
  const droite = (d) => ({ x: -d.y, y: d.x });
  const Q = [];
  for (const g of G) {
    const n = g.pts.length, L = [0];
    for (let j = 1; j < n; j++) L.push(L[j - 1] + Math.hypot(g.pts[j].x - g.pts[j - 1].x, g.pts[j].y - g.pts[j - 1].y) / 100);
    const tot = L[n - 1], m = Math.ceil(tot / 85), z = g.base * 100;
    for (let q = 0; q <= m; q++) {
      const s = (tot * q) / m;
      let j = 1; while (j < n - 1 && s > L[j]) j++;
      const a = g.pts[j - 1], b = g.pts[j], f = (s - L[j - 1]) / (L[j] - L[j - 1]), d = unit(a, b);
      const p = add({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, droite(d), 7);
      // changement de palier en tete : poteaux a la verticale depuis la hauteur de la pile precedente
      if (q === 0 && g.i > 1) {
        const z0 = G[g.i - 2].base * 100, k = Math.ceil(Math.abs(z - z0) / 8000);
        for (let r = 1; r < k; r++) Q.push({ pile: g.i, cle: 'courant ' + g.i + ' colonne ' + r, x: p.x, y: p.y, z: Math.round(z0 + ((z - z0) * r) / k) });
      }
      Q.push({ pile: g.i, cle: 'courant ' + g.i + ' ' + q, x: p.x, y: p.y, z });
    }
  }
  for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / 100; if (d > 95) throw new Error('portee de ' + d.toFixed(0) + ' m entre ' + a.cle + ' et ' + b.cle); }
  const vise = Q.filter((q) => !only.length || only.includes(q.pile));
  console.log(Q.length, 'poteaux sur le trace,', vise.length, 'a poser maintenant');
  etiquettes(TAG, 'circuit:couloir-sud-courant', 'role:courant');
  for (const q of vise) await P.build(q.cle, REC.pole, { x: q.x, y: q.y, z: q.z }, 0);
  // reseau : poteau alimente le plus proche du premier poteau (fils libres, 100 m au plus), hors pieces du couloir
  if (!Object.keys(P.st.wires).some((k) => k.startsWith('courant reseau')) && (!only.length || only.includes(1))) {
    const mine = new Set(Object.values(P.st.actors).map(String));
    const items = (await call('scan', 'FGBuildablePowerPole', { x: Q[0].x, y: Q[0].y, z: Q[0].z }, 10000, 60, {})).items.filter((it) => !mine.has(it.path));
    let src = null;
    for (const it of items) { const pw = await call('power', it.path); if (pw.circuitId >= 0 && pw.wires < pw.maxWires) { src = it.path; break; } }
    if (!src) throw new Error('aucun poteau alimente a moins de 100 m du premier poteau');
    console.log('reseau : ' + short(src));
    await P.cables([[src, P.A(Q[0].cle)]], () => 'courant reseau');
  }
  const paires = [];
  for (let i = 1; i < Q.length; i++) if (P.A(Q[i - 1].cle) && P.A(Q[i].cle)) paires.push([P.A(Q[i - 1].cle), P.A(Q[i].cle)]);
  await P.cables(paires, (a) => 'courant ' + short(String(a)));
  if (!DRY) { const pw = await call('power', P.A(vise[vise.length - 1].cle)); console.log('dernier poteau pose : circuit', pw.circuitId, pw.circuitId >= 0 ? '(alimente)' : 'NON ALIMENTE'); }
};
async function poserColonnes(T, G, vise) {
  {
    for (const g of vise) {
      const C = g.C0, de = g.i === 1 ? EXPORT.actor : P.A('bout ' + (g.i - 1)), sensDe = g.i === 1 ? 'O' : card(G[g.i - 2].d1);
      const z0 = g.i === 1 ? EXPORT.z : G[g.i - 2].z;
      console.log('colonne', g.i, ':', (z0 / 100).toFixed(0), '->', (g.z / 100).toFixed(0), 'm en (' + C.x + ' ; ' + C.y + ')');
      await T.trajet('colonne ' + g.i, de, sensDe, [{ x: C.x, y: C.y, z: z0 }, { x: C.x, y: C.y, z: g.z }], P.A('tete ' + g.i), OPP[card(g.d0)]);
    }
  }
}

// geometrie des piles reprise par les lignes posees ensuite dans le couloir (s220-s222.js : soufre de S220 vers S222)
module.exports = { geometrie, card, DIR, CAP, OPP };

if (require.main === module) {
  (async () => {
    const ph = argv[0];
    if (!PHASES[ph]) throw new Error('phase : ' + Object.keys(PHASES).join(' | '));
    await PHASES[ph]();
    process.exit(0);
  })().catch((e) => { console.error('ECHEC', e.message); process.exit(1); }).finally(() => etiquettes());
}
