// Page de suivi de l'optimiseur en une passe (une-passe-lp.js ; utilisateur, 21/11/2026 : « le suivi fonctionne ? ») : toutes
// les 5 s, relit le journal de l'optimiseur et celui de HiGHS (une-passe-lp-<nom>-sol.json.log) et ecrit
// plans/cache/carte/suivi-une-passe.html, servie par serve-suivi.js (http://127.0.0.1:8770/suivi-une-passe.html) : etapes,
// temps de calcul, courbe de l'objectif (et, pour un programme en nombres entiers, borne et meilleure solution).
//   node suivi-une-passe.js [nom=essai] [journal=une-passe-lp-<nom>.log]     (s'arrete seul quand l'optimiseur a fini)
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const NOM = process.argv[2] || 'essai';
const JOURNAL = (process.argv[3] || S + 'une-passe-lp-' + NOM + '.log').replace(/\\/g, '/');
const OUT = 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/carte/suivi-une-passe.html';
const lire = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const duree = (s) => { s = Math.max(0, Math.round(s)); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s'; };
const M = (v) => (v / 1e6).toLocaleString('fr', { maximumFractionDigits: 1 }) + ' M';

// journal de HiGHS : il s'ajoute d'une resolution a l'autre, on ne garde que la derniere (apres la derniere ligne « ... has N rows »)
function highs() {
  const t = lire(S + 'une-passe-lp-' + NOM + '-sol.json.log'), L = t.split(/\r?\n/);
  let d = 0; L.forEach((l, k) => { if (/ has \d+ rows?; \d+ cols?/.test(l)) d = k; });
  const R = { taille: L[d] || '', pts: [], entier: false, fin: '' };
  for (const l of L.slice(d)) {
    // simplexe : iteration, objectif, Pr: n(somme); Du: ..., temps
    let m = l.match(/^\s*(\d+)\s+(-?[\d.]+e[+-]\d+)\s+Pr:\s*(\d+)\(([^)]*)\).*?([\d.]+)s\s*$/);
    if (m) { R.pts.push({ it: +m[1], obj: +m[2], pr: +m[3], t: +m[5] }); continue; }
    // nombres entiers : ... BestBound BestSol Gap | Cuts InLp Confl. | LpIters Time
    const k = l.trim().split(/\s+/);
    if (k.length >= 12 && /^[\d.]+s$/.test(k[k.length - 1])) {
      const borne = +k[k.length - 8], sol = +k[k.length - 7], ecart = k[k.length - 6];
      if (isFinite(borne)) { R.entier = true; R.pts.push({ t: parseFloat(k[k.length - 1]), borne, sol: isFinite(sol) ? sol : null, ecart }); }
      continue;
    }
    if (/^(Model status|Solving report|  Status|Objective value)/.test(l)) R.fin += l.trim() + ' ';
  }
  return R;
}

function courbe(pts, champs, titre) {
  const W = 900, H = 240, P = 55;
  const P2 = pts.filter((p) => champs.some((c) => p[c.k] != null));
  if (P2.length < 2) return '';
  const tmax = Math.max(...P2.map((p) => p.t), 1), vs = P2.flatMap((p) => champs.map((c) => p[c.k]).filter((v) => v != null));
  const vmin = Math.min(...vs), vmax = Math.max(...vs);
  const X = (t) => P + (W - 2 * P) * t / tmax, Y = (v) => H - 30 - (H - 60) * (v - vmin) / Math.max(1e-9, vmax - vmin);
  const gr = [];
  for (let k = 0; k <= 4; k++) { const v = vmin + (vmax - vmin) * k / 4; gr.push(`<line x1="${P}" x2="${W - P}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${P - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${champs[0].f(v)}</text>`); }
  for (let k = 0; k <= 6; k++) { const t = tmax * k / 6; gr.push(`<text x="${X(t)}" y="${H - 12}" class="ax" text-anchor="middle">${Math.round(t)} s</text>`); }
  const traits = champs.map((c) => { const q = P2.filter((p) => p[c.k] != null); return q.length > 1 ? `<path d="${q.map((p, k) => (k ? 'L' : 'M') + X(p.t).toFixed(1) + ',' + Y(p[c.k]).toFixed(1)).join('')}" class="${c.cl}"/>` : ''; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titre)}">${gr.join('')}${traits}<text x="${P}" y="16" class="ax">${esc(titre)}</text></svg>`;
}

