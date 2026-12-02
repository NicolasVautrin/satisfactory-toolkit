// Ordre des wagons des tournees (utilisateur, 22/11/2026 : « est ce que tu vois des gares avec des trieurs sur 2 quais
// voisins », « plafonne a 4 wagons et cherche l'ordre des wagons »). Chaque wagon (troncon de flux, un par wagon) recoit un
// rang dans le train, donc le quai en face de lui a chaque gare de la tournee :
//   - deux wagons d'un meme rang n'ont aucun arret en commun (depart et arrivee compris : un quai ne peut pas decharger puis
//     recharger le meme wagon) ;
//   - un rang de fluide ne porte qu'un fluide, et jamais de solides ;
//   - 4 rangs par train (tournees.js le garantit ; sinon rangs en plus, signales) ;
//   - jamais deux trieurs sur des quais voisins d'une meme gare (utilisateur, meme jour : « je crois que 2 trieurs tiennent
//     pas sur 2 quais voisins » ; tournees.js en met 2 au plus par gare) ; recherche du minimum, une paire restante est une
//     erreur du plan (trieur = quai qui decharge un wagon partage,
//     2 objets ou plus ; un quai a un seul objet n'a qu'un tampon).
// Recherche exacte : partitions des wagons en rangs (peu de wagons par tournee), puis meilleure place des rangs dans le train.
// Module (rangs d'une tournee, utilise par juge-tournees-page.js) et bilan :
//   node ordre-wagons.js <R>      -> ordre-wagons-<R>.json, gares a trieurs voisins
'use strict';

// wagons d'une ligne dans l'ordre de la tournee : par arret de chargement, puis par distance (en arrets) au dechargement
const ordre = (l) => { const k = l.cyc.length, pos = (h) => l.cyc.indexOf(h); return l.w.slice().sort((a, b) => pos(a.o) - pos(b.o) || ((pos(a.d) - pos(a.o) + k) % k) - ((pos(b.d) - pos(b.o) + k) % k)); };

// un wagon par unite : arrets occupes (de l'origine a la destination, inclus), sorte, trieur a la destination
function unites(l, fluide) {
  const k = l.cyc.length, pos = (h) => l.cyc.indexOf(h);
  return ordre(l).flatMap((x) => Array.from({ length: x.w || 1 }, () => x)).map((x) => {
    const occ = []; for (let t = pos(x.o); ; t = (t + 1) % k) { occ.push(t); if (t === pos(x.d)) break; }
    const fl = fluide(x);
    return { x, occ, sorte: fl ? 'f' + x.item : 's', trieur: !fl && !!x.objets && x.objets.length >= 2 };
  });
}

// rangs(units, R) -> { rang (rang de chaque unite), nR (rangs utilises au plus haut), voisins (paires de trieurs voisins) }
// Rangs voisins : r et r + 1 dans le meme train (blocs de 4 quand la ligne a plusieurs trains).
function rangs(units, R) {
  const n = units.length;
  const tri = units.map((u, i) => i).sort((a, b) => units[b].occ.length - units[a].occ.length || a - b);
  const masque = (u) => u.occ.reduce((m, t) => m | (1 << t), 0);
  const M = units.map(masque), T = units.map((u) => (u.trieur ? 1 << u.occ[u.occ.length - 1] : 0));
  const voisinsDe = (TG, place) => { let v = 0; for (let r = 0; r + 1 < place.length; r++) if ((r + 1) % 4 !== 0 && place[r] != null && place[r + 1] != null) { let b = TG[place[r]] & TG[place[r + 1]]; while (b) { v += b & 1; b >>>= 1; } } return v; };
  const permutations = (g, slots) => { const out = []; const p = new Array(slots).fill(null), pris = new Array(g).fill(false); const rec = (s, mis) => { if (s === slots) { if (mis === g) out.push([...p]); return; } if (slots - s > g - mis) { p[s] = null; rec(s + 1, mis); } for (let x = 0; x < g; x++) if (!pris[x]) { pris[x] = true; p[s] = x; rec(s + 1, mis + 1); pris[x] = false; } p[s] = null; }; rec(0, 0); return out; };
  let best = null, essais = 0;
  const grp = [], gm = [], gs = [], gt = [];
  const evalue = () => {
    const g = grp.length;
    // places : toutes les dispositions des rangs dans le train (4 quais : 24 au plus), sinon dans l'ordre
    const places = R <= 4 ? permutations(g, R) : [Array.from({ length: R }, (_, r) => (r < g ? r : null))];
    for (const pl of places) {
      const v = voisinsDe(gt, pl);
      if (!best || v < best.v) { const rang = new Array(n); pl.forEach((x, r) => { if (x != null) for (const i of grp[x]) rang[i] = r; }); best = { v, rang }; if (v === 0) return; }
    }
  };
  const rec = (a) => {
    if (best && best.v === 0) return;
    if (++essais > 500000) return;
    if (a === n) { evalue(); return; }
    const i = tri[a];
    for (let x = 0; x < grp.length; x++) if (gs[x] === units[i].sorte && !(gm[x] & M[i])) {
      // retrait exact : les arrets d'un rang sont disjoints, le bit de trieur de i n'appartient qu'a lui
      grp[x].push(i); gm[x] |= M[i]; gt[x] |= T[i]; rec(a + 1); grp[x].pop(); gm[x] &= ~M[i]; gt[x] &= ~T[i];
    }
    if (grp.length < R) { grp.push([i]); gm.push(M[i]); gs.push(units[i].sorte); gt.push(T[i]); rec(a + 1); grp.pop(); gm.pop(); gs.pop(); gt.pop(); }
  };
  rec(0);
  if (best) return { rang: best.rang, nR: R, voisins: best.v };
  // plus de R rangs : glouton, rangs en plus a la suite (signales par l'appelant)
  const rang = new Array(n), pm = [], ps = [];
  for (const i of tri) { let r = 0; while (r < pm.length && (ps[r] !== units[i].sorte || pm[r] & M[i])) r++; if (r === pm.length) { pm.push(0); ps.push(units[i].sorte); } pm[r] |= M[i]; rang[i] = r; }
  const place = Array.from({ length: pm.length }, (_, r) => r);
  const tg = place.map((r) => rang.reduce((m, x, i) => (x === r ? m | T[i] : m), 0));
  return { rang, nR: Math.max(R, pm.length), voisins: voisinsDe(tg, place) };
}

