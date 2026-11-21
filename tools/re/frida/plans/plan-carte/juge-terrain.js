// Relief sous un plan note par le juge (utilisateur, 21/11/2026 : « tu peux regarder le relief du terrain la ou le solveur a
// decide de poser les modules et les gares et me dire la ou ca va poser pb ») : releve hors du jeu par la base
// geographique (geo-agent.js, comme tracer.js en TRACER_AGENT=geo : premier relief ou rocher en descendant) et masque de
// l'eau reelle (eau-masque.json, carte-eau.js), sur :
//   - l'emprise de chaque module apres etalement du juge (carre de cote = cases de 8 m, comme juge.js) ;
//   - l'emprise des gares de chaque pole (une gare par tournee qui s'y arrete : 5 quais de 16 m + bouts, cote a cote), au
//     centre du pole, puis a l'endroit le plus plat a moins de --rayon-gare m (le centre du pole n'est qu'un barycentre) ;
//   - le profil de chaque troncon de double voie (reseau-voie.js), en ligne droite entre les poles.
// Ecrit juge-terrain-<nom>.json (pour la carte) et un rapport texte : ce qui pose probleme, du plus grave au moins grave.
//   GEO_FILS=8 node juge-terrain.js <nom> [--R <nom>]
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const geo = require('../geo-agent');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const NOM = process.argv[2];
if (!NOM || NOM.startsWith('--')) { console.error('usage : node juge-terrain.js <nom> [--R <nom>]'); process.exit(1); }
const R = arg('R', NOM);
const lit = (f) => (fs.existsSync(S + f) ? JSON.parse(fs.readFileSync(S + f, 'utf8')) : null);
const C = lit('juge-' + NOM + '-carte.json'), TJ = lit('tournees-' + R + '.json'), RV = lit('reseau-voie-' + R + '.json');
if (!C) { console.error('introuvable : juge-' + NOM + '-carte.json'); process.exit(1); }
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const m = (uu) => uu / 100;

// --- seuils (HARDCODE, estimations a discuter, pas des regles du jeu) :
//   module : denivele sous l'emprise ; au-dela de RELIEF_MOD on construit sur pilotis d'un cote, au-dela de FALAISE sur une
//   falaise ; gares : denivele sous l'emprise des gares d'un pole (une voie doit y etre de niveau) ; voie : pente de la ligne
//   droite entre les deux poles (regle de l'utilisateur : 10 % au plus hors raccords de gare et helices), terrain au-dessus
//   de la ligne (tranchee ou detour), hauteur du viaduc
const RAYON_GARE = arg('rayon-gare', 300);
const RELIEF_MOD = arg('relief-module', 12), FALAISE = arg('falaise', 30), RELIEF_GARE = arg('relief-gare', 10), PENTE = arg('pente', 10), COUPE = arg('coupe', 4), VIADUC = arg('viaduc', 40);
// emprise d'un module : comme juge.js (400 m2 par pile de 6 machines, cases de 8 m, cote de 2 cases au moins)
const EMPRISE = arg('emprise', 400), GRILLE = 800;
const cote = (machines) => Math.max(2, Math.ceil(Math.sqrt((machines || 6) / 6 * EMPRISE) / (GRILLE / 100))) * GRILLE;
// gares : HARDCODE (estimation) 5 elements de 16 m (gare + 4 quais) + 2 bouts de 16 m = 112 m de long, 25 m par gare cote a cote
const GARE_L = 11200, GARE_P = 2500;

