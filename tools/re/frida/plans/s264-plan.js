// Plan d'implantation du site S264 O7 (plan s-site1-cop-rf : cristaux temporels sur charbon converti du calcaire x2, 58/min,
// 22 machines) avant le couloir sud S207 -> S181 (utilisateur, 29/11/2026 : « finalement modelise les sites complet »),
// pose en hologramme « s264 » a la taille reelle des machines (clearanceData).
// Terrain (base geo, 29/11) : le point du plan (-72,8 ; 2 636,4 m) est sur un ilot rocheux de ~40 m (7 m au plus) dans une
// cuvette SECHE a -19 / -32 m (tracer.js carte la montre en « mer » sous -18 m ; aucun emplacement d'extracteur releve en
// jeu dans l'emprise) ; cuvette libre au nord de l'ilot (x -163..-23 m, y 2 556..2 606 m). Modules du montage de N108
// (n108-plan.js) : un collisionneur de diamants (52 x 22 m) et deux piles de 5 convertisseurs (charbon converti du calcaire,
// puis cristaux temporels) a 40 et 58 m a l'est, au pied a 0 m (en l'air, 19 m au moins au-dessus du sol) ; deux modules au
// nord de l'ilot, au pas de 32 m. Observatoire s264 au point du plan (sommet 150 m, `--courant` : 4 poteaux Mk3).
// Acces (emprise.js, 29/11) : couloir sud a l'ouest (S257 O72 : rsam 97, ptf 77, cc 43, caoutchouc, limiteurs) et vers
// S270 O24 (cristaux temporels 58, soufre 300, cc, caoutchouc, limiteurs) ; calcaire de 7 gisements (S271 E4, S273 E4,
// S283 O9, S264 E16, S289 O41, S265 O53, S272 O56) ; charbon 1 200 de S281 E17 et fer vers S198 O29 de passage.
// Repere de l'hologramme : centre au point du plan, u vers l'est (cap 0), v vers le sud (cap 90), m.
// Usage : node s264-plan.js [--pose]   ecrit s264-plan-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');
const C = require('../../../../data/clearanceData.json');

const FRAME = { x: -7278, y: 263638, z: 0, axis: 0 };
const boite = (cls) => {
  const bs = C[cls].boxes;
  const r = { x0: Math.min(...bs.map((b) => b.min.x)), x1: Math.max(...bs.map((b) => b.max.x)), y0: Math.min(...bs.map((b) => b.min.y)), y1: Math.max(...bs.map((b) => b.max.y)), z0: Math.min(...bs.map((b) => b.min.z)), z1: Math.max(...bs.map((b) => b.max.z)) };
  for (const k of Object.keys(r)) r[k] /= 100;
  return r;
};
function machine(cls, u, v, z, cap, haut = 0, nom) {
  const b = boite(cls), yaw = cap - FRAME.axis;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = (yaw * Math.PI) / 180;
  return { nom, u: u + cx * Math.cos(a) - cy * Math.sin(a), v: v + cx * Math.sin(a) + cy * Math.cos(a), z: z + (b.z0 + b.z1 + haut) / 2,
    lu: (b.x1 - b.x0) / 2, lv: (b.y1 - b.y0) / 2, lz: (b.z1 - b.z0 + haut) / 2, yaw };
}
// modules : collisionneur en (u, v), convertisseurs a +40 / +58 m vers l'est ; v des modules (m, vers le sud depuis le point)
const MOD = { u: -38, vs: [-56, -88], z: 0 };
const L = [];
MOD.vs.forEach((v, i) => {
  L.push(machine('Build_HadronCollider_C', MOD.u, v, MOD.z, 90, 0, 'cristaux temporels ' + i + ' collisionneur'));
  L.push(machine('Build_Converter_C', MOD.u + 40, v, MOD.z, 90, 4 * 16, 'cristaux temporels ' + i + ' convertisseurs charbon (5 etages)'));
  L.push(machine('Build_Converter_C', MOD.u + 58, v, MOD.z, 90, 4 * 16, 'cristaux temporels ' + i + ' convertisseurs cristaux (5 etages)'));
});
// acces : colonnes de 4 m au bord ouest (vers S257) et est (vers S270 et les gisements de calcaire) du site
const ACCES = [['acces ouest (S257 : rsam, ptf, cc, caoutchouc, limiteurs)', -90, -72], ['acces est (S270 : cristaux temporels, soufre, cc ; calcaire)', 50, -72]];
for (const [nom, u, v] of ACCES) L.push({ nom, u, v, z: 30, lu: 2, lv: 2, lz: 30, yaw: 0 });

// courant de l'observatoire s264 (sur l'ilot, au point du plan) : 4 poteaux Mk3 en l'air (0 m) tous les 60 m depuis le Mk1
// alimente le plus proche (2146999068, (-296,8 ; 2 436,2 ; -13 m), 300 m au sud-ouest) ; l'observatoire cable sa prise la
// plus basse au dernier
const MK1 = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2146999068';
const POTEAUX = [[-25200, 247626], [-20720, 251629], [-16240, 255632], [-11760, 259635]];
async function courant() {
  const { poseur, REC } = require('./pose-lib');
  const { etiquettes, short } = require('./client');
  const P = poseur({ fichier: path.join(__dirname, 's264-courant-state.json'), dry: process.argv.includes('--dry'), nom: 'courant observatoire s264', appel: call });
  etiquettes('module:s264', 'circuit:observatoire-s264', 'role:courant');
  const Q = [];
  for (const [i, [x, y]] of POTEAUX.entries()) Q.push(await P.build('poteau ' + i, REC.pole, { x, y, z: 0 }, 0));
  const ch = [MK1, ...Q];
  await P.cables(ch.slice(1).map((b, i) => [ch[i], b]), (a) => 'chaine ' + short(String(a)));
}

(async () => {
  if (process.argv.includes('--courant')) { await courant(); process.exit(0); }
  for (const b of L) console.log(b.nom.padEnd(62), 'u', b.u.toFixed(0), 'v', b.v.toFixed(0), 'z', (b.z - b.lz).toFixed(0) + '..' + (b.z + b.lz).toFixed(0), 'm', (2 * b.lu).toFixed(0) + ' x ' + (2 * b.lv).toFixed(0) + ' m');
  fs.writeFileSync(path.join(__dirname, 's264-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, mod: MOD, plan: L }, null, 1));
  if (process.argv.includes('--pose')) {
    const r = await call('ghost', L.map(({ nom, ...b }) => b), { name: 's264', center: [0, 0], frame: FRAME });
    console.log('hologramme s264 :', r.blocks, 'blocs, fige', r.collisions && r.collisions.length ? '| collisions ' + JSON.stringify(r.collisions).slice(0, 200) : '');
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
