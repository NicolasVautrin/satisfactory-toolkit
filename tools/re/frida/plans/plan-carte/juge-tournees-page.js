// Page des tournees d'un plan note par le juge (utilisateur, 21/11/2026 : « tu peux decrire les tournees ainsi que
// l'agencement des quais de chaque gare comme on avait fait ») : reprend la presentation de carte-plan.js (tournees du 20/11)
// pour les tournees calculees sur les flux du juge (juge-tournees.js -> tournees.js -> reseau-voie.js) :
//   - tournees : arrets, wagons dans l'ordre de la tournee (trajet, contenu, debit), gares, trains/min, km ; pour chaque
//     tournee, l'agencement des quais de ses gares (repliable) ;
//   - poles de gare : modules rattaches et leur production, entrees et sorties par voie ferree, echanges par convoyeur
//     entre modules du pole, et les gares du pole avec le role de chaque quai.
// Rangs des wagons : un wagon garde sa position dans le train (donc son quai a chaque gare) ; deux wagons d'un meme rang ne se
// touchent pas (aucun arret commun) ; un rang de fluide ne porte qu'un fluide sur toute la tournee, et jamais de solides
// (utilisateur, 21/11/2026 : « meme un wagon fluid ne peut transporter qu'un seul type de fluid sur une tournee »).
//   node juge-tournees-page.js <nom> [--R <nom>]      -> plans/cache/carte/tournees-<nom>.html
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const OUT = 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/carte/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const NOM = process.argv[2];
if (!NOM || NOM.startsWith('--')) { console.error('usage : node juge-tournees-page.js <nom> [--R <nom>]'); process.exit(1); }
const R = arg('R', NOM);
const lit = (f) => (fs.existsSync(S + f) ? JSON.parse(fs.readFileSync(S + f, 'utf8')) : null);
const TJ = lit('tournees-' + R + '.json'), RV = lit('reseau-voie-' + R + '.json'), C = lit('juge-' + NOM + '-carte.json'), REG = lit('gares-plan-' + R + '.json');
if (!TJ || !C) { console.error('il faut tournees-' + R + '.json et juge-' + NOM + '-carte.json'); process.exit(1); }
const TD = TJ.res.find((r) => r.nom.startsWith('(d)')) || TJ.res[0];
const H = TJ.hubs;
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const nm = (h) => card(H[h].x, H[h].y);
// fluides : marque de tournees.js, a defaut celle du registre
const FLN = new Set((REG ? REG.paires : []).flatMap((p) => p.items.filter((i) => i.fluide).map((i) => i.item)));
const fluide = (x) => !!x.fluide || FLN.has(x.item);
const objets = (x) => x.objets || [{ item: x.item, q: x.q || 0 }];
const COLS = ['#ff5c5c', '#ffb84d', '#e6cf2e', '#5fd14f', '#2fc7a6', '#3aa8ff', '#8f9bff', '#c77dff', '#ff6fd6', '#9aa4b1', '#9bd62e', '#ff9e7d', '#44c9d9', '#d9a066', '#b98cff', '#6fcf8f'];
const lignes = TD.lignes.slice().sort((a, b) => b.cyc.length - a.cyc.length || b.tpm - a.tpm);

// --- wagons d'une ligne dans l'ordre de la tournee : par arret de chargement, puis par distance (en arrets) au dechargement
const ordre = (l) => { const k = l.cyc.length, pos = (h) => l.cyc.indexOf(h); return l.w.slice().sort((a, b) => pos(a.o) - pos(b.o) || ((pos(a.d) - pos(a.o) + k) % k) - ((pos(b.d) - pos(b.o) + k) % k)); };
const contenu = (x) => {
  const qw = Math.round((x.q || 0) / (x.w || 1));
  if (x.objets) return 'partagé ' + fr(qw) + ' /min : ' + x.objets.map((o) => o.item + ' ' + fr(o.q)).join(', ');
  return x.item + ' ' + fr(qw) + (fluide(x) ? ' m³/min' : ' /min');
};
const wagon = (x) => '<span class="trajet">' + nm(x.o) + ' → ' + nm(x.d) + '</span> '
  + (x.objets ? '<b>wagon partagé</b> <span class="debit">' + fr(x.q) + ' /min</span> : ' + x.objets.map((o) => esc(o.item) + ' ' + fr(o.q)).join(', ') : (fluide(x) ? '<b>fluide</b> ' : '') + esc(x.item) + ' <span class="debit">' + fr(x.q) + (fluide(x) ? ' m³/min' : ' /min') + '</span>')
  + (x.w > 1 ? ' (' + x.w + ' wagons)' : '');

