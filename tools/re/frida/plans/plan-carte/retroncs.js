// Couloirs recalcules a plan fige (utilisateur, 01/12/2026 : « relancer le solveur avec cette position fixe du nuke nord-est
// pour qu'il refasse les couloirs », puis « go » pour le recalcul a plan fige : une relance complete de sites.js rebattait
// tout le plan). Tous les sites d'un plan de sites.js gardent leur contenu, leurs echanges et leurs gisements ; seuls les
// sites deplaces (--deplace) changent de place. On refait ce qui depend des positions :
//   - lignes d'un saut (moins de --saut m, celui du plan) ou passage par les troncs, echange par echange ;
//   - reseau des troncs (troncs.js, regle du plan ; numerotation des noeuds du plan de reference, pour que seules les
//     positions changent) ;
//   - eau (eau-sites.js, besoins du plan) ;
//   - carte (carte-sites.js, couleurs des sites et legende du plan de reference).
// Les echanges sont relus dans sites-<ref>.json : detailLignes.unSaut (liaisons courtes, debit par objet) et
// detailLignes.chemins (echanges longs, de bout en bout dans detailLignes.noeuds).
//   node retroncs.js --ref s-site1-cop-rf --nom s-site1-cop-rf-n192f --deplace "194991,-191723@134991,-254223"
//   --deplace "x0,y0@x1,y1;..." : le site le plus proche de (x0, y0), a moins de 200 m, est translate de (x1-x0, y1-y0)
// Ecrit sites-<nom>.json, une-passe-sol-<nom>.json (celui de la reference, modules du site deplace translates) et la carte
// cache/carte/sites-<nom>.html.
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const OUT = 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/carte/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const REF = arg('ref', 's-site1-cop-rf'), NOM = arg('nom', REF + '-rt');
if (NOM === REF) { console.error('refus : --nom doit differer de --ref'); process.exit(1); }
const FICHIER = S + 'une-passe-sol-' + NOM + '.json';
if (fs.existsSync(FICHIER) && JSON.parse(fs.readFileSync(FICHIER, 'utf8')).methode !== 'sites') { console.error('refus :', FICHIER, 'existe et ne vient pas de sites.js ; choisir un autre --nom'); process.exit(1); }
const DEPLACE = String(arg('deplace', '')).split(';').filter(Boolean).map((t) => {
  const m = t.match(/^(-?[\d.]+),(-?[\d.]+)@(-?[\d.]+),(-?[\d.]+)$/);
  if (!m) throw new Error('--deplace : « x0,y0@x1,y1 » attendu, pas « ' + t + ' »');
  return { x0: +m[1], y0: +m[2], x1: +m[3], y1: +m[4] };
});
const R = JSON.parse(fs.readFileSync(S + 'sites-' + REF + '.json', 'utf8')), P = R.parametres;
const D = JSON.parse(fs.readFileSync(S + arg('donnees', 'une-passe-ns-fer.json'), 'utf8'));
const BY = JSON.parse(fs.readFileSync(S + 'barycentres-' + P.BARY + '.json', 'utf8'));
const { troncs, MK6, MK2 } = require('./troncs');
const { eauSites, CENTRALES, EAU_CENTRALE } = require('./eau-sites');
const { ecrireCarte, projection } = require('./carte-sites');
const SAUT = P.SAUT, TRONCS = P.TRONCS;
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const dm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
const FLUIDES = new Set(D.fluides), capDe = (i) => (FLUIDES.has(i) ? MK2 : MK6), lignes = (q, i) => Math.ceil(q / capDe(i) - 1e-9);
const SEULS = new Set(TRONCS === 'libre' ? [] : D.sansTrain || []);
// memes tables que sites.js
const RES = { Iron: 'fer', Copper: 'cuivre', Stone: 'calcaire', Coal: 'charbon', Oil: 'pétrole', Gold: 'caterium', RawQuartz: 'quartz', Bauxite: 'bauxite', Sulfur: 'soufre', SAM: 'SAM', Uranium: 'uranium', Nitrogen: 'azote' };
const COUL = ['#ff6b6b', '#5aa9ff', '#f2c14e', '#c58bff', '#ff9f5a', '#58d6c9'];
const NUC = /nucleaire|plutonium/;

