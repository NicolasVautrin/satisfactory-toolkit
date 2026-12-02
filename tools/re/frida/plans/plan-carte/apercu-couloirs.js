// Apercu des couloirs d'un site du plan avant sa construction (utilisateur, 01/12/2026, nucleaire nord-est : « je voudrais
// avoir un apercu des couloirs avant de poser les blocs, ca remettra peut-etre en cause leur placement » ; regle : couloirs
// definis sur la carte avant de construire, prolonges jusqu'aux sites voisins). Carte locale (cache/carte/couloirs-<nom>.html,
// http://127.0.0.1:8770/couloirs-<nom>.html) :
//   - emprise de l'hologramme du site (etat <holo>-plan-state.json d'implantation-lib : blocs u/v/lu/lv/yaw dans le repere
//     frame), par groupe ;
//   - lignes du plan charge en base qui touchent le site (carte_ligne / carte_etape) : troncons du plan, epaisseur selon le
//     nombre de lignes, contenu au survol (objet, debit, de -> vers) ; lignes de passage a part ;
//   - noeuds de ces chemins (sites : modules, implante ou non ; gisements), pieces deja posees (base) en fond ;
//   - --repere <fichier.json> : reperes du montage (points nommes) ; --esquisse <fichier.json> : couloirs proposes
//     [{ nom, points: [[x, y], ...], note }] en tirets.
//   node apercu-couloirs.js --site N254E135 --holo n192 [--nom n192] [--rayon 1800] [--repere f.json] [--esquisse f.json]
'use strict';
const fs = require('fs');
const path = require('path');
const PL = path.join(__dirname, '..') + '/';
const OUT = PL + 'cache/carte/';
const { projection } = require('./carte-sites');
const db = require(PL + 'usine-db').open({ readonly: true });
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const SITE = arg('site'), HOLO = arg('holo'), NOM = arg('nom', HOLO || SITE), RAYON = Number(arg('rayon', 1800)) * 100;
if (!SITE) { console.error('--site <noeud du plan> attendu'); process.exit(2); }
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
const lisible = (n) => String(n).replace(/^([NS]\d+)([OE]\d+)/, '$1 $2');
const k = String(SITE).replace(/\s+/g, '').toUpperCase();
const S = db.prepare('select * from carte_noeud where upper(nom) = ? or upper(id) = ?').get(k, k);
if (!S) throw new Error('noeud ' + SITE + ' absent du plan en base');
const N = new Map(db.prepare('select * from carte_noeud').all().map((n) => [n.id, n]));
const carte = Object.fromEntries(db.prepare('select cle, valeur from carte').all().map((r) => [r.cle, r.valeur]));
const NOMS = { Iron: 'minerai de fer', Copper: 'minerai de cuivre', Gold: 'minerai de caterium', Stone: 'calcaire', Coal: 'charbon', Bauxite: 'bauxite', Sulfur: 'soufre', Oil: 'petrole', Nitrogen: 'azote', RawQuartz: 'quartz brut', Uranium: 'uranium', SAM: 'SAM', nit: 'acide nitrique', sta: 'stators', pmo: 'poutres moulees', rot: 'rotors', ds: 'dissipateurs', cao: 'caoutchouc', plas: 'plastique', coke: 'coke de petrole' };
const COL = { Iron: '#c9643b', Copper: '#e8a33d', Stone: '#b9b4a6', Coal: '#8a8a8a', Oil: '#b070e0', Gold: '#e6d34a', RawQuartz: '#e86fb8', Bauxite: '#ff2020', Sulfur: '#d6e83c', SAM: '#8a5cf0', Uranium: '#3ce86a', Nitrogen: '#9fe0ff' };

