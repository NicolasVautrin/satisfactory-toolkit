// N196 E257 : couloir des arrivees de minerai, en hologramme « n196-minerai » avant la pose (utilisateur, 02/12/2026 :
// « go pour les lignes de minerai » ; regles : lignes par un couloir, branchement droit dans chaque tete, layout final puis
// entrees). Repere du site (n196.js) : u vers l'est, v vers le sud (m).
//  - epine : pile de convoyeurs le long de v 0 (entre les conduites d'eau a v -6 / +6), une colonne au droit de chaque tete ;
//    etages bas 51 / 53 / 55 m (tetes des etages bas, 51 m), hauts 83 / 85 / 87 m (tetes des etages hauts, 83 m) ; une
//    ligne par tete, branchement droit (quart de tour + convoyeur de 12 a 18 m, sous les conduites d'eau) ;
//  - fer : N198 (au milieu de l'epine nord) -> stators bas, surplus -> stators haut ; N195 (bout est) et N178 (sud-est,
//    le long de u 90) -> stators haut ;
//  - cuivre du sud : N162 + N184 -> le long de u -12 (ecart entre poudre 2 et 3) -> repartition en (0 ; 10) -> poudre 2 et 3 ;
//  - cuivre du nord-est : N275 -> N212 -> le long de u 136 -> repartition au bout est -> poudre 1 et 4 ;
//  - cuivre du nord-ouest : N248 -> pile du canyon (etage libre, colonnes 23 -> 31) -> bout ouest -> poudre 0.
// Usage : TRACER_AGENT=geo node n196-minerai-plan.js [--pose]
'use strict';
const fs = require('fs');
const path = require('path');

const FRAME = { x: 256762, y: -196055, z: 0, axis: 0 };
const B = [];
// segment (corridor) de (u0, v0) a (u1, v1), base z (m), hauteur h, largeur l
function seg(nom, groupe, u0, v0, u1, v1, z, h = 2, l = 2) {
  const du = u1 - u0, dv = v1 - v0, L = Math.hypot(du, dv);
  B.push({ nom, groupe, u: (u0 + u1) / 2, v: (v0 + v1) / 2, z: z + h / 2, lu: L / 2 + l / 2, lv: l / 2, lz: h / 2, yaw: (Math.atan2(dv, du) * 180) / Math.PI });
}
const bloc = (nom, groupe, u, v, z, lu, lv, h) => B.push({ nom, groupe, u, v, z: z + h / 2, lu, lv, lz: h / 2, yaw: 0 });

// tetes (n196.js : bas en (u - 14 ; +-(32 + 2 - 14)), haut en (u + 14 ; +-(32 - 2 - 14))), cote nord v < 0
const BANDES = { 'poudre 0': [-44, -1], 'poudre 1': [44, -1], 'poudre 2': [-44, 1], 'poudre 3': [44, 1], 'poudre 4': [88, -1], stators: [-88, 1] };
const TETES = [];
for (const [b, [u, s]] of Object.entries(BANDES)) {
  TETES.push({ b, f: 'bas', u: u - 14, v: s * (32 + 2 - 14), z: 51 });
  TETES.push({ b, f: 'haut', u: u + 14, v: s * (32 - 2 - 14), z: 83 });
}
// epine : colonnes et etendue des deux piles
const COLS = [-125, -102, -74, -58, -30, 0, 30, 58, 74, 102, 136, 165, 195];
for (const c of COLS) bloc('epine colonne ' + c, 'epine', c, 0, 52, 1, 1, 36);
// pile basse a 52 m (etages 53 / 55 / 57) : butte de 49-50 m sous l'epine au droit de poudre 1 / 3 ; branchements en pente
// douce jusqu'aux tetes a 51 m (6 m sur 16 m au plus : la ligne du haut va a une tete sud)
seg('epine pile basse', 'epine', -125, 0, 136, 0, 52, 6, 3);
seg('epine pile haute', 'epine', -125, 0, 195, 0, 82, 6, 3);
for (const t of TETES) seg('branchement ' + t.b + ' ' + t.f, 'branchements', t.u, Math.sign(t.v) * 2, t.u, t.v - Math.sign(t.v) * 2, t.z, 2, 2);

// gisements (data/mapObjects.json) : foreuse Mk3 (boite de 10 x 19 m environ) au sol
const GIS = { 'fer N198': [-2, -19, 36], 'fer N178': [87, 178, 35], 'fer N195': [199, 10, 29], 'cuivre N184': [-4, 117, 35],
  'cuivre N162': [-39, 344, 35], 'cuivre N212': [136, -155, 31], 'cuivre N248': [-233, -519, 11], 'cuivre N275': [310, -788, 12] };
