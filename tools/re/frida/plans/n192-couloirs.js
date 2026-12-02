// Pose des couloirs du site nucleaire nord-est (hologramme n192-couloirs, n192-couloirs-plan.js).
// Phases :
//   courant <chemin> [--jusqua <index du point>] [--suite] [--dry] : courant d'inspection en hoverpack le long d'un chemin
//     (--suite : prolonge la chaine depuis le dernier poteau pose)
//     (utilisateur, 01/12/2026 : « electrifie le canyon que je puisse remonter ») : poteaux Mk3 en l'air a 7 m a droite de
//     l'axe (hors du volume de 10 m du couloir), tous les 85 m au plus, a la hauteur du pied du couloir (rampe ou palier,
//     lue dans n192-couloirs-plan-state.json) ; cote gauche si le jeu refuse le droit ; chaine raccordee au poteau du
//     reseau principal le plus proche du premier poteau (circuit compare a celui du poteau d'arrivee du bloc, pas >= 0).
// Etat : n192-couloirs-state.json (non versionne). Etiquettes : plan:n192-couloirs, circuit:n192-<chemin>-courant,
// role:courant.
'use strict';
const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry');
const opt = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const P = poseur({ fichier: path.join(__dirname, 'n192-couloirs-state.json'), dry: DRY, nom: 'couloirs N192' });
const PLAN = require('./n192-couloirs-plan-state.json');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const PRINCIPAL = PRE + 'Build_PowerPoleMk1_C_2145135876'; // arrivee du courant du bloc N192 (circuit principal)
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

// pied du couloir (m) au point p (uu) : bloc du chemin (hors colonnes) le plus proche ; pied = z - lz - 2 (couloir-lib)
function pied(nom, p) {
  let best = null;
  for (const b of PLAN.blocs) {
    if (!b.nom.startsWith(nom + ' : palier')) continue;
    const a = (b.yaw * Math.PI) / 180, c = { x: PLAN.frame.x + b.u * 100, y: PLAN.frame.y + b.v * 100 }, h = b.lu * 100;
    const A = { x: c.x - Math.cos(a) * h, y: c.y - Math.sin(a) * h }, B = { x: c.x + Math.cos(a) * h, y: c.y + Math.sin(a) * h };
    const vx = B.x - A.x, vy = B.y - A.y, l2 = vx * vx + vy * vy || 1, f = Math.max(0, Math.min(1, ((p.x - A.x) * vx + (p.y - A.y) * vy) / l2));
    const d = Math.hypot(p.x - A.x - f * vx, p.y - A.y - f * vy);
    if (!best || d < best.d) best = { d, base: b.z - b.lz - 2 };
  }
  if (!best) throw new Error('chemin ' + nom + ' absent de l\'etat de l\'hologramme');
  return best.base;
}

