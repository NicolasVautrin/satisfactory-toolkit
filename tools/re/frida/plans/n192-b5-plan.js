// Bande B5 de la plaine du site nucleaire nord-est (cristaux de quartz et petrochimie) et piles d'oscillateurs, montrees
// en hologramme « n192-b5 » avant la pose (montage neuf au site ; l'hologramme n192 du 01/12 n'avait que 7 raffineries en
// place reservee : 3 quartz + 4 petrochimie, et 2 x 6 faconneuses). Repere : plaine de l'hologramme n192 (point
// (u -814 ; v -1 080) du repere du point d'origine N192 E195, cap 90 ; nuke-s165-plaine.js --site=n192 : axe 180).
// Machines comptees sur les recettes du plan aux debits du site (plan s-site1-cop-rf-n192f, noeud s112) :
//  - cristaux de quartz 144 /min (Pure Quartz Crystal : 67,5 quartz brut + 37,5 eau -> 52,5) : 3 raffineries (91 %) ;
//  - petrochimie (montage de S90 : s90.js) : petrole 40,5 m3/min -> caoutchouc 90 (82,4 mixte + 7,6) et plastique 31,7 :
//    residu lourd 2 (67,5 % : 54 residu, 27 resine), caoutchouc residuel 1 (67,5 % : 13,5), carburant dilue 2 melangeurs
//    (54 % : 108), plastique recycle 2 (77,5 %), caoutchouc recycle 3 (68 %) ;
//  - oscillateurs 14,4 /min (Insulated Crystal Oscillator : 10 cristaux + 7 caoutchouc + 1 limiteur IA -> 1,875) :
//    8 faconneuses (96 %), 2 piles de 4 au-dessus de B5 (a la place des 2 x 6 de l'hologramme n192).
// Bande B5 (y -313 000 du repere de la plaine), etages 0 m (cap 0) et 32 m (cap 180) comme les autres bandes :
//  - bas : k0-1 residu lourd, k2-4 cristaux de quartz, melangeurs a k7 et k9 (cap 0) ;
//  - haut : k0-1 plastique recycle, k2 caoutchouc residuel, k3-5 caoutchouc recycle (comme S90 : P, R, U a l'etage haut).
// Usage : TRACER_AGENT=geo node n192-b5-plan.js [--pose] [--force]   ecrit n192-b5-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');
const PL = require('./nuke-s165-plaine-plan');

const FRAME = { x: 194991, y: -191723, z: 0, axis: 0 }; // repere du point d'origine N192 E195 (n192-plan.js)
const PP = { u: -814, v: -1080, cap: 90 };               // plaine de l'hologramme n192
const place = (p, P) => { const a = (P.cap * Math.PI) / 180; return Object.assign({}, p, { u: P.u + p.u * Math.cos(a) - p.v * Math.sin(a), v: P.v + p.u * Math.sin(a) + p.v * Math.cos(a), yaw: p.yaw + P.cap }); };
const Y5 = -313000;
const BAS = { 0: 'residu lourd', 1: 'residu lourd', 2: 'cristaux de quartz', 3: 'cristaux de quartz', 4: 'cristaux de quartz' };
const HAUT = { 0: 'plastique recycle', 1: 'plastique recycle', 2: 'caoutchouc residuel', 3: 'caoutchouc recycle', 4: 'caoutchouc recycle', 5: 'caoutchouc recycle' };
const MELANGEURS = [7, 9];

const S = I.site('n192-b5', FRAME);
const m = (cls, x, z, cap, haut, nom) => Object.assign(place(PL.machine(cls, x, Y5, z, cap, haut, nom), PP), { groupe: 'B5', machines: 1 });
for (const [k, nom] of Object.entries(BAS)) S.blocs.push(m('Build_OilRefinery_C', PL.X(+k), 0, 0, 0, 'B5 bas ' + k + ' ' + nom));
for (const [k, nom] of Object.entries(HAUT)) S.blocs.push(m('Build_OilRefinery_C', PL.X(+k), 32, 180, 0, 'B5 haut ' + k + ' ' + nom));
for (const k of MELANGEURS) S.blocs.push(m('Build_Blender_C', PL.X(k), 0, 0, 0, 'B5 bas ' + k + ' melangeur carburant dilue'));
// piles d'oscillateurs : 2 x 4 faconneuses a +64 m, au pas de 20 m, espacement 12 m (hologramme n192 : x -88 000)
for (let p = 0; p < 2; p++) S.blocs.push(Object.assign(place(PL.machine('Build_ManufacturerMk1_C', -88000 + (p - 0.5) * 2000, Y5, 64, 90, 3 * 12, 'B5 oscillateurs pile ' + p + ' (4 etages)'), PP), { groupe: 'B5', machines: 4 }));
S.bandes.push({ nom: 'B5 quartz et petrochimie', raffineries: Object.keys(BAS).length + Object.keys(HAUT).length });

(async () => {
  const all = S.blocs.map(I.aabb);
  console.log('B5 :', S.blocs.length, 'blocs | emprise u', Math.round(Math.min(...all.map((b) => b.u0))), '..', Math.round(Math.max(...all.map((b) => b.u1))), 'm, v', Math.round(Math.min(...all.map((b) => b.v0))), '..', Math.round(Math.max(...all.map((b) => b.v1))), 'm, sommet', Math.round(Math.max(...all.map((b) => b.z1))), 'm');
  await I.lancer([S], { pose: process.argv.includes('--pose'), force: process.argv.includes('--force') });
})().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
