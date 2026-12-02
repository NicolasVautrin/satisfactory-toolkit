// Barycentre des ressources primaires des sites centraux (utilisateur, 24/11/2026 : « pour moi y'a aucune raison d'imposer
// 700 m pour les sites centraux, les sites secondaires peuvent faire parvenir leurs extrants aux sites de plus haut niveau
// via belt et de proche en proche atteindre un rayon bien plus large que 700 m. dans un premier temps j'essayerais d'etablir
// une espece de barycentre des ressources primaires necessaires aux sites centraux »).
// Site central = un type de module dont la sortie n'a pas de consommateur (elle part au sink) : bloc quantique, systemes
// directeurs d'assemblage, carburant pour fusees. Le nucleaire (combustible, retraitement) est deja fixe aux centrales.
//   1. besoin de chaque site : sa production dans le plan de reference x l'empreinte en ressources brutes de sa sortie
//      (toute la chaine ; objets sortis par plusieurs types : au prorata de leur production ; un coproduit ne porte rien) ;
//   2. partage des gisements entre les sites : programme de transport (chaque gisement donne au plus son debit, chaque site
//      recoit son besoin, cout = debit x distance) ;
//   3. chaque site libre va au barycentre des gisements qui le servent (poids = debit recu) ; on recommence 2 et 3 jusqu'a
//      ce que plus rien ne bouge.
// Sortie : position de chaque site, part de son besoin par couronnes de 700 m (un saut de convoyeur du juge par couronne :
// la portee « de proche en proche »), carte plans/cache/carte/barycentres-<nom>.html (http://127.0.0.1:8770/...).
// --k "qua=2,ads=2" : partage un type en plusieurs sites (depart : repartis en cercle autour du premier barycentre).
//   node barycentres.js [--nom b1] [--note up-ns1c-cj] [--donnees une-passe-ns-fer.json] [--k qua=2]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const ROOT = 'C:/Users/nicolasv/satisfactory-toolkit/';
const OUT = ROOT + 'tools/re/frida/plans/cache/carte/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const NOM = arg('nom', 'b1'), NOTE = arg('note', 'up-ns1c-cj'), SAUT = arg('saut', 700);
const KS = Object.fromEntries(String(arg('k', '')).split(',').filter(Boolean).map((x) => { const [a, b] = x.split('='); return [a.trim(), +b]; }));
const D = JSON.parse(fs.readFileSync(S + arg('donnees', 'une-passe-ns-fer.json'), 'utf8'));
const C = JSON.parse(fs.readFileSync(S + 'juge-' + NOTE + '-carte.json', 'utf8'));
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const dm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
const RES = { Iron: 'fer', Copper: 'cuivre', Stone: 'calcaire', Coal: 'charbon', Oil: 'pétrole', Gold: 'caterium', RawQuartz: 'quartz', Bauxite: 'bauxite', Sulfur: 'soufre', SAM: 'SAM', Uranium: 'uranium', Nitrogen: 'azote' };

