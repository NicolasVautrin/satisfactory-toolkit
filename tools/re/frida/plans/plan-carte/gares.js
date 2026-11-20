// Paires de gares du plan (utilisateur, 18/11/2026 : « est-ce qu'il y a moyen de rationaliser le reseau ferre », « go »).
// Regles de l'utilisateur : toute gare a 4 quais ; un train roule entre deux gares (une gare charge, l'autre decharge).
// Chaque passe paie donc la PAIRE DE GARES (z entier, cout GARE) entre deux sites, et plus seulement le quai : la somme
// des quais de tous les objets d'un couple de sites (sens compris) <= 4 z + quais laisses libres par les passes
// precedentes. Registre commun : gares-plan.json (sites a moins de 500 m confondus), remis a zero par la passe 1.
//   const G = require('./gares.js')({ S, nom: '2', GARE, liens: [{ a: {x,y}, b: {x,y}, y: 'variable quais', item }] });
//   L[1] += G.objectif ; contraintes / bornes / entiers a inserer ; apres resolution : G.enregistre(val)
'use strict';
const fs = require('fs');
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const proche = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 50000;
function registre(S) { const f = S + 'gares-plan.json'; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { paires: [] }; }
function ecrit(S, reg) { fs.writeFileSync(S + 'gares-plan.json', JSON.stringify(reg)); }
// ajout direct (liaison hors modele : charbon compacte de la passe 1, poutres livrees au nucleaire)
function ajoute(S, a, b, quais, item, q) {
  const reg = registre(S);
  let r = reg.paires.find((p) => proche(p.a, a) && proche(p.b, b));
  if (!r) { r = { a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, quais: 0, gares: 0, items: [] }; reg.paires.push(r); }
  r.quais += quais; r.items.push({ item, q: Math.round(q), quais });
  while (4 * r.gares < r.quais) r.gares++;
  ecrit(S, reg);
  return r;
}
// Poles de gare (poles-gare.js, utilisateur : « les gares ne sont pas forcement la ou on produit, les ressources peuvent
// y etre amenees en belt ») : chaque site rejoint son pole de gare par convoyeur ; deux sites du meme pole de gare
// echangent par convoyeur seulement, sans train.
let HUBS = null, RHUB = 0;
function hubs(S) { if (!HUBS) { const f = S + 'poles-gare.json'; const r = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { R: 0, hubs: [] }; HUBS = r.hubs; RHUB = r.R; } return HUBS; }
function hubDe(S, p) {
  const H = hubs(S);
  for (const h of H) if (h.membres.some((m) => proche(m, p))) return h;
  // site absent du calcul des poles de gare : pole de gare le plus proche a moins de R, sinon le site est le sien
  let best = null, bd = Infinity; for (const h of H) { const d = Math.hypot(h.x - p.x, h.y - p.y); if (d < bd) { bd = d; best = h; } }
  if (best && bd <= RHUB * 100) { best.membres.push({ x: p.x, y: p.y, ajoute: true }); return best; }
  const h = { x: p.x, y: p.y, membres: [{ x: p.x, y: p.y }], nouveau: true }; H.push(h); return h;
}
// trajet d'un site a un autre : meme pole de gare -> convoyeur direct (db) ; sinon convoyeurs jusqu'aux poles de gare (db)
// + train entre poles de gare (dt) ; distances en m
function trajet(S, a, b) {
  const ha = hubDe(S, a), hb = hubDe(S, b), d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) / 100;
  return ha === hb ? { meme: true, dt: 0, db: d(a, b), ha, hb } : { meme: false, dt: d(ha, hb), db: d(a, ha) + d(b, hb), ha, hb };
}
function gares({ S, nom, GARE, liens: tous }) {
  const reg = registre(S);
  const groupes = [];
  // les paires de gares relient des poles de gare ; un echange interne a un pole de gare ne prend pas de train
  const liens = tous.map((l) => { const t = trajet(S, l.a, l.b); return t.meme ? null : { ...l, a: t.ha, b: t.hb }; }).filter(Boolean);
  for (const l of liens) {
    let g = groupes.find((x) => proche(x.a, l.a) && proche(x.b, l.b));
    if (!g) {
      const r = reg.paires.find((p) => proche(p.a, l.a) && proche(p.b, l.b));
      g = { k: groupes.length, a: l.a, b: l.b, liens: [], reg: r || null, libre: r ? 4 * r.gares - r.quais : 0 };
      groupes.push(g);
    }
    g.liens.push(l);
  }
  const zv = (g) => 'z' + nom + '_' + g.k;
  return {
    groupes,
    objectif: groupes.map((g) => T(GARE, zv(g))).join(''),
    contraintes: [
      ...groupes.map((g) => ' gz' + nom + '_' + g.k + ':' + g.liens.map((l) => T(1, l.y)).join('') + T(-4, zv(g)) + ' <= ' + g.libre),
      // lien fort : g <= U z pour chaque flux du couple (U = min(offre, besoin)), quand aucun quai libre n'est herite
      ...groupes.filter((g) => g.libre === 0).flatMap((g) => g.liens.flatMap((l) => (l.gu || []).filter(([, u]) => u > 0 && isFinite(u)).map(([gv, u], n) => ' lf' + nom + '_' + g.k + '_' + l.y + '_' + n + ': 1 ' + gv + T(-u, zv(g)) + ' <= 0'))),
    ],
    bornes: groupes.map((g) => ' 0 <= ' + zv(g) + ' <= 20'),
    entiers: groupes.map((g) => ' ' + zv(g)),
    // apres resolution : quais et gares ajoutes au registre ; rend { nouvelles, reprises } (paires creees, paires completees)
    enregistre(val, debit) {
      const reg2 = registre(S); let nouvelles = 0, reprises = 0, gares = 0;
      for (const g of groupes) {
        const pris = g.liens.map((l) => ({ l, quais: Math.round(val(l.y)) })).filter((x) => x.quais > 0);
        if (!pris.length) continue;
        let r = reg2.paires.find((p) => proche(p.a, g.a) && proche(p.b, g.b));
        if (r) reprises++; else { r = { a: { x: g.a.x, y: g.a.y }, b: { x: g.b.x, y: g.b.y }, quais: 0, gares: 0, items: [] }; reg2.paires.push(r); nouvelles++; }
        const z = Math.round(val(zv(g))); r.gares += z; gares += z;
        for (const x of pris) { r.quais += x.quais; r.items.push({ item: typeof x.l.item === 'function' ? x.l.item(val) : x.l.item, q: Math.round(x.l.debit ? x.l.debit(val) : debit ? debit(x.l) : 0), quais: x.quais, mixte: !!x.l.mixte }); }
        if (4 * r.gares < r.quais) throw new Error('paire de gares sur-remplie : ' + JSON.stringify(r));
      }
      ecrit(S, reg2);
      return { nouvelles, reprises, gares, paires: reg2.paires.length, gareTot: reg2.paires.reduce((s, p) => s + p.gares, 0), quaisTot: reg2.paires.reduce((s, p) => s + p.quais, 0) };
    },
  };
}
gares.ajoute = (S, a, b, quais, item, q) => { const t = trajet(S, a, b); return t.meme ? { gares: 0, quais: 0, meme: true } : ajoute(S, t.ha, t.hb, quais, item, q); };
gares.trajet = trajet;
// Quais par objet et par couple de poles de gare (utilisateur, 18/11/2026 : « go ») : les flux d'un meme objet entre deux
// poles de gare se rejoignent par convoyeur au pole de depart et se separent par convoyeur au pole d'arrivee ; ils
// partagent donc leurs quais (somme des debits <= plafond d'un quai x quais). Les livraisons au nucleaire comptent avec
// le meme objet (« rotors (nucleaire) » = rotors).
// Quais MIXTES (utilisateur, 18/11/2026 : « si on autorise des ressources mixtes par quai, a condition que ca ne depasse
// pas 1 600/min ») : en plus des quais purs (un objet, plafond selon sa pile), chaque couple de poles de gare peut avoir
// des quais mixtes ou plusieurs objets se partagent le quai, 1 600/min au plus en tout. Le solveur repartit chaque objet
// entre quais purs et quais mixtes (u = part sur les quais mixtes).
//   flux : [{ g: 'variable de debit', item, a: {x,y}, b: {x,y}, cap: plafond d'un quai }]
// Quais mixtes retires du plan (utilisateur, 18/11/2026 : « ok on revient aux quais purs ») : MIXTE = 0 par defaut ;
// essai a 1 600/min : 35 quais au lieu de 42 mais 36 gares au lieu de 34 (gares-plan-sans-mixte.json = quais purs)
gares.quais = function ({ S, nom, QUAI, flux, MIXTE = 0 }) {
  const base = (s) => s.replace(/ \(nucleaire\)$/, '');
  const groupes = [], couples = [];
  for (const f of flux) {
    const t = trajet(S, f.a, f.b); if (t.meme) continue;
    const item = base(f.item);
    let c = couples.find((x) => x.ha === t.ha && x.hb === t.hb);
    if (!c) { c = { k: couples.length, ha: t.ha, hb: t.hb, groupes: [], y: 'ym' + nom + '_' + couples.length }; couples.push(c); }
    let g = c.groupes.find((x) => x.item === item);
    if (!g) { g = { k: groupes.length, item, ha: t.ha, hb: t.hb, gs: [], cap: f.cap, y: 'yq' + nom + '_' + groupes.length, u: 'um' + nom + '_' + groupes.length }; groupes.push(g); c.groupes.push(g); }
    g.gs.push(f.g); (g.gu = g.gu || []).push([f.g, f.u]);
  }
  const mix = MIXTE > 0;
  const somme = (val, vs) => vs.reduce((s, v) => s + val(v), 0);
  const pur = (val, g) => somme(val, g.gs) - (mix ? val(g.u) : 0);
  const detail = (val, c) => c.groupes.filter((g) => val(g.u) > 0.5).map((g) => g.item + ' ' + Math.round(val(g.u))).join(' + ');
  return {
    groupes, couples,
    objectif: groupes.map((g) => T(QUAI, g.y)).join('') + (mix ? couples.map((c) => T(QUAI, c.y)).join('') : ''),
    contraintes: [
      ...groupes.map((g) => ' cq' + nom + '_' + g.k + ':' + g.gs.map((v) => T(1, v)).join('') + (mix ? T(-1, g.u) : '') + T(-g.cap, g.y) + ' <= 0'),
      ...(mix ? couples.map((c) => ' cm' + nom + '_' + c.k + ':' + c.groupes.map((g) => T(1, g.u)).join('') + T(-MIXTE, c.y) + ' <= 0') : []),
      ...(mix ? groupes.map((g) => ' cu' + nom + '_' + g.k + ': 1 ' + g.u + g.gs.map((v) => T(-1, v)).join('') + ' <= 0') : []), // part mixte <= debit
    ],
    bornes: [...groupes.map((g) => ' 0 <= ' + g.y + ' <= 16'), ...(mix ? couples.map((c) => ' 0 <= ' + c.y + ' <= 16') : [])],
    entiers: [...groupes.map((g) => ' ' + g.y), ...(mix ? couples.map((c) => ' ' + c.y) : [])],
    liens: [
      ...groupes.map((g) => ({ a: g.ha, b: g.hb, y: g.y, item: g.item, gu: g.gu, debit: (val) => pur(val, g) })),
      ...(mix ? couples.map((c) => ({ a: c.ha, b: c.hb, y: c.y, mixte: true, item: (val) => 'quai mixte (' + detail(val, c) + ')', debit: (val) => somme(val, c.groupes.map((g) => g.u)) })) : []),
    ],
    // liaisons par train apres resolution : quais purs par objet, puis quais mixtes par couple de poles de gare
    trains(val) {
      const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) / 100;
      return [
        ...groupes.filter((g) => Math.round(val(g.y)) > 0).map((g) => ({ item: g.item, de: g.ha, vers: g.hb, q: pur(val, g), d: d(g.ha, g.hb), quais: Math.round(val(g.y)) })),
        ...(mix ? couples.filter((c) => Math.round(val(c.y)) > 0).map((c) => ({ item: 'quai mixte (' + detail(val, c) + ')', de: c.ha, vers: c.hb, q: somme(val, c.groupes.map((g) => g.u)), d: d(c.ha, c.hb), quais: Math.round(val(c.y)) })) : []),
      ];
    },
  };
};
gares.hubDe = hubDe;
gares.registre = registre;
gares.raz = (S) => ecrit(S, { paires: [] });
module.exports = gares;
