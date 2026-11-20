// Carte du plan (utilisateur, 18/11/2026 : « on va essayer de faire un plan au niveau map, quelles usines et ou sur la
// map ? », « l'eau va etre essentielle ») : fond de relief (tuiles du viewer assemblees au quart), eau (lacs, rivieres),
// gisements (couleur = ressource, taille = purete, cerne blanc = deja exploite), puits, regions (k-moyennes de
// carte-regions.js), voies et gares, complexes gardes. Ecrit plans/cache/carte/carte-plan.html + carte-fond.jpg, et un
// apercu PNG pour controler le calage.
'use strict';
const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('C:/Users/nicolasv/satisfactory-toolkit/node_modules/canvas');
const { DatabaseSync } = require('node:sqlite');
const ROOT = 'C:/Users/nicolasv/satisfactory-toolkit/';
const S = __dirname.replace(/\\/g, '/') + '/';
const OUT = ROOT + 'tools/re/frida/plans/cache/carte/';
fs.mkdirSync(OUT, { recursive: true });
const meta = require(ROOT + 'data/viewer-assets/landscape/landscape_layout.json');
const water = require(ROOT + 'data/viewer-assets/water/water_layout.json');
const { sites, puits } = JSON.parse(fs.readFileSync(S + 'carte-sites.json', 'utf8'));
const regions = JSON.parse(fs.readFileSync(S + 'carte-regions.json', 'utf8'));
const db = new DatabaseSync(ROOT + 'tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });

// calage : tuile = 12 700 uu, decalage de 50 800 uu (viewer/public/js/engine/landscape.js, TILE_PROXY_OFFSET)
const TPX = 32, TILE = 12700, OFF = 50800;
const minX = Math.min(...meta.map((m) => m.worldMinX)), minY = Math.min(...meta.map((m) => m.worldMinY));
const maxX = Math.max(...meta.map((m) => m.worldMaxX)), maxY = Math.max(...meta.map((m) => m.worldMaxY));
const W = Math.round((maxX - minX) / TILE) * TPX, H = Math.round((maxY - minY) / TILE) * TPX;
const SC = TILE / TPX, X0 = minX - OFF, Y0 = minY - OFF;
const px = (x) => (x - X0) / SC, py = (y) => (y - Y0) / SC;
const COL = { Iron: '#c9643b', Copper: '#e8a33d', Stone: '#b9b4a6', Coal: '#3b3b3b', Oil: '#7b3fa0', Gold: '#e6d34a', RawQuartz: '#e86fb8', Bauxite: '#b5462f', Sulfur: '#d6e83c', SAM: '#8a5cf0', Uranium: '#3ce86a', Water: '#3aa0ff', NitrogenGas: '#9fe0ff', Geyser: '#ff7a3c' };
// geysers (19/11/2026, « puits undefined ») : rangs avec les puits dans mapObjects.json, sans type de ressource
const NOMS = { Geyser: 'geyser (geothermie)', Iron: 'fer', Copper: 'cuivre', Stone: 'calcaire', Coal: 'charbon', Oil: 'petrole', Gold: 'caterium', RawQuartz: 'quartz', Bauxite: 'bauxite', Sulfur: 'soufre', SAM: 'SAM', Uranium: 'uranium', Water: 'eau', NitrogenGas: 'azote' };

(async () => {
  // 1. fond
  const cv = createCanvas(W, H); const cx = cv.getContext('2d');
  cx.fillStyle = '#1b2633'; cx.fillRect(0, 0, W, H);
  for (const m of meta) {
    const f = ROOT + 'data/viewer-assets/landscape/img/' + m.tile + '.png';
    if (!fs.existsSync(f)) continue;
    const img = await loadImage(f);
    cx.drawImage(img, Math.round((m.worldMinX - minX) / TILE) * TPX, Math.round((m.worldMinY - minY) / TILE) * TPX, TPX, TPX);
  }
  fs.writeFileSync(OUT + 'carte-fond.jpg', cv.toBuffer('image/jpeg', { quality: 0.82 }));

  // 2. elements
  const lacs = water.placements.filter((p) => p.mesh === 'WaterPlane').map((p) => {
    const a = 2 * Math.atan2(p.qz || 0, p.qw == null ? 1 : p.qw), c = Math.cos(a), s = Math.sin(a), hx = 50 * p.sx, hy = 50 * p.sy;
    return [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([u, v]) => [px(p.x + u * c - v * s), py(p.y + u * s + v * c)]);
  });
  const rivieres = water.rivers.map((r) => ({ pts: r.points.map((q) => [px(q.x), py(q.y)]), w: Math.max(1, (r.points.reduce((a, q) => a + (q.w || 500), 0) / r.points.length) / SC) }));
  const exploites = new Set(db.prepare("select gisement from piece where retire_t is null and gisement is not null").all().map((r) => String(r.gisement)));
  const noeuds = sites.flatMap((s) => s.noeuds);
  const mine = (n) => [...exploites].some((g) => g === n.path || g.endsWith(String(n.path).split('.').pop()));
  const voies = [];
  for (const r of db.prepare("select p.x, p.y, c.points from piece p join courbe c on c.piece = p.path where p.retire_t is null and p.classe like '%RailroadTrack%'").all()) {
    let pts = []; try { pts = JSON.parse(r.points); } catch (e) { continue; }
    voies.push(pts.map((q) => [px(r.x + q[0]), py(r.y + q[1])]));
  }
  const gares = db.prepare('select nom, x, y, z from gare').all();
  // complexes gardes : emprise des pieces etiquetees ou des zones d'usines (base, 18/11/2026)
  const boite = (sql, ...a) => { const r = db.prepare(sql).get(...a); return r && r.x0 != null ? [px(r.x0), py(r.y0), px(r.x1), py(r.y1)] : null; };
  const complexes = [
    ['carburant (garde)', boite("select min(x) x0, min(y) y0, max(x) x1, max(y) y1 from piece where retire_t is null and recette is not null and x between 54000 and 75000 and y between -350000 and -272000")],
    ['nucleaire (garde)', boite("select min(x) x0, min(y) y0, max(x) x1, max(y) y1 from piece where retire_t is null and recette is not null and x between -153000 and -78000 and y between -335000 and -214000")],
  ].filter((c) => c[1]);
  // regions : enveloppe convexe des gisements de chaque region
  const hull = (P) => { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (const p of P.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } return lo.slice(0, -1).concat(up.slice(0, -1)); };
  const regNoeuds = regions.map((r) => noeuds.filter((n) => n.x >= r.emprise[0] && n.x <= r.emprise[2] && n.y >= r.emprise[1] && n.y <= r.emprise[3]));
  // affectation exacte d'un gisement a sa region : region dont le centre est le plus proche parmi celles dont l'emprise le contient
  const regDe = new Map();
  for (const n of noeuds) { let b = null, bd = 1e18; regions.forEach((r, i) => { if (!regNoeuds[i].includes(n)) return; const d = Math.hypot(r.x - n.x, r.y - n.y); if (d < bd) { bd = d; b = i; } }); regDe.set(n, b); }
  const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
  const f1 = (v) => Math.round(v * 10) / 10;
  // pole de gare d'un site (poles-gare.json, meme regle que gares.js : membre, sinon le plus proche a moins de R)
  const PGJ0 = fs.existsSync(S + 'poles-gare.json') ? JSON.parse(fs.readFileSync(S + 'poles-gare.json', 'utf8')) : { R: 0, hubs: [] };
  const proche5 = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 50000;
  const hubDeSite = (p) => { let g = PGJ0.hubs.find((h) => h.membres.some((m) => proche5(m, p))); if (!g) { let bd = Infinity; for (const h of PGJ0.hubs) { const d = Math.hypot(h.x - p.x, h.y - p.y); if (d < bd) { bd = d; g = h; } } if (bd > PGJ0.R * 100) g = null; } return g; };
  // production de chaque site (passes 1 a 5, aluminium, petrochimie, carburant, nucleaire) : infobulles et recapitulatifs
  const SITESP = new Map();
  {
    const lit = (f) => (fs.existsSync(S + f) ? JSON.parse(fs.readFileSync(S + f, 'utf8')) : null);
    const fr = (q) => Math.round(q).toLocaleString('fr-FR');
    const ajP = (e, txt) => { const k = Math.round(e.x) + ',' + Math.round(e.y); if (!SITESP.has(k)) SITESP.set(k, { x: e.x, y: e.y, l: [] }); SITESP.get(k).l.push(txt); };
    const mod = (e) => e.produit + ' ' + fr(e.prod) + ' /min (' + e.modules + ' mod.)';
    for (const e of lit('passe1.json') || []) if (e.prod > 0.01) ajP(e, mod(e));
    for (const f of ['passe2.json', 'passe3.json', 'passe4.json', ...[1, 2, 3, 4, 5, 6, 7].map((k) => 'passe5-' + k + '.json')]) { const d = lit(f); if (d) for (const e of d.modules) if (e.prod > 0.01) ajP(e, mod(e)); }
    const PA = lit('passe-alu.json'); if (PA) for (const g of PA.poles) { ajP(g, 'tôles alclad ' + fr(g.alclad) + ' /min (' + g.modules.mal + ' mod. aluminium)'); if (g.dissipateurs) ajP(g, 'dissipateurs ' + fr(g.dissipateurs) + ' /min (' + g.modules.ds + ' mod.)'); }
    const PP = lit('passe-petrole.json'); if (PP) for (const g of PP) { const t = [g.caoutchouc && 'caoutchouc ' + fr(g.caoutchouc), g.plastique && 'plastique ' + fr(g.plastique), g.coke && 'coke ' + fr(g.coke)].filter(Boolean).join(', '); if (t) ajP(g, 'pétrochimie : ' + t + ' /min'); }
    const PC = lit('passe-carburant.json'); if (PC) for (const g of PC.poles) ajP(g, 'carburant pour fusées : ' + g.modules + ' module(s), ' + fr(g.rf) + ' m³/min');
    const PN = lit('passe-nuke.json'); if (PN) for (const g of PN.sites) ajP(g, 'nucléaire : ' + g.modules + ' module(s)');
  }
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" id="carte">`;
  svg += `<image href="carte-fond.jpg" x="0" y="0" width="${W}" height="${H}"/>`;
  svg += '<g class="c-voies">' + voies.map((v) => `<polyline points="${v.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ')}"/>`).join('') + '</g>';
  svg += `<g class="c-eau"><image href="carte-eau.png" x="0" y="0" width="${W}" height="${H}"/></g>`;

  // regions retirees de la carte (utilisateur, 18/11/2026 : « vire tes regions, elles polluent »)
  // poles de fabrication (poles-produits.js) : cercle du rayon des gisements utilises, couleur par produit
// passe 1 (passe1.json) : un cercle par pole, ses modules a procede unique en etiquette (remplace les anciens poles)
  const P1 = S + 'passe1.json';
  if (fs.existsSync(P1)) {
    const AB1 = { 'lingots de fer': 'fer', 'lingots de cuivre': 'cuivre', 'lingots de caterium': 'cat.', 'cristaux de quartz': 'cristaux', 'beton humide': 'béton', 'silice bon marche': 'silice', 'acier compacte': 'acier', 'minerai de fer': 'minerai fer', 'minerai de cuivre': 'minerai cuivre', calcaire: 'calcaire', quartz: 'quartz' }; // minerais expedies (19/11)
    const parPos = new Map(); for (const e of JSON.parse(fs.readFileSync(P1, 'utf8'))) { const k = e.x + ',' + e.y; if (!parPos.has(k)) parPos.set(k, { x: e.x, y: e.y, rayon: e.rayon, l: [] }); parPos.get(k).l.push(e); }
    // etiquettes de production des poles de la passe 1 retirees (20/11/2026) : calque des sites ci-dessous
    // passe 2 (passe2.json) : modules de niveau 2 sous chaque pole (vert), liaisons par train en pointilles
    const P2 = S + 'passe2.json';
    if (fs.existsSync(P2)) {
      const d2 = JSON.parse(fs.readFileSync(P2, 'utf8'));
      const AB2 = { 'fil de fer': 'fil', 'tuyaux en fer': 'tuyaux', 'plaques de fer': 'plaques', 'vis coulees': 'vis', 'toles a la vapeur': 'tôles', 'quickwire fondue': 'quickwire', 'poudre de cuivre': 'poudre', 'poutres moulees': 'poutres', 'beton humide (sur place)': 'béton' };
      if (false) svg += '<g class="c-trains">' + d2.trains.map((t) => `<line x1="${f1(px(t.de.x))}" y1="${f1(py(t.de.y))}" x2="${f1(px(t.vers.x))}" y2="${f1(py(t.vers.y))}"><title>train : ${t.item}, ${t.q}/min${t.quais ? ', ' + t.quais + ' quai(s)' : ''}</title></line>`).join('') + '</g>';
// passe 3 (passe3.json) : meme etiquette, lignes cyan apres les lignes vertes ; ses trains en cyan
      const P3 = S + 'passe3.json'; const d3 = fs.existsSync(P3) ? JSON.parse(fs.readFileSync(P3, 'utf8')) : { modules: [], trains: [] };
      const P4 = S + 'passe4.json'; const d4 = fs.existsSync(P4) ? JSON.parse(fs.readFileSync(P4, 'utf8')) : { modules: [], trains: [] };
      Object.assign(AB2, { cables: 'câbles', stators: 'stators', rotors: 'rotors', 'limiteurs IA': 'lim. IA', 'cartes de circuits': 'cartes', 'poutres enrobees': 'p. enrobées', 'plaques renforcees': 'pl. renforcées', canisters: 'canisters', 'barres EM': 'barres EM', oscillateurs: 'oscill.', 'cablage automatise': 'câblage', 'cadres modulaires': 'cadres', 'plaquage intelligent': 'plaquage', moteurs: 'moteurs', ordinateurs: 'ordinateurs' });
      if (false) svg += '<g class="c-trains3">' + d3.trains.map((t) => `<line x1="${f1(px(t.de.x))}" y1="${f1(py(t.de.y))}" x2="${f1(px(t.vers.x))}" y2="${f1(py(t.vers.y))}"><title>train (niveau 3) : ${t.item}, ${t.q}/min${t.quais ? ', ' + t.quais + ' quai(s)' : ''}</title></line>`).join('') + '</g>';
      // haut du plan (passe 5, passe-haut.js : passe5-1.json a passe5-7.json), etiquettes orange (20/11/2026)
      const d5 = [1, 2, 3, 4, 5, 6, 7].map((k) => S + 'passe5-' + k + '.json').filter((f) => fs.existsSync(f)).flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).modules);
      Object.assign(AB2, { 'SAM reanimee': 'SAM réan.', 'coke de petrole': 'coke', 'turbocarburant emballe': 'turbo emb.', carburant: 'carburant', 'acide nitrique': 'ac. nitrique', 'moteurs electriques': 'moteurs él.', 'ordinateurs a cristaux': 'ord. cristaux', batteries: 'batteries', 'cadres lourds': 'cadres lourds', 'cadres polyvalents': 'cadres polyv.', 'moteurs modulaires': 'mot. modul.', 'systemes de refroidissement': 'refroid.', 'cristaux temporels': 'cristaux temp.', 'cristaux temporels (charbon converti du calcaire)': 'cristaux temp. (calcaire)',supercalculateurs: 'supercalc.', 'unites de controle adaptatives': 'UCA', 'generateurs de champ magnetique': 'gén. champ', 'lingots d\'aluminium': 'alu', 'lingots d\'aluminium (bauxite convertie du caterium)': 'alu converti', 'systemes directeurs d\'assemblage': 'syst. directeurs', 'unites de controle radio': 'UCR', 'cadres fusionnes': 'cadres fus.', 'azote emballe': 'azote emb.', 'trigons de ficsite': 'trigons', 'cubes de conversion de pression': 'cubes', 'moteurs turbo (electriques)': 'turbo él.', 'moteurs turbo (a pression)': 'turbo pression', 'fusees a propulsion thermique': 'fusées', 'bloc quantique (propulseurs balistiques + serveurs IA)': 'bloc quantique' });
      const pos2 = new Map(); for (const [lvl, l] of [[2, d2.modules], [3, d3.modules], [4, d4.modules], [5, d5]]) for (const e of l) { const k = e.x + ',' + e.y; if (!pos2.has(k)) pos2.set(k, { x: e.x, y: e.y, l: [] }); pos2.get(k).l.push({ ...e, lvl }); }
      // etiquettes de production des passes 2 a 5 retirees (20/11/2026) : production en infobulle des sites
    }
  } else
  { const pf = S + 'poles-produits.json'; if (fs.existsSync(pf)) { const PC = { 'barres EM': '#ff5ad1', oscillateurs: '#7fd6ff', 'cartes de circuits': '#4dffb8', rotors: '#ffb347', stators: '#ff6b5a' }; const AB = { 'barres EM': 'EM', oscillateurs: 'osc.', 'cartes de circuits': 'cartes', rotors: 'rotors', stators: 'stators' };
    svg += '<g class="c-poles">' + JSON.parse(fs.readFileSync(pf, 'utf8')).map((p) => `<g><circle cx="${f1(px(p.x))}" cy="${f1(py(p.y))}" r="${f1(Math.max(6, p.rayon * 100 / SC))}" stroke="${PC[p.produit]}"><title>${p.produit} : ${p.modules ? p.modules + ' modules, ' : ''}${p.prod}/min (${Object.entries(p.pris).map(([r, q]) => Math.round(q) + ' ' + (NOMS[r] || r)).join(', ')}), ${p.gisements} gisements dans ${p.rayon} m, eau ${p.eauM3} m3/min</title></circle><text x="${f1(px(p.x))}" y="${f1(py(p.y) - Math.max(6, p.rayon * 100 / SC) - 4)}" fill="${PC[p.produit]}">${AB[p.produit]} ${p.modules ? p.modules + ' mod.' : p.prod}</text></g>`).join('') + '</g>'; } }
  svg += '<g class="c-complexes">' + complexes.map(([n, b]) => `<rect x="${f1(b[0])}" y="${f1(b[1])}" width="${f1(b[2] - b[0])}" height="${f1(b[3] - b[1])}"><title>${n}</title></rect><text x="${f1(b[0])}" y="${f1(b[1] - 4)}">${n}</text>`).join('') + '</g>';
  svg += '<g class="c-puits">' + puits.map((q) => `<rect x="${f1(px(q.x) - 2)}" y="${f1(py(q.y) - 2)}" width="4" height="4" fill="${COL[q.res] || '#fff'}" transform="rotate(45 ${f1(px(q.x))} ${f1(py(q.y))})"><title>puits ${NOMS[q.res] || q.res}${q.core ? ' (centre)' : ''}</title></rect>`).join('') + '</g>';
  // gisements encore exploites (carburant, nucleaire) : hors des regions, dessines cernes de blanc
  { const all = (function f(o, d = 0) { return d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => f(x, d + 1)) : []; })(require(ROOT + 'data/mapObjects.json').options.find((t) => t.tabId === 'resource_nodes'));
    const libres = new Set(noeuds.map((n) => String(n.path).split('.').pop()));
    const R = (t) => String(t).replace(/^Desc_|_C$/g, '').replace(/^Ore/, '').replace('LiquidOil', 'Oil');
    svg += '<g class="c-gisements">' + all.filter((n) => !libres.has(String(n.pathName).split('.').pop())).map((n) => `<circle cx="${f1(px(n.x))}" cy="${f1(py(n.y))}" r="${n.purity === 'RP_Pure' ? 4.5 : n.purity === 'RP_Normal' ? 3.2 : 2.2}" fill="${COL[R(n.type)] || '#fff'}"><title>${NOMS[R(n.type)] || R(n.type)} ${String(n.purity).replace('RP_', '').replace('Inpure', 'impur').replace('Pure', 'pur').replace('Normal', 'normal')}, libre (rendu au plan : exploite aujourd'hui par le nucleaire ou le carburant en place)</title></circle>`).join('') + '</g>'; }
  svg += '<g class="c-gisements">' + noeuds.map((n) => `<circle cx="${f1(px(n.x))}" cy="${f1(py(n.y))}" r="${n.purity === 'RP_Pure' ? 4.5 : n.purity === 'RP_Normal' ? 3.2 : 2.2}" fill="${COL[n.res] || '#fff'}"><title>${NOMS[n.res] || n.res} ${String(n.purity).replace('RP_', '').replace('Inpure', 'impur').replace('Pure', 'pur').replace('Normal', 'normal')}, z ${Math.round(n.z / 100)} m</title></circle>`).join('') + '</g>';
  svg += '<g class="c-gares">' + gares.map((g) => `<rect x="${f1(px(g.x) - 3)}" y="${f1(py(g.y) - 3)}" width="6" height="6"><title>gare ${g.nom}</title></rect>`).join('') + '</g>';
  svg += '</svg>';
