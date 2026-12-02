// Acide nitrique de S126 O146 vers les melangeurs du bloc nucleaire S165 O195 (plan s-site1-cop-rf : 216 /min, ligne de
// fluide d'un saut S126 -> S165 ; utilisateur, 28/11/2026 : « go me demande plus »). Repere du bloc (x = 100 v - 86 200,
// y = -100 u - 254 500 ; hauteurs : monde - 17 m). Tout en descente (178 -> 9 m) : pas de pompe.
//  - sortie de l'atelier de S126 (jonction « acide sortie », Connection1 libre, (u 441, v 471, 177,75 m)) -> colonne
//    verticale en (433, 455) jusqu'a 45 m (vallee a 20 m) -> le long de v 425 (pied de la falaise, sol 7-34 m) vers l'ouest
//    -> (200, 395) -> colonne en (181, 395) jusqu'a 25 m -> le long de u 181 (6 m au nord de l'axe du tronc, sous ses
//    lignes a 33 m et plus) jusqu'a v -2 -> vers le sud par l'ecart entre les deux moities de la bande commune -> descente
//    a 9 m en (90, -2) : partage ouest / est ;
//  - distribution du module 1 (module-nuke1.js nitrique, meme repere) : troncs a 9 m le long de x -93 900 (ouest de la
//    colonne A) et x -81 800 (est de B), alimentes par leur bout nord ; par rangee, jonctions a 4 m, 14 m devant les faces,
//    vers PipeInputFactory1 (PipeInputFactory : acide sulfurique, nuke-s165-communes.js).
// Usage : node acide-s165.js <pose> [--dry]. Etat : acide-s165-state.json (non versionne). Etiquettes : module:nuke-s165,
//   circuit:acide-nitrique-s165.
'use strict';

const path = require('path');
const { etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const R = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, origine: { x: -86200, y: -254500 }, dz: 1700 });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 'acide-s165-state.json'), dry: DRY, nom: 'acide nitrique S165', appel: call });
const A = (k) => P.A(k);
const pt = (u, v, zm) => ({ u, v, zm });
const at = (p) => ({ x: Math.round(-86200 + 100 * p.v), y: Math.round(-254500 - 100 * p.u), z: Math.round(p.zm * 100 - 1700) });
// connecteurs : a plat (cap 0) 0 -v, 1 +v, 2 -u, 3 +u ; debout EO 0 -v, 1 +v, 2 haut, 3 bas ; debout NS 0 -u, 1 +u, 2 haut, 3 bas
function vers(j, q) {
  const du = q.u - j.u, dv = q.v - j.v;
  if (Math.abs(du) < 0.5 && Math.abs(dv) < 0.5) return q.zm > j.zm ? 'Connection2' : 'Connection3';
  if (j.axe === 'NS') { if (Math.abs(du) < Math.abs(dv)) throw new Error('jonction debout NS en ' + JSON.stringify(j) + ' : voisin le long de v'); return du > 0 ? 'Connection1' : 'Connection0'; }
  if (Math.abs(dv) >= Math.abs(du)) return dv > 0 ? 'Connection1' : 'Connection0';
  if (j.axe === 'EO') throw new Error('jonction debout EO en ' + JSON.stringify(j) + ' : voisin le long de u');
  return du > 0 ? 'Connection3' : 'Connection2';
}
// conduite : jonctions aux points (debout si un voisin est a la verticale, axe pris sur le voisin horizontal), tuyaux de
// proche en proche ; debut : [acteur, connecteur], fin : [acteur, connecteur] ou null
async function conduite(cle, debut, pts) {
  const vert = (a, b) => b && Math.abs(a.u - b.u) < 0.5 && Math.abs(a.v - b.v) < 0.5;
  const J = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], prev = pts[i - 1], next = pts[i + 1];
    let axe = null;
    if (vert(p, prev) || vert(p, next)) {
      const h = [prev, next].find((q) => q && !vert(p, q));
      axe = h ? (Math.abs(h.v - p.v) >= Math.abs(h.u - p.u) ? 'EO' : 'NS') : 'EO';
    }
    const j = Object.assign({}, p, { axe });
    j.actor = axe ? await P.debout(cle + ' ' + i, at(p), axe) : await P.build(cle + ' ' + i, REC.junction, at(p), 0);
    J.push(j);
  }
  if (debut) await P.link(cle + ' > 0', REC.pipe, debut[0], debut[1], J[0].actor, debut[2] ? debut[2] : vers(J[0], debut[3]));
  for (let i = 1; i < J.length; i++) await P.link(cle + ' ' + (i - 1) + ' > ' + i, REC.pipe, J[i - 1].actor, vers(J[i - 1], J[i]), J[i].actor, vers(J[i], J[i - 1]));
  return J;
}

const ACC = { A: -91400, B: -84400 }, ACC_Y = [-247000, -250400, -253800, -257200];
const uRang = (i) => (-254500 - (ACC_Y[i] - 1400)) / 100;     // rangee i : jonctions 14 m devant les faces
const PHASES = {
  async pose() {
    etiquettes('module:nuke-s165', 'circuit:acide-nitrique-s165', 'role:acide-nitrique');
    const SORTIE = require('./s126-state.json').actors['acide sortie'];
    if (!SORTIE) throw new Error('sortie d\'acide de S126 absente (s126.js)');
    // S126 -> partage (90, -2, 9 m)
    const route = [pt(433, 455, 177.75), pt(433, 455, 133), pt(433, 455, 89), pt(433, 455, 45), pt(433, 425, 45), pt(380, 425, 45), pt(327, 425, 45),
      pt(274, 425, 45), pt(221, 425, 45), pt(200, 425, 45), pt(200, 395, 45), pt(181, 395, 45), pt(181, 395, 25), pt(181, 342, 25), pt(181, 289, 25),
      pt(181, 236, 25), pt(181, 183, 25), pt(181, 130, 25), pt(181, 77, 25), pt(181, 24, 25), pt(181, -2, 25), pt(130, -2, 25), pt(90, -2, 25), pt(90, -2, 9)];
    const C = await conduite('route', [SORTIE, 'Connection1', null, pt(441, 471, 177.75)], route);
    const NX = C[C.length - 1];
    // troncs : ouest (v -77) et est (v 44), du nord (rangee 3) au sud (rangee 0)
    for (const [cote, v, mid] of [['O', -77, [pt(90, -40, 9)]], ['E', 44, []]]) {
      const pts = [...mid, pt(90, v, 9), ...[3, 2, 1, 0].map((i) => pt(uRang(i), v, 9))];
      const T = await conduite('tronc ' + cote, [NX.actor, vers(NX, pts[0]), null, NX], pts);
      // rangees : A depuis l'ouest (A O puis A E), B depuis l'est (B E puis B O)
      for (const [n, i] of [3, 2, 1, 0].entries()) {
        const tj = T[T.length - 4 + n], col = cote === 'O' ? 'A' : 'B', ordre = cote === 'O' ? ['O', 'E'] : ['E', 'O'];
        const rp = ordre.map((s) => pt(uRang(i), (ACC[col] + (s === 'O' ? -1000 : 1000) - 600 + 86200) / 100, 4));
        const RJ = await conduite('rangee ' + col + i, [tj.actor, vers(tj, rp[0]), null, tj], rp);
        const BL = require('./nuke-s165-state.json').actors;
        for (const [k, s] of ordre.entries()) await P.link('rangee ' + col + i + ' ' + s + ' > melangeur', REC.pipe, RJ[k].actor, 'Connection2', BL[col + i + ' melangeur ' + s], 'PipeInputFactory1');
      }
    }
  },
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node acide-s165.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