function page() {
  const now = Date.now(), J = lire(JOURNAL), R = highs();
  const fini = /^ecrit une-passe-sol-/m.test(J) || /Error|deficit de production|arrondi : plus de place/.test(J);
  const st = fs.existsSync(JOURNAL) ? fs.statSync(JOURNAL) : null;
  const dj = J.match(/^debut : (\S+)/m), debut = dj ? Date.parse(dj[1]) : null;
  const total = debut ? ((fini && st ? st.mtimeMs : now) - debut) / 1000 : null;
  const etapes = [
    ['Calage : plan actuel dans le modèle', (J.match(/^== plan actuel dans ce modele[^:]*: (.*)$/m) || [])[1]],
    ['Programme écrit', (J.match(/^programme : (.*?) \| resolution/m) || [])[1]],
    ['Résolution (HiGHS)', (J.match(/^HiGHS : (.*)$/m) || [])[1]],
    ['Placement en modules entiers', (J.match(/^placement : (.*)$/m) || [])[1]],
    ['Coût après arrondi', (J.match(/^== plan en une passe \(modules entiers[^:]*: (.*)$/m) || [])[1]],
    ['Amélioration du placement', (J.match(/^amelioration : (.*)$/m) || [])[1], ([...J.matchAll(/^   amelioration (\d+ : .*)$/gm)].pop() || [])[1]],
    ['Coût du plan en une passe', (J.match(/^== plan en une passe \(apres amelioration\)[^:]*: (.*)$/m) || [])[1]],
    ['Positions écrites pour le juge', (J.match(/^ecrit (\S+)/m) || [])[1]],
  ];
  const enCours = etapes.findIndex((e) => !e[1]);
  const der = R.pts[R.pts.length - 1];
  const kpi = der ? (R.entier
    ? `<div><b>${der.sol != null ? M(der.sol) : '–'}</b><span>meilleure solution</span></div><div><b>${M(der.borne)}</b><span>borne</span></div><div><b>${esc(der.ecart)}</b><span>écart</span></div>`
    : `<div><b>${M(der.obj)}</b><span>objectif courant</span></div><div><b>${der.it.toLocaleString('fr')}</b><span>itérations du simplexe</span></div><div><b>${der.pr.toLocaleString('fr')}</b><span>contraintes encore violées (0 à la fin)</span></div>`)
    + `<div><b>${duree(der.t)}</b><span>temps de calcul du solveur</span></div>` : '<div><b>–</b><span>le solveur n\'a pas encore écrit</span></div>';
  const svg = R.entier
    ? courbe(R.pts, [{ k: 'sol', cl: 'sol', f: (v) => (v / 1e6).toFixed(0) }, { k: 'borne', cl: 'bor', f: (v) => (v / 1e6).toFixed(0) }], 'millions : meilleure solution (plein) et borne (pointillé)')
    : courbe(R.pts, [{ k: 'obj', cl: 'sol', f: (v) => (v / 1e6).toFixed(0) }], 'objectif du simplexe (millions) : il monte jusqu\'à l\'optimum') + courbe(R.pts, [{ k: 'pr', cl: 'bor', f: (v) => Math.round(v) }], 'contraintes encore violées : le calcul finit à 0');
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="${fini ? 30 : 5}"><title>Suivi de l'optimiseur</title>
<style>
:root{--fond:#f7f6f2;--carte:#fff;--texte:#1f1f1f;--doux:#666;--trait:#ddd;--sol:#c0392b;--bor:#2471a3;--ok:#2e8b57}
@media (prefers-color-scheme:dark){:root{--fond:#18181a;--carte:#232326;--texte:#e6e6e6;--doux:#9a9a9a;--trait:#3a3a3e;--sol:#ff7b6b;--bor:#6fb1e6;--ok:#5fd38d}}
body{margin:0;background:var(--fond);color:var(--texte);font:14px/1.45 system-ui,sans-serif}
main{max-width:980px;margin:0 auto;padding:16px}
h1{font-size:20px;margin:0 0 4px}.etat{color:var(--doux);margin-bottom:14px}
section{background:var(--carte);border:1px solid var(--trait);border-radius:8px;padding:12px 14px;margin-bottom:14px}
h2{font-size:15px;margin:0 0 8px}
.kpi{display:flex;flex-wrap:wrap;gap:18px}.kpi div{min-width:150px}.kpi b{display:block;font-size:20px;font-variant-numeric:tabular-nums}.kpi span{color:var(--doux);font-size:12px}
ol{margin:0;padding-left:22px}li{margin:3px 0}li.fait{color:var(--texte)}li.fait::marker{color:var(--ok)}li.cours{font-weight:600}li.attente{color:var(--doux)}li small{display:block;color:var(--doux);font-weight:400}
pre{margin:0;white-space:pre-wrap;font:12.5px/1.5 ui-monospace,Consolas,monospace}
svg{width:100%;height:auto}.g{stroke:var(--trait)}.ax{fill:var(--doux);font-size:11px}
.sol{fill:none;stroke:var(--sol);stroke-width:2}.bor{fill:none;stroke:var(--bor);stroke-width:2;stroke-dasharray:6 4}
</style></head><body><main>
<h1>Suivi de l'optimiseur en une passe — ${esc(NOM)}</h1>
<div class="etat">${fini ? 'Terminé' + (total != null ? ' en ' + duree(total) : '') : 'En cours' + (total != null ? ' depuis ' + duree(total) : '') + ', rechargement toutes les 5 s'} · page écrite à ${new Date(now).toLocaleTimeString('fr')}</div>
<section><h2>Étapes</h2><ol>${etapes.map((e, k) => `<li class="${e[1] ? 'fait' : k === enCours && !fini ? 'cours' : 'attente'}">${esc(e[0])}${e[1] ? '<small>' + esc(e[1]) + '</small>' : k === enCours && !fini ? '<small>en cours' + (e[2] ? ' — tour ' + esc(e[2]) : '') + '</small>' : ''}</li>`).join('')}</ol></section>
<section><h2>Solveur</h2><div class="kpi">${kpi}</div>${svg}<p class="etat" style="margin:8px 0 0">${esc(R.taille)} ${esc(R.fin)}</p></section>
<section><h2>Journal de l'optimiseur</h2><pre>${esc(J.split(/\r?\n/).filter(Boolean).join('\n'))}</pre></section>
</main></body></html>`;
  fs.writeFileSync(OUT, html);
  return fini;
}
(function boucle() { if (page()) { console.log('suivi termine :', OUT); return; } setTimeout(boucle, 5000); })();
