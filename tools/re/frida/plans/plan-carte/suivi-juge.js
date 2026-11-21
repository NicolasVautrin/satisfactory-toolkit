// Page de suivi du juge (utilisateur, 21/11/2026 : « y'a moyen d'avoir une page de suivi », « il faut que tu serve la page par
// le serveur ») : toutes les 5 s, relit le journal du juge (juge-<nom>.log) et ceux des processus CP-SAT
// (juge-<nom>-cpsat-g<k>.log, un par graine ; a defaut juge-<nom>-cpsat.log) et ecrit plans/cache/carte/suivi-juge.html,
// servie par serve-suivi.js (http://localhost:8770/suivi-juge.html, rechargement automatique) : etapes et chiffres, courbe de
// la meilleure solution de chaque processus et de la borne, tableau des processus, dernieres solutions.
// Temps (utilisateur, 21/11/2026 : « dans le suivi il manque le temps ») : duree depuis le debut, etape en cours, temps de
// CP-SAT sur sa limite, heure de fin prevue, temps de recherche de chaque processus, graduations de temps sur la courbe.
// Les heures de debut viennent des lignes « debut : », « CP-SAT lance : » (juge.js) et « recherche : debut » (juge_cpsat.py) ;
// a defaut (journaux d'avant ces lignes), de la date de creation des journaux.
//   node suivi-juge.js [nom=plan-actuel]      (s'arrete seul quand le juge a ecrit son resultat)
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const NOM = process.argv[2] || 'plan-actuel';
const OUT = 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/carte/suivi-juge.html';
const lire = (f) => (fs.existsSync(S + f) ? fs.readFileSync(S + f, 'utf8') : '');
const stat = (f) => { try { return fs.statSync(S + f); } catch (e) { return null; } };
const M = (v) => (v / 1e6).toLocaleString('fr', { maximumFractionDigits: 1 }) + ' M';
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const duree = (s) => { s = Math.max(0, Math.round(s)); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s'; };
const heure = (ms) => new Date(ms).toLocaleTimeString('fr');
const PREFIXE = 'juge-' + NOM + '-cpsat-g';
// HARDCODE (estimation) : temps de CP-SAT hors recherche (modele, verification du depart, ecriture), releve sur les notations
// du 21/11/2026 (311 et 312 s pour 300 s de recherche) ; ne sert qu'a l'heure de fin prevue
const MARGE_CPSAT = 15;

function processus(now) {
  const fichiers = fs.readdirSync(S).filter((f) => f.startsWith(PREFIXE) && f.endsWith('.log') && /^\d+$/.test(f.slice(PREFIXE.length, -4)));
  const L = fichiers.map((f) => ({ g: +f.slice(PREFIXE.length, -4), f, txt: lire(f) })).sort((a, b) => a.g - b.g);
  if (!L.length && lire('juge-' + NOM + '-cpsat.log')) L.push({ g: 1, f: 'juge-' + NOM + '-cpsat.log', txt: lire('juge-' + NOM + '-cpsat.log') });
  for (const p of L) {
    p.sol = []; p.bor = []; p.tlog = 0;
    for (const l of p.txt.split(/\r?\n/)) {
      const m = l.match(/^#(\d+|Bound|Done)\s+([\d.]+)s\s+best:(\S+)\s+next:\[([^,\]]*),?([^\]]*)\]\s*(\S*)/);
      if (!m) continue;
      const t = +m[2], lb = +m[4];
      p.tlog = Math.max(p.tlog, t);
      if (/^\d+$/.test(m[1])) p.sol.push({ n: +m[1], t, v: +m[3], quoi: m[6] });
      if (m[4] !== '' && isFinite(lb)) p.bor.push({ t, v: lb });
    }
    p.dep = (p.txt.match(/^depart : cout (\d+)/m) || [])[1];
    p.verif = (p.txt.match(/^verification du depart : .*$/m) || [''])[0];
    p.fin = (p.txt.match(/^statut .*$/m) || p.txt.match(/^ARRET.*$/m) || [''])[0];
    // temps : debut de la recherche (ligne « recherche : debut ») ; a defaut, creation du journal (preparation comprise)
    const d = p.txt.match(/^recherche : debut (\S+)/m), st = stat(p.f), e = p.fin.match(/\ben (\d+) s/);
    p.lance = st ? st.birthtimeMs : null;
    p.debut = d ? Date.parse(d[1]) : null;
    p.approx = !p.debut;
    p.depuis = p.debut || (p.verif ? p.lance : null); // origine du temps de recherche, tant que le processus tourne
    p.duree = e ? +e[1] : null;                         // temps de recherche, processus fini
    p.ecoule = p.duree != null ? p.duree : !p.fin && p.depuis ? (now - p.depuis) / 1000 : null;
  }
  return L;
}

// calages (juge.js --calages) : un ajustement des prix par processus enfant, journal juge-<nom>-c<k>.log
function calages() {
  const pre = 'juge-' + NOM + '-c';
  return fs.readdirSync(S).filter((f) => f.startsWith(pre) && /^\d+\.log$/.test(f.slice(pre.length))).map((f) => {
    const t = lire(f);
    const pentes = [...t.matchAll(/^\s+pente (\d+)[^:]*: ([\d.]+) M( \(meilleur\))?/gm)];
    const fin = t.match(/^slope scaling : ([\d.]+) M en (\d+) s \((\d+) tours\)/m);
    const mieux = pentes.filter((m) => m[3]).map((m) => +m[2]);
    return {
      k: +f.slice(pre.length, -4), zones: (t.match(/zones de gare (\d+)/) || [])[1] || '–',
      tours: fin ? +fin[3] : pentes.length ? +pentes[pentes.length - 1][1] : 0,
      note: fin ? +fin[1] : mieux.length ? Math.min(...mieux) : null, duree: fin ? +fin[2] : null,
    };
  }).sort((a, b) => a.k - b.k);
}

function page() {
  const now = Date.now();
  const J = lire('juge-' + NOM + '.log');
  const fini = /^ecrit juge-/m.test(J);
  const kc = J.match(/^hors CP-SAT : ([\d.]+)/m); const K = kc ? +kc[1] : null;
  // les journaux CP-SAT ne comptent que si CE passage du juge a lance CP-SAT (sinon ce sont ceux d'un passage precedent)
  const cpLance = /^CP-SAT : \d+ processus/m.test(J);
  const PR = cpLance ? processus(now) : [];
  // --- temps
  const stJ = stat('juge-' + NOM + '.log');
  const dj = J.match(/^debut : (\S+)/m);
  const debut = dj ? Date.parse(dj[1]) : stJ ? stJ.birthtimeMs : null;
  const total = debut ? ((fini && stJ ? stJ.mtimeMs : now) - debut) / 1000 : null;
  const lim = J.match(/^CP-SAT : (\d+) processus de (\d+) fil\(s\), (\d+) s chacun/m);
  const LIM = lim ? +lim[3] : null;
  const lc = J.match(/^CP-SAT lance : (\S+)/m), lances = PR.map((p) => p.lance).filter(Boolean);
  const tCp = lc ? Date.parse(lc[1]) : lances.length ? Math.min(...lances) : null;
  const finCp = J.match(/^CP-SAT : \d+ graines en (\d+) s/m);
  const pentes = [...J.matchAll(/^\s+pente (\d+) /gm)].map((m) => +m[1]);
  const cal = J.match(/^calages : (\d+)/m), choisi = J.match(/^meilleur calage : (\d+)/m);
  const CA = cal ? calages() : [];
  const etape = fini ? 'terminé' : finCp ? 'bilan' : cpLance ? 'CP-SAT' : cal && !choisi ? 'ajustement des prix, ' + cal[1] + ' calages'
    : /^borne/m.test(J) ? 'ajustement des prix' + (pentes.length ? ', tour ' + pentes[pentes.length - 1] : '') : /^plan :/m.test(J) ? 'relaxation (borne)' : 'préparation';
  const tabC = CA.length ? `<section><h2>Calages (ajustement des prix)</h2><table><tr><th>calage</th><th>zones</th><th>tours</th><th>meilleure note</th><th>état</th></tr>${CA.map((c) => `<tr${choisi && +choisi[1] === c.k ? ' class="choisi"' : ''}><td>${c.k}</td><td>${c.zones}</td><td>${c.tours}</td><td>${c.note != null ? c.note.toLocaleString('fr', { maximumFractionDigits: 1 }) + ' M' : '–'}</td><td>${c.duree != null ? 'terminé en ' + c.duree + ' s' : 'en cours'}${choisi && +choisi[1] === c.k ? ' · retenu' : ''}</td></tr>`).join('')}</table></section>` : '';
  const tLp = debut && tCp ? (tCp - debut) / 1000 : !cpLance ? total : null; // preparation, borne et ajustement des prix
  const cpEcoule = finCp ? +finCp[1] : tCp ? (now - tCp) / 1000 : null;
  const eta = !fini && !finCp && tCp && LIM ? tCp + (LIM + MARGE_CPSAT) * 1000 : null;
  // valeur qui avance seule dans la page entre deux rechargements (petit script en bas de page)
  const vivant = (ms, court) => (fini || !ms ? '' : ` data-depuis="${Math.round(ms)}"${court ? ' data-s="1"' : ''}`);
  const cpTxt = cpEcoule == null ? '–' : finCp ? duree(cpEcoule) : `<span${vivant(tCp, true)}>${Math.round(cpEcoule)} s</span>${LIM ? ' / ' + LIM + ' s' : ''}`;
  const barre = LIM && cpEcoule != null ? `<div class="barre"><i style="width:${Math.min(100, 100 * cpEcoule / (LIM + MARGE_CPSAT)).toFixed(0)}%"></i></div>` : '';
  const temps = `<section><h2>Temps</h2><div class="kpi">
<div><b${vivant(debut)}>${total != null ? duree(total) : '–'}</b><span>${fini ? 'durée totale' : 'depuis le début'}${debut ? ' (' + heure(debut) + ')' : ''}</span></div>
<div><b>${esc(etape)}</b><span>${fini ? 'état' : 'étape en cours'}</span></div>
<div><b${cpLance ? '' : vivant(debut)}>${tLp != null ? duree(tLp) : '–'}</b><span>borne et ajustement des prix${cal ? ' (' + cal[1] + ' calages)' : ''}</span></div>
<div><b>${cpTxt}</b><span>CP-SAT${lim ? ' (' + lim[1] + ' processus de ' + lim[2] + ' fils)' : ''}</span>${barre}</div>
${eta ? `<div><b>${heure(eta)}</b><span>fin prévue (estimation)</span></div>` : ''}
</div></section>`;
  // --- CP-SAT
  const tous = PR.flatMap((p) => p.sol.map((s) => ({ ...s, g: p.g })));
  const meil = tous.length ? tous.reduce((a, s) => (s.v < a.v ? s : a)) : null;
  const bornes = PR.flatMap((p) => p.bor);
  const lb = bornes.length ? Math.max(...bornes.map((b) => b.v)) : null;
  const ecart = meil && lb ? (100 * (meil.v - lb) / meil.v).toFixed(1) + ' %' : '–';
  // courbe : meilleure solution de chaque processus (marches), borne (la plus haute atteinte) ; axe du temps jusqu'a la limite
  const W = 900, H = 330, P = 50;
  let svg = `<p class="vide">${cpLance ? 'CP-SAT n\'a pas encore de solution.' : 'CP-SAT n\'est pas encore lancé.'}</p>`;
  if (tous.length) {
    const tmax = Math.max(LIM || 0, ...tous.map((s) => s.t), ...bornes.map((b) => b.t), 1);
    const vs = [...tous.map((s) => s.v), ...bornes.map((b) => b.v)].filter((v) => v > 0);
    const vmin = Math.min(...vs), vmax = Math.max(...tous.map((s) => s.v));
    const X = (t) => P + (W - 2 * P) * t / tmax, Y = (v) => H - P - (H - 2 * P) * (v - vmin) / Math.max(1, vmax - vmin);
    const marche = (L, fin) => L.map((p, k) => (k ? 'H' + X(p.t).toFixed(1) + 'V' : 'M' + X(p.t).toFixed(1) + ',') + Y(p.v).toFixed(1)).join('') + 'H' + X(fin).toFixed(1);
    const montee = bornes.slice().sort((a, b) => a.t - b.t).reduce((a, b) => (a.length && b.v <= a[a.length - 1].v ? a : [...a, b]), []);
    // ou en est la recherche : le plus avance des processus (temps ecoule, ou derniere ligne de son journal)
    const ou = Math.min(tmax, Math.max(0, ...PR.map((p) => Math.max(p.tlog, p.ecoule || 0))));
    const gr = [];
    for (let k = 0; k <= 4; k++) { const v = vmin + (vmax - vmin) * k / 4; gr.push(`<line x1="${P}" x2="${W - P}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${P - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${(v / 1e6).toFixed(0)}</text>`); }
    for (let k = 0; k <= 6; k++) { const t = tmax * k / 6; gr.push(`<line x1="${X(t)}" x2="${X(t)}" y1="${P}" y2="${H - P}" class="g"/><text x="${X(t)}" y="${H - P + 16}" class="ax" text-anchor="middle">${Math.round(t)} s</text>`); }
    const finDe = (p) => Math.min(tmax, Math.max(p.tlog, p.ecoule || 0));
    svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Convergence de CP-SAT">${gr.join('')}
      ${PR.filter((p) => p.sol.length).map((p) => `<path d="${marche(p.sol, finDe(p))}" class="sol" style="opacity:${meil && p.g === meil.g ? 1 : 0.4}"><title>graine ${p.g}</title></path>`).join('')}
      ${montee.length ? `<path d="${marche(montee, ou)}" class="bor"/>` : ''}
      ${!fini && !finCp && ou > 0 ? `<line x1="${X(ou)}" x2="${X(ou)}" y1="${P - 8}" y2="${H - P}" class="now"/><text x="${X(ou)}" y="${P - 12}" class="ax" text-anchor="middle">${Math.round(ou)} s</text>` : ''}
      <text x="${W - P}" y="${H - 8}" class="ax" text-anchor="end">temps de recherche${LIM ? ' (limite ' + LIM + ' s)' : ''}</text>
      <text x="${P}" y="16" class="ax">millions (sous-problème des gares)</text></svg>`;
  }
  const rech = (p) => (p.duree != null ? p.duree + ' s' : p.ecoule != null ? `${p.approx ? '≈ ' : ''}<span${vivant(p.depuis, true)}>${Math.round(p.ecoule)} s</span>${LIM ? ' / ' + LIM + ' s' : ''}` : '–');
  const tabG = PR.length ? `<section><h2>Processus CP-SAT (graines)</h2><table><tr><th>graine</th><th>départ</th><th>solutions</th><th>meilleure</th>${K != null ? '<th>total du juge</th>' : ''}<th>dernière solution</th><th>recherche</th><th>état</th></tr>${PR.map((p) => { const b = p.sol.length ? Math.min(...p.sol.map((s) => s.v)) : null; return `<tr><td>${p.g}</td><td>${p.dep ? M(+p.dep) : '–'}</td><td>${p.sol.length}</td><td>${b != null ? M(b) : '–'}</td>${K != null ? `<td>${b != null ? M(b + K) : '–'}</td>` : ''}<td>${p.sol.length ? 'à ' + Math.round(p.sol[p.sol.length - 1].t) + ' s' : '–'}</td><td>${rech(p)}</td><td>${esc(p.fin || (p.verif ? 'recherche en cours' : 'préparation'))}</td></tr>`; }).join('')}</table></section>` : '';
  const der = tous.slice().sort((a, b) => b.t - a.t).slice(0, 12).map((s) => `<tr><td>${s.g}</td><td>${s.n}</td><td>${s.t.toFixed(0)} s</td><td>${M(s.v)}</td><td>${esc(s.quoi)}</td></tr>`).join('');
  const tic = fini ? '' : `<script>(()=>{const f=(s,c)=>{s=Math.max(0,Math.round(s));return c||s<60?s+' s':Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s'};
setInterval(()=>{for(const e of document.querySelectorAll('[data-depuis]'))e.textContent=f((Date.now()-+e.dataset.depuis)/1000,e.dataset.s)},1000)})();</script>`;
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="${fini ? 30 : 5}"><title>Suivi du juge</title>
<style>
:root{--fond:#f7f6f2;--carte:#fff;--texte:#1f1f1f;--doux:#666;--trait:#ddd;--sol:#c0392b;--bor:#2471a3}
@media (prefers-color-scheme:dark){:root{--fond:#18181a;--carte:#232326;--texte:#e6e6e6;--doux:#9a9a9a;--trait:#3a3a3e;--sol:#ff7b6b;--bor:#6fb1e6}}
body{margin:0;background:var(--fond);color:var(--texte);font:14px/1.45 system-ui,sans-serif}
main{max-width:980px;margin:0 auto;padding:16px}
h1{font-size:20px;margin:0 0 4px}.etat{color:var(--doux);margin-bottom:14px}
section{background:var(--carte);border:1px solid var(--trait);border-radius:8px;padding:12px 14px;margin-bottom:14px}
h2{font-size:15px;margin:0 0 8px}
.kpi{display:flex;flex-wrap:wrap;gap:18px}.kpi div{min-width:140px}.kpi b{display:block;font-size:20px;font-variant-numeric:tabular-nums}
.kpi span{color:var(--doux);font-size:12px}.kpi b span{color:inherit;font-size:inherit}
.kpi .barre{min-width:0;height:6px;background:var(--trait);border-radius:3px;margin-top:6px;overflow:hidden}.barre i{display:block;height:100%;background:var(--bor)}
pre{margin:0;white-space:pre-wrap;font:12.5px/1.5 ui-monospace,Consolas,monospace}
svg{width:100%;height:auto}.g{stroke:var(--trait)}.ax{fill:var(--doux);font-size:11px}
.sol{fill:none;stroke:var(--sol);stroke-width:2}.bor{fill:none;stroke:var(--bor);stroke-width:2;stroke-dasharray:6 4}
.now{stroke:var(--doux);stroke-dasharray:2 3}
.leg i{display:inline-block;width:18px;height:3px;vertical-align:middle;margin:0 6px 0 12px}
table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:3px 8px;border-bottom:1px solid var(--trait);font-variant-numeric:tabular-nums}
.vide{color:var(--doux)}tr.choisi td{font-weight:600}
</style></head><body><main>
<h1>Suivi du juge — ${esc(NOM)}</h1>
<div class="etat">${fini ? 'Terminé' + (total != null ? ' en ' + duree(total) : '') + ', rechargement toutes les 30 s (notation suivante)' : 'En cours, rechargement toutes les 5 s'} · page écrite à ${heure(now)}</div>
${temps}
${tabC}
<section><h2>CP-SAT</h2><div class="kpi">
<div><b>${meil ? M(meil.v) : '–'}</b><span>meilleure solution (sous-problème)</span></div>
<div><b>${lb != null ? M(lb) : '–'}</b><span>borne</span></div><div><b>${ecart}</b><span>écart</span></div>
<div><b>${tous.length}</b><span>solutions trouvées</span></div>${K != null && meil ? `<div><b>${M(meil.v + K)}</b><span>coût total du juge</span></div>` : ''}
</div><p class="leg"><i style="background:var(--sol)"></i>meilleure solution par graine (la meilleure en plein)<i style="background:var(--bor)"></i>borne</p>${svg}</section>
${tabG}
${der ? `<section><h2>Dernières solutions</h2><table><tr><th>graine</th><th>n°</th><th>temps</th><th>sous-problème</th><th>méthode</th></tr>${der}</table></section>` : ''}
<section><h2>Journal du juge</h2><pre>${esc(J.split(/\r?\n/).filter(Boolean).join('\n'))}</pre></section>
</main>${tic}</body></html>`;
  fs.writeFileSync(OUT, html);
  return fini;
}
(function boucle() { if (page()) { console.log('suivi termine :', OUT); return; } setTimeout(boucle, 5000); })();