module.exports = { ordre, unites, rangs };

if (require.main === module) {
  const fs = require('fs');
  const S = __dirname.replace(/\\/g, '/') + '/';
  const R = process.argv[2];
  if (!R) { console.error('usage : node ordre-wagons.js <R>'); process.exit(1); }
  const t = JSON.parse(fs.readFileSync(S + 'tournees-' + R + '.json', 'utf8'));
  const d = t.res.find((r) => r.nom.startsWith('(d)')) || t.res[0];
  const H = t.hubs;
  const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
  const nm = (h) => card(H[h].x, H[h].y);
  const sortie = [], gares = [], trop = [];
  d.lignes.forEach((l, n) => {
    const units = unites(l, (x) => !!x.fluide), Rg = 4 * (l.x || 1), A = rangs(units, Rg);
    if (A.nR > Rg) trop.push('tournee ' + n + ' : ' + A.nR + ' rangs');
    const role = (s, r) => { const i = units.findIndex((u, j) => A.rang[j] === r && u.occ.includes(s)); if (i < 0) return 'libre'; const u = units[i]; if (u.occ[0] === s) return (u.sorte !== 's' ? 'fluide charge ' : 'charge ') + u.x.item.slice(0, 40); if (u.occ[u.occ.length - 1] === s) return (u.trieur ? 'TRIEUR ' + u.x.objets.length : u.sorte !== 's' ? 'fluide' : 'tampon') + ' <- ' + nm(u.x.o); return 'quai vide'; };
    const gl = l.cyc.map((h, s) => ({ pole: nm(h), quais: Array.from({ length: A.nR }, (_, r) => role(s, r)) }));
    for (const g of gl) { let v = 0; for (let r = 0; r + 1 < g.quais.length; r++) if ((r + 1) % 4 && g.quais[r].startsWith('TRIEUR') && g.quais[r + 1].startsWith('TRIEUR')) v++; if (v) gares.push(g.pole + ' (tournee ' + n + ') : ' + g.quais.join(' | ')); }
    sortie.push({ tournee: n, cyc: l.cyc.map(nm), rangs: A.nR, voisins: A.voisins, wagons: units.map((u, j) => ({ rang: A.rang[j] + 1, objet: u.x.item, de: nm(u.x.o), vers: nm(u.x.d), trieur: u.trieur, fluide: u.sorte !== 's' })), gares: gl });
  });
  fs.writeFileSync(S + 'ordre-wagons-' + R + '.json', JSON.stringify({ plan: R, date: new Date().toISOString(), tournees: sortie }, null, 1) + '\n');
  console.log('plan ' + R + ' : ' + sortie.length + ' tournees | plus de 4 rangs : ' + (trop.length ? trop.join(', ') : 'aucune'));
  console.log('paires de trieurs sur des quais voisins (interdites) : ' + sortie.reduce((s, x) => s + x.voisins, 0) + ' (' + gares.length + ' gares)');
  for (const g of gares) console.log('   ' + g);
}