// --- sites du plan de reference ; identifiants des lignes (s<n>) rattaches par la position (arrondie dans les lignes)
const machinesDe = new Map(); for (const t of Object.values(D.types)) if (!machinesDe.has(t.nom)) machinesDe.set(t.nom, t.machines);
const sites = R.sites.map((s, j) => ({ id: null, j, x: s.x, y: s.y, x0: s.x, y0: s.y, modules: s.modules, machines: s.machines, eau: s.eau, centre: s.centre.map((nom) => ({ t: { nom } })), mods: s.types.map((t) => ({ n: t.modules, q: t.production, t: { nom: t.nom, machines: machinesDe.get(t.nom) } })) }));
const refs = new Map(); for (const e of R.detailLignes.unSaut) for (const p of [e.a, e.b]) refs.set(p.id, p); for (const p of R.detailLignes.noeuds) refs.set(p.id, p);
const parId = new Map();
for (const [id, p] of refs) {
  if (id.startsWith('g')) continue;
  const L = sites.filter((s) => Math.abs(Math.round(s.x) - p.x) <= 1 && Math.abs(Math.round(s.y) - p.y) <= 1);
  if (L.length !== 1 || L[0].id) throw new Error('site ' + id + ' (' + p.x + ', ' + p.y + ') : ' + L.length + ' sites a cette position' + (L[0] && L[0].id ? ', deja ' + L[0].id : ''));
  L[0].id = id; parId.set(id, L[0]);
}
for (const s of sites) if (!s.id) s.id = 'x' + s.j; // site sans aucune ligne
// eau des centrales (legende de la carte) : site nucleaire = centrales du site fixe le plus proche
for (const s of sites) {
  s.eauCentrales = 0;
  if (!s.centre.some((c) => NUC.test(c.t.nom))) continue;
  const f = D.fixes.map((x) => [x, dm(x, s)]).sort((a, b) => a[1] - b[1])[0];
  if (f[1] > 300) console.log('ALERTE site nucleaire', card(s), ': site fixe le plus proche a', fr(f[1]), 'm');
  s.eauCentrales = (f[0].modules || 1) * CENTRALES * EAU_CENTRALE;
}
// --- deplacements
for (const d of DEPLACE) {
  const s = sites.map((x) => [x, Math.hypot(x.x0 - d.x0, x.y0 - d.y0) / 100]).sort((a, b) => a[1] - b[1])[0];
  if (s[1] > 200) throw new Error('--deplace : aucun site a moins de 200 m de ' + d.x0 + ',' + d.y0 + ' (le plus proche a ' + fr(s[1]) + ' m)');
  if (s[0].deplace) throw new Error('--deplace : site ' + card(s[0]) + ' deplace deux fois');
  s[0].x = s[0].x0 + d.x1 - d.x0; s[0].y = s[0].y0 + d.y1 - d.y0; s[0].deplace = d;
  console.log('site', card({ x: s[0].x0, y: s[0].y0 }), '(' + s[0].modules + ' modules, ' + s[0].machines + ' machines) deplace de', fr(dm(s[0], { x: s[0].x0, y: s[0].y0 })), 'm ->', card(s[0]), '(' + Math.round(s[0].x) + ', ' + Math.round(s[0].y) + ')');
}