// --- production de chaque type dans la note, empreinte par unite d'objet (point fixe)
const parNom = {}; for (const t of Object.values(D.types)) parNom[t.passe + '|' + t.nom] = t;
const prodType = new Map();
for (const m of C.modules) { const t = parNom[m.passe + '|' + m.nom]; prodType.set(t, (prodType.get(t) || 0) + m.debit * (m.charge == null ? 1 : m.charge)); }
const types = [...prodType.keys()];
const PRODUITS = new Set(); for (const t of types) { PRODUITS.add(t.sortie); for (const c of Object.keys(t.coproduits || {})) PRODUITS.add(c); }
const sources = {};
for (const t of types) (sources[t.sortie] = sources[t.sortie] || []).push({ t, q: prodType.get(t) });
let EMP = {}; for (const i of PRODUITS) EMP[i] = {};
for (let tour = 0; tour < 60; tour++) {
  const N = {};
  for (const i of PRODUITS) {
    const L = sources[i] || [], tot = L.reduce((s, x) => s + x.q, 0) || 1, e = {};
    for (const x of L) for (const [k, v] of Object.entries(x.t.par)) { const w = x.q / tot * v; if (!PRODUITS.has(k)) e[k] = (e[k] || 0) + w; else for (const [r, u] of Object.entries(EMP[k])) e[r] = (e[r] || 0) + w * u; }
    N[i] = e;
  }
  EMP = N;
}
// --- sites centraux : types sink ; gisements
const consomme = new Set(types.flatMap((t) => Object.keys(t.par)));
const sink = types.filter((t) => !consomme.has(t.sortie));
const gis = D.gisements.filter((g) => g.q > 0).map((g, k) => ({ k, res: g.res, x: g.x, y: g.y, q: g.q }));
const cap = {}; for (const g of gis) cap[g.res] = (cap[g.res] || 0) + g.q;
const COUL = ['#ff6b6b', '#5aa9ff', '#f2c14e', '#c58bff', '#ff9f5a', '#58d6c9'];
const sites = [];
const NUC = /nucleaire|plutonium/;
for (const t of sink) {
  const need = {}; for (const [r, u] of Object.entries(EMP[t.sortie])) if (cap[r]) need[r] = u * prodType.get(t);
  if (NUC.test(t.nom)) { // nucleaire : reparti sur les sites fixes, au prorata de leurs modules
    const tm = D.fixes.reduce((s, f) => s + (f.modules || 1), 0);
    D.fixes.forEach((f, j) => { let st = sites.find((x) => x.fixe === j); if (!st) sites.push((st = { id: 'n' + j, nom: 'nucléaire ' + card(f), fixe: j, x: f.x, y: f.y, need: {}, couleur: '#7bd389' })); for (const [r, q] of Object.entries(need)) st.need[r] = (st.need[r] || 0) + q * (f.modules || 1) / tm; });
  } else {
    const k = KS[t.sortie] || 1;
    for (let j = 0; j < k; j++) sites.push({ id: t.sortie + (k > 1 ? j + 1 : ''), nom: t.nom.replace(/ \(.*/, '') + (k > 1 ? ' ' + (j + 1) : ''), type: t, part: j, k, need: Object.fromEntries(Object.entries(need).map(([r, q]) => [r, q / k])), couleur: COUL[sites.filter((x) => x.fixe == null).length % COUL.length] });
  }
}
// besoin total contre capacite : ramene au prorata si une ressource est depassee (arrondis du plan)
const tot = {}; for (const s of sites) for (const [r, q] of Object.entries(s.need)) tot[r] = (tot[r] || 0) + q;
console.log('besoin des sites centraux / gisements de la carte (par ressource) :', Object.keys(cap).sort((a, b) => tot[b] / cap[b] - tot[a] / cap[a]).map((r) => (RES[r] || r) + ' ' + Math.round(100 * (tot[r] || 0) / cap[r]) + ' %').join(', '));
for (const r of Object.keys(tot)) if (tot[r] > cap[r]) for (const s of sites) if (s.need[r]) s.need[r] *= cap[r] / tot[r] * (1 - 1e-6);
for (const s of sites) s.q = Object.values(s.need).reduce((a, b) => a + b, 0);
// depart : barycentre des gisements de chaque ressource, pondere par le besoin ; sites d'un meme type ecartes en cercle
const baryRes = {}; for (const g of gis) { const b = (baryRes[g.res] = baryRes[g.res] || { x: 0, y: 0, q: 0 }); b.x += g.x * g.q; b.y += g.y * g.q; b.q += g.q; }
for (const s of sites) if (s.fixe == null) {
  let x = 0, y = 0; for (const [r, q] of Object.entries(s.need)) { x += q * baryRes[r].x / baryRes[r].q; y += q * baryRes[r].y / baryRes[r].q; }
  s.x = x / s.q; s.y = y / s.q;
  if (s.k > 1) { const a = 2 * Math.PI * s.part / s.k; s.x += 150000 * Math.cos(a); s.y += 150000 * Math.sin(a); }
}
// --- partage des gisements (transport) puis barycentre, jusqu'a stabilite
const LP = S + 'barycentres-' + NOM + '.lp', SOL = S + 'barycentres-' + NOM + '-sol.json';
const T = (k, v) => ' + ' + (+k.toFixed(6)) + ' ' + v;
let flux = null, cout = 0;
for (let tour = 1; tour <= 30; tour++) {
  const obj = [], rows = [];
  for (const g of gis) { const L = sites.filter((s) => s.need[g.res] > 1e-6); if (L.length) rows.push(' c' + g.k + ':' + L.map((s) => ' + f_' + g.k + '_' + s.id).join('') + ' <= ' + g.q); for (const s of L) obj.push(T(dm(g, s), 'f_' + g.k + '_' + s.id)); }
  for (const s of sites) for (const [r, q] of Object.entries(s.need)) { if (!(q > 1e-6)) continue; rows.push(' d_' + s.id + '_' + r + ':' + gis.filter((g) => g.res === r).map((g) => ' + f_' + g.k + '_' + s.id).join('') + ' + m_' + s.id + '_' + r + ' = ' + q.toFixed(6)); obj.push(T(1e6, 'm_' + s.id + '_' + r)); }
  fs.writeFileSync(LP, ['Minimize', ' obj:' + obj.join(''), 'Subject To', ...rows, 'End'].join('\n'));
  const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', LP, SOL, '120', '0'], { encoding: 'utf8' });
  if (run.status !== 0) { console.error(run.stdout, run.stderr); process.exit(1); }
  const sol = JSON.parse(fs.readFileSync(SOL, 'utf8').replace(/\b-?Infinity\b|\bNaN\b/g, 'null'));
  flux = sites.map(() => []); cout = 0; let manque = 0;
  for (const [v, x] of Object.entries(sol.columns)) { if (v[0] === 'm') { manque += x; continue; } const [, gk, id] = v.split('_'); const si = sites.findIndex((s) => s.id === id); flux[si].push({ g: gis[+gk], q: x }); cout += x * dm(gis[+gk], sites[si]); }
  let bouge = 0;
  sites.forEach((s, si) => { if (s.fixe != null) return; const q = flux[si].reduce((a, f) => a + f.q, 0); if (!q) return; const nx = flux[si].reduce((a, f) => a + f.q * f.g.x, 0) / q, ny = flux[si].reduce((a, f) => a + f.q * f.g.y, 0) / q; bouge = Math.max(bouge, Math.hypot(nx - s.x, ny - s.y) / 100); s.x = nx; s.y = ny; });
  console.log('  tour', tour, ': distance moyenne ponderee', fr(cout / sites.reduce((a, s) => a + s.q, 0)), 'm | plus grand deplacement', fr(bouge), 'm' + (manque > 1 ? ' | manque ' + fr(manque) : ''));
  if (bouge < 20) break;
}
// --- bilan par site : couronnes d'un saut de convoyeur
const COUR = [1, 2, 3, 4, 5, 7];
console.log('\nsites centraux (barycentre des ressources primaires de toute la chaine) ; part du besoin par distance, en sauts de', SAUT, 'm :');
const bilan = sites.map((s, si) => {
  const F = flux[si], q = F.reduce((a, f) => a + f.q, 0) || 1, moy = F.reduce((a, f) => a + f.q * dm(f.g, s), 0) / q;
  const cum = COUR.map((n) => F.filter((f) => dm(f.g, s) <= n * SAUT).reduce((a, f) => a + f.q, 0) / q);
  const parRes = {}; for (const f of F) { const e = (parRes[f.g.res] = parRes[f.g.res] || { q: 0, qd: 0 }); e.q += f.q; e.qd += f.q * dm(f.g, s); }
  console.log(' ', (s.nom + (s.fixe != null ? ' (fixe)' : '')).padEnd(34), card(s).padEnd(10), '(' + Math.round(s.x) + ' ; ' + Math.round(s.y) + ') |', fr(q).padStart(7), '/min de brut |', new Set(F.map((f) => f.g.k)).size, 'gisements | distance moyenne', fr(moy), 'm |', COUR.map((n, k) => '≤' + n + ' : ' + Math.round(100 * cum[k]) + ' %').join(', '));
  console.log('      ', Object.entries(parRes).sort((a, b) => b[1].q - a[1].q).map(([r, e]) => (RES[r] || r) + ' ' + fr(e.q) + ' (' + fr(e.qd / e.q) + ' m)').join(', '));
  return { id: s.id, nom: s.nom, fixe: s.fixe != null, x: s.x, y: s.y, brut: q, distance: moy, couronnes: Object.fromEntries(COUR.map((n, k) => [n, cum[k]])), ressources: Object.fromEntries(Object.entries(parRes).map(([r, e]) => [r, { q: e.q, distance: e.qd / e.q }])) };
});
fs.writeFileSync(S + 'barycentres-' + NOM + '.json', JSON.stringify({ plan: NOM, date: new Date().toISOString(), note: NOTE, saut: SAUT, sites: bilan, gisements: gis.map((g) => ({ ...g, vers: sites.map((s, si) => [s.id, (flux[si].find((f) => f.g === g) || { q: 0 }).q]).filter((x) => x[1] > 1e-6) })) }));

// --- carte
const meta = require(ROOT + 'data/viewer-assets/landscape/landscape_layout.json');
const TPX = 32, TILE = 12700, OFF = 50800;
const minX = Math.min(...meta.map((m) => m.worldMinX)), minY = Math.min(...meta.map((m) => m.worldMinY)), maxX = Math.max(...meta.map((m) => m.worldMaxX)), maxY = Math.max(...meta.map((m) => m.worldMaxY));
const W = Math.round((maxX - minX) / TILE) * TPX, H = Math.round((maxY - minY) / TILE) * TPX, SC = TILE / TPX, X0 = minX - OFF, Y0 = minY - OFF;
const px = (x) => ((x - X0) / SC).toFixed(1), py = (y) => ((y - Y0) / SC).toFixed(1);
const FOND = fs.existsSync(OUT + 'carte-fond-mixte.jpg') ? 'carte-fond-mixte.jpg' : 'carte-fond.jpg';
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const g = { lignes: [], gis: [], cour: [], sites: [] };
sites.forEach((s, si) => {
  for (const f of flux[si]) g.lignes.push(`<line x1="${px(f.g.x)}" y1="${py(f.g.y)}" x2="${px(s.x)}" y2="${py(s.y)}" stroke="${s.couleur}" stroke-width="${Math.max(0.6, Math.sqrt(f.q) / 14).toFixed(1)}" opacity="0.35"/>`);
  if (s.fixe == null) for (const n of COUR) g.cour.push(`<circle cx="${px(s.x)}" cy="${py(s.y)}" r="${(n * SAUT * 100 / SC).toFixed(1)}" fill="none" stroke="${s.couleur}" stroke-width="1.2" stroke-dasharray="6 5" opacity="0.6"><title>${esc(s.nom)} : ${n} saut(s) de ${SAUT} m = ${fr(n * SAUT)} m, ${Math.round(100 * bilan[si].couronnes[n])} % du besoin</title></circle>`);
  g.sites.push(`<g><circle cx="${px(s.x)}" cy="${py(s.y)}" r="${s.fixe != null ? 9 : 14}" fill="${s.couleur}" stroke="#111" stroke-width="2.5"><title>${esc(s.nom)} — ${card(s)}\n${fr(bilan[si].brut)} /min de ressources brutes, à ${fr(bilan[si].distance)} m en moyenne\n${Object.entries(bilan[si].ressources).sort((a, b) => b[1].q - a[1].q).map(([r, e]) => (RES[r] || r) + ' ' + fr(e.q) + ' /min (' + fr(e.distance) + ' m)').join('\n')}</title></circle><text x="${px(s.x)}" y="${(+py(s.y) - 20).toFixed(1)}" text-anchor="middle" class="et">${esc(s.nom)}</text></g>`);
});
for (const gi of gis) {
  const v = sites.map((s, si) => [s, (flux[si].find((f) => f.g === gi) || { q: 0 }).q]).filter((x) => x[1] > 1e-6).sort((a, b) => b[1] - a[1]);
  g.gis.push(`<circle cx="${px(gi.x)}" cy="${py(gi.y)}" r="${Math.max(3, Math.sqrt(gi.q) / 6).toFixed(1)}" fill="${v.length ? v[0][0].couleur : '#555'}" stroke="#111" stroke-width="1"><title>${esc(RES[gi.res] || gi.res)} ${fr(gi.q)} /min — ${card(gi)}\n${v.length ? v.map(([s, q]) => fr(q) + ' /min → ' + s.nom).join('\n') : 'non utilisé par un site central'}</title></circle>`);
}
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Barycentres ${esc(NOM)}</title><style>
html,body{margin:0;height:100%;background:#14161a;color:#e6e6e6;font-family:system-ui,Segoe UI,sans-serif}#carte{width:100%;height:100%;display:block;cursor:grab}
.et{font-size:26px;font-weight:700;fill:#fff;paint-order:stroke;stroke:#111;stroke-width:6px}
#leg{position:fixed;top:10px;left:10px;background:#14161ae6;padding:10px 14px;border-radius:8px;font-size:13px;max-width:430px;line-height:1.45}#leg b{font-size:14px}#leg span.p{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px}
</style></head><body>
<div id="leg"><b>Barycentre des ressources primaires des sites centraux</b><br>Plan ${esc(NOM)}, production de ${esc(NOTE)}. Un point = un gisement, de la couleur du site qu'il sert le plus ; un trait = ce qu'il lui donne.<br>Cercles pointillés : 1, 2, 3, 4, 5 et 7 sauts de convoyeur de ${SAUT} m.<br>
${sites.map((s, si) => `<span class="p" style="background:${s.couleur}"></span>${esc(s.nom)} — ${card(s)} : ${fr(bilan[si].brut)} /min, à ${fr(bilan[si].distance)} m en moyenne`).join('<br>')}
<br><small>Molette : zoom · glisser : déplacer · survol : détail</small></div>
<svg id="carte" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><image href="${FOND}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" opacity="0.75"/>
<g>${g.lignes.join('')}</g><g>${g.cour.join('')}</g><g>${g.gis.join('')}</g><g>${g.sites.join('')}</g></svg>
<script>
const svg=document.getElementById('carte');let vb=[0,0,${W},${H}];const set=()=>svg.setAttribute('viewBox',vb.map(v=>v.toFixed(1)).join(' '));
svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect(),k=e.deltaY>0?1.2:1/1.2,mx=vb[0]+(e.clientX-r.left)/r.width*vb[2],my=vb[1]+(e.clientY-r.top)/r.height*vb[3];vb=[mx-(mx-vb[0])*k,my-(my-vb[1])*k,vb[2]*k,vb[3]*k];set();},{passive:false});
let d=null;svg.addEventListener('mousedown',e=>{d=[e.clientX,e.clientY,vb[0],vb[1]];});window.addEventListener('mouseup',()=>{d=null;});
window.addEventListener('mousemove',e=>{if(!d)return;const r=svg.getBoundingClientRect();vb[0]=d[2]-(e.clientX-d[0])/r.width*vb[2];vb[1]=d[3]-(e.clientY-d[1])/r.height*vb[3];set();});
</script></body></html>`;
fs.writeFileSync(OUT + 'barycentres-' + NOM + '.html', html);
console.log('\necrit barycentres-' + NOM + '.json | carte : http://127.0.0.1:8770/barycentres-' + NOM + '.html');
