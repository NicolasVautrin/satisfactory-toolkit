// Carte d'un plan tel que note par le juge (juge.js) : fond de relief, gisements, sites fixes, modules par famille, zones
// de gare (portee des convoyeurs, nombre de gares), liaisons de train entre zones (wagons de solides et de fluides),
// convoyeurs directs et convoyeurs des gares, manques. Calques a cocher, zoom a la molette, deplacement au glisser,
// infobulles au survol ; un clic sur une zone (ou la liste des zones) met en avant ses liaisons et ses convoyeurs.
// Utilisateur, 21/11/2026 : « y'a moyen de voir a quoi ca ressemble »
//   node juge-carte.js [nom=plan-actuel]
// Lit juge-<nom>-carte.json (ecrit par juge.js, meme dossier) ; ecrit plans/cache/carte/juge-carte-<nom>.html, qui reprend
// le fond carte-fond.jpg du meme dossier (ecrit par carte-plan.js). Page servie par ../serve-suivi.js :
// http://127.0.0.1:8770/juge-carte-<nom>.html
'use strict';
const fs = require('fs');
const ROOT = 'C:/Users/nicolasv/satisfactory-toolkit/';
const S = __dirname.replace(/\\/g, '/') + '/';
const OUT = ROOT + 'tools/re/frida/plans/cache/carte/';
const NOM = process.argv[2] || 'plan-actuel';
const ENTREE = S + 'juge-' + NOM + '-carte.json';
if (!fs.existsSync(ENTREE)) { console.error('introuvable :', ENTREE); process.exit(1); }
const C = JSON.parse(fs.readFileSync(ENTREE, 'utf8'));
for (const k of ['modules', 'gisements', 'fixes', 'sources', 'intrants', 'directs', 'chargements', 'dechargements', 'trains', 'wagons', 'zones', 'manques']) C[k] = C[k] || [];
const B0 = C.bilan || {};
// fond : carte-fond-mixte.jpg (carte du jeu + textures + ombrage du relief, carte-fond-mixte.js ; utilisateur, 21/11/2026 :
// « le relief est pas tres clair sur la map ») s'il existe, sinon carte-fond.jpg (textures, carte-plan.js)
const FOND = fs.existsSync(OUT + 'carte-fond-mixte.jpg') ? 'carte-fond-mixte.jpg' : 'carte-fond.jpg';
// reseau ferre rationalise (utilisateur, 21/11/2026 : « ok y'a moyen de rationaliser les voies ferrees ? ») : tournees de
// 4 poles au plus (tournees.js) routees sur une double voie commune (reseau-voie.js), registre ecrit par juge-tournees.js ;
// --reseau <R> (defaut : le nom du plan). Present : calque « voies ferrees », liaisons directes masquees par defaut.
const RN = (() => { const i = process.argv.indexOf('--reseau'); return i < 0 ? NOM : process.argv[i + 1]; })();
const lit = (f) => (fs.existsSync(S + f) ? JSON.parse(fs.readFileSync(S + f, 'utf8')) : null);
const RV = lit('reseau-voie-' + RN + '.json'), TJ = lit('tournees-' + RN + '.json');
// eau (utilisateur, 21/11/2026 : « ajoute les tuyaux et les sources d'eau sur la carte ») : passe de l'eau a positions
// fixees (passe-eau.js) : liaisons source -> amas (tuyaux Mk2, pompes), sources (extracteurs) ; calques « tuyaux d'eau »
// et « sources d'eau »
const PE = lit('passe-eau-' + NOM + '.json');
// couloirs (utilisateur, 22/11/2026 : « y'aurait peut-etre moyen de definir les couloirs et meme qu'ils apparaissent sur la
// map avant de commencer a construire », « il faut aller au dela de l'amat qu'on build et prolonger jusqu'aux amats
// adjacents ») : couloirs.json, fichier general (tous les amas), calques « couloirs » et « emprises »
// --couloirs <fichier> (defaut couloirs.json) ; --couloirs 0 : aucun couloir (utilisateur, 23/11/2026 : « tu peux effacer les
// anciens couloirs de la carte » : sur la carte d'un autre plan, ceux de la reference n'ont pas de sens)
const CO = (() => { const i = process.argv.indexOf('--couloirs'), f = i < 0 ? 'couloirs.json' : process.argv[i + 1]; return f === '0' ? null : lit(f); })();
const TD = TJ ? TJ.res.find((r) => r.nom.startsWith('(d)')) || TJ.res[0] : null;
const meta = require(ROOT + 'data/viewer-assets/landscape/landscape_layout.json');
fs.mkdirSync(OUT, { recursive: true });

// --- calage du fond (carte-plan.js) : tuile = 12 700 uu, decalage de 50 800 uu ; nord = -Y en haut, est = +X a droite
const TPX = 32, TILE = 12700, OFF = 50800;
const minX = Math.min(...meta.map((m) => m.worldMinX)), minY = Math.min(...meta.map((m) => m.worldMinY));
const maxX = Math.max(...meta.map((m) => m.worldMaxX)), maxY = Math.max(...meta.map((m) => m.worldMaxY));
const W = Math.round((maxX - minX) / TILE) * TPX, H = Math.round((maxY - minY) / TILE) * TPX;
const SC = TILE / TPX, X0 = minX - OFF, Y0 = minY - OFF;
const px = (x) => (x - X0) / SC, py = (y) => (y - Y0) / SC;
const f1 = (v) => Math.round(v * 10) / 10;
const RAYON = C.rayon || 700, RPX = (RAYON * 100) / SC; // portee des convoyeurs, en px de la carte

// --- couleurs et noms (carte-plan.js : COL, NOMS ; une-passe-carte.js : FAM, eclaircies pour le fond sombre)
const COL = { Iron: '#c9643b', Copper: '#e8a33d', Stone: '#b9b4a6', Coal: '#3b3b3b', Oil: '#7b3fa0', Gold: '#e6d34a', RawQuartz: '#e86fb8', Bauxite: '#ff2020', Sulfur: '#d6e83c', SAM: '#8a5cf0', Uranium: '#3ce86a', Water: '#3aa0ff', NitrogenGas: '#9fe0ff', Nitrogen: '#9fe0ff', Geyser: '#ff7a3c' };
const RES = { Iron: 'fer', Copper: 'cuivre', Stone: 'calcaire', Coal: 'charbon', Oil: 'pétrole', Gold: 'caterium', RawQuartz: 'quartz', Bauxite: 'bauxite', Sulfur: 'soufre', SAM: 'SAM', Uranium: 'uranium', Water: 'eau', NitrogenGas: 'azote', Nitrogen: 'azote', Geyser: 'geyser' };
const FAM = { passe1: ['#d6a3cb', 'passe 1'], passe2: ['#74a9ff', 'passe 2'], passe3: ['#7fdc78', 'passe 3'], passe4: ['#ffa54f', 'passe 4'], haut: ['#ff6b6b', 'haut du plan'], alu: ['#8be8df', 'aluminium'], petrochimie: ['#d9a877', 'pétrochimie'], carburant: ['#ffe066', 'carburant'] };
const fam = (p) => FAM[p] || ['#d0d0d0', String(p)];
// objets du juge (identifiants de une-passe.json, noms de haut-modules.js avec les accents)
const OBJ = {
  Iron: 'minerai de fer', Copper: 'minerai de cuivre', Gold: 'minerai de caterium', Stone: 'calcaire', Coal: 'charbon', SAM: 'SAM', Bauxite: 'bauxite', Sulfur: 'soufre', Oil: 'pétrole', Nitrogen: 'azote', NitrogenGas: 'azote', RawQuartz: 'quartz brut', Uranium: 'uranium', Water: 'eau',
  lca: 'lingots de caterium', cqz: 'cristaux de quartz', tuy: 'tuyaux en fer', pla: 'plaques de fer', pou: 'poudre de cuivre', pmo: 'poutres moulées', cab: 'câbles', sta: 'stators', rot: 'rotors', lia: 'limiteurs IA', pcb: 'cartes de circuits', pen: 'poutres enrobées', rip: 'plaques renforcées', can: 'canisters', em: 'barres EM', osc: 'oscillateurs', caw: 'câblage automatisé', cmo: 'cadres modulaires', pin: 'plaquage intelligent', mot: 'moteurs', ord: 'ordinateurs', rsam: 'SAM réanimée', coke: 'coke de pétrole', ptf: 'turbocarburant emballé', fuel: 'carburant', nit: 'acide nitrique', bat: 'batteries', hmf: 'cadres lourds', vfw: 'cadres polyvalents', men: 'moteurs modulaires', cool: 'systèmes de refroidissement', tcr: 'cristaux temporels', sup: 'supercalculateurs', acu: 'unités de contrôle adaptatives', mfg: 'générateurs de champ magnétique', alu: "lingots d'aluminium", ads: "systèmes directeurs d'assemblage", rcu: 'unités de contrôle radio', ffr: 'cadres fusionnés', pn2: 'azote emballé', fic: 'trigons de ficsite', pcc: 'cubes de conversion de pression', tmo: 'moteurs turbo', tpr: 'fusées à propulsion thermique', qua: 'pièces de projet (bloc quantique)', alc: 'tôles alclad', ds: 'dissipateurs', rf: 'carburant pour fusées', cc: 'charbon compacté', cao: 'caoutchouc', plas: 'plastique',
};
// accents des noms de modules et de sites du juge (ecrits sans accents)
const ACC = { moulees: 'moulées', enrobees: 'enrobées', renforcees: 'renforcées', cables: 'câbles', cablage: 'câblage', automatise: 'automatisé', reanimee: 'réanimée', petrole: 'pétrole', emballe: 'emballé', systemes: 'systèmes', unites: 'unités', controle: 'contrôle', generateurs: 'générateurs', magnetique: 'magnétique', fusionnes: 'fusionnés', fusees: 'fusées', a: 'à', petrochimie: 'pétrochimie', toles: 'tôles', electriques: 'électriques', nucleaire: 'nucléaire', pieces: 'pièces' };
const acc = (s) => String(s).replace(/[A-Za-z]+/g, (w) => ACC[w] || w);
const NOM_SORTIE = {};
for (const m of C.modules) if (!NOM_SORTIE[m.sortie]) NOM_SORTIE[m.sortie] = acc(m.nom);
const nomObj = (i) => OBJ[i] || NOM_SORTIE[i] || String(i);
// fluides : ceux du jeu, plus tout objet qui voyage en wagon de fluide (sorte 'f<objet>')
const FLU = new Set(['Oil', 'Nitrogen', 'NitrogenGas', 'Water', 'fuel', 'nit', 'rf', ...C.wagons.filter((w) => w.sorte !== 's').map((w) => String(w.sorte).slice(1))]);