// --- eau : masque de carte-eau.js (case de ~4 m : niveau d'eau, sorte)
const EAU = JSON.parse(fs.readFileSync(S + 'eau-masque.json', 'utf8'));
const eauIdx = new Map(); EAU.cases.forEach((c, k) => eauIdx.set(c, k));
const SORTES = [null, 'lac', 'mer', 'riviere']; // carte-eau.js : 1 lac, 2 mer, 3 riviere
const eau = (x, y) => { const i = Math.floor((x - EAU.X0) / EAU.SC), j = Math.floor((y - EAU.Y0) / EAU.SC); if (i < 0 || j < 0 || i >= EAU.W || j >= EAU.H) return null; const k = eauIdx.get(j * EAU.W + i); return k == null ? null : { niveau: EAU.niveaux[k], sorte: typeof EAU.sortes[k] === 'number' ? SORTES[EAU.sortes[k]] || String(EAU.sortes[k]) : EAU.sortes[k] }; };
// bornes de la carte (tuiles de relief)
const meta = require('C:/Users/nicolasv/satisfactory-toolkit/data/viewer-assets/landscape/landscape_layout.json');
const OFF = 50800; // tuiles de relief decalees de 50 800 uu (geo-agent.js, juge-carte.js)
const BX0 = Math.min(...meta.map((t) => t.worldMinX)) - OFF, BY0 = Math.min(...meta.map((t) => t.worldMinY)) - OFF, BX1 = Math.max(...meta.map((t) => t.worldMaxX)) - OFF, BY1 = Math.max(...meta.map((t) => t.worldMaxY)) - OFF;
const horsCarte = (x, y) => x < BX0 || x > BX1 || y < BY0 || y > BY1;

