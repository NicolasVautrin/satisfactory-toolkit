// Couloirs du site N108 O195 (plan s-site1-cop-rf ; utilisateur, 29/11/2026 : « go pour les couloirs », apres l'implantation
// n108-plan.js v4). Definis et montres en hologramme « couloirs-n108 » (a part de l'hologramme « n108 » des machines) avant
// de construire. Lignes du plan par piquage (chemins et un saut, lignes-n108 du 29/11) :
//  - epine nord (N140 O194, gisement g122) : entrent calcaire 3 018,8 (3 lignes), quartz brut 801,9 (transit : 616,8 vers N80,
//    185,1 vers N61) + 277,7 de g122 (une ligne), limiteurs 7,2 (transit vers N61) ; sortent cristaux temporels 288,9,
//    transits alclad 90 et oscillateurs 7,2 (de N61), ptf 160 (de N146), fer 492,9, or 290, charbon compacte 21,6 (de N80) ;
//    fluides : acide nitrique 585,3 (entre, vers N80), azote 823,3 (sort, de N80) -> 12 convoyeurs, 2 tuyaux ;
//  - epine sud (N61 O195) : entrent calcaire 3 000 (3 lignes), alclad, oscillateurs ; sortent cristaux de quartz 216,
//    quartz brut 185,1, limiteurs 7,2 -> 8 convoyeurs ;
//  - sud-est (N80 O178 = gisement de caterium g304, u -282 / v 160) : entrent fer 1 082,9, calcaire 1 800 (2), SAM
//    reanimee 481,5, transits fer 492,9, or 290, charbon compacte 21,6 ; sortent stators 835,7, transits quartz brut 616,8,
//    SAM 543,8 ; fluides : azote (entre), acide nitrique (sort) -> 10 convoyeurs, 2 tuyaux ;
//  - nord-est (N142 O182 = g123, N146 O167 = g500) : SAM 543,8 (transit vers N80), calcaire 600, ptf 385,2, ptf 160
//    (transit vers N140) -> 4 convoyeurs ;
//  - eau : 4 834 m3/min de la mer (-1490 ; -805) et du lac (-1543 ; -737), 9 tuyaux Mk2 vers les 8 bandes et les cristaux.
// Trace (repere de n108-plan.js : u vers le nord, v vers l'est, m depuis le point du plan) :
//  - epine le long de v 0 (couloir libre de 44 m entre les deux colonnes de bandes), a plat a 90 m (plateau de 65-77 m au
//    nord ; piles des bandes a 30 m et plus de l'axe), de la plaine au nord du plateau (u 520, y -1600) jusqu'a N61 (u -445) ;
//    gisement g122 : dans une cavite sous le plateau (fond -15 m), ouverte au nord a 150-180 m : sa ligne sort par le nord ;
//  - sud-est : le long de u -282 (entre les 3e et 4e rangees, 47 m libres) de l'epine au gisement g304, a 90 m ;
//  - nord-est : sur le plateau, le long de u 344 de l'epine a g123 (v 123) puis jusqu'a g500 (u 377, v 271), a 90 m ;
//  - eau : rampe de tuyaux a 30 m le long de u -282, des sources (v 400-535) jusqu'aux bouts ouest des bandes (v -202).
// Usage : node n108-couloirs.js plan [--pose]  (ecrit n108-couloirs-state.json, non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');

const FRAME = { x: -194509, y: -107947, z: 0, axis: 270 };
const Z = 90, EP = 2;                                            // pied des piles (m), 2 m par etage
// couloir : nom, points (u, v), convoyeurs, tuyaux, pied (m)
const COULOIRS = [
  { nom: 'epine nord (N140, g122)', pts: [[520, 0], [-60, 0]], conv: 12, tuy: 2, z: Z },
  { nom: 'epine sud (N61)', pts: [[-60, 0], [-445, 0]], conv: 8, tuy: 0, z: Z },
  { nom: 'sud-est (N80, g304)', pts: [[-282, 0], [-282, 150]], conv: 10, tuy: 2, z: Z },
  { nom: 'nord-est (N142, N146)', pts: [[344, 0], [344, 123], [377, 271]], conv: 4, tuy: 0, z: Z },
  { nom: 'eau (9 tuyaux)', pts: [[-282, 460], [-282, -202]], conv: 0, tuy: 9, z: 30 },
];
const blocs = [];
for (const C of COULOIRS) {
  for (let i = 0; i + 1 < C.pts.length; i++) {
    const [a, b] = [C.pts[i], C.pts[i + 1]], du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv);
    const yaw = (Math.atan2(dv, du) * 180) / Math.PI, mu = (a[0] + b[0]) / 2, mv = (a[1] + b[1]) / 2;
    // perpendiculaire (u, v) pour decaler la rampe de tuyaux a 4 m de la pile
    const pu = -dv / L, pv = du / L;
    if (C.conv) blocs.push({ nom: C.nom + ' convoyeurs', u: mu, v: mv, z: C.z + (C.conv * EP) / 2, lu: L / 2, lv: 1, lz: (C.conv * EP) / 2, yaw });
    if (C.tuy) { const o = C.conv ? 4 : 0; blocs.push({ nom: C.nom + ' tuyaux', u: mu + o * pu, v: mv + o * pv, z: C.z + (C.tuy * EP) / 2, lu: L / 2, lv: 1, lz: (C.tuy * EP) / 2, yaw }); }
  }
}
(async () => {
  for (const C of COULOIRS) {
    const L = C.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - C.pts[i][0], p[1] - C.pts[i][1]), 0);
    console.log(C.nom.padEnd(26), Math.round(L) + ' m,', C.conv, 'convoyeurs,', C.tuy, 'tuyaux, pied', C.z, 'm');
  }
  fs.writeFileSync(path.join(__dirname, 'n108-couloirs-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, couloirs: COULOIRS, blocs }, null, 1));
  if (process.argv.includes('--pose')) {
    const r = await call('ghost', blocs.map(({ nom, ...p }) => p), { name: 'couloirs-n108', center: [0, 0], frame: FRAME });
    console.log('hologramme couloirs-n108 :', r.blocks, 'blocs, fige');
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