// --- lignes du site et troncons
const lignes = db.prepare('select distinct l.* from carte_ligne l join carte_etape e on e.ligne = l.cle where e.noeud = ?').all(S.id);
const T = new Map();
for (const l of lignes) {
  l.etapes = db.prepare('select noeud from carte_etape where ligne = ? order by rang').all(l.cle).map((r) => r.noeud);
  l.role = l.vers === S.id ? 'entree' : l.de === S.id ? 'sortie' : 'passage';
  for (let i = 0; i + 1 < l.etapes.length; i++) {
    const [a, b] = [l.etapes[i], l.etapes[i + 1]], cle = [a, b].sort().join('|');
    let t = T.get(cle); if (!t) T.set(cle, (t = { a: N.get(a), b: N.get(b), L: [] }));
    t.L.push({ l, de: N.get(a), vers: N.get(b) });
  }
}
// --- hologramme du site
let holo = null;
if (HOLO) {
  const f = PL + HOLO + '-plan-state.json';
  if (fs.existsSync(f)) holo = JSON.parse(fs.readFileSync(f, 'utf8')); else console.log('ALERTE pas d\'etat d\'hologramme', f);
}
const monde = (u, v) => ({ x: holo.frame.x + u * 100, y: holo.frame.y + v * 100 });
// --- cadre : site, noeuds a moins de RAYON, emprise de l'hologramme
const dansR = (p) => Math.hypot(p.x - S.x, p.y - S.y) <= RAYON;
const pts = [S, ...[...T.values()].flatMap((t) => [t.a, t.b]).filter(dansR)];
if (holo) for (const b of holo.blocs) pts.push(monde(b.u, b.v));
const marge = 25000;
const box = { x0: Math.min(...pts.map((p) => p.x)) - marge, x1: Math.max(...pts.map((p) => p.x)) + marge, y0: Math.min(...pts.map((p) => p.y)) - marge, y1: Math.max(...pts.map((p) => p.y)) + marge };
const { W, H, SC, X0, Y0, px, py } = projection();
const vb = [(box.x0 - X0) / SC, (box.y0 - Y0) / SC, (box.x1 - box.x0) / SC, (box.y1 - box.y0) / SC];
const FOND = fs.existsSync(OUT + 'carte-fond-mixte.jpg') ? 'carte-fond-mixte.jpg' : 'carte-fond.jpg';
const sw = vb[2] / 900; // unite de trait : ~1 px a l'ecran pour une fenetre de 900 px

// --- pieces deja posees (base), en fond
const CLS = [['Build_ConveyorBelt%', '#9aa4b1'], ['Build_ConveyorLift%', '#9aa4b1'], ['Build_Pipeline%', '#5fb0d0'], ['Build_RailroadTrack%', '#d08a5f'], ['Build_ConveyorPole%', '#9aa4b1'], ['Build_PowerPole%', '#e0d060'], ['Build_PowerTower%', '#e0d060']];
const svgP = [];
for (const [c, col] of CLS) for (const r of db.prepare('select x, y, classe from piece where retire_t is null and classe like ? and x between ? and ? and y between ? and ?').all(c, box.x0, box.x1, box.y0, box.y1)) svgP.push(`<circle cx="${px(r.x)}" cy="${py(r.y)}" r="${(1.2 * sw).toFixed(2)}" fill="${col}" opacity="0.7"><title>${esc(r.classe)}</title></circle>`);
const autres = db.prepare("select count(*) n from piece where retire_t is null and x between ? and ? and y between ? and ? and classe not like 'Build_PowerLine%'").get(box.x0, box.x1, box.y0, box.y1).n;