// --- formats
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const fq = (q) => (q >= 100 ? fr(q) : q >= 10 ? fr(q, 1) : q >= 0.005 ? fr(q, 2) : q > 0 ? '< 0,01' : '0');
const deb = (i, q) => fq(q) + (FLU.has(i) ? ' m³/min' : ' /min');
const lon = (m) => (m < 1000 ? fr(m) + ' m' : fr(m / 1000, 1) + ' km');
const Mp = (v) => (v / 1e6).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' M';
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '&#10;');
const de = (s) => (/^[aeiouyàâéèêëîïôûœ]/i.test(s) ? "d'" : 'de ') + s; // elision : d'azote, d'uranium
const pl = (n, mot) => fr(n) + ' ' + mot + (n > 1 ? 's' : '');
const somme = (o) => Object.values(o).reduce((a, v) => a + v, 0);
const liste = (o, max) => { const e = Object.entries(o).sort((a, b) => b[1] - a[1]); const t = e.slice(0, max).map(([i, q]) => nomObj(i) + ' ' + deb(i, q)); if (e.length > max) t.push('… et ' + (e.length - max) + ' autres'); return t.join(', '); };
const avert = [];

// --- index des modules et sites fixes : ce que consomme et produit chaque point (sources / intrants a la meme position)
const cle = (x, y, quoi) => x + '|' + y + '|' + quoi;
const CONSO = new Map(), PROD = new Map();
const ajoute = (M, k, i, q) => { if (!M.has(k)) M.set(k, {}); const o = M.get(k); o[i] = (o[i] || 0) + q; };
for (const d of C.intrants) ajoute(CONSO, cle(d.x, d.y, d.quoi), d.i, d.q);
for (const s of C.sources) if (s.quoi !== 'gisement') ajoute(PROD, cle(s.x, s.y, s.quoi), s.i, s.q);
const depuis = (s) => (s.quoi === 'gisement' ? 'gisement ' + de(RES[s.i] || s.i) : 'module ' + acc(s.quoi)) + ' (' + card(s.x, s.y) + ')';
const vers = (d) => (d.quoi && C.fixes.some((f) => f.nom === d.quoi && f.x === d.x && f.y === d.y) ? 'site fixe ' : 'module ') + acc(d.quoi) + ' (' + card(d.x, d.y) + ')';

// --- zones de gare : wagons au depart et a l'arrivee, objets charges et decharges (flux de train), convoyeurs
const ZA = new Map();
for (const z of C.zones) ZA.set(z.z, { ...z, wOut: 0, wIn: 0, chq: {}, deq: {}, nCh: 0, qCh: 0, nDe: 0, qDe: 0, part: new Set() });
// gares des tournees quand elles existent (utilisateur, 22/11/2026 : « on garde une gare par tournee , par contre il faut que
// la map utilise ca aussi ») : une gare par tournee qui s'arrete au pole, portee par la zone qui place le pole (tournees.js :
// premiere zone d'un pole, les zones a moins de 500 m echangent par convoyeur) ; le juge, lui, compte les quais / 4
if (TD) {
  const garesH = TJ.hubs.map((h, i) => TD.lignes.filter((l) => l.cyc.includes(i)).reduce((n, l) => n + (l.x || 1), 0));
  for (const a of ZA.values()) {
    let b = -1, bd = Infinity;
    TJ.hubs.forEach((h, i) => { const d = Math.hypot(h.x - a.x, h.y - a.y); if (d < bd) { bd = d; b = i; } });
    a.gares = 0;
    if (b < 0 || bd >= 50000) continue;
    a.pole = b;
    if (bd < 100) a.gares = garesH[b];
  }
  for (const a of ZA.values()) if (a.pole != null && !a.gares) { const t = [...ZA.values()].find((x) => x.pole === a.pole && x.gares); if (t) a.zonePole = t.z; }
}
const garesTxt = (a) => (a.zonePole != null ? `gares du pôle à la zone ${a.zonePole}` : `${pl(a.gares, 'gare')} de 4 quais${TD && a.gares ? ' (une par tournée)' : ''}`);
const quaisPole = (a) => [...ZA.values()].filter((x) => x === a || (a.pole != null && x.pole === a.pole)).reduce((n, x) => n + x.wOut + x.wIn, 0);
const zone = (z, quoi) => { const a = ZA.get(z); if (!a) avert.push(quoi + ' : zone ' + z + ' absente de la liste des zones'); return a; };
for (const w of C.wagons) { const a = zone(w.a, 'wagon'), b = zone(w.b, 'wagon'); if (a) { a.wOut += w.n; a.part.add(w.b); } if (b) { b.wIn += w.n; b.part.add(w.a); } }
for (const t of C.trains) { const a = zone(t.a, 'train'), b = zone(t.b, 'train'); if (a) { a.chq[t.i] = (a.chq[t.i] || 0) + t.q; a.part.add(t.b); } if (b) { b.deq[t.i] = (b.deq[t.i] || 0) + t.q; b.part.add(t.a); } }
for (const l of C.chargements) { const a = zone(l.z, 'chargement'); if (a) { a.nCh++; a.qCh += l.q; } }
for (const l of C.dechargements) { const a = zone(l.z, 'dechargement'); if (a) { a.nDe++; a.qDe += l.q; } }
const nomZ = (z) => { const a = ZA.get(z); return 'zone ' + z + (a ? ' (' + card(a.x, a.y) + ')' : ''); };

// --- liaisons : une par paire de zones, les deux sens regroupes ; wagons par sorte et flux par objet dans chaque sens
const P = new Map();
const paire = (a, b) => { const k = Math.min(a, b) + '-' + Math.max(a, b); if (!P.has(k)) P.set(k, { a: Math.min(a, b), b: Math.max(a, b), w: { ab: {}, ba: {} }, f: { ab: {}, ba: {} }, m: null }); return P.get(k); };
for (const w of C.wagons) { const p = paire(w.a, w.b), s = w.a === p.a ? 'ab' : 'ba'; p.w[s][w.sorte] = (p.w[s][w.sorte] || 0) + w.n; }
for (const t of C.trains) { const p = paire(t.a, t.b), s = t.a === p.a ? 'ab' : 'ba'; p.f[s][t.i] = (p.f[s][t.i] || 0) + t.q; if (t.m != null) p.m = t.m; }
const wTxt = (w) => {
  const n = somme(w); if (!n) return 'aucun wagon';
  const sorte = (s) => (s === 's' ? 'de solides' : de(nomObj(s.slice(1))));
  const e = Object.entries(w).filter(([, k]) => k > 0).sort((a, b) => b[1] - a[1]);
  if (e.length === 1) return pl(n, 'wagon') + ' ' + sorte(e[0][0]);
  return pl(n, 'wagon') + ' (' + e.map(([s, k]) => fr(k) + ' ' + sorte(s)).join(', ') + ')';
};
const PART = {};
for (const a of ZA.values()) PART[a.z] = [...a.part].filter((z) => ZA.has(z)).sort((x, y) => x - y);