const PHASES = {
  async courant() {
    const nom = argv[1];
    const ch = PLAN.chemins.find((c) => c.nom === nom);
    if (!ch) throw new Error('chemin inconnu : ' + nom + ' (' + PLAN.chemins.map((c) => c.nom).join(', ') + ')');
    const fin = opt('jusqua') != null ? Number(opt('jusqua')) : ch.points.length - 1;
    const pts = ch.points.slice(0, fin + 1), n = pts.length, L = [0];
    for (let j = 1; j < n; j++) L.push(L[j - 1] + Math.hypot(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y) / 100);
    const tot = L[n - 1], Q = [];
    // --suite : chaine prolongee depuis le dernier poteau pose (abscisse = projection de sa position sur le chemin), sans
    // recalculer le pas des poteaux deja poses (01/12/2026 : courant de la vallee pour les foreuses de calcaire)
    let s0 = 0, q0 = 0;
    if (argv.includes('--suite')) {
      const deja = Object.keys(P.st.actors).filter((k) => k.startsWith('courant ' + nom + ' ')).map((k) => Number(k.slice(('courant ' + nom + ' ').length))).filter(Number.isFinite);
      if (!deja.length) throw new Error('--suite : aucun poteau pose sur ' + nom);
      q0 = Math.max(...deja);
      const p = (await call('pose', P.A('courant ' + nom + ' ' + q0))).location;
      let best = null;
      for (let j = 1; j < n; j++) {
        const a = pts[j - 1], b = pts[j], vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1, f = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2));
        const d = Math.hypot(p.x - a.x - f * vx, p.y - a.y - f * vy);
        if (!best || d < best.d) best = { d, s: L[j - 1] + f * (L[j] - L[j - 1]) };
      }
      s0 = best.s;
      console.log('suite depuis courant ' + nom + ' ' + q0 + ' (abscisse ' + Math.round(s0) + ' m, ' + Math.round(best.d) + ' m de l\'axe)');
    }
    const m = Math.max(1, Math.ceil((tot - s0) / 85));
    for (let q = 0; q <= m; q++) {
      const s = s0 + ((tot - s0) * q) / m;
      if (q0 && q === 0) { Q.push({ cle: 'courant ' + nom + ' ' + q0 }); continue; }
      let j = 1; while (j < n - 1 && s > L[j]) j++;
      const a = pts[j - 1], b = pts[j], f = (s - L[j - 1]) / (L[j] - L[j - 1] || 1), l = Math.hypot(b.x - a.x, b.y - a.y) || 1, d = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
      const c = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
      Q.push({ cle: 'courant ' + nom + ' ' + (q0 + q), c, d, z: Math.round(pied(nom, c) * 100) });
    }
    console.log(nom + ' : ' + Math.round(tot) + ' m jusqu\'a « ' + pts[n - 1].nom + ' », ' + Q.length + ' poteaux');
    etiquettes('plan:n192-couloirs', 'circuit:n192-' + slug(nom) + '-courant', 'role:courant');
    for (const q of Q) {
      if (P.A(q.cle)) continue;
      // a droite (7 m), sinon a gauche si le jeu refuse
      let fait = false;
      for (const cote of [1, -1]) {
        const at = { x: Math.round(q.c.x - q.d.y * 700 * cote), y: Math.round(q.c.y + q.d.x * 700 * cote), z: q.z };
        const t = await call('build', REC.pole, at, 0, { dryRun: true, ignore: ['FGCDInvalidFloor'] });
        if (t.blocking && t.blocking.length) { console.log(q.cle.padEnd(44), (cote > 0 ? 'droite' : 'gauche'), 'refuse', JSON.stringify(t.blocking)); continue; }
        q.at = at; await P.build(q.cle, REC.pole, at, 0); fait = true; break;
      }
      if (!fait) throw new Error(q.cle + ' : refuse des deux cotes');
    }
    for (let i = 1; i < Q.length; i++) { const a = Q[i - 1].at, b = Q[i].at; if (a && b) { const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / 100; if (d > 95) throw new Error('portee de ' + Math.round(d) + ' m entre ' + Q[i - 1].cle + ' et ' + Q[i].cle); } }
    // raccord : poteau du reseau principal (circuit du poteau d'arrivee du bloc) le plus proche du premier poteau, a 100 m
    if (!Object.keys(P.st.wires).some((k) => k.startsWith('courant ' + nom + ' reseau'))) {
      const principal = (await call('power', PRINCIPAL)).circuitId, mine = new Set(Object.values(P.st.actors).map(String));
      const q0 = Q[0], at0 = q0.at || { x: q0.c.x, y: q0.c.y, z: q0.z };
      const items = (await call('scan', 'FGBuildablePowerPole', at0, 10000, 60, {})).items.filter((it) => !mine.has(it.path));
      let src = null;
      for (const it of items) { const pw = await call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) { src = it.path; break; } }
      if (!src) throw new Error('aucun poteau du reseau principal (circuit ' + principal + ') a moins de 100 m du premier poteau');
      console.log('reseau : ' + short(src));
      await P.cables([[src, P.A(q0.cle)]], () => 'courant ' + nom + ' reseau');
    }
    const paires = [];
    for (let i = 1; i < Q.length; i++) if (P.A(Q[i - 1].cle) && P.A(Q[i].cle)) paires.push([P.A(Q[i - 1].cle), P.A(Q[i].cle)]);
    await P.cables(paires, (a) => 'courant ' + nom + ' ' + short(String(a)));
    if (!DRY) {
      const principal = (await call('power', PRINCIPAL)).circuitId, pw = await call('power', P.A(Q[Q.length - 1].cle));
      console.log('dernier poteau : circuit', pw.circuitId, pw.circuitId === principal ? '(reseau principal)' : 'NON RACCORDE au reseau principal (' + principal + ')');
    }
  },
};

(async () => {
  const ph = PHASES[argv[0]];
  if (!ph) throw new Error('phase : ' + Object.keys(PHASES).join(' | '));
  await ph();
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