// --- emprise de l'hologramme
const GCOL = { bloc: '#ff9f5a', centrales: '#7bd389', plaine: '#5aa9ff' };
const svgH = [];
if (holo) for (const b of holo.blocs) {
  const a = (b.yaw * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const coin = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = b.u + i * b.lu * c - j * b.lv * s, v = b.v + i * b.lu * s + j * b.lv * c, w = monde(u, v); return px(w.x) + ',' + py(w.y); });
  svgH.push(`<polygon points="${coin.join(' ')}" fill="${GCOL[b.groupe] || '#ccc'}" fill-opacity="0.55" stroke="#101216" stroke-width="${(0.4 * sw).toFixed(2)}"><title>${esc(b.nom)} (${esc(b.groupe)}) — ${Math.round(b.z - b.lz)} à ${Math.round(b.z + b.lz)} m</title></polygon>`);
}
// --- troncons du plan
const svgT = [], svgTl = [];
for (const t of T.values()) {
  if (!dansR(t.a) && !dansR(t.b)) continue;
  const n = t.L.length, pass = t.L.every((x) => x.l.role === 'passage');
  const txt = t.L.map((x) => (NOMS[x.l.objet] || x.l.objet) + ' ' + fr(x.l.debit) + ' : ' + lisible(x.de.nom) + ' → ' + lisible(x.vers.nom) + (x.l.role === 'passage' ? ' (de passage)' : '') + (x.l.genre === 'saut' ? ' (ligne directe)' : '')).join('\n');
  const xy = `x1="${px(t.a.x)}" y1="${py(t.a.y)}" x2="${px(t.b.x)}" y2="${py(t.b.y)}"`;
  svgTl.push(`<line ${xy} stroke="#101216" stroke-width="${((2.5 + 1.6 * n) * sw).toFixed(2)}" stroke-linecap="round" opacity="0.8"/>`);
  svgT.push(`<line ${xy} stroke="${pass ? '#c58bff' : '#ffffff'}" stroke-width="${((1 + 1.6 * n) * sw).toFixed(2)}" stroke-linecap="round" opacity="0.9"><title>${esc(lisible(t.a.nom) + ' – ' + lisible(t.b.nom))} : ${n} ligne${n > 1 ? 's' : ''}, ${fr(Math.hypot(t.a.x - t.b.x, t.a.y - t.b.y) / 100)} m\n${esc(txt)}</title></line>`);
}
// --- noeuds
const svgN = [];
const imp = db.prepare('select i.etiquette, i.noeud from implantation i').all();
for (const n of new Set([...T.values()].flatMap((t) => [t.a, t.b]))) {
  if (!dansR(n)) continue;
  const L = lignes.filter((l) => l.etapes.includes(n.id));
  if (n.genre === 'site') {
    const im = imp.filter((i) => i.noeud === n.id).map((i) => i.etiquette);
    const r = n.id === S.id ? 9 : 4 + Math.sqrt(n.modules || 1);
    svgN.push(`<circle cx="${px(n.x)}" cy="${py(n.y)}" r="${(r * sw).toFixed(2)}" fill="${n.id === S.id ? '#ff6b6b' : im.length ? '#f2c14e' : '#888'}" stroke="#fff" stroke-width="${(1.2 * sw).toFixed(2)}"><title>site ${esc(lisible(n.nom))} — ${n.modules || '?'} modules, ${n.machines || '?'} machines\n${im.length ? 'implanté : ' + esc(im.join(', ')) : 'non implanté'}</title></circle>`);
  } else {
    const res = (L.find((l) => l.de === n.id) || {}).objet;
    svgN.push(`<rect x="${(+px(n.x) - 3 * sw).toFixed(2)}" y="${(+py(n.y) - 3 * sw).toFixed(2)}" width="${(6 * sw).toFixed(2)}" height="${(6 * sw).toFixed(2)}" fill="${COL[res] || '#bbb'}" stroke="#101216" stroke-width="${(0.6 * sw).toFixed(2)}"><title>gisement ${esc(lisible(n.nom))}${res ? ' — ' + esc(NOMS[res] || res) : ' (noeud de passage)'}</title></rect>`);
  }
  svgN.push(`<text x="${(+px(n.x) + 7 * sw).toFixed(2)}" y="${(+py(n.y) - 5 * sw).toFixed(2)}" font-size="${(11 * sw).toFixed(2)}" fill="#e6e6e6" stroke="#101216" stroke-width="${(2.5 * sw).toFixed(2)}" paint-order="stroke">${esc(lisible(n.nom))}</text>`);
}
// --- reperes du montage et esquisse
const lire = (f) => (f ? JSON.parse(fs.readFileSync(f, 'utf8')) : []);
const svgR = lire(arg('repere')).map((r) => `<circle cx="${px(r.x)}" cy="${py(r.y)}" r="${(3.5 * sw).toFixed(2)}" fill="${r.couleur || '#fff'}" stroke="#101216" stroke-width="${(0.8 * sw).toFixed(2)}"><title>${esc(r.nom)}</title></circle><text x="${(+px(r.x) + 5 * sw).toFixed(2)}" y="${(+py(r.y) + 4 * sw).toFixed(2)}" font-size="${(9 * sw).toFixed(2)}" fill="${r.couleur || '#fff'}" stroke="#101216" stroke-width="${(2 * sw).toFixed(2)}" paint-order="stroke">${esc(r.court || r.nom)}</text>`);
const svgE = lire(arg('esquisse')).map((e) => `<polyline points="${e.points.map(([x, y]) => px(x) + ',' + py(y)).join(' ')}" fill="none" stroke="${e.couleur || '#ff4fd8'}" stroke-width="${(3 * sw).toFixed(2)}" stroke-dasharray="${(8 * sw).toFixed(2)} ${(5 * sw).toFixed(2)}" stroke-linecap="round" opacity="0.95"><title>${esc(e.nom)}${e.note ? '\n' + esc(e.note) : ''}</title></polyline><text x="${px(e.points[0][0])}" y="${py(e.points[0][1])}" font-size="${(10 * sw).toFixed(2)}" fill="${e.couleur || '#ff4fd8'}" stroke="#101216" stroke-width="${(2.5 * sw).toFixed(2)}" paint-order="stroke" dx="${(4 * sw).toFixed(2)}" dy="${(-4 * sw).toFixed(2)}">${esc(e.court || e.nom)}</text>`);