// ce qui voyage par train (utilisateur, 18/11/2026 : « tu peux indiquer ce qui est cense voyager ? ») : charbon compacte
  // importe du carburant (passe 1, 0,25 par acier compacte), liaisons des passes 2 et 3
  const voyages = (() => {
    const l = [];
    if (fs.existsSync(S + 'passe1.json')) for (const e of JSON.parse(fs.readFileSync(S + 'passe1.json', 'utf8'))) if (e.produit === 'acier compacte') l.push({ passe: 1, item: 'charbon compacte (import du carburant)', de: { x: 64000, y: -282800 }, vers: { x: e.x, y: e.y }, q: Math.round(e.prod * 0.25), quais: 1 });
    for (const [n, f] of [[2, 'passe2.json'], [3, 'passe3.json'], [4, 'passe4.json'], ['A', 'passe-alu.json'], ...[1, 2, 3, 4, 5, 6, 7].map((k) => ['5-' + k, 'passe5-' + k + '.json'])]) if (fs.existsSync(S + f)) for (const t of JSON.parse(fs.readFileSync(S + f, 'utf8')).trains) l.push({ passe: n, ...t });
    return l;
  })();
  // poles de gare et paires de gares (poles-gare.js, gares.js ; utilisateur, 18/11/2026 : « les gares ne sont pas
  // forcement la ou on produit, les ressources peuvent y etre amenees en belt ») : les trains relient des poles de gare,
  // les sites y envoient leurs produits par convoyeur
  const REG = S + 'gares-plan.json', PG = S + 'poles-gare.json';
  if (fs.existsSync(REG) && fs.existsSync(PG)) {
    const { paires } = JSON.parse(fs.readFileSync(REG, 'utf8'));
    const hubs = JSON.parse(fs.readFileSync(PG, 'utf8')).hubs;
    const proche = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 50000;
    const actifs = hubs.filter((h) => paires.some((p) => proche(p.a, h) || proche(p.b, h)));
    const court = (s) => s.replace(' (nucleaire)', '').replace(' bon marche', '').replace(' a la vapeur', '').replace('cristaux de ', '').replace('lingots de ', 'l. ');
    voyages.length = 0;
    for (const p of paires) { const it = new Map(); for (const x of p.items) { const k = x.item; const e = it.get(k) || { q: 0, quais: 0 }; e.q += x.q; e.quais += x.quais; it.set(k, e); } voyages.push({ passe: 'G', item: [...it].map(([k, e]) => k + ' ' + e.q).join(', '), court: [...it].slice(0, 2).map(([k, e]) => court(k) + ' ' + e.q).join(', ') + (it.size > 2 ? ' +' + (it.size - 2) : ''), de: p.a, vers: p.b, q: [...it.values()].reduce((s, e) => s + e.q, 0), quais: p.quais, gares: p.gares }); }
    // convoyeurs : chaque site qui envoie ou recoit par train rejoint son pole de gare ; echanges internes d'un pole de gare
    const conv = [];
    for (const h of actifs) for (const m of h.membres) if (Math.hypot(m.x - h.x, m.y - h.y) > 1000) conv.push({ de: m, vers: h, k: 'acces' });
    for (const f of ['passe2.json', 'passe3.json', 'passe4.json', 'passe-alu.json', ...[1, 2, 3, 4, 5, 6, 7].map((k) => 'passe5-' + k + '.json')]) if (fs.existsSync(S + f)) for (const c of JSON.parse(fs.readFileSync(S + f, 'utf8')).convoyeurs || []) conv.push({ ...c, k: 'interne' });
    svg = svg.replace('</svg>', '') + '<g class="c-convoyeurs">' + conv.map((c) => `<line x1="${f1(px(c.de.x))}" y1="${f1(py(c.de.y))}" x2="${f1(px(c.vers.x))}" y2="${f1(py(c.vers.y))}" class="${c.k}"><title>${c.k === 'acces' ? 'convoyeur vers le pole de gare ' + card(c.vers.x, c.vers.y) : 'convoyeur : ' + c.item + ' ' + c.q + '/min sur ' + c.m + ' m'}</title></line>`).join('') + '</g>'
      + '<g class="c-polesgare">' + actifs.map((h) => `<g><rect x="${f1(px(h.x) - 7)}" y="${f1(py(h.y) - 7)}" width="14" height="14"/><text x="${f1(px(h.x))}" y="${f1(py(h.y) + 20)}">gare ${card(h.x, h.y)} : ${paires.filter((p) => proche(p.a, h)).reduce((s, p) => s + p.gares, 0)} ch. / ${paires.filter((p) => proche(p.b, h)).reduce((s, p) => s + p.gares, 0)} déch.</text><title>pole de gare ${card(h.x, h.y)} : ${h.membres.length} site(s) ; ${paires.filter((p) => proche(p.a, h)).reduce((s, p) => s + p.gares, 0)} gare(s) de chargement, ${paires.filter((p) => proche(p.b, h)).reduce((s, p) => s + p.gares, 0)} gare(s) de déchargement (jamais les deux dans une même gare)</title></g>`).join('') + '</g></svg>';
  }
  // convoyeurs de minerai (passe 1, minerai.json) : gisement -> pole, couleur de la ressource, epaisseur selon les lignes
  if (fs.existsSync(S + 'minerai.json')) {
    const NR = { Iron: 'fer', Copper: 'cuivre', Gold: 'caterium', RawQuartz: 'quartz', Stone: 'calcaire' };
    // gisements consommes par chaque site (20/11/2026) : passe 1 (groupe de gisements d'un site), carburant et nucleaire
    // (minerai-carburant.json), aluminium (bauxite), petrochimie (petrole), haut du plan (gisements libres rattaches et
    // utilises : reste5-0 - reste5-7) ; un trait par gisement, couleur de la ressource
    const NR2 = { Iron: 'fer', Copper: 'cuivre', Gold: 'caterium', RawQuartz: 'quartz', Stone: 'calcaire', Coal: 'charbon', Sulfur: 'soufre', Oil: 'pétrole', Nitrogen: 'azote', Bauxite: 'bauxite', SAM: 'SAM', Uranium: 'uranium' };
    const colR = (r) => COL[r] || COL[r === 'Nitrogen' ? 'NitrogenGas' : r] || '#ffffff';
    const LIENS = [], vuL = new Set();
    const lien = (g, st, res, q) => { const k = Math.round(g.x) + ',' + Math.round(g.y) + '>' + Math.round(st.x) + ',' + Math.round(st.y); if (vuL.has(k)) return null; vuL.add(k); const o = { g, st, res, q }; LIENS.push(o); return o; };
    const noeudsDe = (res, c) => { for (const st of sites) { const ns = st.noeuds.filter((n) => n.res === res); if (!ns.length) continue; const cx = ns.reduce((a, n) => a + n.x, 0) / ns.length, cy = ns.reduce((a, n) => a + n.y, 0) / ns.length; if (Math.hypot(cx - c.x, cy - c.y) < 100) return ns; } return [c]; };
    for (const a of JSON.parse(fs.readFileSync(S + 'minerai.json', 'utf8'))) for (const n of noeudsDe(a.res, a.de)) lien(n, a.vers, a.res, a.q);
    if (fs.existsSync(S + 'minerai-carburant.json')) for (const a of JSON.parse(fs.readFileSync(S + 'minerai-carburant.json', 'utf8'))) if (a.res !== 'Eau') lien(a.de, a.vers, a.res, a.q);
    // envois des points de collecte des modules carburant / nucleaire vers les sites qui consomment (utilisateur, 20/11/2026 :
    // « je trouve ca bizarre que ce soufre pur ne soit pas exploite » : point de collecte sur le gisement, trait de 0 m,
    // envoi non dessine) ; pointilles si par train
    const EXPED = fs.existsSync(S + 'passe-modules.json') ? JSON.parse(fs.readFileSync(S + 'passe-modules.json', 'utf8')).expeditions || [] : [];
    for (const e of EXPED) if (e.res !== 'Eau') { const o = lien(e.de, e.vers, e.res, e.q); if (o) o.envoi = e.train ? 'train' : 'convoyeur ' + e.m + ' m'; }
    const proches = (pts, cibles, res) => { for (const n of pts) { let b = null, bd = 150000; for (const c of cibles) { const d = Math.hypot(c.x - n.x, c.y - n.y); if (d < bd) { bd = d; b = c; } } if (b) lien(n, b, res, null); } };
    if (fs.existsSync(S + 'passe-alu.json')) proches([...sites.flatMap((st) => st.noeuds).filter((n) => n.res === 'Bauxite'), ...(fs.existsSync(S + 'liberes-modules.json') ? JSON.parse(fs.readFileSync(S + 'liberes-modules.json', 'utf8')).filter((e) => e.res === 'Bauxite') : [])], JSON.parse(fs.readFileSync(S + 'passe-alu.json', 'utf8')).poles.filter((e) => e.bauxite > 0), 'Bauxite');
    if (fs.existsSync(S + 'passe-petrole.json')) proches([...sites.flatMap((st) => st.noeuds).filter((n) => n.res === 'Oil'), ...puits.filter((q) => q.res === 'Oil' && !q.core), ...(fs.existsSync(S + 'liberes-modules.json') ? JSON.parse(fs.readFileSync(S + 'liberes-modules.json', 'utf8')).filter((e) => e.res === 'Oil') : [])], JSON.parse(fs.readFileSync(S + 'passe-petrole.json', 'utf8')).filter((e) => e.petrole > 0), 'Oil');
    if (fs.existsSync(S + 'appro-haut-poles.json') && fs.existsSync(S + 'reste5-7.json')) {
      const off = (f) => new Map(JSON.parse(fs.readFileSync(S + f, 'utf8')).map((p) => [Math.round(p.x) + ',' + Math.round(p.y), p.offre]));
      const O0 = off('reste5-0.json'), O7 = off('reste5-7.json');
      for (const a of JSON.parse(fs.readFileSync(S + 'appro-haut-poles.json', 'utf8'))) { const k = Math.round(a.pole.x) + ',' + Math.round(a.pole.y); const u = ((O0.get(k) || {})[a.res] || 0) - ((O7.get(k) || {})[a.res] || 0); if (u > 0.5) lien(a, a.pole, a.res, null); }
    }
    fs.writeFileSync(S + 'gisements-consommes.json', JSON.stringify(LIENS.map((l) => ({ res: l.res, x: l.g.x, y: l.g.y, site: { x: l.st.x, y: l.st.y }, q: l.q })))); // analyse des gisements inexploites
    svg = svg.replace('</svg>', '') + '<g class="c-conso">' + LIENS.map((l) => '<line x1="' + f1(px(l.g.x)) + '" y1="' + f1(py(l.g.y)) + '" x2="' + f1(px(l.st.x)) + '" y2="' + f1(py(l.st.y)) + '" stroke="' + colR(l.res) + '"' + (l.envoi === 'train' ? ' stroke-dasharray="5 4"' : '') + '><title>' + (NR2[l.res] || l.res) + (l.envoi ? ' : point de collecte ' : ' : gisement ') + card(l.g.x, l.g.y) + ' -> site ' + card(l.st.x, l.st.y) + (l.q ? ' (' + Math.round(l.q) + ' /min' + (l.envoi ? ', ' + l.envoi : '') + ')' : '') + '</title></line>').join('') + '</g></svg>';
  }
  // tournees (tournees.js, regle (d) : 2 a 4 poles de gare par ligne, rang de wagon fixe par flux ; utilisateur, 18/11/2026)
  let blocTournees = '', blocPolesGare = '';
  {
    const PGR = fs.existsSync(S + 'poles-gare.json') ? JSON.parse(fs.readFileSync(S + 'poles-gare.json', 'utf8')).R : null;
    const TF = S + 'tournees-' + PGR + '.json';
    const tj = PGR && fs.existsSync(TF) ? JSON.parse(fs.readFileSync(TF, 'utf8')) : null;
    const dd = tj && tj.res.find((r) => r.nom.startsWith('(d)'));
    if (dd) {
      voyages.length = 0; // les tournees remplacent les paires de gares
      const COLS = ['#ff5c5c', '#ffb84d', '#ffe74d', '#7dff6b', '#4dffd2', '#4dc3ff', '#8f9bff', '#c77dff', '#ff7de0', '#ffffff', '#b0ff4d', '#ff9e7d', '#9effff', '#ffd1a1', '#d4a5ff', '#a5ffb8'];
      const nm = (h) => card(tj.hubs[h].x, tj.hubs[h].y);
      const lignes = dd.lignes.slice().sort((a, b) => b.cyc.length - a.cyc.length);
      // double voie commune (reseau-voie.js) : troncons en traits doubles, tournees routees dessus
      const RVF = S + 'reseau-voie-' + PGR + '.json';
      const RV = fs.existsSync(RVF) ? JSON.parse(fs.readFileSync(RVF, 'utf8')) : null;
      if (RV) svg = svg.replace('</svg>', '') + '<g class="c-reseau">' + RV.aretes.map((e) => { const x1 = px(RV.hubs[e.a].x), y1 = py(RV.hubs[e.a].y), x2 = px(RV.hubs[e.b].x), y2 = py(RV.hubs[e.b].y), Lg = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / Lg * 2.4, ny = (x2 - x1) / Lg * 2.4; return '<g><line x1="' + f1(x1 + nx) + '" y1="' + f1(y1 + ny) + '" x2="' + f1(x2 + nx) + '" y2="' + f1(y2 + ny) + '"/><line x1="' + f1(x1 - nx) + '" y1="' + f1(y1 - ny) + '" x2="' + f1(x2 - nx) + '" y2="' + f1(y2 - ny) + '"/><title>double voie ' + card(RV.hubs[e.a].x, RV.hubs[e.a].y) + ' = ' + card(RV.hubs[e.b].x, RV.hubs[e.b].y) + ', ' + e.km.toFixed(1) + ' km, trains/min ' + e.charge[0].toFixed(2) + ' / ' + e.charge[1].toFixed(2) + ' (capacite estimee ' + RV.cap + ' par sens)</title></g>'; }).join('') + '</g></svg>';
      svg = svg.replace('</svg>', '') + '<g class="c-tournees">' + lignes.map((l, n) => {
        const col = COLS[n % COLS.length], off = ((n % 7) - 3) * 2.5;
        const route = RV ? RV.routes[dd.lignes.indexOf(l)] : [...l.cyc, l.cyc[0]];
        const P = route.map((h) => [px(tj.hubs[h].x) + off, py(tj.hubs[h].y) + off]);
        const fl = P.slice(0, -1).map((p, i) => { const q = P[i + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; return '<polygon points="' + f1(mx + 7 * Math.cos(a)) + ',' + f1(my + 7 * Math.sin(a)) + ' ' + f1(mx - 5 * Math.cos(a) - 5 * Math.sin(a)) + ',' + f1(my - 5 * Math.sin(a) + 5 * Math.cos(a)) + ' ' + f1(mx - 5 * Math.cos(a) + 5 * Math.sin(a)) + ',' + f1(my - 5 * Math.sin(a) - 5 * Math.cos(a)) + '" fill="' + col + '"/>'; }).join('');
        const t = 'L' + (n + 1) + (l.x > 1 ? ' x' + l.x : '') + ' : ' + l.cyc.map(nm).join(' > ') + ' > retour | ' + l.w.map((x) => x.item + ' ' + nm(x.o) + '>' + nm(x.d) + (x.w > 1 ? ' (' + x.w + ' wagons)' : '')).join(', ');
        return '<g><polyline points="' + P.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ') + '" stroke="' + col + '"/>' + fl + l.cyc.map((h) => '<circle cx="' + f1(px(tj.hubs[h].x) + off) + '" cy="' + f1(py(tj.hubs[h].y) + off) + '" r="4.5" fill="' + col + '" stroke="#000" stroke-width="1"><title>L' + (n + 1) + ' s\'arrete a ' + nm(h) + '</title></circle>').join('') + '<text x="' + f1(P[0][0] + 10) + '" y="' + f1(P[0][1] - 10) + '" fill="' + col + '">L' + (n + 1) + '</text><title>' + t + '</title></g>';
      }).join('') + '</g></svg>';
      // debit de chaque wagon (utilisateur, 19/11/2026 : « affiche le flux pour tous les wagons ») : x.q quand tournees.js
      // l'ecrit, sinon retrouve dans le registre des gares (meme rattachement aux poles de gare que tournees.js)
      const regT = fs.existsSync(S + 'gares-plan.json') ? JSON.parse(fs.readFileSync(S + 'gares-plan.json', 'utf8')).paires : [];
      const hIdx = (p) => tj.hubs.findIndex((h) => Math.hypot(h.x - p.x, h.y - p.y) < 50000);
      const QF = new Map();
      for (const p of regT) { const o = hIdx(p.a), d = hIdx(p.b); for (const it of p.items) { const k = o + '>' + d + '|' + it.item.replace(/ \(nucleaire\)$/, ''); QF.set(k, (QF.get(k) || 0) + it.q); } }
      // un wagon par ligne du tableau : trajet, contenu et debit (wagon partage : total, puis ses objets et leurs debits)
      const wagon = (x) => {
        const m = /^mixte \((.*)\)$/.exec(x.item);
        const q = x.q != null ? x.q : m ? m[1].split(' + ').reduce((s, t) => s + Number((/(\d+)$/.exec(t) || [0, 0])[1]), 0) : QF.get(x.o + '>' + x.d + '|' + x.item);
        const deb = q != null ? ' <span class="debit">' + Math.round(q) + ' /min</span>' : '';
        return '<span class="trajet">' + nm(x.o) + ' → ' + nm(x.d) + '</span> ' + (m ? '<b>wagon partagé</b>' + deb + ' : ' + m[1] : x.item + deb) + (x.w > 1 ? ' (' + x.w + ' wagons)' : '');
      };
      // data-l : intitule affiche devant la valeur quand le tableau passe en fiches (ecran etroit)
      // wagons dans l'ordre de la tournee (utilisateur, 20/11/2026) : par arret de chargement dans l'ordre du cycle, puis
      // par arret de dechargement, du plus proche au plus lointain dans le sens de la ligne
      const ordre = (l) => { const k = l.cyc.length, pos = (h) => l.cyc.indexOf(h); return l.w.slice().sort((a, b) => pos(a.o) - pos(b.o) || ((pos(a.d) - pos(a.o) + k) % k) - ((pos(b.d) - pos(b.o) + k) % k)); };
      // AGENCEMENT DES QUAIS (utilisateur, 20/11/2026 : « l'agencement des quais pour chaque gare de chaque tournee dans un
      // onglet repliable ») : chaque wagon recoit un rang (sa position dans le train, donc le quai en face de lui a chaque
      // gare) ; deux wagons d'un meme rang ne se touchent pas (aucun arret commun, depart et arrivee compris : un quai ne
      // decharge pas puis recharge le meme wagon). Recherche exhaustive (quelques wagons par ligne) ; si elle echoue, rangs
      // en plus signales. A chaque gare, le quai d'un rang charge, decharge, laisse passer (quai vide) ou reste libre.
      const contenu = (x) => { const m = /^mixte \((.*)\)$/.exec(x.item); const q = x.q != null ? x.q : m ? m[1].split(' + ').reduce((s, t) => s + Number((/(\d+)$/.exec(t) || [0, 0])[1]), 0) : QF.get(x.o + '>' + x.d + '|' + x.item); const qw = q != null ? Math.round(q / (x.w || 1)) + ' /min' : ''; return m ? 'partagé ' + qw + ' : ' + m[1] : x.item + ' ' + qw; };
      // chaque ligne a ses propres gares (utilisateur, 20/11/2026 : « le quai 4 de S65 O125 peut pas charger du quartz pour
      // L1 et des cristaux de quartz pour L2 ») : un pole desservi par plusieurs lignes a une gare par ligne ; on l'indique
      const lignesDuPole = new Map(); lignes.forEach((l, n) => l.cyc.forEach((h) => { if (!lignesDuPole.has(h)) lignesDuPole.set(h, []); lignesDuPole.get(h).push('L' + (n + 1)); }));
      // rangs des wagons d'une ligne (partages par l'agencement de chaque tournee et le recapitulatif par pole de gare)
      const calcRangs = (l) => {
        const k = l.cyc.length, pos = (h) => l.cyc.indexOf(h), R = 4 * (l.x || 1);
        const units = ordre(l).flatMap((x) => Array.from({ length: x.w || 1 }, () => x)).map((x) => { const occ = []; for (let t = pos(x.o); ; t = (t + 1) % k) { occ.push(t); if (t === pos(x.d)) break; } return { x, occ }; });
        const tri = units.map((u, i) => i).sort((a, b) => units[b].occ.length - units[a].occ.length || a - b);
        const rang = new Array(units.length).fill(-1);
        let nR = R; const pris = Array.from({ length: R }, () => new Set());
        const essaie = (n) => { if (n === tri.length) return true; const i = tri[n]; for (let r = 0; r < R; r++) { if (units[i].occ.some((t) => pris[r].has(t))) continue; for (const t of units[i].occ) pris[r].add(t); rang[i] = r; if (essaie(n + 1)) return true; for (const t of units[i].occ) pris[r].delete(t); rang[i] = -1; } return false; };
        if (!essaie(0)) { pris.forEach((s) => s.clear()); for (const i of tri) { let r = 0; while (pris[r] && units[i].occ.some((t) => pris[r].has(t))) r++; if (!pris[r]) pris[r] = new Set(); for (const t of units[i].occ) pris[r].add(t); rang[i] = r; } nR = pris.length; }
        return { k, pos, R, nR, units, rang };
      };
      // role du quai r a la gare de l'arret s : charge, decharge, quai vide (wagon charge en passage) ou libre
      const roleQuai = (A, s, r) => { const i = A.units.findIndex((u, j) => A.rang[j] === r && u.occ.includes(s)); if (i < 0) return { c: 'q-l', t: 'libre' }; const u = A.units[i]; return A.pos(u.x.o) === s ? { c: 'q-c', t: 'charge ' + contenu(u.x) + ' → ' + nm(u.x.d) } : A.pos(u.x.d) === s ? { c: 'q-d', t: 'décharge ' + contenu(u.x) + ' (de ' + nm(u.x.o) + ')' } : { c: 'q-p', t: 'quai vide (wagon en passage)' }; };
      const agencement = (l, n) => {
        const A = calcRangs(l), { k, R, nR } = A;
        const cellule = (s, r) => { const q = roleQuai(A, s, r); return '<td data-l="Quai ' + (r + 1) + '" class="' + q.c + '">' + q.t + '</td>'; };
        const entete = '<tr><th>Gare</th>' + Array.from({ length: nR }, (_, r) => '<th>' + (r >= R ? '⚠ ' : '') + (l.x > 1 ? 'Ex. ' + (Math.floor(r / 4) + 1) + ' · quai ' + (r % 4 + 1) : 'Quai ' + (r + 1)) + '</th>').join('') + '</tr>';
        const autres = (h) => (lignesDuPole.get(h) || []).filter((x) => x !== 'L' + (n + 1));
        const corps = l.cyc.map((h, s) => '<tr><td data-l="Gare" class="gare">' + nm(h) + ' · gare de L' + (n + 1) + (autres(h).length ? '<span class="autres">même pôle : ' + autres(h).map((x) => 'gare de ' + x).join(', ') + '</span>' : '') + '</td>' + Array.from({ length: nR }, (_, r) => cellule(s, r)).join('') + '</tr>').join('');
        return '<details><summary>Agencement des quais des ' + (l.x || 1) * k + ' gares de L' + (n + 1) + (nR > R ? ' — ⚠ ' + (nR - R) + ' quai(s) de plus que 4 par gare' : '') + '</summary><p>Chaque ligne a ses propres gares : un pôle desservi par plusieurs lignes a une gare par ligne, côte à côte, chacune avec ses 4 quais. Une colonne = une position de wagon dans le train, donc le quai en face de ce wagon à chaque gare, dans l\'ordre du train. Charge / décharge : le quai traite ce wagon à cette gare. Quai vide : le wagon, chargé, ne fait que passer ; le quai ne doit pas y toucher, rien n\'y est branché. Libre : le wagon de cette position est vide à cette gare, le quai n\'a rien à faire.' + (l.x > 1 ? ' Ex. : exemplaire de la ligne (chaque exemplaire a ses gares).' : '') + '</p><table class="quais"><thead>' + entete + '</thead><tbody>' + corps + '</tbody></table></details>';
      };
      const rows = lignes.map((l, n) => '<tr><td class="ligne" style="color:' + COLS[n % COLS.length] + ';font-weight:700">L' + (n + 1) + (l.x > 1 ? ' x' + l.x : '') + '</td><td data-l="Arrêts">' + l.cyc.map(nm).join(' → ') + ' → retour</td><td data-l="Wagons">' + ordre(l).map(wagon).join('<br>') + '</td><td class="n" data-l="Gares">' + (l.x * l.cyc.length) + '</td><td class="n" data-l="Trains/min">' + l.tpm.toFixed(2) + '</td><td class="n" data-l="km">' + l.km.toFixed(1) + '</td></tr><tr class="agencement"><td colspan="6">' + agencement(l, n) + '</td></tr>').join('');
      const gares = lignes.reduce((s, l) => s + l.x * l.cyc.length, 0);
      blocTournees = '<h2>Tournées de trains (' + lignes.reduce((s, l) => s + l.x, 0) + ' lignes, ' + gares + ' gares)</h2>' + (RV ? '<p>Réseau : ' + RV.km.toFixed(1) + ' km de double voie (' + RV.aretes.length + ' tronçons, une voie par sens), commune à toutes les tournées. Tronçon le plus chargé : ' + Math.max(...RV.aretes.flatMap((e) => e.charge)).toFixed(2) + ' trains/min dans un sens (capacité estimée ' + RV.cap + '). Longueurs à vol d\'oiseau.</p>' : '') + '<p>Une ligne = une tournée de 2 à 4 pôles de gare, une gare de 4 quais à chaque arrêt, des trains de 4 wagons. Chaque rang de wagon fait toujours le même trajet, d\'un pôle de départ à un pôle d\'arrivée : il charge toujours au même quai et décharge toujours au même quai. Un wagon porte un seul objet, ou plusieurs objets du même trajet (<b>wagon partagé</b>) ; 1 600 /min au plus par quai dans les deux cas, au-delà le flux prend plusieurs wagons : ils sont fusionnés dans le tampon du quai de chargement, et le trieur du quai de déchargement envoie chaque objet vers sa ligne, le surplus au broyeur. Les produits arrivent aux gares et en repartent par convoyeur depuis les sites du pôle.</p><p>Trains/min : fréquence demandée par le wagon le plus chargé de la ligne ; km : tour complet. Sur la carte, un point marque chaque arrêt d\'une ligne ; sans point, la ligne ne fait que passer sur la double voie (gares sur voies d\'évitement).</p><table><thead><tr><th>Ligne</th><th>Arrêts</th><th>Wagons (trajet, contenu)</th><th class="n">Gares</th><th class="n">Trains/min</th><th class="n">km</th></tr></thead><tbody>' + rows + '</tbody></table>';
      // RECAPITULATIF PAR POLE DE GARE (utilisateur, 20/11/2026 : « un recapitulatif par poles, les intrants/extrants a
      // l'echelle du pole, les flux internes, les gares et leur agencement de quai » ; « intrant/extrant c'est tout ce qui
      // passe par voie ferree en entree ou en sortie ») : entrees / sorties = wagons des tournees qui dechargent / chargent au
      // pole ; flux internes = convoyeurs entre sites du pole et entre les sites et les gares ; gares = une par ligne qui
      // s'arrete au pole, avec ses quais (meme calcul de rangs que l'agencement de chaque tournee)
      {
        const pres = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 50000;
        const lit = (f) => (fs.existsSync(S + f) ? JSON.parse(fs.readFileSync(S + f, 'utf8')) : null);
        const PGJ = lit('poles-gare.json') || { R: 0, hubs: [] };
        // pole de gare d'un site (index des tournees) : membre d'un pole de gare, sinon le plus proche a moins de R (gares.js)
        const hubSite = (p) => { let g = PGJ.hubs.find((h) => h.membres.some((m) => pres(m, p))); if (!g) { let bd = Infinity; for (const h of PGJ.hubs) { const d = Math.hypot(h.x - p.x, h.y - p.y); if (d < bd) { bd = d; g = h; } } if (bd > PGJ.R * 100) g = null; } const ref = g || p; return tj.hubs.findIndex((h) => pres(h, ref)); };
        const fr = (q) => Math.round(q).toLocaleString('fr-FR');
        // production des sites (passes 1 a 5, aluminium, petrochimie, carburant, nucleaire)
        const sites = SITESP; // production des sites (calculee en tete)
        if (false) {
        const ajP = (e, txt) => { const k = Math.round(e.x) + ',' + Math.round(e.y); if (!sites.has(k)) sites.set(k, { x: e.x, y: e.y, l: [] }); sites.get(k).l.push(txt); };
        const mod = (e) => e.produit + ' ' + fr(e.prod) + ' /min (' + e.modules + ' mod.)';
        for (const e of lit('passe1.json') || []) if (e.prod > 0.01) ajP(e, mod(e));
        for (const f of ['passe2.json', 'passe3.json', 'passe4.json', ...[1, 2, 3, 4, 5, 6, 7].map((k) => 'passe5-' + k + '.json')]) { const d = lit(f); if (d) for (const e of d.modules) if (e.prod > 0.01) ajP(e, mod(e)); }
        const PA = lit('passe-alu.json'); if (PA) for (const g of PA.poles) { ajP(g, 'tôles alclad ' + fr(g.alclad) + ' /min (' + g.modules.mal + ' mod. aluminium)'); if (g.dissipateurs) ajP(g, 'dissipateurs ' + fr(g.dissipateurs) + ' /min (' + g.modules.ds + ' mod.)'); }
        const PP = lit('passe-petrole.json'); if (PP) for (const g of PP) { const t = [g.caoutchouc && 'caoutchouc ' + fr(g.caoutchouc), g.plastique && 'plastique ' + fr(g.plastique), g.coke && 'coke ' + fr(g.coke)].filter(Boolean).join(', '); if (t) ajP(g, 'pétrochimie : ' + t + ' /min'); }
        const PC = lit('passe-carburant.json'); if (PC) for (const g of PC.poles) ajP(g, 'carburant pour fusées : ' + g.modules + ' module(s), ' + fr(g.rf) + ' m³/min');
        const PN = lit('passe-nuke.json'); if (PN) for (const g of PN.sites) ajP(g, 'nucléaire : ' + g.modules + ' module(s)');
        }
        // objets d'un wagon (wagon partage : chacun avec son debit)
        const objets = (x) => { const m = /^mixte \((.*)\)$/.exec(x.item); if (m) return m[1].split(' + ').map((t) => { const mm = /^(.*) (\d+)$/.exec(t); return mm ? { item: mm[1], q: Number(mm[2]) } : { item: t, q: 0 }; }); return [{ item: x.item, q: x.q != null ? x.q : QF.get(x.o + '>' + x.d + '|' + x.item) || 0 }]; };
        const ent = new Map(), sor = new Map(), garesDe = new Map();
        const pousse = (M, h, v) => { if (!M.has(h)) M.set(h, []); M.get(h).push(v); };
        lignes.forEach((l, n) => {
          for (const x of l.w) for (const o of objets(x)) { pousse(sor, x.o, { ...o, autre: nm(x.d), L: 'L' + (n + 1) }); pousse(ent, x.d, { ...o, autre: nm(x.o), L: 'L' + (n + 1) }); }
          const A = calcRangs(l); l.cyc.forEach((h, s) => pousse(garesDe, h, { l, n, A, s }));
        });
        // flux internes : convoyeurs entre sites d'un meme pole de gare (passes 2 a 5, aluminium)
        const conv = new Map();
        for (const f of ['passe2.json', 'passe3.json', 'passe4.json', 'passe-alu.json', ...[1, 2, 3, 4, 5, 6, 7].map((k) => 'passe5-' + k + '.json')]) {
          const d = lit(f); if (!d) continue;
          for (const c of d.convoyeurs || []) { const h = hubSite(c.de); if (h >= 0) pousse(conv, h, c); }
        }
        const agrege = (l) => { const m = new Map(); for (const v of l) { const e = m.get(v.item) || { item: v.item, q: 0, d: [] }; e.q += v.q; e.d.push(v.L + ' ' + v.autre + (v.q ? ' ' + fr(v.q) : '')); m.set(v.item, e); } return [...m.values()].sort((a, b) => b.q - a.q); };
        const tabFlux = (l, quoi) => l.length ? '<table><thead><tr><th>Objet</th><th class="n">Débit</th><th>' + quoi + ' (ligne, pôle, débit)</th></tr></thead><tbody>' + agrege(l).map((e) => '<tr><td data-l="Objet">' + e.item + '</td><td class="n" data-l="Débit">' + fr(e.q) + ' /min</td><td data-l="' + quoi + '">' + e.d.join(' · ') + '</td></tr>').join('') + '</tbody></table>' : '<p class="vide">Rien par voie ferrée.</p>';
        const actifs = [...new Set([...garesDe.keys()])].sort((a, b) => (ent.get(b) || []).concat(sor.get(b) || []).reduce((s, v) => s + v.q, 0) - (ent.get(a) || []).concat(sor.get(a) || []).reduce((s, v) => s + v.q, 0));
        const fiche = (h) => {
          const sitesH = [...sites.values()].filter((s) => hubSite(s) === h);
          const qE = (ent.get(h) || []).reduce((s, v) => s + v.q, 0), qS = (sor.get(h) || []).reduce((s, v) => s + v.q, 0);
          const G = garesDe.get(h) || [], nG = G.reduce((s, g) => s + (g.l.x || 1), 0);
          const prod = sitesH.length ? '<ul>' + sitesH.map((s) => '<li><b>' + card(s.x, s.y) + '</b>' + (pres(s, tj.hubs[h]) ? ' (site de la gare)' : ' (à ' + fr(Math.hypot(s.x - tj.hubs[h].x, s.y - tj.hubs[h].y) / 100) + ' m des gares)') + ' : ' + s.l.join(' ; ') + '</li>').join('') + '</ul>' : '<p class="vide">Aucun module de production : pôle de passage ou de collecte.</p>';
          // flux internes : echanges entre sites du pole seulement (utilisateur, 20/11/2026 : « les flux qui vont et viennent
          // des gares ne sont pas des flux internes » : ils prolongent les entrees / sorties par voie ferree)
          const cv = (conv.get(h) || []).slice().sort((a, b) => b.q - a.q);
          const internes = cv.length ? '<table><thead><tr><th>De</th><th>Vers</th><th>Objet</th><th class="n">Débit</th><th class="n">Longueur</th></tr></thead><tbody>'
            + cv.map((c) => '<tr><td data-l="De">' + card(c.de.x, c.de.y) + '</td><td data-l="Vers">' + card(c.vers.x, c.vers.y) + '</td><td data-l="Objet">' + c.item + '</td><td class="n" data-l="Débit">' + fr(c.q) + ' /min</td><td class="n" data-l="Longueur">' + fr(c.m) + ' m</td></tr>').join('')
            + '</tbody></table>' : '<p class="vide">Aucun échange entre sites du pôle.</p>';
          const nQ = Math.max(4, ...G.map((g) => g.A.nR));
          const garesT = G.length ? '<table class="quais"><thead><tr><th>Gare</th>' + Array.from({ length: nQ }, (_, r) => '<th>Quai ' + (r + 1) + '</th>').join('') + '</tr></thead><tbody>'
            + G.map((g) => '<tr><td data-l="Gare" class="gare">gare de L' + (g.n + 1) + (g.l.x > 1 ? ' (x' + g.l.x + ')' : '') + '<span class="autres">arrêt ' + (g.s + 1) + ' sur ' + g.l.cyc.length + ' : ' + g.l.cyc.map(nm).join(' → ') + '</span></td>' + Array.from({ length: nQ }, (_, r) => { if (r >= g.A.nR) return '<td data-l="Quai ' + (r + 1) + '" class="q-l">—</td>'; const q = roleQuai(g.A, g.s, r); return '<td data-l="Quai ' + (r + 1) + '" class="' + q.c + '">' + q.t + '</td>'; }).join('') + '</tr>').join('')
            + '</tbody></table>' : '<p class="vide">Aucune gare.</p>';
          return '<details class="pg"><summary><b>' + nm(h) + '</b> · ' + sitesH.length + ' site(s) · ' + nG + ' gare(s) · entrées ' + fr(qE) + ' /min · sorties ' + fr(qS) + ' /min</summary>'
            + '<h4>Sites et production</h4>' + prod + '<h4>Entrées par voie ferrée</h4>' + tabFlux(ent.get(h) || [], 'Provenance') + '<h4>Sorties par voie ferrée</h4>' + tabFlux(sor.get(h) || [], 'Destination')
            + '<h4>Flux internes (convoyeurs)</h4>' + internes + '<h4>Gares et quais</h4>' + garesT + '</details>';
        };
        blocPolesGare = '<h2>Pôles de gare (' + actifs.length + ')</h2><p>Pour chaque pôle de gare : ses sites et ce qu\'ils produisent ; ce qui entre et sort <b>par voie ferrée</b> (wagons des tournées qui y déchargent ou y chargent, wagons partagés détaillés par objet) ; ses <b>flux internes</b> (convoyeurs entre ses sites ; les convoyeurs vers les gares et depuis les gares prolongent les entrées et sorties par voie ferrée) ; ses <b>gares</b>, une par ligne qui s\'y arrête, avec le rôle de chaque quai. Rangés du plus gros trafic au plus petit ; cliquer pour déplier.</p>' + actifs.map(fiche).join('');
      }
    }
  }
  const tabVoyages = voyages.map((v) => `<tr><td>${v.passe === 'G' ? v.gares + ' paire' + (v.gares > 1 ? 's' : '') : 'passe ' + v.passe}</td><td>${v.item}</td><td>${card(v.de.x, v.de.y)}</td><td>${card(v.vers.x, v.vers.y)}</td><td class="n">${v.q}</td><td class="n">${v.quais || ''}</td><td class="n">${(Math.hypot(v.de.x - v.vers.x, v.de.y - v.vers.y) / 100000).toFixed(1)}</td></tr>`).join('');
  svg = svg.replace('</svg>', '') + '<g class="c-voyages">' + voyages.map((v) => { const x1 = px(v.de.x), y1 = py(v.de.y), x2 = px(v.vers.x), y2 = py(v.vers.y), a = Math.atan2(y2 - y1, x2 - x1); const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; const fx = x2 - 9 * Math.cos(a), fy = y2 - 9 * Math.sin(a); return `<g><line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" class="p${v.passe}"/><polygon class="p${v.passe}" points="${f1(x2)},${f1(y2)} ${f1(fx - 4 * Math.sin(a))},${f1(fy + 4 * Math.cos(a))} ${f1(fx + 4 * Math.sin(a))},${f1(fy - 4 * Math.cos(a))}"/><text x="${f1(mx)}" y="${f1(my - 4)}" class="p${v.passe}">${v.court || (v.item.replace(' (import du carburant)', '').replace(' bon marche', '').replace(' a la vapeur', '') + ' ' + v.q)}</text><title>${v.passe === 'G' ? 'paire de gares' + (v.gares > 1 ? ' x' + v.gares : '') : 'passe ' + v.passe} : ${v.item}, ${v.q}/min, ${v.quais || '?'} quai(s), ${card(v.de.x, v.de.y)} -> ${card(v.vers.x, v.vers.y)}</title></g>`; }).join('') + '</g></svg>';
  // poles aluminium (passe-alu.json) : chaine de l'aluminium sur la bauxite, toles alclad et dissipateurs
  if (fs.existsSync(S + 'passe-alu.json')) svg = svg.replace('</svg>', '') + '<g class="c-aluminium">' + JSON.parse(fs.readFileSync(S + 'passe-alu.json', 'utf8')).poles.map((e) => { const cx0 = f1(px(e.x)); return `<g><rect x="${f1(px(e.x) - 8)}" y="${f1(py(e.y) - 8)}" width="16" height="16" transform="rotate(45 ${cx0} ${f1(py(e.y))})"><title>aluminium : bauxite ${e.bauxite}/${e.dispo} ; modules aluminium ${e.modules.mal != null ? e.modules.mal : '?'} (600 alclad), dissipateurs ${e.modules.ds} ; alclad ${e.alclad} (dont ${e.alcladLibre} pour la suite), dissipateurs ${e.dissipateurs}</title></rect></g>`; }).join('') + '</g></svg>';
  // sites de petrochimie (passe-petrole.json) : chaine sur place, caoutchouc et plastique nets
  if (fs.existsSync(S + 'passe-petrole.json')) svg = svg.replace('</svg>', '') + '<g class="c-petrochimie">' + JSON.parse(fs.readFileSync(S + 'passe-petrole.json', 'utf8')).map((e) => { const cx0 = f1(px(e.x)), cy0 = f1(py(e.y)); return `<g><rect x="${f1(px(e.x) - 9)}" y="${f1(py(e.y) - 9)}" width="18" height="18" rx="3"><title>petrochimie : petrole ${e.petrole}/${e.dispo} m3/min ; modules residu ${e.modules.kh}, caoutchouc residuel ${e.modules.kr}, carburant dilue ${e.modules.kf}, plastique recycle ${e.modules.kp}, caoutchouc recycle ${e.modules.krr} ; sort ${e.caoutchouc} caoutchouc, ${e.plastique} plastique</title></rect></g>`; }).join('') + '</g></svg>';
  // modules places par le solveur (19/11/2026) : carburant et nucleaire (passe-modules.json), sinon carburant seul
  // (passe-carburant.json) ; ateliers d'acide nitrique ; lignes d'uranium (convoyeur seulement)
  {
    const pm = fs.existsSync(S + 'passe-modules.json') ? JSON.parse(fs.readFileSync(S + 'passe-modules.json', 'utf8')) : fs.existsSync(S + 'passe-carburant.json') ? (() => { const c = JSON.parse(fs.readFileSync(S + 'passe-carburant.json', 'utf8')); return { carburant: c.poles || [], nucleaire: [], acide: c.acide || [], lignes: [] }; })() : null;
    if (pm) svg = svg.replace('</svg>', '') + '<g class="c-modules">'
      + [].filter((l) => l.res === 'Uranium').map((l) => `<line class="u" x1="${f1(px(l.de.x))}" y1="${f1(py(l.de.y))}" x2="${f1(px(l.vers.x))}" y2="${f1(py(l.vers.y))}"><title>uranium ${l.q}/min sur ${l.m} m (convoyeur, ni train ni stock)</title></line>`).join('')
      + (pm.acide || []).map((e) => `<circle class="ac" cx="${f1(px(e.x))}" cy="${f1(py(e.y))}" r="6"><title>atelier d'acide nitrique : ${e.q}/min (azote ${e.azote})</title></circle>`).join('')
      + (pm.carburant || []).map((e) => { const cx0 = f1(px(e.x)), cy0 = f1(py(e.y)); return `<g><circle class="rf" cx="${cx0}" cy="${cy0}" r="11"><title>carburant pour fusees : ${e.modules != null ? e.modules + ' modules de 500' : e.demi / 2 + ' modules'}, ${e.rf} m3/min ; charbon compacte ${e.cc}, resine ${e.resine} ; eau a ${e.eau} m</title></circle></g>`; }).join('')
      + (pm.nucleaire || []).map((e) => { const cx0 = f1(px(e.x)), cy0 = f1(py(e.y)); return `<g><circle class="nk" cx="${cx0}" cy="${cy0}" r="12"><title>nucleaire : ${e.modules} module(s) sur ${e.cap} possibles (sur l'eau)</title></circle></g>`; }).join('')
      + '</g></svg>';
  }
  // sites (20/11/2026) : un point par site, sa production en infobulle
  // points de collecte (20/11/2026) : gisements ramasses puis envoyes sans transformation, ceux des modules carburant /
  // nucleaire (minerai-carburant.json, passe-modules.json) et ceux du haut (reste5-0.json, ressources utilisees) ; carre creux
  const COLL = new Map();
  {
    const k = (p) => Math.round(p.x) + ',' + Math.round(p.y);
    const estSite = (p) => [...SITESP.values()].some((st) => Math.hypot(st.x - p.x, st.y - p.y) < 100);
    const pt = (p) => { const c = k(p); if (!COLL.has(c)) COLL.set(c, { x: p.x, y: p.y, in: new Map(), out: [] }); return COLL.get(c); };
    const NRC = { Iron: 'fer', Copper: 'cuivre', Gold: 'caterium', RawQuartz: 'quartz', Stone: 'calcaire', Coal: 'charbon', Sulfur: 'soufre', Oil: 'pétrole', Nitrogen: 'azote', Bauxite: 'bauxite', SAM: 'SAM', Uranium: 'uranium' };
    const lit = (f) => (fs.existsSync(S + f) ? JSON.parse(fs.readFileSync(S + f, 'utf8')) : null);
    for (const a of lit('minerai-carburant.json') || []) if (a.res !== 'Eau' && !estSite(a.vers)) { const c = pt(a.vers); c.in.set(a.res, (c.in.get(a.res) || 0) + a.q); }
    for (const e of (lit('passe-modules.json') || {}).expeditions || []) if (e.res !== 'Eau' && !estSite(e.de)) pt(e.de).out.push((NRC[e.res] || e.res) + ' ' + Math.round(e.q) + ' vers ' + card(e.vers.x, e.vers.y) + (e.train ? ' (train)' : ' (convoyeur ' + e.m + ' m)'));
    const R0 = lit('reste5-0.json'), R7 = lit('reste5-7.json');
    if (R0 && R7) {
      const O7 = new Map(R7.map((p) => [k(p), p.offre]));
      const acc = [1, 2, 3, 4, 5, 6, 7].flatMap((n) => (lit('passe5-' + n + '.json') || {}).acces || []);
      const conv = [1, 2, 3, 4, 5, 6, 7].flatMap((n) => (lit('passe5-' + n + '.json') || {}).convoyeurs || []);
      for (const p of R0) if (p.collecte && !estSite(p)) {
        const u = Object.entries(p.offre).map(([r, q]) => [r, q - ((O7.get(k(p)) || {})[r] || 0)]).filter(([, q]) => q > 0.5); if (!u.length) continue;
        const c = pt(p); for (const [r, q] of u) c.in.set(r, (c.in.get(r) || 0) + q);
        for (const a of acc) if (a.sens === 'depart' && Math.hypot(a.site.x - p.x, a.site.y - p.y) < 100) c.out.push(a.item + ' ' + Math.round(a.q) + ' vers les gares de ' + card(a.pole.x, a.pole.y) + ' (train)');
        for (const v of conv) if (Math.hypot(v.de.x - p.x, v.de.y - p.y) < 100) c.out.push(v.item + ' ' + Math.round(v.q) + ' vers ' + card(v.vers.x, v.vers.y) + ' (convoyeur ' + v.m + ' m)');
      }
    }
    for (const c of COLL.values()) c.txt = 'point de collecte ' + card(c.x, c.y) + ' : ramasse ' + [...c.in].map(([r, q]) => (NRC[r] || r) + ' ' + Math.round(q)).join(', ') + ' /min' + (c.out.length ? ' ; envoie ' + c.out.join(', ') : '');
  }
  svg = svg.replace('</svg>', '') + '<g class="c-sites">' + [...COLL.values()].map((c) => '<rect class="collecte" x="' + f1(px(c.x) - 4) + '" y="' + f1(py(c.y) - 4) + '" width="8" height="8"><title>' + c.txt + '</title></rect>').join('') + [...SITESP.values()].map((st) => '<circle cx="' + f1(px(st.x)) + '" cy="' + f1(py(st.y)) + '" r="4.5"><title>site ' + card(st.x, st.y) + ' : ' + st.l.join(' ; ') + '</title></circle>').join('') + '</g></svg>';
  const tabPoles = (() => { const m = new Map(); const ajoute = (f, lvl) => { if (!fs.existsSync(S + f)) return; const d = JSON.parse(fs.readFileSync(S + f, 'utf8')); for (const e of (d.modules || d)) { const k = e.x + ',' + e.y; if (!m.has(k)) m.set(k, { x: e.x, y: e.y, n: [[], [], [], [], []] }); m.get(k).n[lvl - 1].push(e.produit + ' <b>' + Math.round(e.prod).toLocaleString('fr-FR') + ' /min</b> <span class="mod">(' + e.modules + ' module' + (e.modules > 1 ? 's' : '') + ')</span>'); } }; /* debit d'abord (utilisateur, 20/11/2026 : « faudrait pas raisonner en debit plutot ? ») */ ajoute('passe1.json', 1); ajoute('passe2.json', 2); ajoute('passe3.json', 3); ajoute('passe4.json', 4); for (let k = 1; k <= 7; k++) ajoute('passe5-' + k + '.json', 5); /* production de chaque pole de gare decoupee par site (20/11/2026 : « decoupe la production de chaque pole par site ») */ const gr = new Map(); for (const p of m.values()) { const h = hubDeSite(p) || p; const k = Math.round(h.x) + ',' + Math.round(h.y); if (!gr.has(k)) gr.set(k, { h, sites: [] }); gr.get(k).sites.push(p); } return [...gr.values()].sort((a, b) => b.sites.length - a.sites.length).map((g) => `<tr class="pg"><td colspan="6"><b>Pôle de gare ${card(g.h.x, g.h.y)}</b> · ${g.sites.length} site${g.sites.length > 1 ? 's' : ''}</td></tr>` + g.sites.map((p) => { const d = Math.hypot(p.x - g.h.x, p.y - g.h.y) / 100; return `<tr><td class="ligne" data-l="Site"><b>${card(p.x, p.y)}</b><span class="dist">${d < 1 ? 'site de la gare' : 'à ' + Math.round(d) + ' m des gares'}</span></td>${p.n.map((l, i) => `<td data-l="${i < 4 ? 'Niveau ' + (i + 1) : 'Haut (passe 5)'}">${l.join('<br>') || '—'}</td>`).join('')}</tr>`; }).join('')).join(''); })();
  // points au broyeur du haut du plan (passe 5) : places par les passes, et cible du bilan (bilan-haut.json)
  const ptsHaut = [1, 2, 3, 4, 5, 6, 7].map((k) => S + 'passe5-' + k + '.json').filter((f) => fs.existsSync(f)).reduce((s, f) => s + (JSON.parse(fs.readFileSync(f, 'utf8')).points || 0), 0);
  const bilanHaut = fs.existsSync(S + 'bilan-haut.json') ? JSON.parse(fs.readFileSync(S + 'bilan-haut.json', 'utf8')) : null;
  const txtHaut = ptsHaut ? ` Haut du plan (passe 5, colonne de droite) : <b>${(ptsHaut / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M points/min</b> au broyeur${bilanHaut ? ' (bilan : ' + (bilanHaut.points / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' M, plan de l\'optimiseur : 293,1 M)' : ''}.` : '';
  const lignes = regions.map((r) => { const besoin = Math.ceil(r.besoinEau / 120), manque = r.extracteursPossibles < besoin; return `<tr${manque ? ' class="manque"' : ''}><td><b>${r.id}</b></td><td>${card(r.x, r.y)}</td><td>${Object.entries(r.tot).sort((a, b) => b[1] - a[1]).map(([k, d]) => `<span class="pastille" style="background:${COL[k]}"></span>${NOMS[k] || k} ${d}`).join('<br>')}</td><td class="n">${r.besoinEau}</td><td class="n">${besoin}</td><td class="n">${r.extracteursPossibles}${manque ? ' ⚠' : ''}</td><td class="n">${r.puitsEau}</td></tr>`; }).join('');
  const legende = Object.entries(NOMS).filter(([k]) => !['Water', 'NitrogenGas', 'Geyser'].includes(k)).map(([k, n]) => `<span><span class="pastille" style="background:${COL[k]}"></span>${n}</span>`).join('');
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Plan de la carte</title>
<style>
:root{--fond:#f4f3ef;--texte:#1f2328;--doux:#5b6470;--trait:#d0d4da;--carte:#fff;--charge:#0b7a55;--decharge:#a85600}
@media (prefers-color-scheme:dark){:root{--fond:#15181d;--texte:#e6e8eb;--doux:#9aa3ae;--trait:#2c323a;--carte:#1d2128;--charge:#5fd1a4;--decharge:#ffb84d}}
*{box-sizing:border-box}body{margin:0;font:14px/1.45 system-ui,sans-serif;background:var(--fond);color:var(--texte)}
header{padding:14px 16px 6px}h1{font-size:19px;margin:0 0 4px}header p{margin:0;color:var(--doux);max-width:1100px}
.wrap{display:flex;gap:14px;padding:10px 16px 24px;align-items:flex-start;flex-wrap:wrap}
.carte{flex:1 1 760px;min-width:0;background:var(--carte);border:1px solid var(--trait);border-radius:8px;overflow:hidden;position:relative}
#carte{width:100%;height:auto;display:block;cursor:grab}
.panneau{flex:0 1 430px;min-width:0;background:var(--carte);border:1px solid var(--trait);border-radius:8px;padding:10px 12px;max-height:92vh;overflow:auto}
table{border-collapse:collapse;width:100%;font-size:12.5px}th,td{border-bottom:1px solid var(--trait);padding:4px 5px;text-align:left;vertical-align:top}th{position:sticky;top:0;background:var(--carte)}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
tr:hover td{background:rgba(127,127,127,.12)}tr.manque td{background:rgba(255,80,80,.12)}
.pastille{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:4px;vertical-align:baseline;border:1px solid rgba(0,0,0,.3)}
.legende{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12.5px;margin:6px 0 10px;color:var(--doux)}
.calques{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12.5px;margin-bottom:8px}
.c-voies polyline{fill:none;stroke:#e7e7e7;stroke-width:1.1;opacity:.75}
.c-lacs polygon{fill:#2f8cff;fill-opacity:.55;stroke:#7fc0ff;stroke-width:.6}
.c-rivieres polyline{fill:none;stroke:#2f8cff;stroke-opacity:.75;stroke-linecap:round}
.region polygon{fill:#fff;fill-opacity:.06;stroke:#fff;stroke-width:1.4;stroke-dasharray:5 4}
.region:hover polygon,.region.actif polygon{fill-opacity:.2;stroke:#ffd84d;stroke-width:2.2}
.region text{fill:#fff;font:700 17px system-ui;paint-order:stroke;stroke:#000;stroke-width:3px;text-anchor:middle;dominant-baseline:middle;pointer-events:none}
.c-passe2 text{fill:#8dff8d;font:700 10px system-ui;paint-order:stroke;stroke:#000;stroke-width:3px;text-anchor:middle}.c-trains line{stroke:#ffffff;stroke-width:2;stroke-dasharray:6 4}.c-trains3 line{stroke:#5ee7ff;stroke-width:2;stroke-dasharray:6 4}.c-passe2 tspan.n3{fill:#5ee7ff}.c-passe2 tspan.n4{fill:#ff7ef5}.c-passe2 tspan.n5{fill:#ffa04d}
.c-voyages line{stroke-width:2.2;stroke-dasharray:7 4}.c-voyages polygon{stroke:none}.c-voyages text{font:700 10px system-ui;paint-order:stroke;stroke:#000;stroke-width:3px;text-anchor:middle}.c-voyages .p1{stroke:#ff9f43;fill:#ff9f43}.c-voyages .p2{stroke:#ffffff;fill:#ffffff}.c-voyages .p3{stroke:#5ee7ff;fill:#5ee7ff}.c-voyages .p4{stroke:#ff7ef5;fill:#ff7ef5}.c-voyages text.p1,.c-voyages text.p2,.c-voyages text.p3,.c-voyages text.p4{stroke:#000}
.c-aluminium rect{fill:#9aa7b4;fill-opacity:.6;stroke:#e6eef6;stroke-width:2}.c-aluminium text{fill:#dfe9f3;font:700 10px system-ui;paint-order:stroke;stroke:#000;stroke-width:3px;text-anchor:middle}.c-voyages .pA{stroke:#c9d6e3;fill:#c9d6e3}.c-voyages text.pA{stroke:#000}.c-voyages .pG{stroke:#ffffff;fill:#ffffff}.c-voyages text.pG{stroke:#000}.c-convoyeurs line{stroke:#ffd34d;stroke-width:1.8}.c-convoyeurs line.interne{stroke-dasharray:3 3}.c-minerai line{stroke-opacity:.85;stroke-linecap:round}.c-reseau line{stroke:#e8e8e8;stroke-width:1.5;stroke-opacity:.95}.c-tournees polyline{fill:none;stroke-width:2;stroke-opacity:.85}.c-tournees text{font:800 12px system-ui;paint-order:stroke;stroke:#000;stroke-width:3px}.c-polesgare rect{fill:#1b1b1b;stroke:#ffffff;stroke-width:2.5}.c-polesgare text{fill:#ffffff;font:700 11px system-ui;paint-order:stroke;stroke:#000;stroke-width:3px;text-anchor:middle}
.c-petrochimie rect{fill:#7a3fa0;fill-opacity:.55;stroke:#d8a6ff;stroke-width:2}.c-petrochimie text{fill:#e2b8ff;font:700 10px system-ui;paint-order:stroke;stroke:#000;stroke-width:3px;text-anchor:middle}
.c-modules line.u{stroke:#d7ff3f;stroke-width:2.4;opacity:.9}.c-modules circle.rf{fill:#ff8c00;fill-opacity:.6;stroke:#ffd27f;stroke-width:2}.c-modules circle.nk{fill:#9dff00;fill-opacity:.5;stroke:#eaff9e;stroke-width:2.5}.c-modules circle.ac{fill:#ff5fd2;stroke:#000;stroke-width:1}.c-modules text{fill:#fff;font:700 10px system-ui;paint-order:stroke;stroke:#000;stroke-width:3px;text-anchor:middle}
.c-sites circle{fill:#fff;stroke:#000;stroke-width:1.5}.c-sites rect.collecte{fill:none;stroke:#fff;stroke-width:2;paint-order:stroke}.c-conso line{stroke-width:1.3;opacity:.85}.poles tr.pg td{background:var(--carte);color:var(--doux);padding-top:10px}.poles .dist{display:block;color:var(--doux);font-size:12px;font-weight:400}
.c-poles circle{fill:none;stroke-width:3;stroke-dasharray:2 3}.c-poles text{font:700 11px system-ui;paint-order:stroke;stroke:#000;stroke-width:3px;text-anchor:middle}
.c-complexes rect{fill:#ff4d4d;fill-opacity:.15;stroke:#ff6b6b;stroke-width:1.6}.c-complexes text{fill:#ffb3b3;font:600 12px system-ui;paint-order:stroke;stroke:#000;stroke-width:3px}
.c-gisements circle{stroke:#000;stroke-width:.7}.c-gisements circle.mine{stroke:#fff;stroke-width:1.6}
.c-gares rect{fill:#fff;stroke:#000;stroke-width:1}
.c-puits rect{stroke:#000;stroke-width:.5}
.cache{display:none}
.bloc{margin:0 16px 16px;background:var(--carte);border:1px solid var(--trait);border-radius:8px;padding:12px 16px}
.bloc h2{font-size:16px;margin:0 0 6px}.bloc p{color:var(--doux);margin:0 0 8px;max-width:1150px}
.bloc table{font-size:13px}.bloc td{padding:5px 8px}.bloc th{position:static}
.tournees td:nth-child(3){line-height:1.6}.tournees .trajet{display:inline-block;min-width:13em;color:var(--doux)}.tournees .debit{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.polesgare details.pg{border:1px solid var(--trait);border-radius:8px;margin:6px 0;padding:6px 10px}.polesgare details.pg[open]{padding-bottom:10px}.polesgare summary{cursor:pointer}.polesgare h4{margin:12px 0 4px;font-size:13px;color:var(--doux)}.polesgare ul{margin:4px 0;padding-left:18px}.polesgare li{margin:2px 0}.polesgare .vide{color:var(--doux);margin:2px 0}.polesgare table{margin:2px 0 4px}.polesgare .autres{display:block;color:var(--doux);font-size:12px}
.tournees tr.agencement td{padding:0 8px 8px;border-bottom:1px solid var(--trait)}.tournees tr.agencement:hover td{background:none}.tournees details summary{cursor:pointer;color:var(--doux);font-size:12.5px;padding:2px 0}.tournees details[open] summary{color:var(--texte);margin-bottom:4px}
.tournees table.quais{font-size:12.5px;margin:4px 0 6px}.tournees table.quais th{color:var(--doux);font-weight:600}.tournees table.quais td{line-height:1.4}.tournees td.gare{font-weight:600;white-space:nowrap}.tournees td.gare .autres{display:block;font-weight:400;font-size:11.5px;color:var(--doux);white-space:normal}.q-c{color:var(--charge)}.q-d{color:var(--decharge)}.q-p{color:var(--doux);font-style:italic}.q-l{color:var(--doux);opacity:.55}.poles td{line-height:1.55}.poles .mod{color:var(--doux);font-size:12px}.poles b{font-variant-numeric:tabular-nums;white-space:nowrap}
@media (max-width:760px){.wrap{padding:8px 16px 16px}.bloc{padding:10px 12px}.bloc thead{display:none}.bloc table,.bloc tbody,.bloc tr,.bloc td{display:block;width:100%}.bloc tr{border-bottom:1px solid var(--trait);padding:8px 0}.bloc td{border:0;padding:2px 0;text-align:left}.bloc td.n{display:inline-block;width:auto;margin-right:14px;text-align:left}.bloc td[data-l]::before{content:attr(data-l) " : ";color:var(--doux);font-weight:600}.bloc td.ligne{font-size:15px}.tournees .trajet{display:block;min-width:0}.tournees td:nth-child(3){line-height:1.45}.tournees td:nth-child(3) br{content:"";display:block;margin-bottom:6px}.poles td[data-l]{line-height:1.45}}
</style></head><body>
<header><h1>Plan de la carte : gisements, eau, régions</h1>
<p>Fond : relief du jeu (nord en haut, 1 px ≈ 4 m). Gisements : couleur = ressource, taille = pureté, tous libres pour le plan, y compris ceux qu'exploitent aujourd'hui le nucléaire et le carburant en place. Bleu : eau réelle (mer, lacs, rivières : sol au moins 1 m sous le niveau de l'eau, d'après le relief du viewer). Points blancs : sites de production (survol : ce que produit le site, par produit, avec son débit et ses modules ; le détail par pôle de gare est sous la carte). Traits fins, de la couleur de la ressource : gisements consommés par chaque site (passe 1, carburant et nucléaire, aluminium, pétrochimie, haut du plan). Losanges gris : aluminium ; carrés violets : pétrochimie ; cercles orange : carburant ; cercles du nucléaire.</p></header>
<div class="wrap"><div class="carte">${svg}</div>
<div class="panneau"><div class="legende">${legende}<span><span class="pastille" style="background:#fff"></span>gare</span><span><span class="pastille" style="background:#3aa0ff;border-radius:0;transform:rotate(45deg)"></span>puits d'eau</span><span><span class="pastille" style="background:${COL.Geyser};border-radius:0;transform:rotate(45deg)"></span>geyser (géothermie)</span></div>
<div class="calques">${['eau', 'voies', 'sites', 'conso', 'petrochimie', 'modules', 'aluminium', 'voyages', 'reseau', 'tournees', 'convoyeurs', 'polesgare', 'complexes', 'puits', 'gisements', 'gares'].map((c) => `<label><input type="checkbox" checked data-c="c-${c}"> ${c.replace('rivieres', 'rivières').replace('conso', 'gisements consommés')}</label>`).join('')}</div>
${blocTournees ? '<p style="color:var(--doux);font-size:12.5px;margin:4px 0 8px">Tournées de trains : sous la carte.</p>' : `<h3 style="font-size:14px;margin:4px 0">Ce qui voyage par train</h3><p style="color:var(--doux);font-size:12.5px;margin:0 0 6px">Une ligne = un couple de pôles de gare. Les produits partent de sites rattachés au pôle de départ, y arrivent par convoyeur, prennent le train, puis repartent par convoyeur vers les sites du pôle d'arrivée. Gares : paires de gares de 4 quais (une gare qui charge, une qui décharge). /min : total des produits ; km : distance entre les deux pôles de gare.</p><table><thead><tr><th>Gares</th><th>Produits</th><th>De (pôle de gare)</th><th>Vers (pôle de gare)</th><th class="n">/min</th><th class="n">Quais</th><th class="n">km</th></tr></thead><tbody>${tabVoyages}</tbody></table>`}<p style="color:var(--doux);font-size:12.5px;margin:4px 0 12px">Ne voyagent jamais : fil, vis, quickwire (fabriqués là où ils sont consommés), béton (fabriqué chez son consommateur avec le calcaire voisin), minerai (transformé sur place). 1 600 /min au plus par quai ; 4 quais au plus par liaison.</p><p style="color:var(--doux);font-size:12.5px;margin:4px 0 8px">Pôles et modules : sous la carte.</p>
<p style="color:var(--doux);font-size:12.5px">Total : ${regions.reduce((a, r) => a + r.besoinEau, 0)} m³/min d'eau pour le minerai (hors carburant et nucléaire), soit ${Math.ceil(regions.reduce((a, r) => a + r.besoinEau, 0) / 600)} tuyaux Mk2 ou ${Math.ceil(regions.reduce((a, r) => a + r.besoinEau, 0) / 120)} extracteurs à 100 %. ⚠ : l'eau à moins de 1 km ne suffit pas.</p></div></div>
${blocTournees ? '<section class="bloc tournees">' + blocTournees + '</section>' : ''}
${blocPolesGare ? '<section class="bloc polesgare">' + blocPolesGare + '</section>' : ''}
<section class="bloc poles"><h2>Pôles</h2><p>Production de chaque pôle de gare, découpée par site (distance du site aux gares), par niveau : niveau 1 = passe 1 (minerai expédié, calcaire, quartz, cristaux, caterium), niveaux 2 à 4 = passes 2 à 4. Pour chaque produit : débit produit au pôle, puis le nombre de modules posés entre parenthèses (un module = un atelier type de débit fixe, par exemple 300 /min pour le minerai expédié (un gisement impur à 250 %), 270 /min pour les câbles ; son détail est dans le document des modules).${txtHaut}</p><table><thead><tr><th>Site</th><th>Niveau 1 (modules)</th><th>Niveau 2</th><th>Niveau 3</th><th>Niveau 4</th><th>Haut (passe 5)</th></tr></thead><tbody>${tabPoles}</tbody></table></section>
<script>
document.querySelectorAll('.calques input').forEach(i=>i.addEventListener('change',()=>{document.querySelectorAll('.'+i.dataset.c).forEach(g=>g.classList.toggle('cache',!i.checked))}));
document.querySelectorAll('table.regions tbody tr').forEach((tr,k)=>{const g=document.querySelectorAll('.region')[k];tr.addEventListener('mouseenter',()=>g&&g.classList.add('actif'));tr.addEventListener('mouseleave',()=>g&&g.classList.remove('actif'))});
// zoom a la molette, deplacement au glisser
const s=document.getElementById('carte');let vb=[0,0,${W},${H}];const set=()=>s.setAttribute('viewBox',vb.join(' '));
s.addEventListener('wheel',e=>{e.preventDefault();const r=s.getBoundingClientRect(),fx=(e.clientX-r.left)/r.width,fy=(e.clientY-r.top)/r.height,k=e.deltaY>0?1.2:1/1.2;const nw=Math.min(${W},Math.max(150,vb[2]*k)),nh=nw*${H}/${W};vb=[vb[0]+(vb[2]-nw)*fx,vb[1]+(vb[3]-nh)*fy,nw,nh];set()},{passive:false});
let d=null;s.addEventListener('mousedown',e=>{d=[e.clientX,e.clientY,vb[0],vb[1]];s.style.cursor='grabbing'});addEventListener('mouseup',()=>{d=null;s.style.cursor='grab'});
addEventListener('mousemove',e=>{if(!d)return;const r=s.getBoundingClientRect(),k=vb[2]/r.width;vb[0]=d[2]-(e.clientX-d[0])*k;vb[1]=d[3]-(e.clientY-d[1])*k;set()});
</script></body></html>`;
  fs.writeFileSync(OUT + 'carte-plan.html', html);
  // version autonome (utilisateur, 19/11/2026 : « t'as pas integre le fond de carte au html ») : fond de relief et eau
  // integres en base64, le fichier s'ouvre seul ; ecrite a chaque fois
  const b64 = (f, mime) => 'data:' + mime + ';base64,' + fs.readFileSync(OUT + f).toString('base64');
  fs.writeFileSync(OUT + 'carte-plan-autonome.html', html.replace('href="carte-fond.jpg"', () => 'href="' + b64('carte-fond.jpg', 'image/jpeg') + '"').replace('href="carte-eau.png"', () => 'href="' + b64('carte-eau.png', 'image/png') + '"'));
  // apercu de controle du calage (fond + lacs + gisements + voies)
  cx.lineWidth = 1; cx.strokeStyle = 'rgba(255,255,255,.7)';
  for (const v of voies) { cx.beginPath(); v.forEach((p, i) => (i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]))); cx.stroke(); }
  cx.fillStyle = 'rgba(47,140,255,.6)';
  for (const l of lacs) { cx.beginPath(); l.forEach((p, i) => (i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]))); cx.closePath(); cx.fill(); }
  cx.strokeStyle = 'rgba(47,140,255,.9)';
  for (const r of rivieres) { cx.lineWidth = r.w; cx.beginPath(); r.pts.forEach((p, i) => (i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]))); cx.stroke(); }
  for (const n of noeuds) { cx.fillStyle = COL[n.res] || '#fff'; cx.beginPath(); cx.arc(px(n.x), py(n.y), 4, 0, 7); cx.fill(); }
  fs.writeFileSync(S + 'carte-apercu.jpg', cv.toBuffer('image/jpeg', { quality: 0.8 }));
  console.log('carte', W, 'x', H, 'px ;', noeuds.length, 'gisements dont', noeuds.filter(mine).length, 'exploites ;', lacs.length, 'lacs ;', rivieres.length, 'rivieres ;', voies.length, 'rails ;', gares.length, 'gares ;', complexes.map((c) => c[0]).join(', '));
})().catch((e) => { console.error(e); process.exit(1); });
