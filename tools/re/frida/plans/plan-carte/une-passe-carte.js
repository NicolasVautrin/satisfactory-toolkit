// Carte d'une solution du modele en une passe (une_passe_cpsat.py) : modules par famille, gisements, gares (chargement,
// dechargement), lignes de convoyeur, liaisons par train entre les deux bouts d'un couple de gares. Fichier HTML local.
//   node une-passe-carte.js [une-passe-sol.json] [sortie.html]
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const solF = process.argv[2] || 'une-passe-sol.json';
const out = process.argv[3] || 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/carte/une-passe.html';
const D = JSON.parse(fs.readFileSync(S + 'une-passe.json', 'utf8'));
const R = JSON.parse(fs.readFileSync(S + solF, 'utf8'));
const { X0, Y0, G } = R.repere;
const m = (v) => +(v / 100).toFixed(1); // UU -> m
const ent = R.entites;
const FAM = { passe1: '#b07aa1', passe2: '#4e79a7', passe3: '#59a14f', passe4: '#f28e2b', haut: '#e15759', alu: '#76b7b2', petrochimie: '#9c755f', carburant: '#edc948' };
const posSrc = (s) => (s.e != null ? ent[s.e] : { x: X0 + s.p[0] * G, y: Y0 + s.p[1] * G });
const posDem = (d) => (d.e != null ? ent[d.e] : { x: X0 + d.p[0] * G, y: Y0 + d.p[1] * G });
const xs = [...ent.filter((e) => e.actif).map((e) => e.x), ...D.gisements.map((g) => g.x)], ys = [...ent.filter((e) => e.actif).map((e) => e.y), ...D.gisements.map((g) => g.y)];
const vb = [m(Math.min(...xs)) - 200, m(Math.min(...ys)) - 200, m(Math.max(...xs) - Math.min(...xs)) + 400, m(Math.max(...ys) - Math.min(...ys)) + 400];
const svg = [];
// liaisons par train (entre les deux bouts de chaque couple ouvert)
for (const c of R.couples) {
  const L = ent.find((e) => e.k === 'L' && e.c === c), U = ent.find((e) => e.k === 'U' && e.c === c);
  const its = R.quais.filter((q) => q.couple === c).map((q) => q.objet + ' x' + q.quais).join(', ');
  svg.push(`<line x1="${m(L.x)}" y1="${m(L.y)}" x2="${m(U.x)}" y2="${m(U.y)}" class="tr"><title>couple ${c} : ${its}</title></line>`);
}
// lignes de convoyeur (intrant <- source, gares)
for (const l of R.convoyeurs) { const a = posSrc(R.sources[l.source]), b = posDem(R.intrants[l.intrant]); svg.push(`<line x1="${m(a.x)}" y1="${m(a.y)}" x2="${m(b.x)}" y2="${m(b.y)}" class="cv"><title>${l.objet} ${l.q}/min, ${Math.round(l.m)} m</title></line>`); }
for (const l of R.chargements) { const a = posSrc(R.sources[l.source]), b = ent.find((e) => e.k === 'L' && e.c === l.couple); svg.push(`<line x1="${m(a.x)}" y1="${m(a.y)}" x2="${m(b.x)}" y2="${m(b.y)}" class="gv"><title>${l.objet} ${l.q}/min vers la gare, ${Math.round(l.m)} m</title></line>`); }
for (const l of R.dechargements) { const a = ent.find((e) => e.k === 'U' && e.c === l.couple), b = posDem(R.intrants[l.intrant]); svg.push(`<line x1="${m(a.x)}" y1="${m(a.y)}" x2="${m(b.x)}" y2="${m(b.y)}" class="gv"><title>${l.objet} ${l.q}/min depuis la gare, ${Math.round(l.m)} m</title></line>`); }
// gisements
for (const g of D.gisements) svg.push(`<circle cx="${m(g.x)}" cy="${m(g.y)}" r="25" class="gis"><title>${g.res} ${g.q}/min</title></circle>`);
for (const f of D.fixes) svg.push(`<circle cx="${m(f.x)}" cy="${m(f.y)}" r="70" class="fixe"><title>${f.nom} (fixe)</title></circle>`);
// modules et gares
const nb = {};
for (const e of ent) {
  if (!e.actif) continue;
  if (e.k === 'ex') {
    const t = D.types[e.type]; nb[t.passe] = (nb[t.passe] || 0) + 1;
    svg.push(`<circle cx="${m(e.x)}" cy="${m(e.y)}" r="45" fill="${FAM[t.passe] || '#999'}" class="mod"><title>${t.nom} (${t.passe})</title></circle>`);
  } else svg.push(`<rect x="${m(e.x) - 40}" y="${m(e.y) - 40}" width="80" height="80" class="${e.k === 'L' ? 'gl' : 'gu'}"><title>couple ${e.c} : ${e.k === 'L' ? 'chargement' : 'dechargement'}</title></rect>`);
}
const leg = Object.entries(FAM).map(([k, c]) => `<span><i style="background:${c}"></i>${k} (${nb[k] || 0})</span>`).join('');
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Plan en une passe</title>
<style>
:root{--fond:#f7f6f2;--texte:#222;--cv:#4e79a780;--gv:#e1575980;--tr:#e15759;--gis:#8888;}
@media (prefers-color-scheme:dark){:root{--fond:#1b1b1d;--texte:#ddd;--cv:#7aa6d880;--gv:#ff8a8a80;--tr:#ff8a8a;--gis:#aaa8;}}
body{margin:0;background:var(--fond);color:var(--texte);font:14px system-ui,sans-serif}
header{padding:10px 16px}header b{font-size:16px}
.leg span{display:inline-block;margin-right:14px}.leg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:middle}
svg{width:100%;height:calc(100vh - 90px);display:block}
.cv{stroke:var(--cv);stroke-width:12}.gv{stroke:var(--gv);stroke-width:12}.tr{stroke:var(--tr);stroke-width:18;stroke-dasharray:80 50}
.gis{fill:var(--gis)}.fixe{fill:none;stroke:var(--texte);stroke-width:12}.mod{stroke:var(--fond);stroke-width:8}
.gl{fill:#2a9d8f;stroke:var(--fond);stroke-width:8}.gu{fill:#e76f51;stroke:var(--fond);stroke-width:8}
</style></head><body><header><b>Plan en une passe</b> — tour ${R.tour}, ${R.statut}, objectif ${Math.round(R.objectif).toLocaleString('fr')} (borne ${Math.round(R.borne).toLocaleString('fr')}) ;
${R.couples.length} couples de gares, ${R.quais.reduce((a, q) => a + q.quais, 0)} quais ; manque ${Math.round(R.manque)} objets/min ; nord en haut
<div class="leg">${leg}<span><i style="background:#2a9d8f;border-radius:0"></i>gare de chargement</span><span><i style="background:#e76f51;border-radius:0"></i>gare de dechargement</span></div></header>
<svg viewBox="${vb.join(' ')}">${svg.join('')}</svg></body></html>`;
fs.writeFileSync(out, html);
console.log('ecrit', out);
