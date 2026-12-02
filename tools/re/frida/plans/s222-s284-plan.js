// Soufre de S284 vers S222 (Sulfur:S284E35>S222O139, 300 ; chemin du plan S284 -> S264 -> S270 -> S257 -> S227 -> S222 ;
// « go », 01/12/2026), montre en hologramme « s222-s284 » avant toute pose (regle : couloirs montres avant de construire).
// Coordonnees du monde (m ; x vers l'est, y vers le sud).
// Gisement impur BP_ResourceNode177 (346,6 ; 2 843,0 ; 9 m) : foreuse Mk3 a 250 % (300 /min, toute la foreuse), sortie a
// l'ouest, colonne d'ascenseurs jusqu'a 95 m. Sol (base geo) jusqu'au depart de la pile 7 : replat a 30 m, cuvette seche
// de 0 a -25 m, puis un rocher a 106 m juste a l'est de la colonne 0 de la pile 7 (plus bas sur son flanc sud, 10 a 46 m).
// Pile « s284-soufre » a plat a 95 m (pied en l'air a 92 m, etage 1), en droite plein ouest au-dessus de la cuvette, 100 m
// au sud de l'emprise de S264 (site du plan non construit : acces ouest (-163 ; 2 564) sur la pile 6, est (-23 ; 2 564)),
// au sud des aiguilles de roche ; enchainee sur l'etage 3 de la pile 7 a sa colonne 2 (95 m, impair : lignes du plan ;
// libre de c0 a c34) ; sortie
// de la pile 7 a c34, ascenseur pose seul 95 -> 57 m, ligne a 57 m jusqu'a un fusionneur prioritaire pose sur la ligne basse
// du soufre de S166 avant son repartiteur de partage (S284 prioritaire, trop-plein de S166 en appoint) : bande commune et
// U1c. Courant : poteaux Mk3 en l'air le long de la pile depuis le poteau du couloir sud pres de la colonne 0 de la pile 7.
// Usage : TRACER_AGENT=geo node s222-s284-plan.js [--pose] [--force]   ecrit s222-s284-plan-state.json
'use strict';
const I = require('./implantation-lib');

const FRAME = { x: -138689, y: 222393, z: 0, axis: 0 }; // repere du site S222 (u est, v sud, m)
const F = { x: FRAME.x / 100, y: FRAME.y / 100 };
const BASE = 92, zE = (e) => BASE + 3 + 2 * (e - 1);
function troncon(nom, a, b, z0, z1, larg = 2) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
  return { nom, u: (a.x + b.x) / 2 - F.x, v: (a.y + b.y) / 2 - F.y, z: (z0 + z1) / 2, lu: L / 2, lv: larg / 2, lz: (z1 - z0) / 2, yaw: (Math.atan2(dy, dx) * 180) / Math.PI };
}
const zone = (nom, p, r, z0, z1) => ({ nom, u: p.x - F.x, v: p.y - F.y, z: (z0 + z1) / 2, lu: r, lv: r, lz: (z1 - z0) / 2, yaw: 0 });
const ligne = (a, b, n) => Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * (k + 1)) / n, y: a.y + ((b.y - a.y) * (k + 1)) / n }));

const NOEUD = { x: 346.55, y: 2843.03, z: 9 };
const COLONNE = { x: 337.5, y: 2843.0 }; // colonne d'ascenseurs devant la sortie ouest de la foreuse
// arrivee sur la colonne 2 de la pile 7 (y 2 788, ou elle part plein ouest : enchainement dans l'axe), en droite depuis
// la colonne d'ascenseurs : passe au sud des aiguilles de roche a l'est de la colonne 0 (x -225 .. -180, y 2 660 .. 2 765,
// jusqu'a 114 m ; tout est degage au sud de y 2 775)
const P7 = require('./layouts/pile-couloir-sud-7.json').colonnes;
// premiere colonne a 21 m de la colonne d'ascenseurs (le haut de la colonne zigzague dans une bande de 4 m)
const C0 = { x: 316, y: 2841 }, P7C0 = { x: P7[2].x / 100, y: P7[2].y / 100 };
const COLS = [C0, ...ligne(C0, P7C0, 15).slice(0, 14)]; // 15 colonnes, puis la colonne 2 de la pile 7
// ascenseur plein ouest de c34 (bras du haut vers l'est, du bas vers le nord) ; relais a 54 m au nord ; fusionneur sur la
// ligne basse du soufre de S166 (ascenseur de descente (-1 466 ; 2 146) -> repartiteur du partage (-1 472 ; 2 184))
// (pose : au nord-ouest de c34, la pile 7 y arrive vers le nord ; plein ouest, le convoyeur revenait en arriere)
const P7C34 = { x: -1423, y: 2262 }, A284 = { x: -1440, y: 2240, haut: 95, bas: 57 };
const RELAIS = { x: -1450, y: 2208 }, FUSION = { x: -1469, y: 2163 };

function blocs() {
  const B = [], ZT = zE(3) + 1;
  B.push(zone('foreuse Mk3 (gisement de soufre de S284)', NOEUD, 5, NOEUD.z, NOEUD.z + 12));
  B.push(zone('colonne d\'ascenseurs 12 -> 95 m', COLONNE, 1.5, 12, 96));
  B.push(troncon('colonne -> c0', COLONNE, C0, 94, 96));
  for (let i = 1; i < COLS.length; i++) B.push(troncon('s284-soufre ' + (i - 1) + '-' + i, COLS[i - 1], COLS[i], BASE, ZT));
  for (const [i, p] of COLS.entries()) B.push(zone('s284-soufre colonne ' + i, p, 0.7, BASE, ZT));
  B.push(troncon('derniere colonne -> pile 7 c2 (etage 3)', COLS[COLS.length - 1], P7C0, 94, 96));
  B.push(troncon('pile 7 c34 -> ascenseur', P7C34, A284, 94, 96));
  B.push(zone('ascenseur 95 -> 57 m', A284, 1.5, A284.bas - 1, A284.haut + 1));
  B.push(troncon('ligne a 57 m (1)', A284, RELAIS, 56, 58));
  B.push(troncon('ligne a 57 m (2) -> fusionneur sur la ligne basse de S166', RELAIS, FUSION, 56, 58));
  return B;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  (async () => {
    const S = I.site('s222-s284', FRAME);
    S.blocs = blocs().map((b) => Object.assign({ groupe: 'couloir', machines: 0 }, b));
    const L = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
    console.log('s284-soufre', Math.round(L([...COLS, P7C0])), 'm,', COLS.length, 'colonnes (espacement', Math.round(L(COLS) / (COLS.length - 1)), 'm)');
    await I.lancer([S], { pose: argv.includes('--pose'), force: argv.includes('--force') });
  })().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
}

module.exports = { FRAME, BASE, zE, NOEUD, COLONNE, COLS, P7C0, A284, RELAIS, FUSION };
