// Reseau de troncs : regroupe des echanges sur des lignes communes et compte les lignes troncon par troncon (utilisateur,
// 24/11/2026 : « on pourrait meme envisager de se passer de trains, si un convoyeur mk6 peut acheminer un mixte d'intrants au
// site central », « un belt mk6 qui transporte 12/min doit couter tres cher », « pour moi le cout d'un belt c'est (le gap a
// l'optimum) * distance », « quoi que ca rend gratuit le debit a 1200/min qui traverse la carte »).
// Cout d'une ligne = sa longueur, qu'elle soit pleine ou non = part utile (debit / capacite x longueur) + part vide (le gap
// a l'optimum x longueur). Convoyeur Mk6 : 1 200 /min, solides melanges (tries a l'arrivee) ; tuyau Mk2 : 600 m3/min, un
// fluide par tuyau. Une ligne va dans un sens.
// Module utilise par proche.js. troncs(echanges, options) :
//   echanges : [{ a: { id, x, y }, b: { id, x, y }, i, q, fluide }] (a -> b, objet i, debit q)
//   - noeuds = les sites des echanges ; troncons candidats = chaque noeud relie a ses --voisins plus proches, plus un arbre
//     couvrant (le reseau est connexe) ;
//   - depart : chaque echange par le plus court chemin ; puis --passes passes ou chaque echange, du plus gros au plus petit,
//     est retire et retrace au moindre cout marginal : un troncon ou il reste de la place ne coute presque rien, un troncon
//     ou il faut une ligne de plus coute sa longueur. Les petits flux se rabattent ainsi sur les lignes deja ouvertes.
// options.regle (25/11/2026) : comment les solides partagent un convoyeur. Les fluides ne changent jamais (un fluide par
// tuyau), ils gardent les trajets du calcul d'origine.
//   - 'libre' (defaut) : le calcul d'origine ci-dessus, les solides d'un meme sens se melangent sans condition (ce qui
//     suppose un tri a chaque bifurcation) ;
//   - 'prises' (utilisateur, 25/11/2026 : « on peut juste extraire les materiaux necessaires au site du belt et laisser les
//     autres continuer ») : un convoyeur ne se separe jamais vers deux directions. A un site, les objets du site sortent
//     (prise au passage), le reste continue ; des convoyeurs peuvent se rejoindre (fusionneurs). Les solides sont ranges
//     en « familles » : dans une famille, chaque noeud n'a qu'une direction de sortie, sans boucle (arbre convergent) ;
//     lignes d'une famille sur un troncon = ceil(debit / 1 200). Chaque flux est place dans la famille (ou une famille
//     neuve) et sur le trajet de moindre cout marginal, puis des passes retirent et replacent chaque flux, et reunissent
//     les familles compatibles quand cela supprime des lignes ;
//   - 'aucun' : aucun melange, une ligne par objet (comme les fluides).
'use strict';
const MK6 = 1200, MK2 = 600;
function troncs(echanges, opts = {}) {
  const K = opts.voisins || 6, PASSES = opts.passes || 6, EPS = opts.eps || 0.02;
  const REGLE = opts.regle || 'libre';
  if (!['libre', 'prises', 'aucun'].includes(REGLE)) throw new Error('troncs : regle inconnue « ' + REGLE + ' » (libre, prises, aucun)');
  // noeuds
  const ids = new Map(), N = [];
  const noeud = (p) => { let k = ids.get(p.id); if (k == null) { k = N.length; ids.set(p.id, k); N.push({ id: p.id, x: p.x, y: p.y, adj: [] }); } return k; };
  if (opts.noeuds) for (const p of opts.noeuds) noeud(p); // numerotation imposee : pour reprendre un resultat enregistre
  // echange.seul : objet qui ne partage jamais son convoyeur avec un autre objet, quelle que soit la regle (radioactif :
  // « ni stockage ni train », lignes a part) ; il est trace comme un fluide, sur ses propres lignes
  const E = echanges.map((e) => ({ a: noeud(e.a), b: noeud(e.b), i: e.i, q: e.q, solide: !e.fluide, seul: !e.fluide && !!e.seul, sorte: e.fluide ? 'f' + e.i : REGLE === 'aucun' || e.seul ? 'o' + e.i : 's', cap: e.fluide ? MK2 : MK6 })).filter((e) => e.a !== e.b);
  const dist = (a, b) => Math.hypot(N[a].x - N[b].x, N[a].y - N[b].y) / 100;
  // troncons candidats : K plus proches voisins + arbre couvrant
  const aretes = new Map(); // « a-b » (a < b) -> { a, b, len, charge: Map(sorte|sens -> debit) }
  const arete = (a, b) => { const k = a < b ? a + '-' + b : b + '-' + a; if (!aretes.has(k)) { const e = { a: Math.min(a, b), b: Math.max(a, b), len: dist(a, b), charge: new Map() }; aretes.set(k, e); N[a].adj.push([b, e]); N[b].adj.push([a, e]); } return aretes.get(k); };
  for (let a = 0; a < N.length; a++) { const v = N.map((_, b) => b).filter((b) => b !== a).sort((x, y) => dist(a, x) - dist(a, y)).slice(0, K); for (const b of v) arete(a, b); }
  { // arbre couvrant (Prim) pour relier les composantes isolees
    const dans = new Uint8Array(N.length), d = new Float64Array(N.length).fill(Infinity), de = new Int32Array(N.length).fill(-1); d[0] = 0;
    for (let t = 0; t < N.length; t++) { let u = -1; for (let k = 0; k < N.length; k++) if (!dans[k] && (u < 0 || d[k] < d[u])) u = k; dans[u] = 1; if (de[u] >= 0) arete(u, de[u]); for (let k = 0; k < N.length; k++) if (!dans[k]) { const x = dist(u, k); if (x < d[k]) { d[k] = x; de[k] = u; } } }
  }
  const cle = (e, de, vers, sorte) => sorte + (de < vers ? '>' : '<');
  const lignes = (q, cap) => Math.ceil(q / cap - 1e-9);
  // cout marginal d'ajouter q sur un troncon dans un sens : lignes de plus x longueur, + EPS x longueur (a cout egal, le plus court)
  const marginal = (ar, de, vers, x) => { const k = cle(ar, de, vers, x.sorte), f = ar.charge.get(k) || 0; return ar.len * (lignes(f + x.q, x.cap) - lignes(f, x.cap) + EPS * x.q / x.cap); };
  const poser = (x, signe) => { for (let j = 0; j + 1 < x.chemin.length; j++) { const de = x.chemin[j], vers = x.chemin[j + 1], ar = aretes.get(de < vers ? de + '-' + vers : vers + '-' + de), k = cle(ar, de, vers, x.sorte); ar.charge.set(k, (ar.charge.get(k) || 0) + signe * x.q); } };
  const dijkstra = (x, cout) => {
    const d = new Float64Array(N.length).fill(Infinity), prev = new Int32Array(N.length).fill(-1), vu = new Uint8Array(N.length); d[x.a] = 0;
    for (;;) { let u = -1; for (let k = 0; k < N.length; k++) if (!vu[k] && d[k] < Infinity && (u < 0 || d[k] < d[u])) u = k; if (u < 0 || u === x.b) break; vu[u] = 1; for (const [v, ar] of N[u].adj) { if (vu[v]) continue; const c = d[u] + cout(ar, u, v, x); if (c < d[v]) { d[v] = c; prev[v] = u; } } }
    const ch = []; for (let u = x.b; u >= 0; u = prev[u]) ch.push(u); return ch.reverse();
  };
  const total = () => { let km = 0, utile = 0, n = 0; for (const ar of aretes.values()) for (const [k, f] of ar.charge) { if (f <= 1e-9) continue; const cap = k[0] === 'f' ? MK2 : MK6, l = lignes(f, cap); km += l * ar.len; utile += f / cap * ar.len; n++; } return { km: km / 1000, utile: utile / 1000, troncons: n }; };
  // depart : plus court chemin
  E.sort((x, y) => y.q - x.q);
  for (const x of E) { x.chemin = dijkstra(x, (ar) => ar.len); poser(x, 1); }
  let depart = total(), suivi = [depart.km];
  for (let p = 0; p < PASSES; p++) { for (const x of E) { poser(x, -1); x.chemin = dijkstra(x, marginal); poser(x, 1); } const t = total(); suivi.push(t.km); if (suivi[suivi.length - 2] - t.km < 0.5) break; }
  let fams = null, origine = null;
  if (REGLE === 'prises') {
    // --- regle « prises » : les fluides et les objets « seuls » gardent les trajets ci-dessus, les autres solides sont
    // repris en familles
    origine = total();
    const ES = E.filter((x) => x.solide && !x.seul);
    for (const x of ES) poser(x, -1);
    fams = []; let nid = 0;
    // une famille : next (noeud -> noeud suivant, une seule direction de sortie par noeud), cnt (« u>v » -> nombre de flux)
    const lier = (T, x, s) => { for (let j = 0; j + 1 < x.chemin.length; j++) { const u = x.chemin[j], v = x.chemin[j + 1], k = u + '>' + v, n = (T.cnt.get(k) || 0) + s; if (n > 0) { T.cnt.set(k, n); T.next.set(u, v); } else { T.cnt.delete(k); T.next.delete(u); } } };
    // plus court chemin de x dans la famille T (null : famille neuve), au cout marginal ; null si la famille ne peut pas le
    // porter. Noeud qui a deja sa direction dans T : direction imposee ; noeuds en aval de l'arrivee b dans T : interdits
    // (y passer puis descendre en b fermerait une boucle).
    const chercher = (x, T) => {
      const interdit = new Uint8Array(N.length);
      if (T) { let v = T.next.get(x.b), g = 0; while (v != null && g++ <= N.length) { interdit[v] = 1; v = T.next.get(v); } if (interdit[x.a]) return null; }
      x.sorte = T ? 'p' + T.id : 'p';
      const d = new Float64Array(N.length).fill(Infinity), prev = new Int32Array(N.length).fill(-1), vu = new Uint8Array(N.length); d[x.a] = 0;
      for (;;) {
        let u = -1; for (let k = 0; k < N.length; k++) if (!vu[k] && d[k] < Infinity && (u < 0 || d[k] < d[u])) u = k;
        if (u < 0) return null; if (u === x.b) break; vu[u] = 1;
        const force = T ? T.next.get(u) : undefined;
        for (const [v, ar] of N[u].adj) { if (vu[v] || interdit[v] || (force != null && v !== force)) continue; const c = d[u] + marginal(ar, u, v, x); if (c < d[v]) { d[v] = c; prev[v] = u; } }
      }
      const ch = []; for (let u = x.b; u >= 0; u = prev[u]) ch.push(u); return { ch: ch.reverse(), c: d[x.b] };
    };
    const placer = (x) => {
      let best = { T: null, ...chercher(x, null) };
      for (const T of fams) { if (!T.cnt.size) continue; const r = chercher(x, T); if (r && r.c < best.c - 1e-9) best = { T, ...r }; }
      let T = best.T; if (!T) { T = { id: nid++, next: new Map(), cnt: new Map() }; fams.push(T); }
      x.fam = T; x.sorte = 'p' + T.id; x.chemin = best.ch; poser(x, 1); lier(T, x, 1);
    };
    const retirer = (x) => { poser(x, -1); lier(x.fam, x, -1); x.fam = null; };
    // reunion de deux familles : possible si aucun noeud n'y a deux directions et si l'ensemble reste sans boucle ; faite
    // si elle supprime des lignes (deux familles a moitie pleines sur les memes troncons)
    const sansBoucle = (a, b) => {
      const nx = (u) => { const v = a.next.get(u); return v != null ? v : b.next.get(u); }, etat = new Map();
      for (const u0 of [...a.next.keys(), ...b.next.keys()]) { if (etat.has(u0)) continue; const pile = []; let u = u0; while (u != null && !etat.has(u)) { etat.set(u, 1); pile.push(u); u = nx(u); } if (u != null && etat.get(u) === 1) return false; for (const w of pile) etat.set(w, 2); }
      return true;
    };
    const reunir = () => {
      let n = 0;
      for (;;) {
        const act = fams.filter((T) => T.cnt.size); let best = null;
        for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
          const a = act[i], b = act[j]; let ok = true, gain = 0;
          for (const [u, v] of b.next) { const w = a.next.get(u); if (w != null && w !== v) { ok = false; break; } }
          if (!ok) continue;
          for (const k of b.cnt.keys()) { if (!a.cnt.has(k)) continue; const [u, v] = k.split('>').map(Number), ar = aretes.get(u < v ? u + '-' + v : v + '-' + u), s = u < v ? '>' : '<', la = ar.charge.get('p' + a.id + s) || 0, lb = ar.charge.get('p' + b.id + s) || 0; gain += ar.len * (lignes(la, MK6) + lignes(lb, MK6) - lignes(la + lb, MK6)); }
          if (gain > 1e-6 && (!best || gain > best.gain) && sansBoucle(a, b)) best = { a, b, gain };
        }
        if (!best) return n;
        for (const x of ES) if (x.fam === best.b) { poser(x, -1); lier(best.b, x, -1); x.fam = best.a; x.sorte = 'p' + best.a.id; poser(x, 1); lier(best.a, x, 1); }
        n++;
      }
    };
    for (const x of ES) placer(x);
    reunir();
    depart = total(); suivi = [depart.km];
    const MAXP = Math.max(PASSES, opts.passesPrises || 20);
    for (let p = 0; p < MAXP; p++) { for (const x of ES) { retirer(x); placer(x); } reunir(); const t = total(); suivi.push(t.km); if (suivi[suivi.length - 2] - t.km < 0.05) break; }
    fams = fams.filter((T) => T.cnt.size);
  }
  const fin = total();
  // composition des solides de chaque troncon, par sens (utilisateur, 25/11/2026 : « tu comptes bcp de convoyeurs mixtes ? ») :
  // ab = de a vers b, ba = de b vers a ; objet -> debit. Mesure seulement, le calcul ci-dessus n'en depend pas.
  const comp = new Map();
  for (const x of E) if (x.solide) for (let j = 0; j + 1 < x.chemin.length; j++) {
    const de = x.chemin[j], vers = x.chemin[j + 1], k = (de < vers ? de + '-' + vers : vers + '-' + de) + (de < vers ? 'ab' : 'ba');
    if (!comp.has(k)) comp.set(k, {}); const o = comp.get(k); o[x.i] = (o[x.i] || 0) + x.q;
  }
  const segments = [];
  for (const [ka, ar] of aretes) { let mk6 = 0, mk2 = 0, q6 = 0, q2 = 0; for (const [k, f] of ar.charge) { if (f <= 1e-9) continue; if (k[0] === 'f') { mk2 += lignes(f, MK2); q2 += f; } else { mk6 += lignes(f, MK6); q6 += f; } } if (mk6 + mk2) segments.push({ a: { x: N[ar.a].x, y: N[ar.a].y }, b: { x: N[ar.b].x, y: N[ar.b].y }, len: ar.len, mk6, mk2, q6, q2, solides: { ab: comp.get(ka + 'ab') || {}, ba: comp.get(ka + 'ba') || {} } }); }
  const kmDe = (f) => segments.reduce((s, g) => s + f(g) * g.len, 0) / 1000;
  // arrivees : objets differents a trier a chaque site (ce qu'un convoyeur mixte y depose)
  const arr = new Map(); for (const x of E) if (x.solide) { if (!arr.has(x.b)) arr.set(x.b, new Set()); arr.get(x.b).add(x.i); }
  const direct = E.reduce((s, x) => s + dist(x.a, x.b) * x.q, 0), suivi2 = E.reduce((s, x) => { let l = 0; for (let j = 0; j + 1 < x.chemin.length; j++) l += dist(x.chemin[j], x.chemin[j + 1]); return s + l * x.q; }, 0);
  // regle « prises » : ce qu'il faut poser. Par famille et par troncon entrant d'un noeud : des objets descendent d'un
  // faisceau qui continue (prise au passage : un repartiteur par objet et par ligne du faisceau, au plus) ou tout le
  // faisceau s'arrete (bout de ligne : rangement a l'arrivee, broyeur au bout).
  let prises = null;
  if (fams) {
    const parNoeud = new Map(), note = (v) => { if (!parNoeud.has(v)) parNoeud.set(v, { id: N[v].id, x: N[v].x, y: N[v].y, prises: 0, repartiteurs: 0, bouts: 0, objetsBouts: 0 }); return parNoeud.get(v); };
    for (const T of fams) {
      const ent = new Map();
      for (const x of E) if (x.fam === T) for (let j = 1; j < x.chemin.length; j++) { const k = x.chemin[j - 1] + '>' + x.chemin[j]; if (!ent.has(k)) ent.set(k, { u: x.chemin[j - 1], v: x.chemin[j], desc: new Set(), cont: 0 }); const e = ent.get(k); if (j === x.chemin.length - 1) e.desc.add(x.i); else e.cont++; }
      for (const e of ent.values()) {
        if (!e.desc.size) continue;
        const ar = aretes.get(e.u < e.v ? e.u + '-' + e.v : e.v + '-' + e.u), L = lignes(ar.charge.get('p' + T.id + (e.u < e.v ? '>' : '<')) || 0, MK6), o = note(e.v);
        if (e.cont) { o.prises += e.desc.size; o.repartiteurs += e.desc.size * L; } else { o.bouts++; o.objetsBouts += e.desc.size; }
      }
    }
    const L = [...parNoeud.values()], som = (f) => L.reduce((s, o) => s + f(o), 0);
    prises = { familles: fams.length, origine, prises: som((o) => o.prises), repartiteurs: som((o) => o.repartiteurs), noeudsPrises: L.filter((o) => o.prises).length, bouts: som((o) => o.bouts), objetsBouts: som((o) => o.objetsBouts), noeudsBouts: L.filter((o) => o.bouts).length, parNoeud: L };
  }
  return {
    regle: REGLE, noeuds: N.length, echanges: E.length, debit: E.reduce((s, x) => s + x.q, 0), depart, km: fin.km, utile: fin.utile, vide: fin.km - fin.utile, suivi,
    mk6: kmDe((g) => g.mk6), mk2: kmDe((g) => g.mk2), troncons: segments.length, maxLignes: Math.max(0, ...segments.map((g) => g.mk6 + g.mk2)),
    detour: suivi2 / Math.max(1, direct), sitesTries: arr.size, objetsATrier: [...arr.values()].reduce((s, v) => s + v.size, 0), segments, prises,
    // trajets (utilisateur, 25/11/2026 : « essaye de voir ce qu'on va devoir mettre en place au niveau trieurs ») : chaque
    // echange, noeud par noeud (indices dans noeuds) ; mesure seulement. fam : famille de lignes (regle « prises »)
    noeudsListe: N.map((n) => ({ id: n.id, x: n.x, y: n.y })), chemins: E.map((x) => ({ i: x.i, q: x.q, fluide: !x.solide, noeuds: x.chemin, ...(x.fam ? { fam: x.fam.id } : {}) })),
  };
}
module.exports = { troncs, MK6, MK2 };
