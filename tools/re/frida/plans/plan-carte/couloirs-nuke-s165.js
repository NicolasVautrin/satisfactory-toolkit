// Couloirs des intrants du bloc nucleaire du site S165 O195 (plan de sites --plan, s-site1-cop-rf par defaut), definis et montres
// sur une carte AVANT de construire (regle du 22/11/2026, couloirs prolonges jusqu'aux amas voisins). Bloc = 2 modules
// de combustible + 2 de retraitement (fantome.js nuke), place par l'utilisateur le 27/11/2026 sur la mer en S201 O186 ;
// les 29 centrales seront placees en dernier.
// Repere local du bloc : x = u le long de l'axe long (vers le bout nord-nord-ouest, bande d'abord a u 120..135 m),
// y = v en travers (vers l'est-nord-est) ; rangee des combustibles a v -47,5..-17,5 m, couloir central -17,5..2,5 m,
// rangee des retraitements 2,5..47,5 m. Relief le long de chaque couloir par la base geographique (TRACER_AGENT=geo).
//   node couloirs-nuke-s165.js     ecrit couloirs-nuke-s165.json et la carte cache/carte/couloirs-nuke-s165.html
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const ROOT = 'C:/Users/nicolasv/satisfactory-toolkit/';
const OUT = ROOT + 'tools/re/frida/plans/cache/carte/';
const { repere } = require(ROOT + 'tools/re/frida/plans/repere.js');
// hologramme du bloc (fantome.js lire, 27/11/2026) : centre, axe (cap de u), base a 0 m
const R = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 248, origine: { x: 0, y: 0 } });
// plan de sites : --plan <nom> (plan retenu le 27/11/2026 : s-site1-cop-rf, coproduits comptes, carburant fixe aux tours)
const PLAN_NOM = (() => { const i = process.argv.indexOf('--plan'); return i < 0 ? 's-site1-cop-rf' : process.argv[i + 1]; })();
const PLAN = JSON.parse(fs.readFileSync(S + 'sites-' + PLAN_NOM + '.json', 'utf8'));
const card = (p) => (p.y < 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x < 0 ? 'O' : 'E') + Math.round(Math.abs(p.x) / 1000);
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
const SITE = 'S165 O195';
// --- besoins du bloc : une-passe-donnees.js (nucleaire separe), par module et par minute, x 2 modules de chaque
const COMB = { Uranium: 300, Sulfur: 300, Copper: 150, lca: 75, RawQuartz: 77.1, Stone: 128.6, em: 24, osc: 7.2, rot: 24 };
const RETR = { dn: 360, nit: 108, Sulfur: 108, RawQuartz: 77.1, Stone: 452.6, em: 10.8, ds: 18, pmo: 32.4 };
const BLOC = {};
for (const T of [COMB, RETR]) for (const [i, q] of Object.entries(T)) BLOC[i] = (BLOC[i] || 0) + 2 * q;
const NOM = { Uranium: 'uranium', Sulfur: 'soufre', Copper: 'minerai de cuivre', lca: 'lingots de caterium', RawQuartz: 'quartz', Stone: 'calcaire',
  em: 'barres de controle EM', osc: 'oscillateurs', rot: 'rotors', dn: 'dechets nucleaires', nit: 'acide nitrique', ds: 'dissipateurs', pmo: 'poutres moulees',
  Iron: 'minerai de fer', Gold: 'minerai de caterium', alc: 'toles alclad', cqz: 'cristaux de quartz', ptf: 'ptf (transit vers S222 O139)' };
