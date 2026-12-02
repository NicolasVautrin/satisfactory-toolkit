// Plan du couloir du site S222 O139 (utilisateur, 30/11/2026 : « couloir du site », puis « branche est seule » sur le schema
// propose), montre en hologramme « s222-couloir » avant toute pose (regle : couloirs montres avant de construire).
// Arrivees : bout de s181-s227 (lignes de S181 et des gisements du nord), pile 7 du couloir sud (S227, S250, lignes de
// la pile 6 qui y passent), pile 6 (S166). Volumes, en coordonnees du monde (m ; x vers l'est, y vers le sud) :
//  - tronc : partie ouest = tronc de S165 transpose a l'identique dans le repere du bloc de S222 (y -272 000, colonnes
//    x -73 200 .. -99 600 : le long du nord des fabriques communes, depart de l'entree a x -84 300), pied 30 m, etages
//    de 2 m jusqu'au 25e (81 m) ; partie est : en biais au nord des extracteurs de mer de la plaine, du transfert A
//    (sous le bout de s181-s227) a la colonne x -73 200 ;
//  - entree du bloc : celle de S165, a l'identique (x -86 950 puis -88 350, du tronc aux barres de plutonium) ;
//  - branche est : le long de x -1 215 (25 m a l'est des pieces de B4), de la pile 7 (y 2 300) au sud des bandes
//    (y 2 552), raccordee a la pile de la plaine (colonne x -1 263) ; pied 30 m, etages de la pile de la plaine ;
//  - transferts (relais et ascenseurs entre piles de hauteurs differentes) : A au bout de s181-s227 et de la pile 7
//    (vers le tronc), B en haut de la branche est (pile 7 et pile 6 vers la branche, limiteurs et caterium vers la pile
//    7), C de la pile 6 (colonne 37) a la pile 7 (colonne 31) pour l'uranium et le soufre de S220.
// Usage : TRACER_AGENT=geo node s222-couloir-plan.js [--pose] [--force]   ecrit s222-couloir-plan-state.json
'use strict';
const I = require('./implantation-lib');

const FRAME = { x: -138689, y: 222393, z: 0, axis: 0 }; // repere du site S222 (u est, v sud, m)
const F = { x: FRAME.x / 100, y: FRAME.y / 100 };
const bloc = (x, y) => ({ x: (x - 82789) / 100, y: (y + 498893) / 100 }); // repere du bloc de S222 -> monde (m)
const BASE = 30, zE = (e) => BASE + 3 + 2 * (e - 1);
// boite droite entre deux points (monde, m), largeur 2 m ; boite d'emprise (x0, x1, y0, y1)
function troncon(nom, a, b, z0, z1, larg = 2) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
  return { nom, u: (a.x + b.x) / 2 - F.x, v: (a.y + b.y) / 2 - F.y, z: (z0 + z1) / 2, lu: L / 2, lv: larg / 2, lz: (z1 - z0) / 2, yaw: (Math.atan2(dy, dx) * 180) / Math.PI };
}
const zone = (nom, x0, x1, y0, y1, z0, z1) => ({ nom, u: (x0 + x1) / 2 - F.x, v: (y0 + y1) / 2 - F.y, z: (z0 + z1) / 2, lu: (x1 - x0) / 2, lv: (y1 - y0) / 2, lz: (z1 - z0) / 2, yaw: 0 });

const TRONC_O = [-73200, -76400, -79600, -82600, -84300, -86950, -89600, -92300, -94650, -97000, -99600].map((x) => bloc(x, -272000));
const T0 = { x: -1478, y: 2208 };
const TRONC_E = [T0, { x: -1505, y: 2228 }, { x: -1533, y: 2249 }, TRONC_O[0]];
const ENTREE = [[-86950, -270600], [-86950, -267000], [-86950, -263400], [-88350, -259800], [-88350, -254800], [-88350, -251000], [-88350, -249000], [-88350, -245200], [-88350, -243000]].map(([x, y]) => bloc(x, y));
const EST = [2300, 2338, 2376, 2414, 2452, 2490, 2521, 2552].map((y) => ({ x: -1215, y }));
const PLAINE_C0 = bloc(-43500, -243695);
const ZTOP = zE(25) + 1, ZEST = zE(20) + 1;

// hauteur de chaque troncon : etage le plus haut des lignes qui le parcourent (lignes de S165 gardees a S222)
//  - tronc ouest (c7 .. c17) : tout jusqu'a l'entree (c11) ; puis caterium (e20, Q2 en c14), quartz et silice-calcaire
//    (e22, e23, c16), cuivre ouest et calcaire (e1, e4, c17) ;
//  - entree (c0 .. c7) : uranium (e25) jusqu'a c2, oscillateurs (e17) jusqu'a c4, dissipateurs (e9) jusqu'a c7.
const HAUT_O = [25, 25, 25, 25, 23, 23, 23, 23, 23, 4];
const HAUT_ENTREE = [25, 25, 17, 17, 9, 9, 9];

function blocs() {
  const B = [];
  const chaine = (nom, pts, z0, haut) => {
    for (let i = 1; i < pts.length; i++) B.push(troncon(nom + ' ' + (i - 1) + '-' + i, pts[i - 1], pts[i], z0, zE(haut(i - 1)) + 1));
    for (const [i, p] of pts.entries()) B.push(zone(nom + ' colonne ' + i, p.x - 0.7, p.x + 0.7, p.y - 0.7, p.y + 0.7, z0, zE(haut(Math.min(i, pts.length - 2))) + 1));
  };
  chaine('tronc est', TRONC_E, BASE, () => 25);
  chaine('tronc ouest', TRONC_O, BASE, (i) => HAUT_O[i]);
  B.push(troncon('tronc -> entree', TRONC_O[4], ENTREE[0], BASE, ZTOP));
  chaine('entree', ENTREE.slice(0, 8), BASE, (i) => HAUT_ENTREE[i]);
  chaine('branche est', EST, BASE, () => 20);
  B.push(troncon('branche est -> pile de la plaine', EST[EST.length - 1], PLAINE_C0, BASE, ZEST));
  B.push(zone('transfert A (bout de s181-s227, pile 7 -> tronc)', -1488, -1462, 2192, 2216, BASE, 95));
  B.push(zone('transfert B (piles 6 et 7 <-> branche est)', -1222, -1208, 2250, 2296, BASE, 125));
  B.push(troncon('transfert C (pile 6 c37 -> pile 7 c31)', { x: -1327, y: 2241 }, { x: -1328, y: 2287 }, 88, 125, 3));
  return B;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  (async () => {
    const S = I.site('s222-couloir', FRAME);
    S.blocs = blocs().map((b) => Object.assign({ groupe: 'couloir', machines: 0 }, b));
    const L = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
    console.log('tronc', Math.round(L(TRONC_E) + L(TRONC_O)), 'm (', TRONC_E.length + TRONC_O.length - 1, 'colonnes ) | entree', Math.round(L(ENTREE)), 'm | branche est', Math.round(L(EST) + Math.hypot(EST[EST.length - 1].x - PLAINE_C0.x, EST[EST.length - 1].y - PLAINE_C0.y)), 'm (', EST.length, 'colonnes )');
    await I.lancer([S], { pose: argv.includes('--pose'), force: argv.includes('--force') });
  })().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
}

module.exports = { FRAME, BASE, zE, TRONC_O, TRONC_E, ENTREE, EST, PLAINE_C0, bloc };