// --- SVG, calque par calque (un <g> par calque, infobulles en data-t, lues par delegation)
const g = { portee: [], dir: [], rad: [], cg: [], gis: [], fix: [], mod: [], rf: [], trs: [], trf: [], zon: [], mq: [], voie: [], tuy: [], seau: [], co: [], em: [] };
// convoyeurs radioactifs mis en evidence (utilisateur, 21/11/2026 : « tu peux mettre en evidence les convoyeurs radioactif sur
// la carte ») : objets qui ne prennent jamais le train (champ radioactifs des donnees ; a defaut, fichiers ecrits avant ce
// champ : uranium, barres d'uranium, dechets), en trait epais, une couleur par objet, calque a part
const RAD = new Set(C.radioactifs || ['Uranium', 'bu', 'dn']);
const RAD_CL = { Uranium: 'ru', bu: 'rb', dn: 'rd' }, RAD_NOM = { Uranium: 'uranium', bu: 'barres d\'uranium', dn: 'déchets nucléaires' };
const radBilan = {};
const bornes = { x0: 0, y0: 0, x1: W, y1: H };
const etend = (x, y, r = 0) => { bornes.x0 = Math.min(bornes.x0, x - r); bornes.y0 = Math.min(bornes.y0, y - r); bornes.x1 = Math.max(bornes.x1, x + r); bornes.y1 = Math.max(bornes.y1, y + r); };
const qc = (q) => (q < 10 ? 'q0' : q < 300 ? 'q1' : 'q2');
const ligne = (cls, a, b, t, z) => { const x1 = f1(px(a.x)), y1 = f1(py(a.y)), x2 = f1(px(b.x)), y2 = f1(py(b.y)); etend(x1, y1); etend(x2, y2); return `<line class="${cls}"${z != null ? ` data-z="${z}"` : ''} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" data-t="${esc(t)}"/>`; };

