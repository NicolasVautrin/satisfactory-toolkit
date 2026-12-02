// Rotors et dissipateurs de S181 vers S222 (rot:S181O168>S222O139, 48 ; ds:S181O168>S222O139, 36 ; « go », 30/11/2026),
// montres en hologramme « s222-s181 » avant toute pose (regle : couloirs montres avant de construire). Coordonnees du monde
// (m ; x vers l'est, y vers le sud), points de S181 dans son repere (s181.js : L(u, v, z), u vers le nord du bloc de S165,
// v vers l'est, axe 338).
// Departs prevus par le montage de S181 : cote ouest du repartiteur SR des rotors (u 92, v 260, 80 m) et sortie ouest du
// collecteur de la pile des dissipateurs (u 93, v 367, 85 m). A 80-85 m, le cote sud des piles est pris (descente des
// rotors A, relais des collecteurs, poteaux) : les deux lignes passent dans une pile « s181-sud » le long de u 70 (libre de
// 60 a 100 m, 10 m au sud de la colonne d'ascenseurs du fer de S222 ; le fer la survole a 95 m), pied en l'air a 78 m, rotors a l'etage 1 (81 m), dissipateurs au 3
// (85 m) ; enchainees sur la colonne 2 de s181-s227 (v 205), etages 8 et 10 (libres, memes hauteurs) jusqu'a c9 ; sortie a
// c9 vers deux ascenseurs a 33 m au sud (rotors 81 -> 59 m, dissipateurs 85 -> 49 m), entree dans le tronc par t1
// (etages 14 et 9 de S165, vers l'entree du bloc : U1b arrivee 2, PuB arrivee 2).
// Usage : TRACER_AGENT=geo node s222-s181-plan.js [--pose] [--force]   ecrit s222-s181-plan-state.json
'use strict';
const I = require('./implantation-lib');
const { repere } = require('./repere');

const FRAME = { x: -138689, y: 222393, z: 0, axis: 0 }; // repere du site S222 (u est, v sud, m)
const F = { x: FRAME.x / 100, y: FRAME.y / 100 };
const R181 = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, origine: { x: -86200, y: -254500 }, dz: 1700 });
// point du repere de S181 -> monde (m)
const S181 = (u, v) => { const w = R181.monde({ x: -86200 + 100 * v, y: -254500 - 100 * u, z: 0 }); return { x: w.x / 100, y: w.y / 100 }; };
// pied a 72 m (pose) : rotors a l'etage 1 (75 m, sous la ligne des rotors A de S181 par une colonne d'ascenseurs depuis
// SR), dissipateurs a l'etage 6 (85 m)
const BASE = 72, zE = (e) => BASE + 3 + 2 * (e - 1);
function troncon(nom, a, b, z0, z1, larg = 2) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
  return { nom, u: (a.x + b.x) / 2 - F.x, v: (a.y + b.y) / 2 - F.y, z: (z0 + z1) / 2, lu: L / 2, lv: larg / 2, lz: (z1 - z0) / 2, yaw: (Math.atan2(dy, dx) * 180) / Math.PI };
}
const zone = (nom, p, r, z0, z1) => ({ nom, u: p.x - F.x, v: p.y - F.y, z: (z0 + z1) / 2, lu: r, lv: r, lz: (z1 - z0) / 2, yaw: 0 });

// u 70 : a u 75, la pile passait a 1,4 m de la colonne d'ascenseurs du fer de S222 (u 76-80, v 285-287, 9 -> 95 m)
const SUD_UV = [[70, 350], [70, 312], [70, 274], [70, 236]];
const SUD = SUD_UV.map(([u, v]) => S181(u, v));
const DEP_DS = S181(93, 367), DEP_ROT = S181(92, 259.5), S227_C2 = S181(65, 205);
const C9 = { x: -1498.02, y: 2148.36 }, T1 = { x: -1505, y: 2228 };
const A_ROT = { x: -1497, y: 2181, haut: 81, bas: 59 }, A_DS = { x: -1503, y: 2183, haut: 85, bas: 49 };

function blocs() {
  const B = [], ZT = zE(4) + 1;
  B.push(troncon('depart dissipateurs (collecteur) -> c0', DEP_DS, SUD[0], 84, 86));
  for (let i = 1; i < SUD.length; i++) B.push(troncon('s181-sud ' + (i - 1) + '-' + i, SUD[i - 1], SUD[i], BASE, ZT));
  for (const [i, p] of SUD.entries()) B.push(zone('s181-sud colonne ' + i, p, 0.7, BASE, ZT));
  B.push(troncon('depart rotors (repartiteur SR) -> c3', DEP_ROT, SUD[3], 80, 82));
  B.push(troncon('c3 -> s181-s227 c2 (etages 8 et 10)', SUD[3], S227_C2, 80, 86));
  B.push(troncon('s181-s227 c9 -> descente rotors', C9, A_ROT, 80, 82));
  B.push(troncon('s181-s227 c9 -> descente dissipateurs', C9, A_DS, 84, 86));
  B.push(zone('descente rotors 81 -> 59 m', A_ROT, 1.5, A_ROT.bas - 1, A_ROT.haut + 1));
  B.push(zone('descente dissipateurs 85 -> 49 m', A_DS, 1.5, A_DS.bas - 1, A_DS.haut + 1));
  B.push(troncon('descente rotors -> tronc t1 (etage 14)', A_ROT, T1, 58, 60));
  B.push(troncon('descente dissipateurs -> tronc t1 (etage 9)', A_DS, T1, 48, 50));
  return B;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  (async () => {
    const S = I.site('s222-s181', FRAME);
    S.blocs = blocs().map((b) => Object.assign({ groupe: 'couloir', machines: 0 }, b));
    console.log('s181-sud', SUD.map((p) => '(' + p.x.toFixed(1) + ' ; ' + p.y.toFixed(1) + ')').join(' '), '| c2 de s181-s227', S227_C2.x.toFixed(1), S227_C2.y.toFixed(1));
    await I.lancer([S], { pose: argv.includes('--pose'), force: argv.includes('--force') });
  })().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
}

module.exports = { FRAME, BASE, zE, SUD_UV, SUD, S181, A_ROT, A_DS, T1 };
