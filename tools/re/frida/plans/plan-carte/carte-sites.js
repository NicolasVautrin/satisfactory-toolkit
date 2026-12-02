// Carte des sites d'un plan (cache/carte/sites-<nom>.html), extraite de sites.js le 01/12/2026 pour etre reutilisee par
// retroncs.js (couloirs recalcules a plan fige ; utilisateur : « relancer le solveur avec cette position fixe du nuke
// nord-est pour qu'il refasse les couloirs »). Meme sortie qu'avant l'extraction.
//   ecrireCarte({ NOM, sites, couleurSite, BG, G, TR, EAU, gis, legendeRacines, ressources, kmLoc, utLoc, nMod, TRONCS,
//     SAUT, FLUIDES, RES, lignes })
//   sites : [{ x, y, modules, machines, eau, eauCentrales, centre: [{ t: { nom } }], mods: [{ n, q, t: { nom, machines } }] }]
//   BG : [{ g: { k, x, y, res }, s: site, q }] associations gisement -> site ; G : [{ a, b, q, fluide, objets: Set }] lignes
//   entre sites et depuis les gisements (a.id 'g...' pour un gisement) ; TR : resultat de troncs.js ; EAU : resultat
//   d'eau-sites.js ; gis : gisements { k, x, y, res, q, nom } ; legendeRacines : [{ nom, couleur }] (sites centraux non
//   fixes) ; ressources : ressources des gisements a afficher en legende
'use strict';
const fs = require('fs');
const ROOT = 'C:/Users/nicolasv/satisfactory-toolkit/';
const OUT = ROOT + 'tools/re/frida/plans/cache/carte/';
const { MK6, MK2 } = require('./troncs');
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const dm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;

// projection monde -> pixels de la carte (fond assemble des tuiles du relief) ; px / py rendent le texte ecrit dans la carte
function projection() {
  const meta = require(ROOT + 'data/viewer-assets/landscape/landscape_layout.json');
  const TPX = 32, TILE = 12700, OFF = 50800;
  const minX = Math.min(...meta.map((m) => m.worldMinX)), minY = Math.min(...meta.map((m) => m.worldMinY)), maxX = Math.max(...meta.map((m) => m.worldMaxX)), maxY = Math.max(...meta.map((m) => m.worldMaxY));
  const W = Math.round((maxX - minX) / TILE) * TPX, H = Math.round((maxY - minY) / TILE) * TPX, SC = TILE / TPX, X0 = minX - OFF, Y0 = minY - OFF;
  return { W, H, SC, X0, Y0, px: (x) => ((x - X0) / SC).toFixed(1), py: (y) => ((y - Y0) / SC).toFixed(1) };
}

