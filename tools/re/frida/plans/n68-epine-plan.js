// N68 E62 : epine du minerai (fer et cuivre des bandes) en hologramme « n68-epine », a valider avant la pose
// (utilisateur, 02/12/2026 : « ok go pour le montage » ; regle : hologramme avant tout couloir). Repere : u est, v sud (m).
// Lignes du plan (usine-db) : fer N72E59 (-31 ; -33), N81E68 (58 ; -128), N78E71 (86 ; -99), N91E84 (213 ; -223), 1 200
// chacun (foreuses Mk3 a 250 %), + 484 du couloir sud-est (N16E116) ; cuivre N86E56 (-61 ; -177), 1 200, + 85 du couloir
// nord (N168E95). Besoins (cadences des bandes) : fer 5 202 (bande de rotors 227, tete de plaques 505), cuivre 1 284 (bande
// de rotors 78, poudre 105 + 90) : offre juste, chaque ligne de gisement pleine -> fer : 4 lignes = une tete de plaques +
// 3 bandes de rotors (1 186), le sud-est = 2 bandes (454) ; cuivre : une ligne, partagee a l'entree de l'epine (est /
// ouest), le nord la rejoint avant la poudre.
//  - W1 (N72E59 -> ouest) : rotors 6, 10, 12, plaques 0 bas ; W2 (N81E68 -> ouest) : rotors 2, 4, 8, plaques 0 haut ;
//  - E1 (N78E71 -> est) : rotors 7, 11, 13, plaques 1 bas ; E2 (N91E84 -> ouest) : rotors 3, 5, 9, plaques 1 haut ;
//  - SE (N16E116, couloir sud-est -> ouest) : rotors 0, 1 ;
//  - cuivre : C (N86E56) -> est (rotors 3, 5, 7, 9, 11, 13 et 0, 1) / ouest (rotors 2, 4, 6, 8, 10, 12, poudre), N (couloir
//    nord) rejoint l'ouest avant la poudre.
// Montage : pile de convoyeurs le long de v 0 a 160 m (une ligne par etage, 2 m) ; piquages : repartiteur sur la ligne au
// droit de la colonne, sorties de cote nord / sud, ascenseur 4 m hors de la pile jusqu'a la tete : fer des rotors et du bas
// des plaques a u - 14 (173 m, tete pres de l'epine) ; haut des plaques a u + 14 (205 m) ; cuivre des rotors a u - 18
// jusqu'a 190 m (entre les etages), le long de u - 18 jusqu'a la tete du cuivre (k8, ~v 112), descente a 173 m, cote ouest
// de la tete ; poudre au bas (u - 14) et au haut (u + 14). Foreuses : sortie montee a 160 m pres de la foreuse, ligne
// jusqu'a l'epine au-dessus du collecteur d'eau (150 m).
// Usage : node n68-epine-plan.js [--pose]
'use strict';
const fs = require('fs');
const path = require('path');