// --- gisements (meme numerotation que sites.js : gisements de debit > 0) et echanges du plan
const gis = D.gisements.filter((g) => g.q > 0).map((g, k) => ({ k, res: g.res, x: g.x, y: g.y, q: g.q, nom: 'gisement ' + (RES[g.res] || g.res) }));
const aGisement = new Set(gis.map((g) => g.res));
const ptG = new Map();
const pt = (p) => {
  if (!p.id.startsWith('g')) { const s = parId.get(p.id); if (!s) throw new Error('site inconnu ' + p.id); return s; }
  if (!ptG.has(p.id)) {
    const g = gis[+p.id.slice(1)];
    if (!g || Math.abs(Math.round(g.x) - p.x) > 1 || Math.abs(Math.round(g.y) - p.y) > 1) throw new Error('gisement ' + p.id + ' introuvable a (' + p.x + ', ' + p.y + ')');
    ptG.set(p.id, { id: p.id, x: g.x, y: g.y, g });
  }
  return ptG.get(p.id);
};
const tous = [];
for (const e of R.detailLignes.unSaut) for (const [i, q] of Object.entries(e.objets)) tous.push({ a: pt(e.a), b: pt(e.b), i, q, avant: 'saut' });
for (const c of R.detailLignes.chemins) tous.push({ a: pt(R.detailLignes.noeuds[c.noeuds[0]]), b: pt(R.detailLignes.noeuds[c.noeuds[c.noeuds.length - 1]]), i: c.i, q: c.q, avant: 'tronc' });
for (const l of tous) if (FLUIDES.has(l.i) !== (l.avant === 'saut' ? !!R.detailLignes.unSaut.find((e) => e.a.id === l.a.id && e.b.id === l.b.id && e.objets[l.i] != null).fluide : !!R.detailLignes.chemins.find((c) => c.i === l.i && c.q === l.q).fluide)) throw new Error('fluide incoherent : ' + l.i);
const qDe = new Map(); for (const l of tous) { const k = l.a.id + '>' + l.b.id + '>' + l.i; qDe.set(k, (qDe.get(k) || 0) + l.q); }

// --- lignes d'un saut ou troncs (meme regle que sites.js)
const G = new Map(); for (const l of tous) { const k = l.a.id + '>' + l.b.id + '|' + (FLUIDES.has(l.i) ? l.i : 's'); let e = G.get(k); if (!e) G.set(k, (e = { a: l.a, b: l.b, i: l.i, fluide: FLUIDES.has(l.i), q: 0, objets: new Set() })); e.q += l.q; e.objets.add(l.i); }
let kmLoc = 0, utLoc = 0; const longs = [];
for (const e of G.values()) { const d = dm(e.a, e.b), cap = e.fluide ? MK2 : MK6; if (d <= SAUT) { kmLoc += Math.ceil(e.q / cap - 1e-9) * d / 1000; utLoc += e.q / cap * d / 1000; } else for (const i of e.objets) longs.push({ a: e.a, b: e.b, i, q: qDe.get(e.a.id + '>' + e.b.id + '>' + i), fluide: e.fluide, seul: SEULS.has(i) }); }
// numerotation des noeuds du plan de reference (positions du jour), pour que le calcul ne differe que par les positions
const dansLongs = new Set(longs.flatMap((l) => [l.a.id, l.b.id]));
const noeuds = R.detailLignes.noeuds.filter((p) => dansLongs.has(p.id)).map((p) => { const q = pt(p); return { id: p.id, x: q.x, y: q.y }; });
const TR = troncs(longs, { voisins: arg('voisins', 6), passes: arg('passes', 6), regle: TRONCS, noeuds });
const nMod = sites.reduce((s, x) => s + x.modules, 0);
const km = { total: TR.km + kmLoc, utile: TR.utile + utLoc, unSaut: kmLoc, troncs: TR.km };
const ecart = (a, b) => (a - b >= 0 ? '+' : '') + fr(a - b, 1);
console.log('\nplan', NOM, '(plan fige de', REF + ') :', sites.length, 'sites,', nMod, 'modules');
console.log('LIGNES :', fr(km.total, 1), 'km (reference', fr(R.lignes.total, 1), ':', ecart(km.total, R.lignes.total) + ') | lignes d\'un saut', fr(km.unSaut, 1), '(' + ecart(km.unSaut, R.lignes.unSaut) + ') | troncs', fr(km.troncs, 1), '(' + ecart(km.troncs, R.lignes.troncs) + '), Mk6', fr(TR.mk6) + ', Mk2', fr(TR.mk2) + ',', TR.troncons, 'troncons, jusqu\'a', TR.maxLignes, 'lignes');
if (TR.prises) console.log('   troncs en prise au passage :', TR.prises.familles, 'familles |', TR.prises.prises, 'prises sur', TR.prises.noeudsPrises, 'sites |', TR.prises.bouts, 'bouts de ligne sur', TR.prises.noeudsBouts, 'sites');
// echanges des sites deplaces, avant -> apres
for (const s of sites.filter((x) => x.deplace)) {
  console.log('\nechanges du site', card(s), '(avant', card({ x: s.x0, y: s.y0 }) + ') :');
  const L = [...G.values()].filter((e) => e.a === s || e.b === s).sort((x, y) => y.q - x.q);
  for (const e of L) {
    const o = e.a === s ? e.b : e.a, sens = e.a === s ? '->' : '<-', av = dm(e.a === s ? { x: s.x0, y: s.y0 } : e.a, e.b === s ? { x: s.x0, y: s.y0 } : e.b), ap = dm(e.a, e.b);
    console.log('   ' + sens, (o.g ? o.g.nom + ' ' : 'site ') + card(o) + ' :', [...e.objets].map((i) => i + ' ' + fr(qDe.get(e.a.id + '>' + e.b.id + '>' + i))).join(', '), '|', fr(av), 'm', av <= SAUT ? '(un saut)' : '(troncs)', '->', fr(ap), 'm', ap <= SAUT ? '(un saut)' : '(troncs)');
  }
}