// convoyeurs directs (source -> intrant)
for (const l of C.directs) {
  const s = C.sources[l.s], d = C.intrants[l.d];
  if (!s || !d) { avert.push('convoyeur direct vers un point inconnu : ' + JSON.stringify(l)); continue; }
  if (RAD.has(l.i)) {
    const o = radBilan[l.i] = radBilan[l.i] || { n: 0, q: 0, qm: 0, max: 0 }; o.n++; o.q += l.q; o.qm += l.q * l.m; o.max = Math.max(o.max, l.m);
    g.rad.push(ligne('cr ' + (RAD_CL[l.i] || 'ru'), s, d, `Convoyeur radioactif : ${RAD_NOM[l.i] || nomObj(l.i)} ${deb(l.i, l.q)}, ${lon(l.m)}\nde ${depuis(s)}\nvers ${vers(d)}`));
    continue;
  }
  g.dir.push(ligne('cd ' + qc(l.q), s, d, `Convoyeur direct : ${nomObj(l.i)} ${deb(l.i, l.q)}, ${lon(l.m)}\nde ${depuis(s)}\nvers ${vers(d)}`));
}
// convoyeurs des gares (source -> zone, zone -> intrant)
for (const l of C.chargements) {
  const s = C.sources[l.s], z = ZA.get(l.z);
  if (!s || !z) { avert.push('chargement vers un point inconnu : ' + JSON.stringify(l)); continue; }
  g.cg.push(ligne('zl cg ch ' + qc(l.q), s, z, `Convoyeur vers la gare de la ${nomZ(l.z)} : ${nomObj(l.i)} ${deb(l.i, l.q)}, ${lon(l.m)}\nde ${depuis(s)}`, l.z));
}
for (const l of C.dechargements) {
  const d = C.intrants[l.d], z = ZA.get(l.z);
  if (!d || !z) { avert.push('dechargement vers un point inconnu : ' + JSON.stringify(l)); continue; }
  g.cg.push(ligne('zl cg de ' + qc(l.q), z, d, `Convoyeur depuis la gare de la ${nomZ(l.z)} : ${nomObj(l.i)} ${deb(l.i, l.q)}, ${lon(l.m)}\nvers ${vers(d)}`, l.z));
}
// tuyaux d'eau : un trait par liaison source -> amas, epaisseur selon le nombre de tuyaux Mk2 ; couleur selon la hauteur a
// remonter (bleu : a plat ou en descente, puis jaune, orange, rouge au-dela de 100 m) ; sources : disque selon les extracteurs
const colMontee = (up) => (up <= 5 ? '#4fb3ff' : up <= 50 ? '#ffd23f' : up <= 100 ? '#ff9a3c' : '#ff4b4b');
if (PE) {
  for (const l of PE.liens) {
    const x1 = f1(px(l.de.x)), y1 = f1(py(l.de.y)), x2 = f1(px(l.vers.x)), y2 = f1(py(l.vers.y)); etend(x1, y1); etend(x2, y2);
    const t = `Tuyau${l.tuyaux > 1 ? 'x' : ''} d'eau : ${fr(l.q)} m³/min, ${l.tuyaux} tuyau${l.tuyaux > 1 ? 'x' : ''} Mk2, ${fr(l.m)} m\n${l.up > 0 ? 'remonter ' + fr(l.up) + ' m, ' + l.pompes + ' pompe' + (l.pompes > 1 ? 's' : '') + ' Mk2' : 'à plat ou en descente'}\nde ${l.de.sorte} ${card(l.de.x, l.de.y)} (eau à ${fr(l.de.niveau / 100)} m)\nvers ${l.vers.nuke ? 'le site nucléaire ' : 'l\'amas '}${card(l.vers.x, l.vers.y)}${l.vers.z != null ? ' (sol vers ' + fr(l.vers.z) + ' m)' : ''}`;
    g.tuy.push(`<line class="tu" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colMontee(l.up)}" stroke-width="${f1(0.8 + 0.6 * Math.min(8, l.tuyaux))}" data-t="${esc(t)}"/>`);
  }
  for (const so of PE.sources) {
    const x = f1(px(so.x)), y = f1(py(so.y)); etend(x, y);
    if (so.sorte === 'puits') { // puits d'eau : pressuriseur et extracteurs de puits, losange
      const r = f1(4 + 1.6 * Math.sqrt(so.extracteurs)), t = `Puits d'eau (pressuriseur ${so.noyau || ''}) ${card(so.x, so.y)}\n${so.extracteurs} extracteur${so.extracteurs > 1 ? 's' : ''} de puits sur ${so.satellites} satellites, pressuriseur à 250 %\n${fr(so.q)} m³/min pris sur ${fr(so.capacite)} possibles\naltitude ${fr(so.niveau / 100)} m`;
      g.seau.push(`<polygon class="pu${so.q >= so.capacite - 40 ? ' plein' : ''}" points="${x},${f1(y - r)} ${f1(+x + r)},${y} ${x},${f1(+y + r)} ${f1(x - r)},${y}" data-t="${esc(t)}"/>`);
      continue;
    }
    const t = `Source d'eau : ${so.sorte} ${card(so.x, so.y)}\n${so.extracteurs} extracteur${so.extracteurs > 1 ? 's' : ''} à 250 % : ${fr(so.q)} m³/min pris sur ${fr(so.capacite)} possibles${so.q >= so.capacite - 150 ? ' (pris en entier)' : ''}\neau à ${fr(so.niveau / 100)} m`;
    g.seau.push(`<circle class="se${so.q >= so.capacite - 150 ? ' plein' : ''}" cx="${x}" cy="${y}" r="${f1(2.2 + 1.4 * Math.sqrt(so.extracteurs))}" data-t="${esc(t)}"/>`);
  }
}
// couloirs : un trait par troncon (contenu constant), epaisseur selon le nombre de lignes ; convoyeurs Mk6 (1 200 /min) et
// tuyaux Mk2 (600 m3/min) comptes par objet et par sens (les lignes d'un meme objet dans le meme sens se partagent) ;
// petits flux fusionnes (utilisateur, 22/11/2026 : « les petits flux peuvent etre merges ») : sous PETIT_CO /min, les
// objets d'un meme sens partagent des convoyeurs mixtes (rangement decroissant, 1 200 /min par convoyeur) ; au-dessus, un
// objet garde son convoyeur pur ; un fluide garde toujours son tuyau ; emprises : rectangles en pointille
const CAP_CO = { convoyeur: 1200, tuyau: 600 };
const PETIT_CO = 300; // un quart de convoyeur Mk6 : en dessous, le flux voyage sur un convoyeur mixte (trie a l'arrivee)
const convoyeursCouloir = (lignes) => {
  const out = [];
  for (const sens of ['aller', 'retour']) {
    const grp = {};
    for (const l of lignes) if (l.genre !== 'tuyau' && l.sens === sens) grp[l.objet] = (grp[l.objet] || 0) + l.debit;
    const petits = [];
    for (const [o, q] of Object.entries(grp)) {
      if (q < PETIT_CO) { petits.push([o, q]); continue; }
      for (let r = q; r > 1e-6; r -= CAP_CO.convoyeur) out.push({ sens, contenu: [[o, Math.min(r, CAP_CO.convoyeur)]] });
    }
    const bacs = [];
    for (const [o, q] of petits.sort((a, b) => b[1] - a[1])) {
      let b = bacs.find((x) => x.charge + q <= CAP_CO.convoyeur);
      if (!b) { b = { sens, contenu: [], charge: 0 }; bacs.push(b); }
      b.contenu.push([o, q]); b.charge += q;
    }
    out.push(...bacs);
  }
  return out;
};
const coBilan = { n: 0, m: 0, conv: 0, tuy: 0 };
if (CO) {
  for (const c of CO.couloirs || []) {
    const pts = c.points || [];
    if (pts.length < 2) { avert.push('couloir ' + c.id + ' : moins de 2 points'); continue; }
    let m = 0;
    for (let i = 1; i < pts.length; i++) m += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) / 100;
    const grp = {};
    for (const l of c.lignes || []) if (l.genre === 'tuyau') { const k = l.objet + '|' + l.sens; grp[k] = (grp[k] || 0) + l.debit; }
    let nt = 0;
    for (const q of Object.values(grp)) nt += Math.ceil(q / CAP_CO.tuyau);
    const cv = convoyeursCouloir(c.lignes || []), nc = cv.length, mixtes = cv.filter((b) => b.contenu.length > 1);
    coBilan.n++; coBilan.m += m; coBilan.conv += nc; coBilan.tuy += nt;
    const lig = (c.lignes || []).map((l) => `• ${l.objet} ${fq(l.debit)} ${l.unite === 'm3/min' ? 'm³/min' : '/min'} : ${l.de} → ${l.vers} [${l.etat === 'pose' ? 'module posé' : 'module à construire'} : ${l.module}]`);
    const mix = mixtes.map((b) => `• convoyeur mixte (${b.sens}) : ${b.contenu.map(([o, q]) => o + ' ' + fq(q)).join(' + ')} = ${fq(b.charge)} /min`);
    const t = `Couloir : ${c.nom}${c.amas ? ' (amas ' + c.amas + ')' : ''}\n${lon(m)}${c.altitude != null ? ', en l\'air à ' + fr(c.altitude) + ' m' : ''} · ${pl(nc, 'convoyeur')} Mk6${mixtes.length ? ' (dont ' + mixtes.length + ' mixte' + (mixtes.length > 1 ? 's' : '') + ', petits flux de moins de ' + fr(PETIT_CO) + ' /min triés à l\'arrivée)' : ''}, ${fr(nt)} tuyau${nt > 1 ? 'x' : ''} Mk2` + (lig.length ? '\n' + lig.join('\n') : '\naucune ligne') + (mix.length ? '\n' + mix.join('\n') : '') + (c.note ? '\n' + c.note : '');
    const p = pts.map((q) => { const x = f1(px(q.x)), y = f1(py(q.y)); etend(x, y); return x + ',' + y; }).join(' ');
    const w = f1(2.5 + 0.7 * Math.min(10, nc + nt));
    g.co.push(`<g data-t="${esc(t)}"><polyline class="coc" points="${p}" stroke-width="${f1(+w + 2.4)}"/><polyline class="co${c.id === 'colonne' ? ' col' : ''}" points="${p}" stroke-width="${w}"/></g>`);
  }
  for (const e of CO.emprises || []) {
    const x0 = f1(px(Math.min(e.x0, e.x1))), y0 = f1(py(Math.min(e.y0, e.y1))), x1 = f1(px(Math.max(e.x0, e.x1))), y1 = f1(py(Math.max(e.y0, e.y1)));
    etend(x0, y0); etend(x1, y1);
    g.em.push(`<g data-t="${esc('Emprise : ' + e.nom + (e.note ? '\n' + e.note : ''))}"><rect class="em" x="${x0}" y="${y0}" width="${f1(x1 - x0)}" height="${f1(y1 - y0)}"/><text x="${f1((+x0 + +x1) / 2)}" y="${f1(y0 - 3)}">${esc(e.nom)}</text></g>`);
  }
}
// voies ferrees : troncons de double voie construits, epaisseur selon la charge (trains/min, sens le plus charge)
if (RV) for (const e of RV.aretes) {
  const a = RV.hubs[e.a], b = RV.hubs[e.b], ch = Math.max(...e.charge), sat = ch > (RV.cap || 2.5) + 0.01;
  const t = `Double voie : ${fr(e.km, 1)} km\n${card(a.x, a.y)} = ${card(b.x, b.y)}\ntrains/min : ${fr(e.charge[0], 2)} dans un sens, ${fr(e.charge[1], 2)} dans l'autre${sat ? '\nau-dela de la capacite (' + fr(RV.cap || 2.5, 1) + ' trains/min par sens)' : ''}`;
  const x1 = f1(px(a.x)), y1 = f1(py(a.y)), x2 = f1(px(b.x)), y2 = f1(py(b.y)); etend(x1, y1); etend(x2, y2);
  g.voie.push(`<line class="vf${sat ? ' sat' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${f1(2.5 + 3 * Math.min(1, ch / (RV.cap || 2.5)))}" data-t="${esc(t)}"/>`);
}
if (RV) for (const h of new Set(RV.aretes.flatMap((e) => [e.a, e.b]))) { const p = RV.hubs[h]; g.voie.push(`<circle class="vfp" cx="${f1(px(p.x))}" cy="${f1(py(p.y))}" r="3.2" data-t="${esc('Pole de gare ' + card(p.x, p.y))}"/>`); }
// gisements
for (const n of C.gisements) {
  const x = f1(px(n.x)), y = f1(py(n.y)); etend(x, y);
  const r = f1(1.4 + 1.3 * Math.sqrt(Math.max(0, n.q) / 1200));
  g.gis.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${COL[n.res] || '#ffffff'}" data-t="${esc(`Gisement ${de(RES[n.res] || n.res)} : ${deb(n.res, n.q)}\n${card(n.x, n.y)}`)}"/>`);
}
// sites fixes
for (const f of C.fixes) {
  const x = f1(px(f.x)), y = f1(py(f.y)); etend(x, y, 12);
  const co = CONSO.get(cle(f.x, f.y, f.nom)) || {};
  g.fix.push(`<g data-t="${esc(`Site fixe : ${acc(f.nom)} (${card(f.x, f.y)})` + (somme(co) ? `\nconsomme : ${liste(co, 14)}` : ''))}"><circle cx="${x}" cy="${y}" r="9"/><text x="${x}" y="${f1(y - 13)}">${esc(acc(f.nom))}</text></g>`);
}
// modules
const nbFam = {};
let rfDebit = 0;
for (const m of C.modules) {
  const x = f1(px(m.x)), y = f1(py(m.y)); etend(x, y);
  const [col, lib] = fam(m.passe); nbFam[m.passe] = (nbFam[m.passe] || 0) + 1;
  const co = CONSO.get(cle(m.x, m.y, m.nom)) || {}, pr = { ...(PROD.get(cle(m.x, m.y, m.nom)) || {}) };
  delete pr[m.sortie];
  const t = `${acc(m.nom)} (${lib})\nproduit : ${nomObj(m.sortie)} ${deb(m.sortie, m.debit)}` + (somme(pr) ? `\ncoproduits : ${liste(pr, 6)}` : '') + (somme(co) ? `\nconsomme : ${liste(co, 8)}` : '') + (m.machines ? `\n${pl(m.machines, 'machine')}` : '') + `\n${card(m.x, m.y)}`;
  g.mod.push(`<circle cx="${x}" cy="${y}" r="2.6" fill="${col}" data-t="${esc(t)}"/>`);
  // modules de carburant pour fusees mis en evidence (utilisateur, 21/11/2026 : « tu peux mettre en evidence les modules
  // rocket fuel ») : un anneau autour de chaque module dont la sortie est le carburant pour fusees
  if (m.sortie === 'rf') { g.rf.push(`<circle cx="${x}" cy="${y}" r="7" data-t="${esc(t)}"/>`); rfDebit += m.debit * (m.charge == null ? 1 : m.charge); }
}
// liaisons de train : un trait par paire et par sorte (solides en blanc, fluides en bleu pointille), epaisseur = wagons
const LARG = (n) => f1(1.2 + 1.3 * Math.min(n, 8));
for (const p of P.values()) {
  const A = ZA.get(p.a), Bz = ZA.get(p.b);
  if (!A || !Bz) continue;
  const m = p.m != null ? p.m : Math.round(Math.hypot(A.x - Bz.x, A.y - Bz.y) / 100);
  const ns = (p.w.ab.s || 0) + (p.w.ba.s || 0), nf = somme(p.w.ab) + somme(p.w.ba) - ns;
  const sens = (s, za, zb) => `${nomZ(za)} → ${nomZ(zb)} : ${wTxt(p.w[s])}` + (somme(p.f[s]) ? `\n   ${liste(p.f[s], 12)}` : '');
  const t = `Liaison ${nomZ(p.a)} ↔ ${nomZ(p.b)}, ${lon(m)}\n` + [somme(p.w.ab) || somme(p.f.ab) ? sens('ab', p.a, p.b) : '', somme(p.w.ba) || somme(p.f.ba) ? sens('ba', p.b, p.a) : ''].filter(Boolean).join('\n');
  if (!ns && !nf) avert.push('liaison ' + p.a + '-' + p.b + ' : flux de train sans wagon');
  const x1 = px(A.x), y1 = py(A.y), x2 = px(Bz.x), y2 = py(Bz.y), L = Math.hypot(x2 - x1, y2 - y1) || 1;
  const dec = ns && nf ? 3 : 0, ox = (-(y2 - y1) / L) * dec, oy = ((x2 - x1) / L) * dec;
  const tr = (cls, n, k) => `<line class="zl ${cls}" data-z="${p.a} ${p.b}" data-n="${n}" x1="${f1(x1 + k * ox)}" y1="${f1(y1 + k * oy)}" x2="${f1(x2 + k * ox)}" y2="${f1(y2 + k * oy)}" stroke-width="${LARG(n)}" data-t="${esc(t)}"/>`;
  if (ns || !nf) g.trs.push(tr('ts', ns, -1));
  if (nf) g.trf.push(tr('tf', nf, 1));
}
// zones de gare : disque de portee, marqueur dont la taille suit le nombre de gares
const ZD = {};
for (const a of [...ZA.values()].sort((u, v) => u.gares - v.gares)) {
  const x = f1(px(a.x)), y = f1(py(a.y)); etend(x, y, RPX);
  const vide = !a.gares, r = f1(vide ? 5 : 5 + 2.6 * Math.sqrt(a.gares));
  const t = `Zone ${a.z} (${card(a.x, a.y)}) : ${garesTxt(a)}` + `\nquais : ${fr(a.wOut)} au chargement, ${fr(a.wIn)} au déchargement` + (a.gares ? ` (${fr(quaisPole(a))} sur ${fr(4 * a.gares)})` : '') + (somme(a.chq) ? `\nchargé : ${liste(a.chq, 8)}` : '') + (somme(a.deq) ? `\ndéchargé : ${liste(a.deq, 8)}` : '') + `\nconvoyeurs : ${fr(a.nCh)} vers la gare, ${fr(a.nDe)} depuis la gare` + `\nliaisons avec ${pl(a.part.size, 'zone')} · clic : mettre en avant`;
  g.portee.push(`<circle class="zl zp${vide ? ' vide' : ''}" data-z="${a.z}" cx="${x}" cy="${y}" r="${f1(RPX)}"/>`);
  g.zon.push(`<g class="zl zm${vide ? ' vide' : ''}" data-z="${a.z}" data-g="${a.gares}" data-t="${esc(t)}"><circle cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${y}" font-size="${f1(Math.max(7, r * 1.1))}">${a.gares}</text></g>`);
  // fiche de la zone (panneau du clic)
  const lig = PART[a.z].map((b) => {
    const p = P.get(Math.min(a.z, b) + '-' + Math.max(a.z, b)), dep = a.z === p.a ? 'ab' : 'ba', arr = dep === 'ab' ? 'ba' : 'ab', Z2 = ZA.get(b);
    const m = p.m != null ? p.m : Math.round(Math.hypot(a.x - Z2.x, a.y - Z2.y) / 100);
    const cel = (s) => (somme(p.w[s]) ? `<b>${esc(wTxt(p.w[s]))}</b>` + (somme(p.f[s]) ? `<br>${esc(liste(p.f[s], 20))}` : '') : '<span class="doux">—</span>');
    return `<tr><td><a href="#" data-zone="${b}">zone ${b}</a><br><span class="doux">${card(Z2.x, Z2.y)}, ${lon(m)}</span></td><td>${cel(dep)}</td><td>${cel(arr)}</td></tr>`;
  }).join('');
  ZD[a.z] = `<h2>Zone ${a.z} <span class="doux">${card(a.x, a.y)}</span></h2><p><b>${garesTxt(a)}</b> : ${fr(a.wOut)} quais au chargement, ${fr(a.wIn)} au déchargement${a.gares ? `, ${fr(quaisPole(a))} sur ${fr(4 * a.gares)}` : ''}.</p>` +
    `<p>Convoyeurs : ${fr(a.nCh)} vers la gare (${fq(a.qCh)} /min), ${fr(a.nDe)} depuis la gare (${fq(a.qDe)} /min).</p>` +
    (somme(a.chq) ? `<p><b>Chargé</b> : ${esc(liste(a.chq, 40))}</p>` : '') + (somme(a.deq) ? `<p><b>Déchargé</b> : ${esc(liste(a.deq, 40))}</p>` : '') +
    (lig ? `<table><thead><tr><th>Liaison</th><th>Départs</th><th>Arrivées</th></tr></thead><tbody>${lig}</tbody></table>` : '<p class="doux">Aucune liaison de train.</p>');
}
// manques
for (const q of C.manques) {
  const d = C.intrants[q.d];
  if (!d) { avert.push('manque sur un intrant inconnu : ' + JSON.stringify(q)); continue; }
  const x = f1(px(d.x)), y = f1(py(d.y)); etend(x, y, 10);
  g.mq.push(`<g data-t="${esc(`Manque : ${nomObj(d.i)} ${deb(d.i, Math.max(q.q, 1e-9))} non servis (demande ${deb(d.i, d.q)})\npour ${vers(d)}`)}"><circle cx="${x}" cy="${y}" r="8"/><circle class="pt" cx="${x}" cy="${y}" r="2.4"/></g>`);
}