function ecrireCarte({ NOM, sites, couleurSite, BG, G, TR, EAU, gis, legendeRacines, ressources, kmLoc, utLoc, nMod, TRONCS, SAUT, FLUIDES, RES, lignes }) {
  const { W, H, SC, X0, Y0, px, py } = projection();
  const FOND = fs.existsSync(OUT + 'carte-fond-mixte.jpg') ? 'carte-fond-mixte.jpg' : 'carte-fond.jpg';
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  // couleurs des ressources : celles de juge-carte.js (charbon eclairci, pour rester lisible en trait sur fond sombre)
  const COL = { Iron: '#c9643b', Copper: '#e8a33d', Stone: '#b9b4a6', Coal: '#6e6e6e', Oil: '#7b3fa0', Gold: '#e6d34a', RawQuartz: '#e86fb8', Bauxite: '#ff2020', Sulfur: '#d6e83c', SAM: '#8a5cf0', Uranium: '#3ce86a', Nitrogen: '#9fe0ff', NitrogenGas: '#9fe0ff' }, COL_EAU = '#3aa0ff';
  // gisement -> site (utilisateur, 24/11/2026 : « distingue les deux, et associe une couleur pour chaque type de gisement ») :
  // a moins d'un saut, une ligne a construire (trait plein, de la couleur de la ressource) ; au-dela, le debit passe par les
  // troncs et le trait ne fait qu'associer le gisement a son site (pointille)
  const pluriel = (n, un, plusieurs) => n + ' ' + (n > 1 ? plusieurs : un);
  const trait = (e) => {
    const d = dm(e.g, e.s), court = d <= SAUT, n = lignes(e.q, e.g.res);
    return `<line x1="${px(e.g.x)}" y1="${py(e.g.y)}" x2="${px(e.s.x)}" y2="${py(e.s.y)}" stroke="${COL[e.g.res] || '#bbb'}" ${court ? `stroke-width="${(0.8 + 0.9 * n).toFixed(1)}" opacity="0.95"` : 'stroke-width="1" stroke-dasharray="5 4" opacity="0.55"'}><title>${esc(RES[e.g.res] || e.g.res)} : ${fr(e.q)} /min, ${fr(d)} m\n${court ? 'ligne à construire : ' + (FLUIDES.has(e.g.res) ? pluriel(n, 'tuyau', 'tuyaux') : pluriel(n, 'convoyeur Mk6', 'convoyeurs Mk6')) : 'association seulement : le débit passe par les troncs'}\ngisement ${card(e.g)} → site ${card(e.s)}</title></line>`;
  };
  const svgB = BG.filter((e) => dm(e.g, e.s) <= SAUT).map(trait), svgA = BG.filter((e) => dm(e.g, e.s) > SAUT).map(trait);
  const svgC = G.filter((e) => !e.a.id.startsWith('g') && dm(e.a, e.b) <= SAUT).map((e) => `<line x1="${px(e.a.x)}" y1="${py(e.a.y)}" x2="${px(e.b.x)}" y2="${py(e.b.y)}" stroke="#cfd8e3" stroke-width="${(1 + 1.4 * Math.ceil(e.q / (e.fluide ? MK2 : MK6) - 1e-9)).toFixed(1)}" opacity="0.8"><title>${fr(e.q)} /min, ${fr(dm(e.a, e.b))} m, ${[...e.objets].join(', ')}</title></line>`);
  // troncs : blancs a lisere sombre (l'orange d'avant se confondait avec le cuivre)
  const xyT = (g) => `x1="${px(g.a.x)}" y1="${py(g.a.y)}" x2="${px(g.b.x)}" y2="${py(g.b.y)}" stroke-linecap="round"`, largT = (g) => 1.5 + 1.6 * (g.mk6 + g.mk2);
  const svgTl = TR.segments.map((g) => `<line ${xyT(g)} stroke="#101216" stroke-width="${(largT(g) + 2.4).toFixed(1)}" opacity="0.9"/>`);
  const svgT = TR.segments.map((g) => `<line ${xyT(g)} stroke="#ffffff" stroke-width="${largT(g).toFixed(1)}" opacity="0.95"><title>tronc : ${pluriel(g.mk6, 'convoyeur Mk6', 'convoyeurs Mk6')} (${fr(g.q6)} /min), ${pluriel(g.mk2, 'tuyau', 'tuyaux')} (${fr(g.q2)} m³/min), ${fr(g.len)} m</title></line>`);
  const prisG = new Map(); for (const e of BG) prisG.set(e.g.k, (prisG.get(e.g.k) || 0) + e.q);
  const svgG = gis.map((g) => { const q = prisG.get(g.k) || 0; return `<circle cx="${px(g.x)}" cy="${py(g.y)}" r="3.2" fill="${COL[g.res] || '#888'}" stroke="#101216" stroke-width="0.9" opacity="${q > 0.5 ? 1 : 0.4}"><title>${esc(g.nom)} ${fr(g.q)} /min — ${card(g)}\n${q > 0.5 ? 'exploité : ' + fr(q) + ' /min' : 'non exploité par ce plan'}</title></circle>`; });
  // eau : un trait par liaison source -> site (tuyaux a construire, epaisseur selon leur nombre), un carre par source d'eau
  // prise (losange : puits d'eau), taille selon ses extracteurs
  const svgE = EAU.liens.map((l) => `<line x1="${px(l.de.x)}" y1="${py(l.de.y)}" x2="${px(l.vers.x)}" y2="${py(l.vers.y)}" stroke="${COL_EAU}" stroke-width="${Math.min(10, 0.8 + 0.5 * l.tuyaux).toFixed(1)}" opacity="0.9"><title>eau : ${fr(l.q)} m³/min, ${pluriel(l.tuyaux, 'tuyau', 'tuyaux')} à construire, ${fr(l.m)} m\n${esc(l.de.sorte)} ${card(l.de)} → site ${card(l.vers)}</title></line>`);
  const svgEs = EAU.sources.map((s) => {
    const r = 2.5 + 0.9 * Math.sqrt(s.extracteurs), x = +px(s.x), y = +py(s.y), f1 = (v) => v.toFixed(1);
    const t = `<title>source d'eau : ${esc(s.sorte)} ${card(s)}\n${pluriel(s.extracteurs, 'extracteur', 'extracteurs')} : ${fr(s.q)} m³/min pris sur ${fr(s.capacite)} possibles\neau à ${fr(s.niveau / 100)} m</title>`;
    return s.sorte === 'puits' ? `<polygon points="${x},${f1(y - r)} ${f1(x + r)},${y} ${x},${f1(y + r)} ${f1(x - r)},${y}" fill="${COL_EAU}" stroke="#fff" stroke-width="1">${t}</polygon>` : `<rect x="${f1(x - r)}" y="${f1(y - r)}" width="${f1(2 * r)}" height="${f1(2 * r)}" rx="1.5" fill="${COL_EAU}" stroke="#fff" stroke-width="1">${t}</rect>`;
  });
  const svgS = sites.map((s) => `<circle cx="${px(s.x)}" cy="${py(s.y)}" r="${Math.max(5, Math.sqrt(s.machines) / 2.2).toFixed(1)}" fill="${couleurSite(s)}" stroke="${s.centre.length ? '#fff' : '#111'}" stroke-width="${s.centre.length ? 3.5 : 1.5}"><title>${card(s)} — ${s.modules} modules, ${s.machines} machines${s.eau > 0.5 ? ', eau ' + fr(s.eau) + ' m³/min' + (s.eauCentrales ? ' (dont centrales ' + fr(s.eauCentrales) + ')' : '') : ''}${s.centre.length ? '\nSITE CENTRAL : ' + s.centre.map((n) => n.t.nom).join(', ') : ''}\n${s.mods.sort((a, b) => b.n * (b.t.machines || 6) - a.n * (a.t.machines || 6)).slice(0, 14).map((m) => m.n + ' × ' + esc(m.t.nom) + ' (' + fr(m.q, 1) + ' /min)').join('\n')}</title></circle>`);
  fs.writeFileSync(OUT + 'sites-' + NOM + '.html', `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Sites ${esc(NOM)}</title><style>
html,body{margin:0;height:100%;background:#14161a;color:#e6e6e6;font-family:system-ui,Segoe UI,sans-serif}#carte{width:100%;height:100%;display:block;cursor:grab}
#leg{position:fixed;top:10px;left:10px;background:#14161ae6;padding:10px 14px;border-radius:8px;font-size:13px;max-width:600px;line-height:1.5}#leg b{font-size:14px}#leg span.p{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:5px;border:1px solid #0008}#leg span.c{border-radius:2px}
#leg span.t{display:inline-block;width:26px;height:0;border-top:3px solid #ccc;vertical-align:middle;margin-right:5px}#leg span.t.pt{border-top-style:dashed;border-top-width:2px}#leg span.r{white-space:nowrap;margin-right:9px}#leg label{white-space:nowrap;margin-right:10px;cursor:pointer}#leg input{vertical-align:-2px}#leg summary{cursor:pointer;user-select:none}
#coord{position:fixed;bottom:10px;left:10px;background:#14161ae6;padding:6px 10px;border-radius:6px;font:13px ui-monospace,Consolas,monospace;pointer-events:none}
</style></head><body><div id="leg"><details open><summary><b>Sites par barycentres, du sink vers les gisements</b></summary>Plan ${esc(NOM)} · ${sites.length} sites, ${nMod} modules · ${fr(TR.km + kmLoc)} km de lignes (utile ${fr(TR.utile + utLoc)}, vide ${fr(TR.km - TR.utile + kmLoc - utLoc)})<br>
Un rond = un site (taille selon ses machines), cerclé de blanc s'il est central, de la couleur du site central qu'il sert :<br>${legendeRacines.map((r) => `<span class="p" style="background:${r.couleur}"></span>${esc(r.nom)}`).join(' &nbsp; ')} &nbsp; <span class="p" style="background:#7bd389"></span>nucléaire<br>
Gisements et leurs traits, une couleur par ressource :<br>${ressources.map((r) => `<span class="r"><span class="p" style="background:${COL[r] || '#bbb'}"></span>${esc(RES[r])}</span>`).join('')}<span class="r"><span class="p c" style="background:${COL_EAU}"></span>eau (carré : source prise)</span><br>
<span class="r"><span class="t"></span>trait plein de couleur : ligne à construire, du gisement ou de la source d'eau à son site</span><br>
<span class="r"><span class="t pt"></span>pointillé : simple association, le débit passe par les troncs (rien à construire sur ce trait)</span><br>
<span class="r"><span class="t" style="border-top-color:#fff;border-top-width:5px"></span>blanc épais : troncs (épaisseur = nombre de lignes)</span><span class="r"><span class="t" style="border-top-color:#cfd8e3"></span>gris clair : lignes d'un saut entre sites</span><br>
${TR.prises ? `Troncs en prise au passage (un convoyeur ne se sépare jamais, chaque site prend ses objets au passage) : ${TR.prises.prises} prises sur ${TR.prises.noeudsPrises} sites, ${TR.prises.bouts} bouts de ligne sur ${TR.prises.noeudsBouts} sites<br>` : TRONCS === 'aucun' ? 'Troncs sans mélange : une ligne par objet<br>' : ''}Eau (sites à leur place) : ${fr(EAU.total)} m³/min, ${fr(EAU.extracteurs)} extracteurs sur ${EAU.sources.length} sources, ${fr(EAU.km, 1)} km de tuyaux en plus des lignes${EAU.manque > 0.5 ? ', <b>manque ' + fr(EAU.manque) + ' m³/min</b>' : ''}<br>
Afficher : <label><input type="checkbox" checked data-g="g-b">lignes des gisements</label><label><input type="checkbox" checked data-g="g-a">associations</label><label><input type="checkbox" checked data-g="g-e">eau</label><label><input type="checkbox" checked data-g="g-c">lignes d'un saut</label><label><input type="checkbox" checked data-g="g-t">troncs</label><label><input type="checkbox" checked data-g="g-g">gisements</label><br>
<small>Molette : zoom · glisser : déplacer · survol : détail</small></details></div><div id="coord">curseur : —</div>
<svg id="carte" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><image href="${FOND}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" opacity="0.7"/>
<g id="g-a">${svgA.join('')}</g><g id="g-t">${svgTl.join('')}${svgT.join('')}</g><g id="g-c">${svgC.join('')}</g><g id="g-e">${svgE.join('')}${svgEs.join('')}</g><g id="g-b">${svgB.join('')}</g><g id="g-g">${svgG.join('')}</g><g>${svgS.join('')}</g></svg>
<script>
const svg=document.getElementById('carte');let vb=[0,0,${W},${H}];const set=()=>svg.setAttribute('viewBox',vb.map(v=>v.toFixed(1)).join(' '));
svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect(),k=e.deltaY>0?1.2:1/1.2,mx=vb[0]+(e.clientX-r.left)/r.width*vb[2],my=vb[1]+(e.clientY-r.top)/r.height*vb[3];vb=[mx-(mx-vb[0])*k,my-(my-vb[1])*k,vb[2]*k,vb[3]*k];set();},{passive:false});
let d=null;svg.addEventListener('mousedown',e=>{d=[e.clientX,e.clientY,vb[0],vb[1]];});window.addEventListener('mouseup',()=>{d=null;});
window.addEventListener('mousemove',e=>{if(!d)return;const r=svg.getBoundingClientRect();vb[0]=d[2]-(e.clientX-d[0])/r.width*vb[2];vb[1]=d[3]-(e.clientY-d[1])/r.height*vb[3];set();});
document.querySelectorAll('#leg input[data-g]').forEach(c=>c.addEventListener('change',()=>{document.getElementById(c.dataset.g).style.display=c.checked?'':'none';}));
// coordonnees du jeu sous le curseur (utilisateur, 25/11/2026 : « quand je deplace le curseur sur la map est-ce que tu peux
// afficher les vrais coordonnees du jeu », « on devrait avoir un truc comme 1833 1885 ») : en metres comme le jeu, plus la
// notation de la carte
const X0=${X0},Y0=${Y0},SC=${SC},co=document.getElementById('coord');
svg.addEventListener('mousemove',e=>{const m=svg.getScreenCTM();if(!m)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()),x=X0+p.x*SC,y=Y0+p.y*SC;co.textContent='x '+Math.round(x/100)+'  y '+Math.round(y/100)+'  ('+(y<=0?'N':'S')+Math.round(Math.abs(y)/1000)+' '+(x>=0?'E':'O')+Math.round(Math.abs(x)/1000)+')';});
const dl=document.querySelector('#leg details');try{if(localStorage.getItem('legende')==='0')dl.open=false;}catch(e){}dl.addEventListener('toggle',()=>{try{localStorage.setItem('legende',dl.open?'1':'0');}catch(e){}});
</script></body></html>`);
}

module.exports = { ecrireCarte, projection };