// --- eau : besoins du plan, sites a leur nouvelle place
const EAU = eauSites(sites.map((s) => ({ id: s.id, x: s.x, y: s.y, q: s.eau, site: s })), { nom: NOM, rmax: arg('rmax-eau', 3000) });
console.log('\nEAU :', fr(EAU.total), 'm3/min |', fr(EAU.extracteurs), 'extracteurs sur', EAU.sources.length, 'sources |', fr(EAU.tuyaux), 'tuyaux,', fr(EAU.km, 1), 'km (reference', fr(R.eau.km, 1), 'km)' + (EAU.manque > 0.5 ? ' | MANQUE ' + fr(EAU.manque) + ' m3/min' : ' | aucun manque'));
for (const s of sites.filter((x) => x.deplace && x.eau > 0.5)) {
  const ls = EAU.liens.filter((l) => l.vers.site === s).sort((a, b) => b.q - a.q);
  console.log('   ' + card(s), fr(s.eau), 'm3/min <-', ls.map((l) => l.de.sorte + ' ' + card(l.de) + ' ' + fr(l.q) + ' a ' + fr(l.m) + ' m (' + l.tuyaux + ' tuyaux)').join(' ; ') || 'rien', EAU.manqueDe.get(s.id) ? '| MANQUE ' + fr(EAU.manqueDe.get(s.id)) : '');
}