// --- rangs : recherche exhaustive (peu de wagons par ligne), rangs en plus signales si elle echoue
const calcRangs = (l) => {
  const k = l.cyc.length, pos = (h) => l.cyc.indexOf(h), Rg = 4 * (l.x || 1);
  const units = ordre(l).flatMap((x) => Array.from({ length: x.w || 1 }, () => x)).map((x) => { const occ = []; for (let t = pos(x.o); ; t = (t + 1) % k) { occ.push(t); if (t === pos(x.d)) break; } return { x, occ, sorte: fluide(x) ? 'f' + x.item : 's' }; });
  const tri = units.map((u, i) => i).sort((a, b) => units[b].occ.length - units[a].occ.length || a - b);
  const rang = new Array(units.length).fill(-1);
  const libre = (r, u, pris, srt) => !u.occ.some((t) => pris[r].has(t)) && (srt[r] == null || srt[r] === u.sorte);
  const place = (r, u, pris, srt, cnt) => { for (const t of u.occ) pris[r].add(t); srt[r] = u.sorte; cnt[r]++; };
  let nR = Rg; let pris = Array.from({ length: Rg }, () => new Set()), srt = new Array(Rg).fill(null), cnt = new Array(Rg).fill(0);
  let essais = 0;
  const essaie = (n) => {
    if (n === tri.length) return true;
    if (++essais > 200000) return false;
    const i = tri[n], u = units[i];
    for (let r = 0; r < Rg; r++) {
      if (!libre(r, u, pris, srt)) continue;
      place(r, u, pris, srt, cnt); rang[i] = r;
      if (essaie(n + 1)) return true;
      for (const t of u.occ) pris[r].delete(t); cnt[r]--; if (!cnt[r]) srt[r] = null; rang[i] = -1;
    }
    return false;
  };
  if (!essaie(0)) {
    pris = []; srt = []; cnt = [];
    for (const i of tri) { const u = units[i]; let r = 0; while (r < pris.length && !libre(r, u, pris, srt)) r++; if (r === pris.length) { pris.push(new Set()); srt.push(null); cnt.push(0); } place(r, u, pris, srt, cnt); rang[i] = r; }
    nR = Math.max(Rg, pris.length);
  }
  return { k, pos, R: Rg, nR, units, rang };
};
const roleQuai = (A, s, r) => {
  const i = A.units.findIndex((u, j) => A.rang[j] === r && u.occ.includes(s));
  if (i < 0) return { c: 'q-l', t: 'libre' };
  const u = A.units[i];
  if (A.pos(u.x.o) === s) return { c: 'q-c', t: 'charge ' + contenu(u.x) + ' → ' + nm(u.x.d) };
  if (A.pos(u.x.d) === s) return { c: 'q-d', t: 'décharge ' + contenu(u.x) + ' (de ' + nm(u.x.o) + ')' };
  return { c: 'q-p', t: 'quai vide (wagon en passage)' };
};
const lignesDuPole = new Map(); lignes.forEach((l, n) => l.cyc.forEach((h) => { if (!lignesDuPole.has(h)) lignesDuPole.set(h, []); lignesDuPole.get(h).push('L' + (n + 1)); }));
const RANGS = lignes.map(calcRangs);
const alertes = [];
const enteteQuais = (l, A) => '<tr><th>Gare</th>' + Array.from({ length: A.nR }, (_, r) => '<th>' + (r >= A.R ? '⚠ ' : '') + (l.x > 1 ? 'Ex. ' + (Math.floor(r / 4) + 1) + ' · quai ' + (r % 4 + 1) : 'Quai ' + (r + 1)) + (A.units.some((u, j) => A.rang[j] === r && u.sorte !== 's') ? ' <span class="fl">fluide</span>' : '') + '</th>').join('') + '</tr>';
const agencement = (l, n) => {
  const A = RANGS[n];
  if (A.nR > A.R) alertes.push('L' + (n + 1) + ' : ' + (A.nR - A.R) + ' quai(s) de plus que 4 par gare');
  const autres = (h) => (lignesDuPole.get(h) || []).filter((x) => x !== 'L' + (n + 1));
  const corps = l.cyc.map((h, s) => '<tr><td data-l="Gare" class="gare">' + nm(h) + ' · gare de L' + (n + 1) + (autres(h).length ? '<span class="autres">même pôle : ' + autres(h).map((x) => 'gare de ' + x).join(', ') + '</span>' : '') + '</td>'
    + Array.from({ length: A.nR }, (_, r) => { const q = roleQuai(A, s, r); return '<td data-l="Quai ' + (r + 1) + '" class="' + q.c + '">' + esc(q.t) + '</td>'; }).join('') + '</tr>').join('');
  return '<details><summary>Agencement des quais des ' + (l.x || 1) * A.k + ' gares de L' + (n + 1) + (A.nR > A.R ? ' — ⚠ ' + (A.nR - A.R) + ' quai(s) de plus que 4 par gare' : '') + '</summary><table class="quais"><thead>' + enteteQuais(l, A) + '</thead><tbody>' + corps + '</tbody></table></details>';
};
const rows = lignes.map((l, n) => '<tr><td class="ligne" style="color:' + COLS[n % COLS.length] + '">L' + (n + 1) + (l.x > 1 ? ' ×' + l.x : '') + '</td><td data-l="Arrêts">' + l.cyc.map(nm).join(' → ') + ' → retour</td><td data-l="Wagons">' + ordre(l).map(wagon).join('<br>') + '</td><td class="n" data-l="Gares">' + (l.x || 1) * l.cyc.length + '</td><td class="n" data-l="Trains/min">' + fr(l.tpm, 2) + '</td><td class="n" data-l="km">' + fr(l.km, 1) + '</td></tr><tr class="agencement"><td colspan="6">' + agencement(l, n) + '</td></tr>').join('');