const FRAME = { x: 62231, y: -68236, z: 0, axis: 0 };
const B = [];
function seg(nom, u0, v0, u1, v1, z0, z1, l = 2) {
  const du = u1 - u0, dv = v1 - v0, L = Math.hypot(du, dv);
  B.push({ nom, u: (u0 + u1) / 2, v: (v0 + v1) / 2, z: (z0 + z1) / 2 + 1, lu: L / 2 + l / 2, lv: l / 2, lz: Math.abs(z1 - z0) / 2 + 1, yaw: (Math.atan2(dv, du) * 180) / Math.PI });
}
const col = (nom, u, v, z0, z1) => B.push({ nom, u, v, z: (z0 + z1) / 2, lu: 1, lv: 1, lz: Math.abs(z1 - z0) / 2, yaw: 0 });
const BANDES = JSON.parse(fs.readFileSync(path.join(__dirname, 'n68-plan-state.json'), 'utf8')).bandes.map((b) => ({ nom: b.nom, u: b.u, s: Math.sign(b.v0) }));
const bande = (n) => BANDES.find((b) => b.nom === n);
// lignes de l'epine : etage (hauteur 160 + 3 + 2 (e - 1)), source (u d'entree), sens, piquages [bande, quoi]
const Z0 = 160;
const LIGNES = [
  { id: 'W1', e: 1, de: -31, sens: -1, prises: [['rotors 6', 'fer'], ['rotors 10', 'fer'], ['rotors 12', 'fer'], ['plaques 0', 'fer bas']] },
  { id: 'W2', e: 2, de: 58, sens: -1, prises: [['rotors 2', 'fer'], ['rotors 4', 'fer'], ['rotors 8', 'fer'], ['plaques 0', 'fer haut']] },
  { id: 'E1', e: 3, de: 70, sens: 1, prises: [['rotors 7', 'fer'], ['rotors 11', 'fer'], ['rotors 13', 'fer'], ['plaques 1', 'fer bas']] },
  { id: 'E2', e: 4, de: 213, sens: -1, prises: [['rotors 3', 'fer'], ['rotors 5', 'fer'], ['rotors 9', 'fer'], ['plaques 1', 'fer haut']] },
  { id: 'SE', e: 5, de: 215, sens: -1, prises: [['rotors 0', 'fer'], ['rotors 1', 'fer']] },
  { id: 'CE', e: 6, de: -40, sens: 1, prises: ['rotors 3', 'rotors 5', 'rotors 7', 'rotors 9', 'rotors 11', 'rotors 13', 'rotors 0', 'rotors 1'].map((n) => [n, 'cuivre']) },
  { id: 'CO', e: 7, de: -40, sens: -1, prises: [...['rotors 2', 'rotors 4', 'rotors 6', 'rotors 8', 'rotors 10', 'rotors 12'].map((n) => [n, 'cuivre']), ['poudre', 'cuivre bas'], ['poudre', 'cuivre haut']] },
  { id: 'N', e: 8, de: -205, sens: 1, prises: [], jusqua: -155 },
];
const DEPOTS = { W1: [-31, -33], W2: [58, -128], E1: [86, -99], E2: [213, -223], CE: [-61, -177] };
// piquage : u de la prise, hauteur et position de la tete
function prise(b, quoi) {
  const s = b.s;
  if (quoi === 'fer' || quoi === 'fer bas' || quoi === 'cuivre bas') return { u: b.u - 14, z: 173, v: s * 18 };
  if (quoi === 'fer haut' || quoi === 'cuivre haut') return { u: b.u + 14, z: 205, v: s * 18 };
  return { u: b.u - 18, z: 190, v: s * 112, cuivre: true };
}
for (const L of LIGNES) {
  const z = Z0 + 3 + 2 * (L.e - 1);
  const us = L.prises.map(([n, q]) => prise(bande(n), q).u);
  const bout = L.jusqua != null ? L.jusqua : L.sens > 0 ? Math.max(...us, L.de) : Math.min(...us, L.de);
  seg('epine ' + L.id, L.de, 0, bout, 0, z, z, 1.4);
  for (const [n, q] of L.prises) {
    const b = bande(n), p = prise(b, q), s = b.s;
    col('piquage ' + L.id + ' ' + n + ' ' + q, p.u, s * 4, z, p.z);
    if (p.cuivre) { seg('cuivre ' + n, p.u, s * 4, p.u, p.v, 190, 190, 1.2); col('descente cuivre ' + n, p.u, p.v, 173, 190); }
    else seg('tete ' + L.id + ' ' + n + ' ' + q, p.u, s * 4, p.u, p.v, p.z, p.z, 1.2);
  }
}
// foreuses et lignes jusqu'a l'epine (montee a 160 m pres de la foreuse, au-dessus du collecteur nord a 150 m)
const data = require('../../../../data/mapObjects.json');
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const NODES = find(data.options.find((t) => t.tabId === 'resource_nodes'));
for (const [id, [u, v]] of Object.entries(DEPOTS)) {
  const x = FRAME.x + 100 * u, y = FRAME.y + 100 * v;
  const m = NODES.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
  const gu = (m.x - FRAME.x) / 100, gv = (m.y - FRAME.y) / 100, gz = m.z / 100;
  B.push({ nom: 'foreuse ' + id, u: gu, v: gv, z: gz + 9, lu: 5, lv: 9, lz: 9, yaw: 0 });
  const L = LIGNES.find((l) => l.id === id), zL = Z0 + 3 + 2 * (L.e - 1);
  col('montee ' + id, gu, gv + 12, gz + 5, Z0);
  seg('ligne ' + id, gu, gv + 12, gu, -4, Z0, Z0, 1.2);
  seg('vers epine ' + id, gu, -4, L.de, 0, Z0, zL, 1.2);
}
// arrivees exterieures : sud-est (couloir le long de u 215) et nord (couloir nord, u -196)
seg('arrivee sud-est', 215, 260, 215, 0, 200, Z0 + 3 + 2 * 4, 1.2);
seg('arrivee nord (cuivre)', -205, -230, -205, 0, 240, Z0 + 3 + 2 * 7, 1.2);
console.log('n68-epine :', B.length, 'blocs ;', LIGNES.length, 'lignes dans l\'epine (', Z0 + 3, 'a', Z0 + 3 + 2 * 7, 'm )');

if (process.argv.includes('--pose')) {
  const { call } = require('./client');
  (async () => {
    try { await call('ghostRemove', 'n68-epine'); } catch (e) { /* pas encore pose */ }
    const r = await call('ghost', B.map(({ nom, ...p }) => p), { name: 'n68-epine', center: [0, 0], frame: FRAME });
    console.log('hologramme n68-epine :', r.blocks, 'blocs, fige');
    const g = await call('ghostGet', 'n68-epine');
    const hits = (g && (g.collisions || g.hits)) || [];
    console.log('collisions en jeu :', Array.isArray(hits) ? hits.length : JSON.stringify(hits).slice(0, 200));
  })().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
}