// --- controles de coherence (affiches dans la console et, en cas d'ecart, en tete de page)
const totG = [...ZA.values()].reduce((s, z) => s + (z.gares || 0), 0), totW = C.wagons.reduce((s, w) => s + w.n, 0);
const garesRef = TD ? TD.gares : B0.gares;
if (garesRef != null && totG !== garesRef) avert.push(`total des gares de la carte (${totG}) différent ${TD ? 'des tournées' : 'du bilan'} (${garesRef})`);
if (B0.wagons != null && totW !== B0.wagons) avert.push(`total des wagons de la carte (${totW}) différent du bilan (${B0.wagons})`);
for (const a of ZA.values()) {
  if (!a.gares && a.zonePole == null && (a.nCh || a.nDe || a.wOut || a.wIn)) avert.push(`zone ${a.z} sans gare mais avec ${a.nCh + a.nDe} convoyeurs et ${a.wOut + a.wIn} wagons`);
  if (a.gares && quaisPole(a) > 4 * a.gares) avert.push(`zone ${a.z} : ${quaisPole(a)} quais pour ${a.gares} gares`);
}
const vb0 = [Math.floor(bornes.x0 - 20), Math.floor(bornes.y0 - 20), Math.ceil(bornes.x1 - bornes.x0 + 40), Math.ceil(bornes.y1 - bornes.y0 + 40)];