// --- poles de gare : modules rattaches (zone ou ils chargent / dechargent le plus, sinon pole le plus proche)
const hubDeZone = new Map(C.zones.map((z) => [z.z, H.findIndex((h) => Math.hypot(h.x - z.x, h.y - z.y) < 50000)]));
const cle = (p) => Math.round(p.x) + ',' + Math.round(p.y);
const usage = new Map(); // module (position) -> { hub: debit }
const ajU = (p, z, q) => { const h = hubDeZone.get(z); if (h == null || h < 0) return; const k = cle(p); if (!usage.has(k)) usage.set(k, {}); usage.get(k)[h] = (usage.get(k)[h] || 0) + q; };
for (const l of C.chargements) ajU(C.sources[l.s], l.z, l.q);
for (const l of C.dechargements) ajU(C.intrants[l.d], l.z, l.q);
const hubDe = (p) => { const u = usage.get(cle(p)); if (u) return { h: +Object.entries(u).sort((a, b) => b[1] - a[1])[0][0], direct: true }; let b = -1, bd = Infinity; H.forEach((h, i) => { const d = Math.hypot(h.x - p.x, h.y - p.y); if (d < bd) { bd = d; b = i; } }); return { h: b, direct: false }; };
const modPole = new Map(), posMod = new Map();
for (const m of C.modules) { const a = hubDe(m); posMod.set(cle(m), a.h); if (!modPole.has(a.h)) modPole.set(a.h, []); modPole.get(a.h).push(m); }
const estModule = (p) => posMod.has(cle(p));
// echanges par convoyeur entre modules d'un meme pole, et apports directs des gisements
const internes = new Map(), brutLocal = new Map();
for (const l of C.directs) {
  const s = C.sources[l.s], d = C.intrants[l.d]; if (!s || !d || !estModule(d)) continue;
  const h = posMod.get(cle(d));
  if (s.quoi === 'gisement') { if (!brutLocal.has(h)) brutLocal.set(h, new Map()); const m = brutLocal.get(h); m.set(l.i, (m.get(l.i) || 0) + l.q); continue; }
  if (!estModule(s) || posMod.get(cle(s)) !== h) continue;
  if (!internes.has(h)) internes.set(h, new Map()); const m = internes.get(h); const e = m.get(l.i) || { q: 0, n: 0, qm: 0 }; e.q += l.q; e.n++; e.qm += l.q * l.m; m.set(l.i, e);
}
const nomObj = (i) => { const m = C.modules.find((x) => x.sortie === i); const RES = { Iron: 'minerai de fer', Copper: 'minerai de cuivre', Stone: 'calcaire', Coal: 'charbon', Oil: 'pétrole', Gold: 'minerai de caterium', RawQuartz: 'quartz brut', Bauxite: 'bauxite', Sulfur: 'soufre', SAM: 'SAM', Uranium: 'uranium', Nitrogen: 'azote', Water: 'eau', cao: 'caoutchouc', plas: 'plastique', coke: 'coke de pétrole', cc: 'charbon compacté', bu: 'barres d\'uranium', dn: 'déchets nucléaires' }; return RES[i] || (m ? m.nom : i); };
const ent = new Map(), sor = new Map(), garesDe = new Map();
const pousse = (M, h, v) => { if (!M.has(h)) M.set(h, []); M.get(h).push(v); };
lignes.forEach((l, n) => {
  for (const x of l.w) for (const o of objets(x)) { pousse(sor, x.o, { ...o, fl: fluide(x), autre: nm(x.d), L: 'L' + (n + 1) }); pousse(ent, x.d, { ...o, fl: fluide(x), autre: nm(x.o), L: 'L' + (n + 1) }); }
  l.cyc.forEach((h, s) => pousse(garesDe, h, { l, n, A: RANGS[n], s }));
});
const agrege = (L) => { const m = new Map(); for (const v of L) { const e = m.get(v.item) || { item: v.item, q: 0, fl: v.fl, d: [] }; e.q += v.q; e.d.push(v.L + ' ' + v.autre + (v.q ? ' ' + fr(v.q) : '')); m.set(v.item, e); } return [...m.values()].sort((a, b) => b.q - a.q); };
const tabFlux = (L, quoi) => (L.length ? '<table><thead><tr><th>Objet</th><th class="n">Débit</th><th>' + quoi + ' (tournée, pôle, débit)</th></tr></thead><tbody>' + agrege(L).map((e) => '<tr><td data-l="Objet">' + esc(e.item) + '</td><td class="n" data-l="Débit">' + fr(e.q) + (e.fl ? ' m³/min' : ' /min') + '</td><td data-l="' + quoi + '">' + e.d.map(esc).join(' · ') + '</td></tr>').join('') + '</tbody></table>' : '<p class="vide">Rien par voie ferrée.</p>');
const actifs = [...garesDe.keys()].sort((a, b) => [...(ent.get(b) || []), ...(sor.get(b) || [])].reduce((s, v) => s + v.q, 0) - [...(ent.get(a) || []), ...(sor.get(a) || [])].reduce((s, v) => s + v.q, 0));
const fiche = (h) => {
  const mods = modPole.get(h) || [];
  const parType = new Map(); for (const m of mods) { const e = parType.get(m.nom) || { n: 0, q: 0, ajout: 0, sortie: m.sortie }; e.n++; e.q += m.debit * (m.charge == null ? 1 : m.charge); if (m.supplementaire) e.ajout++; parType.set(m.nom, e); }
  const prod = mods.length ? '<p>' + [...parType.entries()].sort((a, b) => b[1].n - a[1].n).map(([nom, e]) => '<span class="mod">' + esc(nom) + ' : ' + e.n + ' module' + (e.n > 1 ? 's' : '') + ', ' + fr(e.q) + ' /min' + (e.ajout ? ' (dont ' + e.ajout + ' à charge partielle ajouté' + (e.ajout > 1 ? 's' : '') + ')' : '') + '</span>').join(' · ') + '</p>' : '<p class="vide">Aucun module : pôle de passage ou de collecte.</p>';
  const bl = brutLocal.get(h), it = internes.get(h);
  const brut = bl && bl.size ? '<p>Gisements à portée : ' + [...bl.entries()].sort((a, b) => b[1] - a[1]).map(([i, q]) => esc(nomObj(i)) + ' ' + fr(q) + ' /min').join(' · ') + '</p>' : '';
  const intT = it && it.size ? '<table><thead><tr><th>Objet</th><th class="n">Débit</th><th class="n">Convoyeurs</th><th class="n">Longueur moyenne</th></tr></thead><tbody>' + [...it.entries()].sort((a, b) => b[1].q - a[1].q).map(([i, e]) => '<tr><td data-l="Objet">' + esc(nomObj(i)) + '</td><td class="n" data-l="Débit">' + fr(e.q) + ' /min</td><td class="n" data-l="Convoyeurs">' + e.n + '</td><td class="n" data-l="Longueur">' + fr(e.qm / Math.max(1e-9, e.q)) + ' m</td></tr>').join('') + '</tbody></table>' : '<p class="vide">Aucun échange par convoyeur entre modules du pôle.</p>';
  const G = garesDe.get(h) || [], nG = G.reduce((s, g) => s + (g.l.x || 1), 0), nQ = Math.max(4, ...G.map((g) => g.A.nR));
  const garesT = '<table class="quais"><thead><tr><th>Gare</th>' + Array.from({ length: nQ }, (_, r) => '<th>Quai ' + (r + 1) + '</th>').join('') + '</tr></thead><tbody>'
    + G.map((g) => '<tr><td data-l="Gare" class="gare">gare de L' + (g.n + 1) + (g.l.x > 1 ? ' (×' + g.l.x + ')' : '') + '<span class="autres">arrêt ' + (g.s + 1) + ' sur ' + g.l.cyc.length + ' : ' + g.l.cyc.map(nm).join(' → ') + '</span></td>' + Array.from({ length: nQ }, (_, r) => { if (r >= g.A.nR) return '<td data-l="Quai ' + (r + 1) + '" class="q-l">—</td>'; const q = roleQuai(g.A, g.s, r); return '<td data-l="Quai ' + (r + 1) + '" class="' + q.c + '">' + esc(q.t) + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table>';
  const qE = (ent.get(h) || []).reduce((s, v) => s + v.q, 0), qS = (sor.get(h) || []).reduce((s, v) => s + v.q, 0);
  return '<details class="pg"><summary><b>' + nm(h) + '</b> · ' + mods.length + ' module' + (mods.length > 1 ? 's' : '') + ' · ' + nG + ' gare' + (nG > 1 ? 's' : '') + ' · entrées ' + fr(qE) + ' /min · sorties ' + fr(qS) + ' /min</summary>'
    + '<h4>Modules et production</h4>' + prod + brut + '<h4>Entrées par voie ferrée</h4>' + tabFlux(ent.get(h) || [], 'Provenance') + '<h4>Sorties par voie ferrée</h4>' + tabFlux(sor.get(h) || [], 'Destination')
    + '<h4>Échanges par convoyeur entre modules du pôle</h4>' + intT + '<h4>Gares et quais</h4>' + garesT + '</details>';
};

const nGares = lignes.reduce((s, l) => s + (l.x || 1) * l.cyc.length, 0), nLig = lignes.reduce((s, l) => s + (l.x || 1), 0), nWag = lignes.reduce((s, l) => s + l.w.reduce((t, x) => t + (x.w || 1), 0), 0);
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tournées du plan</title>
<style>
:root{--fond:#f6f5f1;--carte:#fff;--texte:#1d1f22;--doux:#666b73;--trait:#dcdad4;--c:#d9f2d4;--d:#ffe2cc;--p:#ececec;--fl:#1f7fbf}
@media (prefers-color-scheme:dark){:root{--fond:#15181d;--carte:#1d2229;--texte:#e6e8eb;--doux:#9aa4b1;--trait:#323943;--c:#1f3d22;--d:#4a2f1a;--p:#2a3038;--fl:#5fb8ff}}
body{margin:0;background:var(--fond);color:var(--texte);font:14px/1.45 system-ui,sans-serif}
main{max-width:1280px;margin:0 auto;padding:16px}
h1{font-size:20px;margin:0 0 4px}h2{font-size:17px;margin:22px 0 8px}h4{margin:12px 0 4px;font-size:14px}
.doux,.vide{color:var(--doux)}a{color:var(--fl)}
.kpi{display:flex;flex-wrap:wrap;gap:16px;margin:10px 0}.kpi div{background:var(--carte);border:1px solid var(--trait);border-radius:8px;padding:8px 12px;min-width:120px}.kpi b{display:block;font-size:20px}.kpi span{color:var(--doux);font-size:12px}
table{border-collapse:collapse;width:100%;background:var(--carte);margin:4px 0 8px}td,th{border:1px solid var(--trait);padding:4px 7px;vertical-align:top;text-align:left}th{font-weight:600}
td.n,th.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}td.ligne{font-weight:700;white-space:nowrap}
.trajet{font-weight:600;white-space:nowrap}.debit{color:var(--doux);white-space:nowrap}
tr.agencement>td{border-top:none;padding:2px 7px 8px}details summary{cursor:pointer;color:var(--fl);margin:4px 0}
table.quais td{font-size:12.5px}.q-c{background:var(--c)}.q-d{background:var(--d)}.q-p{background:var(--p);color:var(--doux)}.q-l{color:var(--doux)}
td.gare{font-weight:600;white-space:nowrap}.autres{display:block;font-weight:400;color:var(--doux);font-size:12px;white-space:normal}
.fl{color:var(--fl);font-weight:600;font-size:11px}
details.pg{background:var(--carte);border:1px solid var(--trait);border-radius:8px;padding:6px 10px;margin:6px 0}details.pg>summary{color:var(--texte)}
.mod{white-space:nowrap}.alerte{color:#c0392b;font-weight:600}
@media (max-width:760px){table.quais thead{display:none}table.quais td{display:block;border:none;border-bottom:1px solid var(--trait)}table.quais td::before{content:attr(data-l) " : ";font-weight:600}}
</style></head><body><main>
<h1>Tournées du plan — ${esc(C.plan || NOM)}</h1>
<div class="doux">Flux en train du juge (${esc(C.statut || '')}), tournées de 4 pôles au plus (tournees.js), réseau commun (reseau-voie.js) · <a href="juge-carte-${esc(NOM)}.html">carte du plan</a></div>
<div class="kpi"><div><b>${nLig}</b><span>tournées</span></div><div><b>${nGares}</b><span>gares (une par arrêt de tournée)</span></div><div><b>${nWag}</b><span>wagons</span></div><div><b>${fr(lignes.reduce((s, l) => s + (l.x || 1) * l.tpm, 0), 1)}</b><span>trains/min</span></div>${RV ? `<div><b>${fr(RV.km, 1)} km</b><span>de double voie (${RV.aretes.length} tronçons)</span></div>` : ''}<div><b>${actifs.length}</b><span>pôles de gare</span></div></div>
${alertes.length ? '<p class="alerte">⚠ ' + alertes.join(' ; ') + '</p>' : ''}
<h2>Tournées</h2>
<p>Une tournée = une boucle de 2 à 4 pôles de gare, une gare de 4 quais à chaque arrêt, des trains de 4 wagons. Chaque wagon garde sa position dans le train, donc son quai à chaque gare, et fait toujours le même trajet. Un wagon de solides porte un objet, ou plusieurs objets du même trajet (<b>wagon partagé</b>, 1 600 /min au plus) ; un wagon de <b>fluide</b> ne porte qu'un fluide, le même sur toute la tournée, et jamais de solides. Trains/min : fréquence demandée par le wagon le plus chargé ; km : tour complet à vol d'oiseau.${RV ? ' Les trains roulent sur la double voie commune : ' + fr(RV.km, 1) + ' km, tronçon le plus chargé ' + fr(Math.max(...RV.aretes.flatMap((e) => e.charge)), 2) + ' trains/min dans un sens (capacité estimée ' + fr(RV.cap, 1) + ').' : ''}</p>
<p class="doux">Agencement des quais : une colonne = une position de wagon dans le train, donc le quai en face de ce wagon à chaque gare. Charge / décharge : le quai traite ce wagon à cette gare. Quai vide : le wagon, chargé, ne fait que passer, rien n'y est branché. Libre : le wagon est vide à cette gare. Un pôle desservi par plusieurs tournées a une gare par tournée.</p>
<table><thead><tr><th>Tournée</th><th>Arrêts</th><th>Wagons (trajet, contenu)</th><th class="n">Gares</th><th class="n">Trains/min</th><th class="n">km</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Pôles de gare (${actifs.length})</h2>
<p>Pour chaque pôle : les modules qui y chargent ou y déchargent (à défaut, ceux dont c'est le pôle le plus proche) et leur production ; ce qui entre et sort par voie ferrée ; les échanges par convoyeur entre ses modules ; ses gares, une par tournée qui s'y arrête, avec le rôle de chaque quai. Du plus gros trafic au plus petit.</p>
${actifs.map(fiche).join('')}
</main></body></html>`;
fs.writeFileSync(OUT + 'tournees-' + NOM + '.html', html);
console.log('tournees', nLig, '| gares', nGares, '| wagons', nWag, '| poles', actifs.length, '| quais en plus de 4 :', alertes.length ? alertes.join(' ; ') : 'aucun');
console.log('page : http://127.0.0.1:8770/tournees-' + NOM + '.html');
