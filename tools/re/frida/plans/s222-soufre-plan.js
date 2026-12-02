// Couloir du soufre de S166 vers S222 (Sulfur:S166O145>S222O139, 384, saut du plan ; utilisateur, 30/11/2026 : « quoi
// que tu respecte le plan plutot », puis « go » sur l'hologramme du couloir droit au sud), montre en hologramme
// « s222-soufre » avant toute pose (regle : couloirs montres avant de construire). Coordonnees du monde (m ; x vers l'est,
// y vers le sud).
// Depart : sortie libre (Output3, cap 68, 130 m) du repartiteur de la ligne de soufre de S165 juste apres sa foreuse
// (-1 462 ; 1 664), sur le plateau (sol 119 a 131 m jusqu'a y 1 720). Bande libre a l'est de S181 (pieces de S181 a l'ouest
// de x -1 489, falaises a l'est de x -1 420), replat a 65-72 m de y 1 790 a 1 950, puis sol a 0 m et mer (-18 m) des
// y 2 090 ; au bout, s181-s227 sur poteaux en l'air a partir de 64 m (colonnes 9 et 10).
// Montage (« grandes hauteurs : a plat + ascenseurs ») : pile a plat a 130 m (etage 1, pied en l'air a 127 m), droite au
// sud de y 1 700 a 2 096 (10 colonnes, 44 m), puis colonne d'ascenseurs 130 -> 57 m a 27 m au nord de s181-s227, ligne a
// 57 m sous s181-s227 jusqu'au partage au nord-nord-est de t0 du tronc : etage 13 (soufre-cellules -> entree -> U1c 2) a
// plat, etage 3 (soufre-bande -> bande commune) par un ascenseur (montage de S165 au tronc).
// Usage : TRACER_AGENT=geo node s222-soufre-plan.js [--pose] [--force]   ecrit s222-soufre-plan-state.json
'use strict';
const I = require('./implantation-lib');

const FRAME = { x: -138689, y: 222393, z: 0, axis: 0 }; // repere du site S222 (u est, v sud, m)
const F = { x: FRAME.x / 100, y: FRAME.y / 100 };
const BASE = 127, zE = (e) => BASE + 3 + 2 * (e - 1);
function troncon(nom, a, b, z0, z1, larg = 2) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
  return { nom, u: (a.x + b.x) / 2 - F.x, v: (a.y + b.y) / 2 - F.y, z: (z0 + z1) / 2, lu: L / 2, lv: larg / 2, lz: (z1 - z0) / 2, yaw: (Math.atan2(dy, dx) * 180) / Math.PI };
}
const zone = (nom, x0, x1, y0, y1, z0, z1) => ({ nom, u: (x0 + x1) / 2 - F.x, v: (y0 + y1) / 2 - F.y, z: (z0 + z1) / 2, lu: (x1 - x0) / 2, lv: (y1 - y0) / 2, lz: (z1 - z0) / 2, yaw: 0 });

const DEPART = { x: -1461.6, y: 1665.0 }; // sortie libre du repartiteur de S165 (130 m)
const COLS = Array.from({ length: 10 }, (_, i) => ({ x: -1452 - 1.4 * i, y: 1700 + 44 * i }));
const DESCENTE = { x: -1466, y: 2138, haut: 130, bas: 57 };
const PARTAGE = { x: -1472, y: 2184, z: 57 };
const T0 = { x: -1478, y: 2208 };
const ZTOP = zE(3) + 1; // place pour deux lignes de plus

function blocs() {
  const B = [];
  B.push(troncon('depart (repartiteur de S165) -> c0', DEPART, COLS[0], zE(1) - 1, zE(1) + 1));
  for (let i = 1; i < COLS.length; i++) B.push(troncon('couloir ' + (i - 1) + '-' + i, COLS[i - 1], COLS[i], BASE, ZTOP));
  for (const [i, p] of COLS.entries()) B.push(zone('couloir colonne ' + i, p.x - 0.7, p.x + 0.7, p.y - 0.7, p.y + 0.7, BASE, ZTOP));
  B.push(troncon('c9 -> descente', COLS[COLS.length - 1], DESCENTE, zE(1) - 1, zE(1) + 1));
  B.push(zone('descente 130 -> 57 m (colonne d\'ascenseurs)', DESCENTE.x - 2, DESCENTE.x + 2, DESCENTE.y - 2, DESCENTE.y + 2, DESCENTE.bas - 1, DESCENTE.haut + 1));
  B.push(troncon('ligne a 57 m sous s181-s227', DESCENTE, PARTAGE, PARTAGE.z - 1, PARTAGE.z + 1));
  B.push(zone('partage : etage 13 (U1c) a plat, etage 3 (bande commune) par ascenseur', -1477, -1467, 2180, 2198, 36, 59));
  return B;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  (async () => {
    const S = I.site('s222-soufre', FRAME);
    S.blocs = blocs().map((b) => Object.assign({ groupe: 'couloir', machines: 0 }, b));
    const L = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
    console.log('couloir', Math.round(L([DEPART, ...COLS, DESCENTE])), 'm (', COLS.length, 'colonnes ) | descente', DESCENTE.haut - DESCENTE.bas, 'm | ligne basse', Math.round(L([DESCENTE, PARTAGE, T0])), 'm');
    await I.lancer([S], { pose: argv.includes('--pose'), force: argv.includes('--force') });
  })().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
}

module.exports = { FRAME, BASE, zE, DEPART, COLS, DESCENTE, PARTAGE, T0 };