// --- fichiers : sites-<nom>.json (meme forme que sites.js) et une-passe-sol-<nom>.json (modules translates)
const sol = JSON.parse(fs.readFileSync(S + 'une-passe-sol-' + REF + '.json', 'utf8'));
for (const s of sites.filter((x) => x.deplace)) {
  const x0 = Math.round(s.x0), y0 = Math.round(s.y0), L = sol.partiels.filter((p) => p.x === x0 && p.y === y0);
  if (L.length !== s.modules) throw new Error('une-passe-sol-' + REF + ' : ' + L.length + ' modules a la place de ' + card(s) + ', ' + s.modules + ' attendus');
  for (const p of L) { p.x = Math.round(s.x); p.y = Math.round(s.y); }
}
sol.date = new Date().toISOString(); sol.retroncs = { ref: REF, deplace: DEPLACE };
fs.writeFileSync(FICHIER, JSON.stringify(sol));
const xy = (p) => ({ id: p.id, x: Math.round(p.x), y: Math.round(p.y) });
fs.writeFileSync(S + 'sites-' + NOM + '.json', JSON.stringify({ plan: NOM, date: new Date().toISOString(), parametres: { ...P, RETRONCS: { REF, DEPLACE } }, lignes: { total: km.total, utile: km.utile, vide: km.total - km.utile, unSaut: km.unSaut, troncs: km.troncs }, modules: nMod, detailLignes: { unSaut: [...G.values()].filter((e) => dm(e.a, e.b) <= SAUT).map((e) => ({ fluide: e.fluide || undefined, a: xy(e.a), b: xy(e.b), m: Math.round(dm(e.a, e.b)), objets: Object.fromEntries([...e.objets].map((i) => [i, qDe.get(e.a.id + '>' + e.b.id + '>' + i)])) })), troncs: TR.segments.map((g) => ({ a: { x: Math.round(g.a.x), y: Math.round(g.a.y) }, b: { x: Math.round(g.b.x), y: Math.round(g.b.y) }, m: Math.round(g.len), mk6: g.mk6, mk2: g.mk2, solides: g.solides })), noeuds: (TR.noeudsListe || []).map((n) => ({ id: n.id, x: Math.round(n.x), y: Math.round(n.y) })), chemins: TR.chemins || [], prises: TR.prises ? { ...TR.prises, parNoeud: TR.prises.parNoeud.map((o) => ({ ...o, x: Math.round(o.x), y: Math.round(o.y) })) } : null }, eau: { total: EAU.total, manque: EAU.manque, km: EAU.km, tuyaux: EAU.tuyaux, extracteurs: EAU.extracteurs, rmax: EAU.rmax, sources: EAU.sources, liens: EAU.liens.map((l) => ({ de: l.de, vers: { x: Math.round(l.vers.x), y: Math.round(l.vers.y) }, q: Math.round(l.q), m: Math.round(l.m), tuyaux: l.tuyaux })) }, sites: sites.map((s) => ({ x: s.x, y: s.y, modules: s.modules, machines: s.machines, eau: s.eau, centre: s.centre.map((c) => c.t.nom), types: s.mods.map((m) => ({ nom: m.t.nom, modules: m.n, production: m.q })) })) }));

// --- carte : couleurs des sites lues sur la carte de reference, legende des sites centraux du plan
const { px, py } = projection(), fill = new Map();
for (const m of fs.readFileSync(OUT + 'sites-' + REF + '.html', 'utf8').matchAll(/<circle cx="([-\d.]+)" cy="([-\d.]+)" r="[\d.]+" fill="(#[0-9a-fA-F]+)" stroke="#(?:fff|111)"/g)) fill.set(m[1] + '|' + m[2], m[3]);
const sansCouleur = sites.filter((s) => !fill.has(px(s.x0) + '|' + py(s.y0)));
if (sansCouleur.length) console.log('ALERTE', sansCouleur.length, 'sites sans couleur sur la carte de reference :', sansCouleur.map(card).join(', '));
const couleurSite = (s) => fill.get(px(s.x0) + '|' + py(s.y0)) || '#888888';
const legendeRacines = [];
for (const s of BY.sites.filter((x) => !x.fixe)) {
  const E = (P.EPINGLES || []).filter((e) => e.id === s.id);
  if (E.length) for (const e of E) legendeRacines.push({ nom: s.nom + ' (' + e.nom + ')', couleur: COUL[legendeRacines.length % COUL.length] });
  else legendeRacines.push({ nom: s.nom, couleur: COUL[legendeRacines.length % COUL.length] });
}
const BG = new Map(); for (const l of tous) { if (!l.a.g) continue; const k = l.a.g.k + '>' + l.b.id; let e = BG.get(k); if (!e) BG.set(k, (e = { g: l.a.g, s: l.b, q: 0 })); e.q += l.q; }
ecrireCarte({ NOM, sites, couleurSite, BG: [...BG.values()], G: [...G.values()], TR, EAU, gis, legendeRacines, ressources: Object.keys(RES).filter((r) => aGisement.has(r)), kmLoc, utLoc, nMod, TRONCS, SAUT, FLUIDES, RES, lignes });
console.log('\necrit une-passe-sol-' + NOM + '.json, sites-' + NOM + '.json | carte : http://127.0.0.1:8770/sites-' + NOM + '.html');