const ent = lignes.filter((l) => l.role === 'entree'), sor = lignes.filter((l) => l.role === 'sortie'), pas = lignes.filter((l) => l.role === 'passage');
const liste = (L) => L.sort((a, b) => b.debit - a.debit).map((l) => `<tr><td>${esc(NOMS[l.objet] || l.objet)}</td><td class="n">${fr(l.debit, 1)}</td><td>${esc(lisible(N.get(l.de).nom))} → ${esc(lisible(N.get(l.vers).nom))}</td><td>${l.genre === 'saut' ? 'directe' : 'troncs, par ' + esc(lisible(N.get(l.etapes[l.etapes.indexOf(S.id) + (l.role === 'sortie' ? 1 : -1)]).nom))}</td></tr>`).join('');
fs.writeFileSync(OUT + 'couloirs-' + NOM + '.html', `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Couloirs ${esc(lisible(S.nom))}</title><style>
html,body{margin:0;height:100%;background:#14161a;color:#e6e6e6;font-family:system-ui,Segoe UI,sans-serif}#carte{width:100%;height:100%;display:block;cursor:grab}
#leg{position:fixed;top:10px;left:10px;background:#14161ae8;padding:10px 14px;border-radius:8px;font-size:13px;max-width:560px;max-height:92vh;overflow:auto;line-height:1.45}#leg summary{cursor:pointer;font-weight:600}
#leg table{border-collapse:collapse;margin:4px 0 8px}#leg td{padding:1px 6px;border-bottom:1px solid #2a2e36}#leg td.n{text-align:right}.p{display:inline-block;width:11px;height:11px;margin-right:4px;border-radius:2px;vertical-align:-1px}
#coord{position:fixed;bottom:10px;left:10px;background:#14161ae6;padding:6px 10px;border-radius:6px;font:13px ui-monospace,Consolas,monospace;pointer-events:none}
</style></head><body><div id="leg"><details open><summary>Couloirs du site ${esc(lisible(S.nom))} (plan ${esc(carte.nom || '?')})</summary>
${S.modules} modules, ${S.machines} machines${holo ? ' · hologramme ' + esc(HOLO) + ' : <span class="p" style="background:' + GCOL.bloc + '"></span>bloc et fabriques communes <span class="p" style="background:' + GCOL.centrales + '"></span>centrales <span class="p" style="background:' + GCOL.plaine + '"></span>plaine' : ''}<br>
Traits blancs : tronçons du plan (épaisseur = nombre de lignes, survol = contenu) ; violet : lignes de passage seulement ; tirets roses : couloirs esquissés.<br>
Ronds : rouge = ce site, jaune = site implanté, gris = site non implanté ; carrés : gisements. Points : pièces déjà posées (${autres} dans le cadre).
<details><summary>${ent.length} lignes d'entrée</summary><table>${liste(ent)}</table></details>
<details><summary>${sor.length} ligne${sor.length > 1 ? 's' : ''} de sortie</summary><table>${liste(sor)}</table></details>
<details><summary>${pas.length} lignes de passage</summary><table>${pas.map((l) => `<tr><td>${esc(NOMS[l.objet] || l.objet)}</td><td class="n">${fr(l.debit, 1)}</td><td>${esc(lisible(N.get(l.de).nom))} → ${esc(lisible(N.get(l.vers).nom))}</td><td>${esc(lisible(N.get(l.etapes[l.etapes.indexOf(S.id) - 1]).nom))} → ici → ${esc(lisible(N.get(l.etapes[l.etapes.indexOf(S.id) + 1]).nom))}</td></tr>`).join('')}</table></details>
<small>Molette : zoom · glisser : déplacer</small></details></div><div id="coord">curseur : —</div>
<svg id="carte" xmlns="http://www.w3.org/2000/svg" viewBox="${vb.map((v) => v.toFixed(1)).join(' ')}"><image href="${FOND}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" opacity="0.75"/>
<g>${svgP.join('')}</g><g>${svgTl.join('')}${svgT.join('')}</g><g>${svgH.join('')}</g><g>${svgE.join('')}</g><g>${svgR.join('')}</g><g>${svgN.join('')}</g></svg>
<script>
const svg=document.getElementById('carte');let vb=[${vb.map((v) => v.toFixed(1)).join(',')}];const set=()=>svg.setAttribute('viewBox',vb.map(v=>v.toFixed(1)).join(' '));
svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect(),k=e.deltaY>0?1.2:1/1.2,mx=vb[0]+(e.clientX-r.left)/r.width*vb[2],my=vb[1]+(e.clientY-r.top)/r.height*vb[3];vb=[mx-(mx-vb[0])*k,my-(my-vb[1])*k,vb[2]*k,vb[3]*k];set();},{passive:false});
let d=null;svg.addEventListener('mousedown',e=>{d=[e.clientX,e.clientY,vb[0],vb[1]];});window.addEventListener('mouseup',()=>{d=null;});
window.addEventListener('mousemove',e=>{if(!d)return;const r=svg.getBoundingClientRect();vb[0]=d[2]-(e.clientX-d[0])/r.width*vb[2];vb[1]=d[3]-(e.clientY-d[1])/r.height*vb[3];set();});
const X0=${X0},Y0=${Y0},SC=${SC},co=document.getElementById('coord');
svg.addEventListener('mousemove',e=>{const m=svg.getScreenCTM();if(!m)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()),x=X0+p.x*SC,y=Y0+p.y*SC;co.textContent='x '+Math.round(x/100)+'  y '+Math.round(y/100)+'  ('+(y<=0?'N':'S')+Math.round(Math.abs(y)/1000)+' '+(x>=0?'E':'O')+Math.round(Math.abs(x)/1000)+')';});
</script></body></html>`);
console.log('site', lisible(S.nom), ':', ent.length, 'entrees,', sor.length, 'sorties,', pas.length, 'de passage |', [...T.values()].filter((t) => dansR(t.a) || dansR(t.b)).length, 'troncons dessines |', svgH.length, 'blocs d\'hologramme |', svgP.length, 'pieces posees');
console.log('carte : http://127.0.0.1:8770/couloirs-' + NOM + '.html');