for (const [n, [u, v, z]] of Object.entries(GIS)) bloc('foreuse ' + n, 'foreuses', u, v, z, 5, 9, 18);

// fer N198 : sortie au sud -> repartiteur (0 ; -8) -> pile basse (stators bas) et colonne vers la pile haute (stators haut)
seg('fer N198 depart', 'fer', -2, -10, 0, -3, 51, 2, 2);
// fer N178 : le long de u 90 jusqu'a l'epine (pile haute) ; fer N195 : vers l'ouest jusqu'au bout est de la pile haute
seg('fer N178', 'fer', 87, 168, 90, 4, 86, 2, 2);
seg('fer N195', 'fer', 189, 10, 195, 3, 86, 2, 2);
// cuivre du sud : N162 -> (-12 ; 300) -> le long de u -12 -> repartition en (0 ; 10) (fusionneur de N184 en (-12 ; 117))
seg('cuivre sud N162', 'cuivre sud', -39, 334, -12, 300, 60, 2, 2);
seg('cuivre sud couloir', 'cuivre sud', -12, 300, -12, 14, 60, 2, 2);
seg('cuivre sud N184', 'cuivre sud', -4, 108, -12, 117, 60, 2, 2);
// repartition entre la conduite d'eau sud (v 6) et les tetes : (0 ; 11), ascenseurs vers la pile haute a 4 m de la conduite
bloc('cuivre sud repartition', 'cuivre sud', 0, 11, 52, 8, 2, 36);
// cuivre du nord-est : N275 -> N212 (diagonale) -> le long de u 136 -> repartition au bout est (136 ; -8)
seg('cuivre NE N275', 'cuivre nord-est', 310, -778, 136, -165, 60, 2, 2);
seg('cuivre NE couloir', 'cuivre nord-est', 136, -145, 136, -6, 60, 2, 2);
bloc('cuivre NE repartition', 'cuivre nord-est', 136, -8, 50, 6, 4, 40);
// cuivre du nord-ouest : N248 -> colonne 23 de la pile du canyon (-118 ; -349) ; pile du canyon jusqu'a la colonne 31
// (-139 ; -22) ; colonne 31 -> bout ouest de l'epine (-125 ; 0)
seg('cuivre NO N248', 'cuivre nord-ouest', -233, -509, -118, -349, 95, 2, 2);
// repartition au nord de la conduite d'eau nord (v -6) ; lignes vers les piles par-dessous (66 m) et entre les deux
// conduites (66 / 95 m)
seg('cuivre NO sortie du canyon', 'cuivre nord-ouest', -139, -22, -132, -16, 60, 2, 2);
bloc('cuivre NO repartition', 'cuivre nord-ouest', -132, -13, 52, 3, 2, 36);

const fichier = path.join(__dirname, 'n196-minerai-plan-state.json');
fs.writeFileSync(fichier, JSON.stringify({ date: new Date().toISOString(), frame: FRAME, blocs: B }, null, 1));
console.log('n196-minerai :', B.length, 'blocs');

// relief sous chaque bloc de couloir (hors colonnes) : marge au sol
(async () => {
  if (process.env.TRACER_AGENT !== 'geo') throw new Error('relief : lancer avec TRACER_AGENT=geo');
  const geo = require('./geo-agent');
  const W = (u, v) => ({ x: FRAME.x + 100 * u, y: FRAME.y + 100 * v });
  for (const b of B.filter((x) => !/colonne|foreuse|repartition/.test(x.nom))) {
    const a = (b.yaw * Math.PI) / 180, pts = [];
    for (let t = -b.lu; t <= b.lu; t += Math.max(4, b.lu / 12)) pts.push(W(b.u + t * Math.cos(a), b.v + t * Math.sin(a)));
    const z = (await geo.call('reliefPoints', pts, 30000, -6000)).z.filter((h) => h != null);
    const sol = Math.max(...z) / 100, bas = b.z - b.lz;
    console.log('  ' + b.nom.padEnd(36), 'bas', bas.toFixed(0), 'm, sol max', sol.toFixed(0), 'm', bas - sol < 4 ? '<-- TROP BAS' : '');
  }
  if (process.argv.includes('--pose')) {
    const { call } = require('./client');
    const r = await call('ghost', B.map(({ nom, groupe, ...p }) => p), { name: 'n196-minerai', center: [0, 0], frame: FRAME });
    console.log('hologramme n196-minerai :', r.blocks, 'blocs, fige');
  }
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