(async () => {
  const t0 = Date.now();
  const pts = [], add = (x, y) => { pts.push({ x, y }); return pts.length - 1; };
  // modules : grille de 8 m sur l'emprise (bords compris)
  const mods = C.modules.map((mo) => {
    const c = cote(mo.machines), n = Math.max(2, Math.round(c / GRILLE) + 1), idx = [];
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) idx.push(add(mo.x - c / 2 + a * c / (n - 1), mo.y - c / 2 + b * c / (n - 1)));
    return { mo, c, idx };
  });
  // gares : par pole, rectangle de GARE_L x (n gares x GARE_P), oriente le long de l'axe principal de ses troncons
  const poles = [];
  if (TJ) {
    const TD = TJ.res.find((r) => r.nom.startsWith('(d)')) || TJ.res[0];
    const nG = new Map(); for (const l of TD.lignes) for (const h of l.cyc) nG.set(h, (nG.get(h) || 0) + (l.x || 1));
    for (const [h, n] of nG) {
      const p = TJ.hubs[h];
      // direction : moyenne (au double de l'angle) des troncons du reseau qui partent du pole, sinon est-ouest
      let cx = 0, cy = 0;
      if (RV) for (const e of RV.aretes) if (e.a === h || e.b === h) { const o = RV.hubs[e.a === h ? e.b : e.a], a = Math.atan2(o.y - p.y, o.x - p.x); cx += Math.cos(2 * a); cy += Math.sin(2 * a); }
      const ang = (cx || cy) ? Math.atan2(cy, cx) / 2 : 0, ux = Math.cos(ang), uy = Math.sin(ang), larg = n * GARE_P, idx = [];
      for (let a = -GARE_L / 2; a <= GARE_L / 2 + 1; a += 800) for (let b = -larg / 2; b <= larg / 2 + 1; b += 800) idx.push(add(p.x + a * ux - b * uy, p.y + a * uy + b * ux));
      poles.push({ h, p, n, ang, idx });
    }
  }
  // voies : profil tous les 10 m
  const voies = RV ? RV.aretes.map((e) => {
    const a = RV.hubs[e.a], b = RV.hubs[e.b], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.ceil(L / 1000) + 1), idx = [];
    for (let k = 0; k < n; k++) idx.push(add(a.x + (b.x - a.x) * k / (n - 1), a.y + (b.y - a.y) * k / (n - 1)));
    return { e, a, b, L, idx };
  }) : [];
  console.log('points a relever :', pts.length, '(modules', mods.reduce((s, x) => s + x.idx.length, 0), ', gares', poles.reduce((s, x) => s + x.idx.length, 0), ', voies', voies.reduce((s, x) => s + x.idx.length, 0) + ') ; base geographique, fils', process.env.GEO_FILS || 8);
  const r = await geo.call('reliefPoints', pts, 300000, -150000);
  const Z = r.z;
  console.log('releve en', Math.round((Date.now() - t0) / 1000), 's ; regions construites', geo.stats.construites, ', lues', geo.stats.lues);
  // surface de travail : sol, ou niveau de l'eau si le sol est sous l'eau
  const surf = (k) => { const e = eau(pts[k].x, pts[k].y), z = Z[k]; return { z: z == null ? null : (e && e.niveau > z ? e.niveau : z), sol: z, e }; };
  const stat = (idx) => {
    const S_ = idx.map(surf), zs = S_.map((s) => s.z).filter((z) => z != null);
    const nE = S_.filter((s) => s.e).length, sortes = [...new Set(S_.filter((s) => s.e).map((s) => s.e.sorte))];
    const prof = S_.filter((s) => s.e && s.sol != null).map((s) => s.e.niveau - s.sol);
    zs.sort((p, q) => p - q);
    // en metres (les seuils aussi)
    return { min: zs.length ? m(zs[0]) : null, max: zs.length ? m(zs[zs.length - 1]) : null, med: zs.length ? m(zs[zs.length >> 1]) : null, ecart: zs.length ? m(zs[zs.length - 1] - zs[0]) : null, eau: nE / idx.length, sortes, profEau: prof.length ? m(Math.max(...prof)) : 0, vides: idx.length - zs.length, hors: idx.filter((k) => horsCarte(pts[k].x, pts[k].y)).length };
  };
  // --- modules
  const RM = mods.map(({ mo, c, idx }) => ({ nom: mo.nom, x: mo.x, y: mo.y, cote: m(c), ...stat(idx) }));
  // --- gares
  const RG = poles.map(({ h, p, n, ang, idx }) => ({ h, x: p.x, y: p.y, gares: n, angle: Math.round(ang * 180 / Math.PI), ...stat(idx) }));
  // endroit le plus plat a moins de RAYON_GARE : grille de relief de 8 m autour du pole, emprise des gares essayee tous les
  // 16 m dans 4 directions (0, 45, 90, 135 degres) ; on garde le plus petit denivele (surface de l'eau comptee comme sol)
  for (const g of RG) {
    const st = 800, rr = RAYON_GARE * 100 + GARE_L / 2 + g.gares * GARE_P, n = Math.ceil(2 * rr / st) + 1, x0 = g.x - rr, y0 = g.y - rr;
    const rel = await geo.call('relief', x0, y0, n, n, st, 300000, -150000);
    const zg = rel.z.map((z, k) => { const x = x0 + (k % n) * st, y = y0 + Math.floor(k / n) * st, e = eau(x, y); return z == null ? null : (e && e.niveau > z ? e.niveau : z); });
    const zAt = (x, y) => { const i = Math.round((x - x0) / st), j = Math.round((y - y0) / st); return i < 0 || j < 0 || i >= n || j >= n ? null : zg[j * n + i]; };
    let best = null;
    for (let cx = -RAYON_GARE * 100; cx <= RAYON_GARE * 100; cx += 1600) for (let cy = -RAYON_GARE * 100; cy <= RAYON_GARE * 100; cy += 1600) {
      if (Math.hypot(cx, cy) > RAYON_GARE * 100) continue;
      for (const deg of [0, 45, 90, 135]) {
        const a = deg * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), larg = g.gares * GARE_P;
        let lo = Infinity, hi = -Infinity, vide = false, nE = 0, nP = 0;
        for (let u = -GARE_L / 2; u <= GARE_L / 2 + 1 && !vide; u += 800) for (let v = -larg / 2; v <= larg / 2 + 1; v += 800) {
          const x = g.x + cx + u * ux - v * uy, y = g.y + cy + u * uy + v * ux, z = zAt(x, y); nP++;
          if (z == null || horsCarte(x, y)) { vide = true; break; }
          if (z < lo) lo = z; if (z > hi) hi = z; if (eau(x, y)) nE++;
          if (best && hi - lo >= best.ecart * 100) break;
        }
        if (vide || !isFinite(lo)) continue;
        if (!best || hi - lo < best.ecart * 100) best = { x: g.x + cx, y: g.y + cy, deg, ecart: m(hi - lo), dist: m(Math.hypot(cx, cy)), eau: nE / nP, z: m((hi + lo) / 2) };
      }
    }
    g.meilleur = best;
  }
  // --- voies : pente, terrain au-dessus de la ligne droite de pente constante (tranchee), hauteur sous la ligne (viaduc)
  const RVo = voies.map(({ e, a, b, L, idx }) => {
    const zs = idx.map((k) => surf(k).z), n = zs.length;
    const z0 = zs[0], z1 = zs[n - 1];
    let coupe = 0, viaduc = 0, iC = 0, iV = 0, eauLong = 0;
    zs.forEach((z, k) => { if (z == null) return; const ligne = z0 + (z1 - z0) * k / (n - 1); if (z - ligne > coupe) { coupe = z - ligne; iC = k; } if (ligne - z > viaduc) { viaduc = ligne - z; iV = k; } if (eau(pts[idx[k]].x, pts[idx[k]].y)) eauLong++; });
    return { a: card(a.x, a.y), b: card(b.x, b.y), km: L / 100000, denivele: m(Math.abs(z1 - z0)), pente: 100 * Math.abs(z1 - z0) / L, coupe: m(coupe), ouCoupe: card(pts[idx[iC]].x, pts[idx[iC]].y), viaduc: m(viaduc), ouViaduc: card(pts[idx[iV]].x, pts[idx[iV]].y), eau: eauLong / n, charge: Math.max(...e.charge) };
  });
  fs.writeFileSync(S + 'juge-terrain-' + NOM + '.json', JSON.stringify({ plan: NOM, seuils: { RELIEF_MOD, FALAISE, RELIEF_GARE, PENTE, COUPE, VIADUC }, modules: RM, gares: RG, voies: RVo }));

  // --- rapport
  // modules regroupes par amas (cases de 350 m) pour la lecture
  const amas = new Map();
  for (const x of RM) { const k = Math.floor(x.x / 35000) + ',' + Math.floor(x.y / 35000); if (!amas.has(k)) amas.set(k, []); amas.get(k).push(x); }
  const pb = (x) => (x.hors ? 'hors carte' : x.vides ? 'sol introuvable' : x.ecart > FALAISE ? 'falaise' : x.ecart > RELIEF_MOD ? 'relief' : x.eau > 0.5 ? 'eau' : '');
  console.log('\n== MODULES (' + RM.length + ', emprise de ' + fr(Math.min(...RM.map((x) => x.cote))) + ' a ' + fr(Math.max(...RM.map((x) => x.cote))) + ' m de cote)');
  const cpt = {}; for (const x of RM) { const p = pb(x) || 'ras'; cpt[p] = (cpt[p] || 0) + 1; }
  console.log('   ' + Object.entries(cpt).map(([k, v]) => k + ' ' + v).join(' | ') + '   (relief : denivele de ' + RELIEF_MOD + ' a ' + FALAISE + ' m sous l\'emprise ; falaise : plus de ' + FALAISE + ' m ; eau : plus de la moitie de l\'emprise sur l\'eau)');
  const lignesA = [...amas.values()].map((L) => {
    const f = L.filter((x) => pb(x) === 'falaise'), rl = L.filter((x) => pb(x) === 'relief'), e = L.filter((x) => pb(x) === 'eau'), h = L.filter((x) => pb(x) === 'hors carte' || pb(x) === 'sol introuvable');
    const zs = L.map((x) => x.med).filter((z) => z != null), ecartAmas = zs.length ? Math.max(...zs) - Math.min(...zs) : 0;
    const cx = L.reduce((s, x) => s + x.x, 0) / L.length, cy = L.reduce((s, x) => s + x.y, 0) / L.length;
    const grav = 1000 * h.length + 10 * f.length + 3 * rl.length + (ecartAmas > 40 ? 5 : 0) + e.length * 0.5;
    return { grav, txt: card(cx, cy) + ' : ' + L.length + ' modules | sol de ' + fr(Math.min(...zs)) + ' a ' + fr(Math.max(...zs)) + ' m (' + fr(ecartAmas) + ' m d\'un module a l\'autre)'
      + (h.length ? ' | ' + h.length + ' HORS CARTE / sans sol' : '') + (f.length ? ' | ' + f.length + ' sur falaise (jusqu\'a ' + fr(Math.max(...f.map((x) => x.ecart))) + ' m sous l\'emprise : ' + [...new Set(f.map((x) => x.nom))].slice(0, 3).join(', ') + ')' : '')
      + (rl.length ? ' | ' + rl.length + ' en relief' : '') + (e.length ? ' | ' + e.length + ' sur l\'eau (' + [...new Set(e.flatMap((x) => x.sortes))].join(', ') + ', jusqu\'a ' + fr(Math.max(...e.map((x) => x.profEau))) + ' m de fond)' : '') };
  }).filter((x) => x.grav > 0).sort((p, q) => q.grav - p.grav);
  console.log('   amas a probleme (' + lignesA.length + ' sur ' + amas.size + ', du plus grave au moins grave) :');
  for (const l of lignesA.slice(0, 30)) console.log('   - ' + l.txt);
  if (RG.length) {
    console.log('\n== GARES (' + RG.length + ' poles, ' + RG.reduce((s, x) => s + x.gares, 0) + ' gares ; emprise ' + m(GARE_L) + ' m x ' + m(GARE_P) + ' m par gare)');
    console.log('   au centre du pole, puis endroit le plus plat a moins de ' + RAYON_GARE + ' m (probleme si le denivele y depasse ' + RELIEF_GARE + ' m)');
    const g = RG.map((x) => ({ x, b: x.meilleur, grav: x.meilleur ? x.meilleur.ecart : 1e6 })).sort((p, q) => q.grav - p.grav);
    for (const { x, b } of g) console.log('   ' + (!b || b.ecart > RELIEF_GARE ? '! ' : '  ') + card(x.x, x.y) + ' : ' + x.gares + ' gare(s) | au centre ' + fr(x.ecart) + ' m de denivele' + (x.eau > 0.05 ? ', ' + Math.round(100 * x.eau) + ' % sur l\'eau' : '') + (x.hors ? ', HORS CARTE' : '') + ' | ' + (b ? 'au mieux ' + fr(b.ecart) + ' m, a ' + fr(b.dist) + ' m (' + card(b.x, b.y) + ', ' + b.deg + ' deg, sol vers ' + fr(b.z) + ' m' + (b.eau > 0.05 ? ', ' + Math.round(100 * b.eau) + ' % sur l\'eau' : '') + ')' : 'aucun endroit dans la carte'));
    console.log('   poles sans endroit assez plat :', g.filter((x) => !x.b || x.b.ecart > RELIEF_GARE).length, 'sur', RG.length);
  }
  if (RVo.length) {
    console.log('\n== VOIES (' + RVo.length + ' troncons, ' + fr(RVo.reduce((s, x) => s + x.km, 0), 1) + ' km, en ligne droite entre les poles)');
    const v = RVo.map((x) => ({ x, grav: (x.pente > PENTE ? 10 + x.pente : 0) + (x.coupe > COUPE ? x.coupe / 4 : 0) + (x.viaduc > VIADUC ? x.viaduc / 20 : 0) })).sort((p, q) => q.grav - p.grav);
    for (const { x, grav } of v) if (grav > 0) console.log('   - ' + x.a + ' = ' + x.b + ' : ' + fr(x.km, 1) + ' km | denivele ' + fr(x.denivele) + ' m, pente ' + fr(x.pente, 1) + ' %' + (x.pente > PENTE ? ' (> ' + PENTE + ' %)' : '') + (x.coupe > COUPE ? ' | terrain jusqu\'a ' + fr(x.coupe) + ' m au-dessus de la ligne (' + x.ouCoupe + ')' : '') + (x.viaduc > VIADUC ? ' | viaduc jusqu\'a ' + fr(x.viaduc) + ' m (' + x.ouViaduc + ')' : '') + (x.eau > 0.2 ? ' | ' + Math.round(100 * x.eau) + ' % au-dessus de l\'eau' : ''));
    console.log('   sans probleme notable :', v.filter((x) => x.grav <= 0).length, 'troncons');
  }
  console.log('\necrit juge-terrain-' + NOM + '.json en', Math.round((Date.now() - t0) / 1000), 's');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