// --- page
const dateTxt = C.date ? new Date(C.date).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }) : '';
const dec = Array.isArray(C.decalage) && C.decalage.some((v) => v) ? ` · décalage des modules ${C.decalage.join(', ')} cases` : '';
const chip = (lib, val, sous) => `<span class="chip"><span class="lib">${lib}</span> <b>${val}</b>${sous ? ` <span class="doux">${sous}</span>` : ''}</span>`;
const bilan = [
  chip('Gares', fr(TD ? totG : B0.gares ?? totG), TD ? 'une par tournée' : B0.garesCout != null ? Mp(B0.garesCout) : ''),
  chip('Wagons', fr(B0.wagons ?? totW), B0.wagonsCout != null ? Mp(B0.wagonsCout) : ''),
  B0.convoyeursDirects != null ? chip('Convoyeurs directs', Mp(B0.convoyeursDirects)) : '',
  B0.convoyeursGares != null ? chip('Convoyeurs des gares', Mp(B0.convoyeursGares)) : '',
  B0.train != null ? chip('Train', Mp(B0.train)) : '',
  B0.manque != null ? chip('Manque', fq(B0.manque) + ' objets/min', 'compté à part') : '',
].join('');
const famLeg = Object.keys({ ...FAM, ...nbFam }).filter((k) => nbFam[k]).map((k) => `<span><i class="rond" style="background:${fam(k)[0]}"></i>${esc(fam(k)[1])} (${fr(nbFam[k])})</span>`).join('');
const resUtil = [...new Set(C.gisements.map((n) => n.res))];
const resLeg = resUtil.map((r) => `<span><i class="rond" style="background:${COL[r] || '#fff'}"></i>${esc(RES[r] || r)}</span>`).join('');
const trait = (cls) => `<svg width="26" height="10"><line class="${cls}" x1="1" y1="5" x2="25" y2="5"/></svg>`;
const CALQUES = [['c-fond', 'fond de carte'], ...(CO ? [['c-co', 'couloirs'], ['c-em', 'emprises']] : []), ...(RV ? [['c-voie', 'voies ferrées (double voie)']] : []), ...(PE ? [['c-tuy', 'tuyaux d\'eau'], ['c-seau', 'sources d\'eau']] : []), ['c-portee', `portée des zones (${fr(RAYON)} m)`], ['c-dir', 'convoyeurs directs'], ['c-rad', 'convoyeurs radioactifs'], ['c-cg', 'convoyeurs des gares'], ['c-gis', 'gisements'], ['c-fix', 'sites fixes'], ['c-mod', 'modules'], ...(g.rf.length ? [['c-rf', 'modules de carburant pour fusées']] : []), ['c-trs', 'trains (solides)'], ['c-trf', 'trains (fluides)'], ['c-zon', 'zones de gare'], ['c-mq', 'manques']];
const nbL = C.chargements.length + C.dechargements.length;
const optZ = [...ZA.values()].sort((u, v) => u.z - v.z).map((a) => `<option value="${a.z}">zone ${a.z} · ${a.zonePole != null ? 'pôle de la zone ' + a.zonePole : pl(a.gares, 'gare')} · ${card(a.x, a.y)}</option>`).join('');
const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Carte du juge : ${esc(C.plan || NOM)}</title>
<style>
:root{--fond:#12161c;--panneau:#1b2129;--trait:#2e3640;--texte:#e8eaed;--doux:#9aa4b1;--dir:#ffc93d;--cg:#ff4fd8;--ts:#ffffff;--tf:#45d4ff;--zone:#ffffff;--mq:#ff3b3b;--fix:#9dff00}
*{box-sizing:border-box}html,body{height:100%}
body{margin:0;background:var(--fond);color:var(--texte);font:14px/1.4 system-ui,sans-serif;display:flex;flex-direction:column}
header{padding:8px 16px 6px;border-bottom:1px solid var(--trait)}
h1{font-size:17px;margin:0 0 2px;font-weight:650}h1 .doux{font-size:13px;font-weight:400}
.doux{color:var(--doux)}
.bilan{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:baseline;margin:4px 0}
.total{font-size:15px;margin-right:6px}.total b{font-size:19px}
.chip{background:var(--panneau);border:1px solid var(--trait);border-radius:6px;padding:1px 7px;font-size:13px;white-space:nowrap}.chip .lib{color:var(--doux)}
.petit{font-size:12px}
.outils{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;font-size:12.5px;margin-top:4px}
.outils label{white-space:nowrap;cursor:pointer}
.outils select,.outils button{background:var(--panneau);color:var(--texte);border:1px solid var(--trait);border-radius:5px;font:inherit;padding:2px 6px;cursor:pointer}
.alerte{color:#ffb4a8;font-size:12.5px;margin:3px 0}
main{flex:1 0 auto;min-height:max(60vh,320px);position:relative;overflow:hidden}
#carte{width:100%;height:100%;display:block;background:#1b2633;cursor:grab;touch-action:none;user-select:none}
#carte.glisse{cursor:grabbing}
.cache{display:none}
#carte line,#carte circle{vector-effect:non-scaling-stroke}
.cr{stroke-width:2.6;stroke-opacity:.95;stroke-linecap:round}.ru{stroke:#7cff4f}.rb{stroke:#f5ff3d}.rd{stroke:#ff7a2f}
.tu{stroke-opacity:.85;stroke-linecap:round}.pu{fill:#2fe0c0;fill-opacity:.7;stroke:#eafffa;stroke-width:1.2}.pu.plein{fill:#0f9e84;fill-opacity:.9}.se{fill:#4fb3ff;fill-opacity:.55;stroke:#d8f0ff;stroke-width:1.2}.se.plein{fill:#1f6fd1;fill-opacity:.85}
#carte polyline,#carte rect.em{vector-effect:non-scaling-stroke}
.co{fill:none;stroke:#ff8a1f;stroke-opacity:.95;stroke-linecap:round;stroke-linejoin:round}.co.col{stroke:#ffd23f}.coc{fill:none;stroke:#000;stroke-opacity:.65;stroke-linecap:round;stroke-linejoin:round}
.em{fill:#ff8a1f;fill-opacity:.07;stroke:#ffb36b;stroke-width:1.6;stroke-dasharray:6 4}#c-em text{font-size:9px;font-weight:700;fill:#ffcf9e;text-anchor:middle;paint-order:stroke;stroke:#000;stroke-width:3px;pointer-events:none}
.vf{stroke:#f4f1e8;stroke-opacity:.95;stroke-linecap:round}.vf.sat{stroke:#ff5a3c}.vfp{fill:#f4f1e8;stroke:#000;stroke-width:1}
.cd{stroke:var(--dir);stroke-width:.7}.cg{stroke:var(--cg);stroke-width:.7}
.q0{stroke-opacity:.18}.q1{stroke-opacity:.38}.q2{stroke-opacity:.6;stroke-width:1.1}
#c-gis circle{stroke:#fff;stroke-opacity:.55;stroke-width:.6}
#c-mod circle{stroke:#000;stroke-opacity:.7;stroke-width:.6}
#c-rf circle,.rfl{fill:#ff3df0;fill-opacity:.16;stroke:#ff3df0;stroke-width:2.4}
#c-fix circle{fill:var(--fix);fill-opacity:.3;stroke:#eaff9e;stroke-width:2}
#c-fix text,.zm text{font-weight:700;font-family:system-ui,sans-serif;text-anchor:middle;paint-order:stroke;stroke:#000;stroke-width:3px;pointer-events:none}
#c-fix text{font-size:11px}
#c-fix text{fill:#eaff9e;dominant-baseline:auto}
.ts{stroke:var(--ts);stroke-opacity:.8;stroke-linecap:round}
.tf{stroke:var(--tf);stroke-opacity:.9;stroke-dasharray:7 4}
.zp{fill:#fff;fill-opacity:.035;stroke:#fff;stroke-opacity:.3;stroke-width:1;stroke-dasharray:4 4;pointer-events:none}
.zm{cursor:pointer}.zm circle{fill:#11161d;stroke:var(--zone);stroke-width:2}.zm text{fill:#fff;dominant-baseline:central}
.zm:hover circle{stroke:#ffd84d}
.vide{opacity:.4}.zm.vide circle{stroke-dasharray:3 2}
#c-mq circle{fill:none;stroke:var(--mq);stroke-width:2.6}#c-mq circle.pt{fill:var(--mq);stroke:#fff;stroke-width:1}
#carte.focus .zl{opacity:.06}
#carte.focus .zl.on,#carte.focus .zl.on2{opacity:1}
#carte.focus .zp.on2{opacity:.45}
#carte.focus .cg.on{stroke-opacity:.95;stroke-width:1.2}
#carte.focus .zm.on circle{stroke:#ffd84d;stroke-width:3}
#carte.focus #c-dir,#carte.focus #c-mod,#carte.focus #c-gis,#carte.focus #c-fix{opacity:.22}
#tip{position:fixed;z-index:10;max-width:min(460px,calc(100vw - 32px));background:rgba(14,18,24,.96);border:1px solid #3a4452;border-radius:6px;padding:6px 9px;font-size:12.5px;line-height:1.4;white-space:pre-wrap;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.5)}
#tip[hidden]{display:none}
.legende{position:absolute;left:10px;bottom:10px;max-width:min(560px,calc(100% - 20px));background:rgba(18,22,28,.9);border:1px solid var(--trait);border-radius:8px;padding:6px 10px;font-size:12px}
.legende summary{cursor:pointer;color:var(--doux)}
.legende .l{display:flex;flex-wrap:wrap;gap:3px 12px;margin-top:4px}
.legende .l span{white-space:nowrap;display:inline-flex;align-items:center;gap:4px}
.legende svg{vertical-align:middle}.legende line{stroke-width:3}
.rond{display:inline-block;width:10px;height:10px;border-radius:50%;border:1px solid rgba(0,0,0,.5)}
.legende h3{font-size:12px;margin:6px 0 0;color:var(--doux);font-weight:600}
#fiche{position:absolute;right:10px;top:10px;width:min(480px,calc(100% - 20px));max-height:calc(100% - 20px);overflow:auto;background:rgba(18,22,28,.96);border:1px solid var(--trait);border-radius:8px;padding:8px 12px 10px;font-size:12.5px}
#fiche[hidden]{display:none}
#fiche h2{font-size:15px;margin:0 0 4px}#fiche p{margin:3px 0}
#fiche table{border-collapse:collapse;width:100%;margin-top:6px}#fiche th,#fiche td{border-bottom:1px solid var(--trait);padding:3px 4px;text-align:left;vertical-align:top}
#fiche th{color:var(--doux);font-weight:600}#fiche a{color:#ffd84d}
#fiche .fermer{float:right;background:none;border:0;color:var(--doux);font-size:18px;cursor:pointer;line-height:1}
.zoom{position:absolute;right:10px;bottom:10px;display:flex;flex-direction:column;gap:4px}
.zoom button{width:30px;height:30px;background:rgba(18,22,28,.9);color:var(--texte);border:1px solid var(--trait);border-radius:6px;font:600 16px system-ui;cursor:pointer}
@media (max-width:700px){header{padding:6px 16px}.chip{font-size:12px}}
</style></head><body>
<header>
<h1>Carte du juge : plan ${esc(C.plan || NOM)} <span class="doux">${esc(dateTxt)} · ${esc(C.statut || '')} · portée des convoyeurs ${fr(RAYON)} m${esc(dec)}</span></h1>
<div class="bilan"><span class="total">Transport : <b>${B0.transport != null ? Mp(B0.transport) : '—'}</b> points</span>${bilan}
<span class="petit doux">borne ${B0.borne != null ? Mp(B0.borne) : '—'} · slope scaling ${B0.slopeScaling != null ? Mp(B0.slopeScaling) : '—'}</span></div>
${CO && coBilan.n ? `<div class="petit">Couloirs : ${fr(coBilan.n)} tronçons, ${fr(coBilan.m / 1000, 1)} km, ${fr(coBilan.conv)} convoyeurs Mk6 et ${fr(coBilan.tuy)} tuyaux Mk2 au total des tronçons (calques « couloirs » et « emprises »)</div>` : ''}${PE ? `<div class="petit">Eau (modules à leur place) : ${fr(PE.total)} m³/min, ${fr(PE.extracteurs)} extracteurs à 250 % sur ${fr(PE.sources.length)} sources, ${fr(PE.liens.reduce((a, l) => a + l.tuyaux, 0))} tuyaux Mk2 (${fr(PE.km, 1)} km), ${fr(PE.pompes)} pompes${PE.manque > 0.5 ? ', manque ' + fr(PE.manque) + ' m³/min' : ''}</div>` : ''}${RV ? `<div class="petit">Réseau rationalisé : ${TD ? fr(TD.lignes.reduce((a, l) => a + l.x, 0)) + ' tournées de 4 pôles au plus, ' + fr(TD.gares) + ' gares · ' : ''}${fr(RV.aretes.length)} tronçons, ${fr(RV.km, 1)} km de double voie${TJ ? ` · <a href="tournees-${esc(NOM)}.html">tournées et quais de chaque gare</a>` : ''}</div>` : ''}<div class="petit doux">${fr(C.modules.length)} modules · ${fr(C.zones.length)} zones de gare · ${fr(P.size)} liaisons de train · ${fr(C.directs.length)} convoyeurs directs${g.rad.length ? ' (dont ' + g.rad.length + ' radioactifs : ' + Object.entries(radBilan).map(([i, o]) => (RAD_NOM[i] || i) + ' ' + o.n + ', ' + fr(Math.round(o.qm / Math.max(1e-9, o.q))) + ' m en moyenne, ' + fr(o.max) + ' m au plus').join(' ; ') + ')' : ''} · ${fr(nbL)} convoyeurs des gares · ${fr(C.manques.length)} manques</div>
${avert.length ? `<div class="alerte">⚠ ${avert.slice(0, 6).map(esc).join(' ; ')}${avert.length > 6 ? ` … (${avert.length} avertissements)` : ''}</div>` : ''}
<div class="outils">${CALQUES.map(([id, lib]) => `<label><input type="checkbox"${RV && (id === 'c-trs' || id === 'c-trf') ? '' : ' checked'} data-c="${id}"> ${esc(lib)}</label>`).join('')}
<select id="zsel"><option value="">mettre en avant une zone…</option>${optZ}</select><button id="tout" type="button">tout afficher</button></div>
</header>
<main>
<svg id="carte" xmlns="http://www.w3.org/2000/svg" viewBox="${vb0.join(' ')}">
<rect x="${vb0[0]}" y="${vb0[1]}" width="${vb0[2]}" height="${vb0[3]}" fill="#1b2633"/>
<g id="c-fond"><image href="${FOND}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/></g>
<g id="c-portee">${g.portee.join('')}</g>
<g id="c-dir">${g.dir.join('')}</g>
<g id="c-cg">${g.cg.join('')}</g>
<g id="c-gis">${g.gis.join('')}</g>
<g id="c-fix">${g.fix.join('')}</g>
<g id="c-mod">${g.mod.join('')}</g>
<g id="c-rf">${g.rf.join('')}</g>
${RV ? `<g id="c-voie">${g.voie.join('')}</g>` : ''}
<g id="c-trs">${g.trs.join('')}</g>
<g id="c-trf">${g.trf.join('')}</g>
<g id="c-rad">${g.rad.join('')}</g>
${PE ? `<g id="c-tuy">${g.tuy.join('')}</g><g id="c-seau">${g.seau.join('')}</g>` : ''}
${CO ? `<g id="c-em">${g.em.join('')}</g><g id="c-co">${g.co.join('')}</g>` : ''}
<g id="c-zon">${g.zon.join('')}</g>
<g id="c-mq">${g.mq.join('')}</g>
</svg>
<details class="legende" open><summary>Légende</summary>
<h3>Modules (couleur = famille)</h3><div class="l">${famLeg}${g.rf.length ? `<span><svg width="22" height="22"><circle class="rfl" cx="11" cy="11" r="7"/><circle cx="11" cy="11" r="2.6" fill="#d0d0d0" stroke="#000" stroke-width=".6"/></svg>carburant pour fusées (${pl(g.rf.length, 'module')}, ${fr(rfDebit)} m³/min)</span>` : ''}</div>
<h3>Gisements (couleur = ressource)</h3><div class="l">${resLeg}</div>
<h3>Transport</h3><div class="l">
<span><svg width="22" height="22"><circle cx="11" cy="11" r="9" fill="#11161d" stroke="#fff" stroke-width="2"/><text x="11" y="15" fill="#fff" font-size="11" font-weight="700" text-anchor="middle">3</text></svg>zone de gare (nombre de gares de 4 quais)</span>
<span><svg width="22" height="22"><circle cx="11" cy="11" r="9" fill="#fff" fill-opacity=".05" stroke="#fff" stroke-opacity=".5" stroke-dasharray="3 3"/></svg>portée des convoyeurs (${fr(RAYON)} m)</span>
${CO ? `<span><svg width="26" height="10"><polyline class="coc" points="1,5 25,5" stroke-width="6"/><polyline class="co" points="1,5 25,5" stroke-width="4"/></svg>couloir (épaisseur = convoyeurs et tuyaux)</span><span><svg width="26" height="10"><polyline class="coc" points="1,5 25,5" stroke-width="6"/><polyline class="co col" points="1,5 25,5" stroke-width="4"/></svg>colonne d'intrants</span><span><svg width="22" height="16"><rect class="em" x="2" y="2" width="18" height="12"/></svg>emprise</span>` : ''}${RV ? `<span><svg width="26" height="10"><line class="vf" x1="1" y1="5" x2="25" y2="5" stroke-width="4"/></svg>double voie (épaisseur = trains/min)</span>` : ''}${PE ? `<span>tuyaux d'eau (épaisseur = tuyaux Mk2) : ${[[0, 'à plat'], [30, 'jusqu\'à 50 m'], [80, '50 à 100 m'], [150, 'plus de 100 m à remonter']].map(([u, t]) => `<svg width="22" height="10"><line x1="1" y1="5" x2="21" y2="5" stroke="${colMontee(u)}" stroke-width="3"/></svg>${t}`).join(' ')}</span><span><svg width="22" height="22"><circle class="se" cx="11" cy="11" r="7"/></svg>source d'eau (taille = extracteurs ; foncée : prise en entier)</span><span><svg width="22" height="22"><polygon class="pu" points="11,3 19,11 11,19 3,11"/></svg>puits d'eau (pressuriseur à 250 %)</span>` : ''}<span>${trait('ts')}train, solides (épaisseur = wagons)</span><span>${trait('tf')}train, fluides</span>
<span>${trait('cd q2')}convoyeur direct</span>${g.rad.length ? `<span>${trait('cr ru')}uranium</span><span>${trait('cr rb')}barres d'uranium</span><span>${trait('cr rd')}déchets nucléaires</span>` : ''}<span>${trait('cg q2')}convoyeur vers ou depuis une gare</span>
<span><svg width="22" height="22"><circle cx="11" cy="11" r="8" fill="none" stroke="#ff3b3b" stroke-width="2.6"/><circle cx="11" cy="11" r="2.4" fill="#ff3b3b" stroke="#fff"/></svg>manque</span>
<span><svg width="22" height="22"><circle cx="11" cy="11" r="8" fill="#9dff00" fill-opacity=".3" stroke="#eaff9e" stroke-width="2"/></svg>site fixe</span>
</div><p class="doux" style="margin:5px 0 0">Nord en haut. Survol : détail. Clic sur une zone : ses liaisons et ses convoyeurs. Molette : zoom ; glisser : déplacer ; Échap : tout afficher. Convoyeurs : plus pâles sous 10 /min, plus nets au-delà de 300 /min.</p>
</details>
<div id="fiche" hidden></div>
<div class="zoom"><button type="button" id="zp" title="zoomer">+</button><button type="button" id="zm" title="dézoomer">−</button><button type="button" id="z0" title="vue d'ensemble">⤢</button></div>
</main>
<div id="tip" hidden></div>
<script>
'use strict';
const ZD=${js(ZD)},PART=${js(PART)},BASE=${js(vb0)};
if(innerWidth<700){const l=document.querySelector('.legende');if(l)l.open=false}
const svg=document.getElementById('carte'),tip=document.getElementById('tip'),fiche=document.getElementById('fiche'),zsel=document.getElementById('zsel');
// calques (etat garde dans le navigateur si possible)
const CLE='juge-carte-calques';let etat={};try{etat=JSON.parse(localStorage.getItem(CLE)||'{}')||{}}catch(e){etat={}}
document.querySelectorAll('.outils input[data-c]').forEach(i=>{const g=document.getElementById(i.dataset.c);if(etat[i.dataset.c]===false||(etat[i.dataset.c]==null&&!i.checked)){i.checked=false;g.classList.add('cache')}else if(etat[i.dataset.c]===true){i.checked=true}
i.addEventListener('change',()=>{g.classList.toggle('cache',!i.checked);etat[i.dataset.c]=i.checked;try{localStorage.setItem(CLE,JSON.stringify(etat))}catch(e){}})});
// vue : viewBox au rapport de la fenetre, zoom autour du curseur
let vb=BASE.slice();const set=()=>svg.setAttribute('viewBox',vb.map(v=>v.toFixed(1)).join(' '));
const ar=()=>{const r=svg.getBoundingClientRect();return r.width&&r.height?r.height/r.width:1};
const maxW=()=>Math.max(BASE[2],BASE[3]/ar())*1.3;
function ensemble(){const a=ar();let w=BASE[2],h=w*a;if(h<BASE[3]){h=BASE[3];w=h/a}vb=[BASE[0]+(BASE[2]-w)/2,BASE[1]+(BASE[3]-h)/2,w,h];set()}
function zoom(k,fx,fy){const nw=Math.min(maxW(),Math.max(40,vb[2]*k)),nh=nw*ar();vb=[vb[0]+(vb[2]-nw)*fx,vb[1]+(vb[3]-nh)*fy,nw,nh];set()}
ensemble();
addEventListener('resize',()=>{const cy=vb[1]+vb[3]/2,h=vb[2]*ar();vb=[vb[0],cy-h/2,vb[2],h];set()});
svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect();zoom(e.deltaY>0?1.25:1/1.25,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)},{passive:false});
document.getElementById('zp').onclick=()=>zoom(1/1.5,.5,.5);document.getElementById('zm').onclick=()=>zoom(1.5,.5,.5);document.getElementById('z0').onclick=ensemble;
// infobulle
function montre(t,e){tip.textContent=t;tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;let x=e.clientX+14,y=e.clientY+14;if(x+w>innerWidth-8)x=Math.max(8,e.clientX-w-14);if(y+h>innerHeight-8)y=Math.max(8,e.clientY-h-14);tip.style.left=x+'px';tip.style.top=y+'px'}
// zone mise en avant
function focus(z){svg.querySelectorAll('.on,.on2').forEach(e=>e.classList.remove('on','on2'));
if(z==null||!(z in ZD)){svg.classList.remove('focus');fiche.hidden=true;zsel.value='';return}
svg.classList.add('focus');svg.querySelectorAll('[data-z~="'+z+'"]').forEach(e=>e.classList.add('on'));
(PART[z]||[]).forEach(p=>svg.querySelectorAll('.zm[data-z="'+p+'"],.zp[data-z="'+p+'"]').forEach(e=>e.classList.add('on2')));
fiche.innerHTML='<button class="fermer" type="button" title="fermer">×</button>'+ZD[z];fiche.hidden=false;zsel.value=String(z)}
fiche.addEventListener('click',e=>{if(e.target.closest('.fermer')){focus(null);return}const a=e.target.closest('a[data-zone]');if(a){e.preventDefault();focus(+a.dataset.zone)}});
zsel.addEventListener('change',()=>focus(zsel.value===''?null:+zsel.value));
document.getElementById('tout').onclick=()=>focus(null);
addEventListener('keydown',e=>{if(e.key==='Escape')focus(null)});
// glisser, clic, survol (un seul ecouteur pour tous les elements)
let dr=null;
svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;dr={x:e.clientX,y:e.clientY,v0:vb[0],v1:vb[1],m:false,t:e.target};svg.setPointerCapture(e.pointerId)});
svg.addEventListener('pointermove',e=>{if(dr){const dx=e.clientX-dr.x,dy=e.clientY-dr.y;if(!dr.m&&Math.hypot(dx,dy)>4){dr.m=true;svg.classList.add('glisse');tip.hidden=true}
if(dr.m){const k=vb[2]/svg.getBoundingClientRect().width;vb[0]=dr.v0-dx*k;vb[1]=dr.v1-dy*k;set()}return}
const t=e.target.closest&&e.target.closest('[data-t]');if(t)montre(t.getAttribute('data-t'),e);else tip.hidden=true});
svg.addEventListener('pointerup',e=>{if(!dr)return;const d=dr;dr=null;svg.classList.remove('glisse');if(d.m)return;
const t=d.t.closest&&d.t.closest('[data-t]'),m=d.t.closest&&d.t.closest('.zm');if(m)focus(+m.dataset.z);else if(!t)focus(null);if(t)montre(t.getAttribute('data-t'),e)});
svg.addEventListener('pointerleave',()=>{if(!dr)tip.hidden=true});
svg.addEventListener('pointercancel',()=>{dr=null;svg.classList.remove('glisse')});
</script></body></html>`;

const sortie = OUT + 'juge-carte-' + NOM + '.html';
fs.writeFileSync(sortie, html);
console.log('ecrit', sortie, '(' + Math.round(html.length / 1024) + ' ko)');
console.log('modules', C.modules.length, '| gisements', C.gisements.length, '| sites fixes', C.fixes.length, '| zones', C.zones.length, '| liaisons', P.size, '(solides', g.trs.length, ', fluides', g.trf.length + ')', '| convoyeurs directs', g.dir.length, '| convoyeurs des gares', g.cg.length, '| manques', g.mq.length);
console.log('gares', totG, TD ? '(tournees ' + TD.gares + ', juge ' + B0.gares + ')' : '(bilan ' + B0.gares + ')', '| wagons', totW, '(bilan', B0.wagons + ')');
for (const a of avert) console.log('attention :', a);
console.log('page : http://127.0.0.1:8770/juge-carte-' + NOM + '.html');