// --- lignes du plan qui touchent le site : un saut (sites voisins), lignes a construire (titres de la carte du plan), troncs
const D = PLAN.detailLignes;
const unSaut = D.unSaut.filter((l) => card(l.b) === SITE).map((l) => ({ de: card(l.a), p: { x: l.a.x, y: l.a.y }, objets: l.objets, fluide: !!l.fluide }));
const titres = [...fs.readFileSync(OUT + 'sites-' + PLAN_NOM + '.html', 'utf8').matchAll(/<title>([\s\S]*?)<\/title>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
const aConstruire = titres.filter((t) => t.includes('ligne à construire') && t.endsWith('→ site ' + SITE)).map((t) => {
  const m = t.match(/^(.+?) : ([\d\s  ]+) \/min[\s\S]*gisement (\S+ \S+) →/);
  if (!m) throw new Error('titre de ligne illisible : ' + t);
  return { nom: m[1], q: Number(m[2].replace(/[\s  ]/g, '')), de: m[3] };
});
const troncs = D.troncs.filter((t) => card(t.a) === SITE || card(t.b) === SITE).map((t) => {
  const a = card(t.a) === SITE; const autre = a ? t.b : t.a;
  return { vers: card(autre), p: { x: autre.x, y: autre.y }, sortants: a ? t.solides.ab : t.solides.ba, entrants: a ? t.solides.ba : t.solides.ab, m: t.m };
});
// lignes d'un saut de fluide : absentes du fichier du plan avant le correctif de sites.js du 27/11/2026 (filtre !e.fluide),
// mais tracees sur sa carte : <line> d'un saut dont le titre ne nomme qu'un objet absent des lignes du fichier pour ce
// couple ; bouts repasses en coordonnees du monde (meme projection que la carte du plan)
{
  const meta = require(ROOT + 'data/viewer-assets/landscape/landscape_layout.json');
  const SC = 12700 / 32, X0 = Math.min(...meta.map((m) => m.worldMinX)) - 50800, Y0 = Math.min(...meta.map((m) => m.worldMinY)) - 50800;
  const html = fs.readFileSync(OUT + 'sites-' + PLAN_NOM + '.html', 'utf8');
  const noeud = D.unSaut.find((l) => card(l.b) === SITE).b, num = (s) => Number(s.replace(/[\s  ]/g, '').replace(',', '.'));
  for (const m of html.matchAll(/<line x1="([\d.-]+)" y1="([\d.-]+)" x2="([\d.-]+)" y2="([\d.-]+)"[^>]*><title>([\d\s  ,]+) \/min, ([\d\s  ]+) m, ([^<]+)<\/title><\/line>/g)) {
    const a = { x: X0 + Number(m[1]) * SC, y: Y0 + Number(m[2]) * SC }, b = { x: X0 + Number(m[3]) * SC, y: Y0 + Number(m[4]) * SC };
    const objets = m[7].split(', ');
    if (Math.hypot(b.x - noeud.x, b.y - noeud.y) > 200 || objets.length !== 1) continue;
    const deja = unSaut.find((l) => Math.hypot(l.p.x - a.x, l.p.y - a.y) < 200);
    if (deja && deja.objets[objets[0]] != null) continue;
    unSaut.push({ de: card(a), p: a, objets: { [objets[0]]: num(m[5]) }, fluide: true, carte: true });
  }
}
const pt = (c) => { const s = unSaut.find((l) => l.de === c) || troncs.find((t) => t.vers === c); if (!s) throw new Error('point du plan absent : ' + c); return s.p; };
// --- geometrie du bloc (fantome.js nuke) et des couloirs, en uu du repere local
const MOD = 12000, UA = 17500, VC = -750;                   // bout des rangees, axe du couloir est (u 175 m), axe du couloir central
const RANGEES = [
  { nom: 'combustible C1 / C2 (fluides 0-30 m, dont 10 raffineries de cuivre pur par module ; piles 32-97 m)', b: { x0: -MOD, x1: MOD, y0: -4750, y1: -1750 }, c: '#e8a33d' },
  { nom: 'couloir central des intrants (20 m)', b: { x0: -MOD, x1: MOD, y0: -1750, y1: 250 }, c: '#ffffff' },
  { nom: 'retraitement R1 / R2 (fluides 0-30 m, accelerateurs 32-64 m, piles 66-90 m)', b: { x0: -MOD, x1: MOD, y0: 250, y1: 4750 }, c: '#5cc08a' },
  { nom: 'bande d\'abord du bout nord (15 m)', b: { x0: MOD, x1: MOD + 1500, y0: -4750, y1: 4750 }, c: '#ffffff' },
];
const L = (p) => R.local(p);
const P = (x, y, z) => ({ x, y, z });
// --- arrivees du plan au site : lignes d'un saut (par leur source) et troncs (par leur dernier noeud avant le site) ; le
// couloir est les porte toutes jusqu'a l'entree du bloc, chacune depuis le piquage de son point d'arrivee
const ARR = [];
for (const l of unSaut) for (const [i, q] of Object.entries(l.objets)) ARR.push({ i, q, de: l.de, via: l.de, p: l.p, sens: 'entre' });
for (const ch of D.chemins) {
  const N = ch.noeuds.map((k) => D.noeuds[k]), c0 = card(N[0]), c1 = card(N[N.length - 1]);
  if (c1 === SITE) ARR.push({ i: ch.i, q: ch.q, de: c0, via: card(N[N.length - 2]), p: N[N.length - 2], sens: 'entre' });
  else if (c0 === SITE) ARR.push({ i: ch.i, q: ch.q, de: c1, via: card(N[1]), p: N[1], sens: 'sort' });
}
// lignes qui traversent le site (troncs dont S165 est un noeud intermediaire) : elles empruntent le couloir est entre leur
// piquage d'entree et celui de sortie, sans passer par le bloc
const TRANSIT = [];
for (const ch of D.chemins) {
  const N = ch.noeuds.map((k) => D.noeuds[k]), k = N.findIndex((n) => card(n) === SITE);
  if (k > 0 && k < N.length - 1) TRANSIT.push({ i: ch.i, q: ch.q, de: card(N[0]), vers: card(N[N.length - 1]), entre: card(N[k - 1]), sort: card(N[k + 1]), pe: N[k - 1], ps: N[k + 1] });
}
const NIT = ARR.find((a) => a.i === 'nit');
if (!NIT) throw new Error('acide nitrique : aucune ligne du plan vers ' + SITE);
// destination d'un objet qui entre : le bloc pour ses besoins, la plaine (16 autres modules du site) pour le reste
const dest = (a) => { if (a.sens === 'sort') return 'vers ' + a.de + ' (par ' + a.via + ')'; const b = BLOC[a.i] || 0; const vers = b >= a.q - 0.5 ? 'bloc' : b > 0.5 ? 'bloc ' + fr(b, 1) + ' + plaine ' + fr(a.q - b, 1) : 'modules de la plaine'; return vers + ', de ' + a.de + (a.via !== a.de ? ' par ' + a.via : ''); };
// points d'arrivee (piquages), en repere local
const VIAS = new Map(); for (const a of ARR) if (!VIAS.has(a.via)) VIAS.set(a.via, L(a.p));
for (const t of TRANSIT) for (const [c, p] of [[t.entre, t.pe], [t.sort, t.ps]]) if (!VIAS.has(c)) VIAS.set(c, L(p));
const VMAX = Math.max(...[...VIAS.values()].map((p) => p.y));
// Plaine relevee en repere local (nuke-so-plaine.js, pas de 10 m, 27/11/2026) : deux gros rochers (45-56 m) a u 90..160 m,
// v 180..240 m, sur l'axe de la bande d'abord ; a u 165..185 m, rien au-dessus de 25 m de la cote (v ~150) au pied du
// plateau (v ~445, 118 m). L'axe du couloir est passe donc a u 175 m, sur la mer jusqu'a 40 m du bout du bloc, et tout
// entre dans le couloir central par ce dernier troncon.
// Plaine libre pour les autres modules du site : au nord du couloir est, et au sud des rochers le long de la cote
const SATS = [{ x0: UA + 1000, x1: UA + 8000, y0: 16000, y1: 30000 }, { x0: -5000, x1: 8000, y0: 16000, y1: 25000 }];
// piquages : droit, a angle droit sur le couloir ; cuivre S186 O172 : les rochers barrent le piquage droit, en L par v 170 m
const branche = (c, s) => (c === 'S186 O172' ? [P(s.x, s.y, null), P(s.x, 17000, null), P(UA, 17000, null)] : [P(s.x, s.y, null), P(UA, s.y, null)]);
const vEntree = (a) => (a.via === 'S186 O172' ? 17000 : VIAS.get(a.via).y);
// lignes internes au site : produits des modules de la plaine vers le bloc (entree dans le couloir au milieu de la plaine)
const V_PLAINE = 23000;
const INTERNES = [['em', BLOC.em], ['ds', BLOC.ds], ['lca', BLOC.lca]].map(([i, q]) => ({ i, q, de: 'plaine', via: 'plaine', sens: 'entre', interne: true }));
const ENTREE = Object.entries(BLOC).filter(([i]) => i !== 'dn').map(([i, q]) => [i, q, i === 'Uranium' ? 'combustibles, ligne seule au plus bas' : 'bloc']);
// couloir est : troncons coupes a la cote (v 130 m), au pied du plateau (v 435 m), et au bout ; nombre de lignes de chaque
// troncon = lignes qui entrent plus loin que son debut (l'uranium a part, dessous)
const COUPES = [VC, 13000, 43500, VMAX].filter((v, k, t) => k === 0 || v > t[k - 1]);
const LIGNES_EST = [...ARR, ...INTERNES];
const vDe = (a) => (a.interne ? V_PLAINE : vEntree(a));
const vVia = (c) => (c === 'S186 O172' ? 17000 : VIAS.get(c).y);
const surTroncon = (t, v0, v1) => Math.max(vVia(t.entre), vVia(t.sort)) > v0 + 1 && Math.min(vVia(t.entre), vVia(t.sort)) < v1 - 1;
const etages = COUPES.slice(0, -1).map((v0, k) => LIGNES_EST.filter((a) => a.i !== 'Uranium' && vDe(a) > v0 + 1).length + TRANSIT.filter((t) => t.i !== 'Uranium' && surTroncon(t, v0, COUPES[k + 1])).length);
const uranium = COUPES.slice(0, -1).map((v0, k) => LIGNES_EST.some((a) => a.i === 'Uranium' && vDe(a) > v0 + 1) || TRANSIT.some((t) => t.i === 'Uranium' && surTroncon(t, v0, COUPES[k + 1])));
const COULOIRS = [
  { id: 'entree', nom: 'entree du bloc (couloir est -> couloir central)', c: '#ffffff',
    note: 'sur la mer, 55 m, du couloir est a la bande d\'abord, dans l\'axe du couloir central',
    pts: [P(UA, VC, null), P(MOD, VC, null)], lignes: ENTREE },
  { id: 'est', nom: 'couloir est (plaine cotiere)', c: '#e8d25c',
    note: 'mer jusqu\'a v ~130 m, cote, plaine a 13-21 m, pied du plateau a v ~445 m (montee par ascenseurs) ; piquages a angle droit',
    pts: COUPES.map((v) => P(UA, v, null)), etages, uranium,
    branches: [...VIAS.entries()].map(([c, s]) => branche(c, s)),
    lignes: [...LIGNES_EST.map((a) => [a.i, a.q, a.interne ? 'bloc, depuis les modules de la plaine' : dest(a)]),
      ...TRANSIT.map((t) => [t.i, t.q, 'transit de ' + t.de + ' vers ' + t.vers + ' (piquage ' + t.entre + ' -> piquage ' + t.sort + ', sans passer par le bloc)'])] },
];

// --- relief le long des couloirs (base geographique) : sol au plus haut par troncon, mer si sous -17 m
async function relief() {
  const geo = require(ROOT + 'tools/re/frida/plans/geo-agent.js');
  for (const C of COULOIRS) {
    C.relief = [];
    for (const pts of [C.pts, ...(C.branches || [])]) for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], Lm = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.ceil(Lm / 500));
      const ech = []; for (let k = 0; k <= n; k++) { const t = k / n; ech.push(R.monde({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })); }
      const z = (await geo.call('reliefPoints', ech, 90000, -60000)).z.filter((v) => v != null).map((v) => v / 100);
      const sol = Math.max(...z), mer = z.filter((v) => v < -17).length / z.length;
      // passage : au-dessus de l'eau, niveau des extracteurs libre (pied a -17 m, sommet ~ -1 m) ; sur terre, 5 m au-dessus du sol
      C.relief.push({ de: a, a: b, m: Lm / 100, sol, mer, passage: Math.ceil(Math.max(0, sol + 5)) });
    }
  }
}
// --- carte ----------------------------------------------------------------------------------------------------------
function carte() {
  const meta = require(ROOT + 'data/viewer-assets/landscape/landscape_layout.json');
  const TPX = 32, TILE = 12700, OFF = 50800;
  const minX = Math.min(...meta.map((m) => m.worldMinX)), minY = Math.min(...meta.map((m) => m.worldMinY)), maxX = Math.max(...meta.map((m) => m.worldMaxX)), maxY = Math.max(...meta.map((m) => m.worldMaxY));
  const W = Math.round((maxX - minX) / TILE) * TPX, H = Math.round((maxY - minY) / TILE) * TPX, SC = TILE / TPX, X0 = minX - OFF, Y0 = minY - OFF;
  const px = (x) => (x - X0) / SC, py = (y) => (y - Y0) / SC;
  const FOND = fs.existsSync(OUT + 'carte-fond-mixte.jpg') ? 'carte-fond-mixte.jpg' : 'carte-fond.jpg';
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const xy = (p) => px(p.x).toFixed(1) + ',' + py(p.y).toFixed(1);
  const poly = (b, attr, titre) => `<polygon points="${[[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => xy(R.monde({ x, y }))).join(' ')}" ${attr}><title>${esc(titre)}</title></polygon>`;
  const svg = [];
  // troncs du plan autour du site (contexte : liaisons entre amas voisins)
  for (const t of D.troncs) {
    const near = [t.a, t.b].some((p) => p.x > -215000 && p.x < -120000 && p.y > 100000 && p.y < 240000);
    if (!near) continue;
    const f = (o) => Object.entries(o).map(([i, q]) => (NOM[i] || i) + ' ' + fr(q)).join(', ');
    svg.push(`<line x1="${px(t.a.x).toFixed(1)}" y1="${py(t.a.y).toFixed(1)}" x2="${px(t.b.x).toFixed(1)}" y2="${py(t.b.y).toFixed(1)}" stroke="#ffffff" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.45"><title>${esc('tronc du plan ' + card(t.a) + ' <-> ' + card(t.b) + ', ' + t.m + ' m, ' + t.mk6 + ' convoyeurs, ' + t.mk2 + ' tuyaux\n' + card(t.a) + ' -> ' + card(t.b) + ' : ' + f(t.solides.ab) + '\n' + card(t.b) + ' -> ' + card(t.a) + ' : ' + f(t.solides.ba))}</title></line>`);
  }
  for (const r of RANGEES) svg.push(poly(r.b, `fill="${r.c}33" stroke="${r.c}" stroke-width="1.5"`, r.nom));
  for (const Z of SATS) svg.push(poly(Z, 'fill="#8a5cf022" stroke="#8a5cf0" stroke-width="1.5" stroke-dasharray="6 4"', 'plaine libre (hors rochers) pour les 16 autres modules du site (stators x5, limiteurs IA x2, barres EM x3, lingots de caterium, oscillateurs x2, dissipateurs, petrochimie x2 ; 358 machines ; raffineries de lingots purs comprises : 7 de fer par module de stators, 16 de lingots de cuivre et 10 de toles par module de limiteurs IA ; eau par tuyau depuis la mer), sur la plaine cotiere des deux cotes du couloir est'));
  for (const C of COULOIRS) {
    const t = `${esc(C.nom)}\n${esc(C.note)}\n` + C.lignes.map(([i, q, v]) => `- ${esc(NOM[i] || i)} ${fr(q, 1)} /min -> ${esc(v)}`).join('\n') + '\n' + C.relief.map((r) => `troncon ${fr(r.m)} m : ${r.mer > 0.5 ? 'sur la mer' : 'sol au plus ' + fr(r.sol) + ' m'}, passage a ${r.passage} m au moins`).join('\n');
    const w = Math.max(2.5, C.lignes.length * 0.7);
    for (const pts of [C.pts, ...(C.branches || [])]) svg.push(`<polyline points="${pts.map((p) => xy(R.monde(p))).join(' ')}" fill="none" stroke="${C.c}" stroke-width="${pts === C.pts ? w : 2.5}" stroke-linejoin="round" opacity="0.95"><title>${t}</title></polyline>`);
  }
  // sources et noeuds du plan
  const src = [...unSaut.map((l) => ({ c: l.de, p: l.p, t: Object.entries(l.objets).map(([i, q]) => (NOM[i] || i) + ' ' + fr(q, 1)).join(', ') + ' (un saut)' })),
    ...troncs.map((t) => ({ c: t.vers, p: t.p, t: 'noeud du plan : entrants ' + Object.entries(t.entrants).map(([i, q]) => (NOM[i] || i) + ' ' + fr(q)).join(', ') + (Object.keys(t.sortants).length ? ' ; sortants ' + Object.entries(t.sortants).map(([i, q]) => (NOM[i] || i) + ' ' + fr(q)).join(', ') : '') }))];
  for (const a of aConstruire) { const s = src.find((x) => x.c === a.de); if (s) s.t += ' ; ligne a construire : ' + a.nom + ' ' + fr(a.q) + ' /min'; }
  for (const s of src) svg.push(`<rect x="${(px(s.p.x) - 4).toFixed(1)}" y="${(py(s.p.y) - 4).toFixed(1)}" width="8" height="8" fill="#ffcc55" stroke="#000"><title>${esc(s.c + ' : ' + s.t)}</title></rect>`);
  const S222 = PLAN.sites.find((s) => card(s) === 'S222 O139'), S165 = PLAN.sites.find((s) => card(s) === SITE);
  svg.push(`<circle cx="${px(S222.x).toFixed(1)}" cy="${py(S222.y).toFixed(1)}" r="6" fill="none" stroke="#ff7a3d" stroke-width="2"><title>site nucleaire S222 O139 (a faire ensuite)</title></circle>`);
  svg.push(`<circle cx="${px(S165.x).toFixed(1)}" cy="${py(S165.y).toFixed(1)}" r="4" fill="#fff"><title>point du site dans le plan (S165 O195) et observatoire</title></circle>`);
  const tous = [...COULOIRS.flatMap((C) => [C.pts, ...(C.branches || [])].flat()).map((p) => R.monde(p)), { x: S222.x, y: S222.y }];
  const bx = { x0: Math.min(...tous.map((p) => px(p.x))) - 30, x1: Math.max(...tous.map((p) => px(p.x))) + 30, y0: Math.min(...tous.map((p) => py(p.y))) - 30, y1: Math.max(...tous.map((p) => py(p.y))) + 30 };
  const leg = COULOIRS.map((C) => `<span class="r"><span class="t" style="border-top-color:${C.c}"></span>${esc(C.nom)} : ${C.lignes.length} lignes — ${fr(C.relief.reduce((a, r) => a + r.m, 0))} m</span>`).join('<br>');
  const besoin = Object.entries(BLOC).map(([i, q]) => esc(NOM[i] || i) + ' ' + fr(q, 1)).join(', ');
  fs.writeFileSync(OUT + 'couloirs-nuke-s165.html', `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Couloirs nucleaire S165</title><style>
html,body{margin:0;height:100%;background:#14161a;color:#e6e6e6;font-family:system-ui,Segoe UI,sans-serif}#carte{width:100%;height:100%;display:block;cursor:grab}
#leg{position:fixed;top:10px;left:10px;background:#14161ae6;padding:10px 14px;border-radius:8px;font-size:13px;max-width:660px;line-height:1.5}#leg summary{cursor:pointer}
#leg span.t{display:inline-block;width:26px;height:0;border-top:4px solid #ccc;vertical-align:middle;margin-right:6px}#leg span.r{white-space:nowrap}
#coord{position:fixed;bottom:10px;left:10px;background:#14161ae6;padding:6px 10px;border-radius:6px;font:13px ui-monospace,Consolas,monospace;pointer-events:none}
</style></head><body><div id="leg"><details open><summary><b>Couloirs des intrants du bloc nucleaire S165 O195</b></summary>
Orange : combustibles ; vert : retraitements ; blanc : couloir central et bande d'abord ; violet pointille : plaine libre (hors rochers) pour les 16 autres modules du site.<br>
Carres jaunes : sources et noeuds du plan (survol : contenu) ; pointilles blancs : troncs du plan entre amas voisins ; cercle orange : S222 O139.<br>${leg}<br>
<b>Besoins du bloc (/min) :</b> ${besoin}.<br>
<b>Acide nitrique</b> (${fr(BLOC.nit)} m³/min) : ${fr(NIT.q)} m³/min de ${NIT.de} (1 tuyau, ligne d'un saut du plan) ; dechets nucleaires : des centrales, posees en dernier.<br>
<b>Hauteurs :</b> une seule hauteur de pile, 30 m au moins, de la bande d'abord jusqu'au pied du plateau (haut de la cote 25 m, plaine 23 m au plus ; sur la mer, niveau des extracteurs libre) ; l'uranium seul en dessous ; lignes du plateau (soufre, et par S113 O160 : uranium, quartz, toles alclad, oscillateurs) descendues par ascenseurs au pied du plateau.<br>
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
}
(async () => {
  console.log('un saut :', unSaut.map((l) => l.de + ' ' + JSON.stringify(l.objets)).join(' | '));
  console.log('a construire :', aConstruire.map((a) => a.nom + ' ' + a.q + ' ' + a.de).join(' | '));
  console.log('troncs :', troncs.map((t) => t.vers + ' in ' + JSON.stringify(t.entrants) + ' out ' + JSON.stringify(t.sortants)).join(' | '));
  for (const [k, p] of VIAS) console.log('  piquage ' + k.padEnd(10), 'u', fr(p.x / 100).padStart(5), 'm  v', fr(p.y / 100).padStart(5), 'm');
  await relief();
  carte();
  fs.writeFileSync(S + 'couloirs-nuke-s165.json', JSON.stringify({ date: new Date().toISOString(), repere: { centre: R.centre, axe: 248 }, besoins: BLOC, arrivees: ARR, zoneModules: SATS, couloirs: COULOIRS }, null, 1));
  for (const C of COULOIRS) console.log(C.nom.padEnd(30), C.lignes.length, 'lignes |', C.relief.map((r) => fr(r.m) + ' m ' + (r.mer > 0.5 ? 'mer' : 'sol ' + fr(r.sol)) + ' -> ' + r.passage + ' m').join(' ; '));
  console.log('carte : http://127.0.0.1:8770/couloirs-nuke-s165.html');
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
