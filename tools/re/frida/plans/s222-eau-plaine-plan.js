// Eau de la plaine du site nucleaire S222 O139 (utilisateur, 30/11/2026 : « go » sur la proposition). Les bandes de la
// plaine sont en l'air au-dessus du ravin (lacs a -66 / -76 m sous B1-B3, gouffre de -155 a -200 m au nord de B4) : pas
// d'extracteur dessous (s222-plan.js) ; leur eau vient de la mer (-17 m) au nord de la plaine, a 60-80 m du bout nord des
// bandes. Montage de S165 (nuke-s165-plaine.js) : un reseau d'eau par etage de bande, ligne de jonctions le long de la bande
// (etage bas : 14 m a l'ouest de l'axe, +5 m ; etage haut : 14 m a l'est, +37 m). Seule l'arrivee change :
//  - extracteurs a 250 % (300 m3/min) sur les places de mer validees en jeu (base : eau_emplacement), les plus proches du
//    bout nord (k0) de la ligne de leur etage, sans chevauchement (20 m en u, 18 m en v) ;
//  - colonne debout au pied de chaque extracteur (pompes comme aux fabriques communes) jusqu'a la hauteur de la ligne ;
//  - conduite vers le sud jusqu'a la jonction k0 de la ligne (relais si plus de 56 m) ; B1 : la langue de terre (5-9 m)
//    entre la mer et le ravin est passee a +15 m, descente au bord du ravin.
// Besoin (recettes de l'optimiseur, m3/min) : B1 bas 280 / haut 260 ; B2 360 / 90 ; B3 160 / 160 ; B4 384 / 416 (beton
// humide compris) : 11 extracteurs.
// Repere du site S222 (s222-plan.js : u vers l'est, v vers le sud, m). Usage : node s222-eau-plaine-plan.js [--pose]
// (hologramme « s222-eau-plaine ») ; etat s222-eau-plaine-plan-state.json (non versionne).
'use strict';
const fs = require('fs');
const path = require('path');

const FRAME = JSON.parse(fs.readFileSync(path.join(__dirname, 's222-plan-state.json'), 'utf8')).frame;
const AXE = { B1: -146, B2: -56, B3: 34, B4: 124 };
const ETAGES = [
  // [bande, etage, extracteurs, hauteur de la ligne (m)]
  ['B4', 'bas', 2, 5], ['B4', 'haut', 2, 37], ['B1', 'bas', 1, 5], ['B1', 'haut', 1, 37],
  ['B2', 'bas', 2, 5], ['B2', 'haut', 1, 37], ['B3', 'bas', 1, 5], ['B3', 'haut', 1, 37],
];
const V_K0 = 110, Z_EAU = -17;
const ligneU = (b, e) => AXE[b] + (e === 'bas' ? -14 : 14);

const db = require('./usine-db').open();
const places = db.prepare("select x, y from eau_emplacement where ok = 1 and sorte = 'mer'").all()
  .map((r) => ({ u: (r.x - FRAME.x) / 100, v: (r.y - FRAME.y) / 100 }))
  .filter((p) => p.u > -400 && p.u < 300 && p.v > -100 && p.v < 100);
const pris = [];
const blocs = [], resume = [];
const boite = (nom, a, b, z0, z1, demi = 0.6) => {
  const du = b.u - a.u, dv = b.v - a.v, L = Math.hypot(du, dv);
  blocs.push({ nom, u: (a.u + b.u) / 2, v: (a.v + b.v) / 2, z: (z0 + z1) / 2, lu: Math.max(L / 2, demi), lv: demi, lz: Math.max(Math.abs(z1 - z0) / 2, demi), yaw: L > 0.1 ? (Math.atan2(dv, du) * 180) / Math.PI : 0 });
};
for (const [b, e, n, h] of ETAGES) {
  const cible = { u: ligneU(b, e), v: V_K0 };
  const choix = [];
  // le premier au plus pres du bout de la ligne, les suivants au plus pres du premier (liaison courte entre colonnes) ;
  // emprise d'un extracteur : 20 m en u, 18 m en v (clearanceData) : deux places de la grille de 20 m voisines en v passent,
  // voisines en u se touchent
  const pres = (c) => (p, q) => Math.hypot(p.u - c.u, p.v - c.v) - Math.hypot(q.u - c.u, q.v - c.v);
  while (choix.length < n) {
    const c = choix.length ? choix[0] : cible;
    const p = places.slice().sort(pres(c)).find((x) => !pris.some((q) => Math.abs(q.u - x.u) < 21 && Math.abs(q.v - x.v) < 19));
    if (!p) break;
    choix.push(p); pris.push(p);
  }
  if (choix.length < n) throw new Error(b + ' ' + e + ' : places de mer insuffisantes');
  const hp = b === 'B1' && e === 'bas' ? 15 : h; // passage au-dessus de la langue de terre de B1
  choix.forEach((p, i) => {
    const nom = 'extracteur ' + b + ' ' + e + (n > 1 ? ' ' + (i + 1) : '');
    blocs.push({ nom, u: p.u, v: p.v, z: Z_EAU + 5, lu: 10, lv: 9, lz: 9, yaw: 0 });
    boite('colonne ' + b + ' ' + e + ' ' + (i + 1), { u: p.u, v: p.v + 10 }, { u: p.u, v: p.v + 10 }, Z_EAU + 2, hp);
    if (i > 0) boite('liaison ' + b + ' ' + e, { u: choix[0].u, v: choix[0].v + 10 }, { u: p.u, v: p.v + 10 }, hp, hp);
  });
  const dep = { u: choix[0].u, v: choix[0].v + 10 };
  let L;
  if (hp !== h) {
    const bord = { u: cible.u, v: V_K0 - 10 };
    boite('conduite ' + b + ' ' + e, dep, bord, hp, hp);
    boite('descente ' + b + ' ' + e, bord, bord, h, hp);
    boite('conduite fin ' + b + ' ' + e, bord, cible, h, h);
    L = Math.hypot(bord.u - dep.u, bord.v - dep.v) + (hp - h) + 10;
  } else {
    boite('conduite ' + b + ' ' + e, dep, cible, h, h);
    L = Math.hypot(cible.u - dep.u, cible.v - dep.v);
  }
  resume.push(b + ' ' + e + ' : ' + n + ' extracteur(s) en ' + choix.map((p) => '(' + Math.round(p.u) + ' ; ' + Math.round(p.v) + ')').join(' ') + ', conduite ' + Math.round(L) + ' m' + (L > 56 ? ' (' + Math.ceil(L / 56) + ' tuyaux)' : '') + ', ligne a +' + h + ' m');
}
console.log(resume.join('\n'));
fs.writeFileSync(path.join(__dirname, 's222-eau-plaine-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, blocs }, null, 1));
(async () => {
  if (process.argv.includes('--pose')) {
    const { call } = require('./client');
    const r = await call('ghost', blocs.map(({ nom, ...p }) => p), { name: 's222-eau-plaine', center: [0, 0], frame: FRAME });
    console.log('hologramme s222-eau-plaine :', r.blocks, 'blocs, fige');
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
