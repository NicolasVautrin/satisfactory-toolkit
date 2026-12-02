// Couloirs des intrants de la tour de carburant de 7 modules (fusee-tour7.js), definis et montres sur une carte AVANT de
// construire (regle de la pile NE, 22/11/2026 : « definir les couloirs et meme qu'ils apparaissent sur la map avant de
// commencer a construire »). Repartition des sources entre la tour de 7 et la tour de 8 validee par l'utilisateur le
// 26/11/2026 (« go ») : petrole des pompes S188 E182 / S191 E185 (colonnes de la grotte gardees) + S203 E170 ; soufre
// S153 E242 + 235 de S220 E96 (ligne commune avec la tour de 8) ; charbon S181 E206 (foreuse commune) ; azote des 8
// satellites S133-S139 E212-E218 ; fer S147 E221 ; eau du lac 367 en S203 E154 ; atelier d'acide au bout est, acide mene
// aux tetes ouest par le cote nord. Lignes venant de l'ouest par le cote nord (la tour de 8 est a l'ouest-sud-ouest).
// Coordonnees : repere local de la tour de 7 (repere.js : x le long de l'axe vers l'est du montage, y vers le sud), cotes
// en metres pour les hauteurs. Relief le long de chaque couloir par la base geographique (TRACER_AGENT=geo).
//   node couloirs-tour7.js        ecrit couloirs-tour7.json et la carte cache/carte/couloirs-tour7.html
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const ROOT = 'C:/Users/nicolasv/satisfactory-toolkit/';
const OUT = ROOT + 'tools/re/frida/plans/cache/carte/';
const { repere } = require(ROOT + 'tools/re/frida/plans/repere.js');
const R7 = repere({ centre: { x: 187409.69, y: 177469.93 }, axe: 304.6199923575833, origine: { x: 65250, y: -6100 } });
const T8 = { x: 186752.03375, y: 207243.66130, z: 12500 };   // hologramme de la tour de 8 (26/11/2026)
const R8 = repere({ centre: { x: T8.x, y: T8.y }, axe: 304.6199923575833, origine: { x: 65250, y: -6100 } });
const PLAN = JSON.parse(fs.readFileSync(ROOT + 'tools/re/frida/plans/fusee-tour7-plan-state.json', 'utf8')).PLAN;
const SRC = JSON.parse(fs.readFileSync(process.env.SOURCES_TOUR7 || S + 'sources-tour7.json', 'utf8'));
const L7 = (p) => R7.local(p);
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
// emprise d'une tour (controle a blanc de fusee-tour7.js) et abords : bandes de 15 m aux bouts, couloir nord de 20 m
const E = { x0: 53900, x1: 77200, y0: -14700, y1: 1540 }, BOUT = 1500, COUL = 2000;
const YN = E.y0 - COUL / 2;                                       // axe du couloir nord
const XE = E.x1 + BOUT / 2, XO = E.x0 - BOUT / 2;                  // axes des bandes est et ouest
// tetes de la tour (pieces du plan a blanc, repere local) : x, y, z par etage
const tete = (cle) => { const p = PLAN[cle]; if (!p) throw new Error('piece du plan absente : ' + cle); return p.at; };
const ET = ['e1', 'e2', 'e3', 'e4'];
const TETES = {
  petrole: ET.map((e) => tete(e + ' petrole 73200')), 'soufre T': ET.map((e) => tete(e + ' soufre T 0')), 'soufre N': ET.map((e) => tete(e + ' soufre N 0')),
  charbon: ET.map((e) => tete(e + ' charbon N 0')), azote: ET.map((e) => tete(e + ' azote N 74400')), eau: ET.map((e) => tete(e + ' eau bas 71800')),
  acide: ET.map((e) => tete(e + ' nitrique K ' + (e === 'e4' ? 66000 : 58400))),
};
// besoins par etage (etages de 2 modules, puis l'etage d'un module), fusee-ne.js / fusee-tour.js
const BES = { petrole: [390, 390, 390, 195], 'soufre T': [210, 210, 210, 105], 'soufre N': [200, 200, 200, 100], charbon: [100, 100, 100, 50], azote: [150, 150, 150, 75], eau: [600, 600, 600, 300], acide: [70, 70, 70, 35] };
const src = (res, c) => { const s = SRC.find((x) => x.res === res && x.carte === c); if (!s) throw new Error('source absente : ' + res + ' ' + c); return Object.assign({}, s, L7(s)); };
// atelier d'acide (245 /min : 9 melangeurs, 5 constructeurs de plaques, 2 raffineries de lingots purs) au bout est, au nord
const ATELIER = { x0: XE + 1500, x1: XE + 1500 + 7000, y0: YN - 1000, y1: YN + 6000 };
const ATC = { x: (ATELIER.x0 + ATELIER.x1) / 2, y: (ATELIER.y0 + ATELIER.y1) / 2 };
// couloirs : points du repere local (z en m : hauteur de passage ; null = depuis la source, au sol)
const P = (x, y, z) => ({ x, y, z });
const az = SRC.filter((s) => s.res === 'azote').map((s) => Object.assign({}, s, L7(s)));
const AZC = { x: az.reduce((a, s) => a + s.x, 0) / az.length, y: az.reduce((a, s) => a + s.y, 0) / az.length };
const s188 = src('petrole', 'S188 E182'), s191 = src('petrole', 'S191 E185'), s203 = src('petrole', 'S203 E170');
const sS = src('soufre', 'S153 E242'), sS2 = src('soufre', 'S220 E96'), sC = src('charbon', 'S181 E206'), sF = src('fer', 'S147 E221'), sE = src('eau', 'S203 E154');
const T8C = L7({ x: T8.x, y: T8.y });
const COULOIRS = [
  { id: 'petrole', res: 'Oil', nom: 'petrole', q: 1350, lignes: '3 tuyaux', note: 'colonnes de la grotte gardees jusqu\'a ~175 m (pompes S188 E182, S191 E185), S203 E170 ramene a la bande ouest ; couloir nord ; montee dans la bande est jusqu\'aux 4 tetes (184 a 331 m)',
    pts: [P(s203.x, s203.y, null), P(XO, s203.y, 176), P(XO, YN, 176), P(XE, YN, 176), P(XE, TETES.petrole[0].y, 176)], branches: [[P(s188.x, s188.y, null), P(XO, s188.y, 176)], [P(s191.x, s191.y, null), P(XO, s191.y, 176), P(XO, s203.y, 176)]] },
  { id: 'eau', res: 'Water', nom: 'eau', q: 2383, lignes: '4 tuyaux (un par etage) + 1 vers l\'atelier', note: '8 extracteurs au lac (S203 E154, -94 m), montee au bord du lac, couloir nord, montee dans la bande est aux tetes des D (167 a 314 m) ; eau de l\'atelier d\'acide (283)',
    pts: [P(sE.x, sE.y, null), P(XO, YN, 172), P(XE, YN, 172), P(XE, TETES.eau[0].y, 172)], branches: [[P(XE, YN, 172), P(ATC.x, ATC.y, 172)]] },
  { id: 'acide', res: 'NitricAcid', nom: 'acide nitrique', q: 245, lignes: '1 tuyau', note: 'de l\'atelier (bout est) aux tetes K de l\'ouest par le couloir nord ; montee dans la bande ouest (171 a 318 m)',
    pts: [P(ATC.x, ATC.y, 180), P(XE, YN, 180), P(XO, YN, 180), P(XO, TETES.acide[0].y, 180)] },
  { id: 'azote', res: 'Nitrogen', nom: 'azote', q: 1505, lignes: '1 tuyau aux tetes N (525) + 2 vers l\'atelier (980)', note: '8 satellites (4 equipes pour la pile NE, 4 libres), pressuriseur en place ; aux tetes N (167 a 314 m) et a l\'atelier d\'acide',
    pts: [P(AZC.x, AZC.y, null), P(XE + 300, TETES.azote[0].y, 167)], branches: [[P(AZC.x, AZC.y, null), P(ATC.x, ATC.y, 180)]] },
  { id: 'soufre', res: 'Sulfur', nom: 'soufre', q: 1200, lignes: '1 convoyeur', note: 'foreuse S153 E242 en place (ligne de la pile NE a refaire vers la tour) ; ascenseurs dans la bande est jusqu\'aux tetes T et N (163 a 310 m)',
    pts: [P(sS.x, sS.y, null), P(XE + 600, TETES['soufre T'][0].y, 163)] },
  { id: 'soufre2', res: 'Sulfur', nom: 'soufre (S220 E96)', q: 600, lignes: '1 convoyeur (600 : 235 tour de 7, 365 tour de 8)', note: 'foreuse libre au sud-ouest, 1,1 km ; separation pres de la tour de 8, 235 vers le couloir nord de la tour de 7',
    pts: [P(sS2.x, sS2.y, null), P(T8C.x - 2000, YN - 6000, 172), P(XO, YN, 172), P(XE, YN, 172), P(XE + 600, TETES['soufre N'][0].y, 163)], branches: [[P(T8C.x - 2000, YN - 6000, 172), P(T8C.x, T8C.y - 9000, 150)]] },
  // charbon : la colline du sud-est (215-222 m, x local 78 000 .. 85 000, y 5 000 .. 8 000) barre le chemin direct vers la
  // bande est ; on remonte vers la tour de 7 a l'ouest de la colline, puis le long de son cote sud (la tour de 8 n'est pas en
  // face : elle est a l'ouest-sud-ouest) jusqu'a la bande est
  { id: 'charbon', res: 'Coal', nom: 'charbon', q: 750, lignes: '1 convoyeur (350 tour de 7, 400 tour de 8)', note: 'foreuse libre S181 E206 ; vers le cote sud de la tour de 7, a l\'ouest de la colline du sud-est, puis bande est (tetes N, 175 a 322 m) ; separation au pied pour la tour de 8',
    pts: [P(sC.x, sC.y, null), P(sC.x, E.y1 + 1300, 170), P(XE + 1200, E.y1 + 1300, 170), P(XE + 1200, TETES.charbon[0].y, 175)], branches: [[P(sC.x, sC.y, null), P(T8C.x + 13000, T8C.y, 150)]] },
  { id: 'fer', res: 'Iron', nom: 'fer (plaques d\'acide)', q: 66, lignes: '1 convoyeur', note: 'foreuse S147 E221 en place (atelier d\'acide de la pile NE)', pts: [P(sF.x, sF.y, null), P(ATC.x, ATC.y, 180)] },
];
// --- relief le long des couloirs (base geographique) ---------------------------------------------------------------
async function relief() {
  const geo = require(ROOT + 'tools/re/frida/plans/geo-agent.js');
  for (const C of COULOIRS) {
    const tronc = [C.pts, ...(C.branches || [])];
    C.relief = [];
    for (const pts of tronc) for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.ceil(L / 400));
      const ech = []; for (let k = 0; k <= n; k++) { const t = k / n; ech.push(R7.monde({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })); }
      const z = (await geo.call('reliefPoints', ech, 90000, -60000)).z.filter((v) => v != null).map((v) => v / 100);
      C.relief.push({ de: a, a: b, m: L / 100, sol: Math.max(...z), passage: b.z });
    }
  }
}
// --- carte ------------------------------------------------------------------------------------------------------------
function carte() {
  const meta = require(ROOT + 'data/viewer-assets/landscape/landscape_layout.json');
  const TPX = 32, TILE = 12700, OFF = 50800;
  const minX = Math.min(...meta.map((m) => m.worldMinX)), minY = Math.min(...meta.map((m) => m.worldMinY)), maxX = Math.max(...meta.map((m) => m.worldMaxX)), maxY = Math.max(...meta.map((m) => m.worldMaxY));
  const W = Math.round((maxX - minX) / TILE) * TPX, H = Math.round((maxY - minY) / TILE) * TPX, SC = TILE / TPX, X0 = minX - OFF, Y0 = minY - OFF;
  const px = (x) => (x - X0) / SC, py = (y) => (y - Y0) / SC;
  const FOND = fs.existsSync(OUT + 'carte-fond-mixte.jpg') ? 'carte-fond-mixte.jpg' : 'carte-fond.jpg';
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const COL = { Oil: '#7b3fa0', Water: '#3aa0ff', NitricAcid: '#ff7a3d', Nitrogen: '#9fe0ff', Sulfur: '#d6e83c', Coal: '#9a9a9a', Iron: '#c9643b' };
  const poly = (R, b, attr, titre) => { const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => R.monde({ x, y })).map((p) => px(p.x).toFixed(1) + ',' + py(p.y).toFixed(1)).join(' '); return `<polygon points="${pts}" ${attr}>${titre ? '<title>' + esc(titre) + '</title>' : ''}</polygon>`; };
  const ligne = (pts, attr, titre) => '<polyline points="' + pts.map((p) => R7.monde(p)).map((p) => px(p.x).toFixed(1) + ',' + py(p.y).toFixed(1)).join(' ') + '" ' + attr + '><title>' + titre + '</title></polyline>';
  const svg = [];
  // tours, abords, atelier
  svg.push(poly(R7, { x0: E.x0 - BOUT, x1: E.x1 + BOUT, y0: E.y0 - COUL, y1: E.y1 }, 'fill="#ffffff22" stroke="#ffffff66" stroke-dasharray="4 3"', 'abords de la tour de 7 : bandes de 15 m aux bouts, couloir nord de 20 m'));
  svg.push(poly(R7, E, 'fill="#e8a33d55" stroke="#e8a33d" stroke-width="2"', 'tour de 7 (posee) : 233 x 162 m, base 162 m, sommet ~576 m'));
  svg.push(poly(R8, { x0: E.x0 - BOUT, x1: E.x1 + BOUT, y0: E.y0 - COUL, y1: E.y1 + COUL }, 'fill="#ffffff18" stroke="#ffffff55" stroke-dasharray="4 3"', 'abords de la tour de 8'));
  svg.push(poly(R8, E, 'fill="#8a5cf044" stroke="#8a5cf0" stroke-width="2" stroke-dasharray="8 4"', 'tour de 8 (hologramme) : base 125 m, sommet ~571 m'));
  svg.push(poly(R7, ATELIER, 'fill="#ff7a3d55" stroke="#ff7a3d" stroke-width="2"', 'atelier d\'acide nitrique : 245 /min (9 melangeurs, 5 constructeurs de plaques, 2 raffineries de lingots purs)'));
  // couloirs
  for (const C of COULOIRS) {
    const t = `${esc(C.nom)} : ${fr(C.q)} /min, ${esc(C.lignes)}\n${esc(C.note)}\n` + C.relief.map((r) => `troncon ${fr(r.m)} m : sol au plus ${fr(r.sol)} m${r.passage != null ? ', passage a ' + r.passage + ' m' + (r.passage - r.sol < 5 ? ' (MARGE ' + fr(r.passage - r.sol) + ' m)' : '') : ''}`).join('\n');
    for (const pts of [C.pts, ...(C.branches || [])]) svg.push(ligne(pts, `fill="none" stroke="${COL[C.res]}" stroke-width="${C.id === 'eau' || C.id === 'petrole' ? 5 : 3.5}" stroke-linejoin="round" opacity="0.95"`, t));
  }
  // tetes et sources
  for (const [k, L] of Object.entries(TETES)) { const p = R7.monde(L[0]); svg.push(`<circle cx="${px(p.x).toFixed(1)}" cy="${py(p.y).toFixed(1)}" r="3" fill="#fff" stroke="#000"><title>tetes ${esc(k)} : ${L.map((q, i) => ET[i] + ' ' + fr(q.z / 100) + ' m (' + BES[k][i] + ' /min)').join(', ')}</title></circle>`); }
  for (const s of SRC) { const p = { x: s.x, y: s.y }; svg.push(`<rect x="${(px(p.x) - 4).toFixed(1)}" y="${(py(p.y) - 4).toFixed(1)}" width="8" height="8" fill="${COL[{ petrole: 'Oil', soufre: 'Sulfur', charbon: 'Coal', fer: 'Iron', azote: 'Nitrogen', eau: 'Water' }[s.res]]}" stroke="#fff"><title>${esc(s.res)} ${esc(s.carte)} : ${fr(s.q)} /min pour la tour de 7${s.equipe ? ' (en place : ' + esc(s.equipe) + ')' : ' (libre)'}</title></rect>`); }
  // cadrage : la zone des couloirs
  const tous = COULOIRS.flatMap((C) => [C.pts, ...(C.branches || [])].flat()).map((p) => R7.monde(p));
  const bx = { x0: Math.min(...tous.map((p) => px(p.x))) - 40, x1: Math.max(...tous.map((p) => px(p.x))) + 40, y0: Math.min(...tous.map((p) => py(p.y))) - 40, y1: Math.max(...tous.map((p) => py(p.y))) + 40 };
  const leg = COULOIRS.map((C) => `<span class="r"><span class="t" style="border-top-color:${COL[C.res]}"></span>${esc(C.nom)} ${fr(C.q)} /min (${esc(C.lignes)}) — ${fr(C.relief.reduce((a, r) => a + r.m, 0))} m</span>`).join('<br>');
  const alertes = COULOIRS.flatMap((C) => C.relief.filter((r) => r.passage != null && r.passage - r.sol < 5).map((r) => esc(C.nom) + ' : sol a ' + fr(r.sol) + ' m pour un passage a ' + r.passage + ' m'));
  fs.writeFileSync(OUT + 'couloirs-tour7.html', `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Couloirs tour de 7</title><style>
html,body{margin:0;height:100%;background:#14161a;color:#e6e6e6;font-family:system-ui,Segoe UI,sans-serif}#carte{width:100%;height:100%;display:block;cursor:grab}
#leg{position:fixed;top:10px;left:10px;background:#14161ae6;padding:10px 14px;border-radius:8px;font-size:13px;max-width:640px;line-height:1.5}#leg summary{cursor:pointer}
#leg span.t{display:inline-block;width:26px;height:0;border-top:4px solid #ccc;vertical-align:middle;margin-right:6px}#leg span.r{white-space:nowrap}
#coord{position:fixed;bottom:10px;left:10px;background:#14161ae6;padding:6px 10px;border-radius:6px;font:13px ui-monospace,Consolas,monospace;pointer-events:none}
</style></head><body><div id="leg"><details open><summary><b>Couloirs des intrants de la tour de 7</b></summary>
Orange plein : tour de 7 (posee) ; violet pointille : tour de 8 (hologramme) ; blanc pointille : abords (bandes de 15 m aux bouts, couloirs de 20 m) ; orange clair : atelier d'acide.<br>
Carres : sources (survol : debit, en place ou libre) ; ronds blancs : tetes de la tour (survol : hauteurs par etage).<br>${leg}<br>
${alertes.length ? '<b>Marge de moins de 5 m au-dessus du sol :</b> ' + alertes.join(' ; ') : 'Partout au moins 5 m entre le sol et la hauteur de passage prevue.'}<br>
<small>Molette : zoom · glisser : deplacer · survol : detail</small></details></div><div id="coord">curseur : —</div>
<svg id="carte" xmlns="http://www.w3.org/2000/svg" viewBox="${bx.x0.toFixed(1)} ${bx.y0.toFixed(1)} ${(bx.x1 - bx.x0).toFixed(1)} ${(bx.y1 - bx.y0).toFixed(1)}"><image href="${FOND}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" opacity="0.75"/>${svg.join('')}</svg>
<script>
const svg=document.getElementById('carte');let vb=svg.getAttribute('viewBox').split(' ').map(Number);const set=()=>svg.setAttribute('viewBox',vb.map(v=>v.toFixed(1)).join(' '));
svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect(),k=e.deltaY>0?1.2:1/1.2,mx=vb[0]+(e.clientX-r.left)/r.width*vb[2],my=vb[1]+(e.clientY-r.top)/r.height*vb[3];vb=[mx-(mx-vb[0])*k,my-(my-vb[1])*k,vb[2]*k,vb[3]*k];set();},{passive:false});
let d=null;svg.addEventListener('mousedown',e=>{d=[e.clientX,e.clientY,vb[0],vb[1]];});window.addEventListener('mouseup',()=>{d=null;});
window.addEventListener('mousemove',e=>{if(!d)return;const r=svg.getBoundingClientRect();vb[0]=d[2]-(e.clientX-d[0])/r.width*vb[2];vb[1]=d[3]-(e.clientY-d[1])/r.height*vb[3];set();});
const X0=${X0},Y0=${Y0},SC=${SC},co=document.getElementById('coord');
svg.addEventListener('mousemove',e=>{const m=svg.getScreenCTM();if(!m)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()),x=X0+p.x*SC,y=Y0+p.y*SC;co.textContent='x '+Math.round(x/100)+'  y '+Math.round(y/100)+'  ('+(y<=0?'N':'S')+Math.round(Math.abs(y)/1000)+' '+(x>=0?'E':'O')+Math.round(Math.abs(x)/1000)+')';});
</script></body></html>`);
  return alertes;
}
(async () => {
  await relief();
  const alertes = carte();
  fs.writeFileSync(S + 'couloirs-tour7.json', JSON.stringify({ date: new Date().toISOString(), repere: { centre: R7.centre, axe: R7.axe, origine: R7.origine }, tetes: TETES, besoins: BES, atelier: ATELIER, couloirs: COULOIRS }, null, 1));
  for (const C of COULOIRS) console.log(C.nom.padEnd(20), fr(C.q).padStart(6), '/min |', C.lignes.padEnd(48), '|', fr(C.relief.reduce((a, r) => a + r.m, 0)), 'm | sol au plus', fr(Math.max(...C.relief.map((r) => r.sol))), 'm');
  console.log(alertes.length ? 'MARGES FAIBLES : ' + alertes.join(' ; ') : 'marges : au moins 5 m partout');
  console.log('carte : http://127.0.0.1:8770/couloirs-tour7.html');
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
