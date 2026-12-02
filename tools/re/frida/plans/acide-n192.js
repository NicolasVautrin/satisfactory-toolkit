// Acide nitrique de N309 E222 vers les melangeurs du bloc nucleaire nord-est N254 E135 (plan s-site1-cop-rf-n192f :
// nit:N309E222>N254E135, 216 /min ; utilisateur, 02/12/2026 : « go pour le minerai et l'export »). Ligne de fluide d'un
// seul tuyau par les couloirs, sur le modele de acide-s222.js (conduite, jonctions debout aux verticales, decalage le long
// d'une pile, distribution de S165 a l'identique) :
//  - depart : Connection2 (vers le sud) de la jonction « acide sortie » de N309 (n309-state.json ; Connection0 reste libre
//    pour S8 O1) ; au-dessus de la crete de 70 m a l'ouest du lac jusqu'a sa pointe nord (u 60, v 60 du site), descente a
//    45 m ;
//  - pile n309-acide (couloir de l'acide, ligne du fer) de son bout nord a c0, a 5 m de l'axe (cote ouest), a 45 m (pied a
//    59 m, sol a 30 m au plus) ;
//  - pile du canyon (n192-canyon) de c20 a c0 (K0), cote nord a 5 m de l'axe (le soufre de N247 E188 part au sud), 2 m sous
//    le pied de chaque colonne (101 -> 118 -> 36 m) ;
//  - de K0 vers l'ouest jusqu'a u 181 du bloc (6 m a l'est de l'axe du tronc), puis le long de u 181 a 25 m (sous les
//    lignes du tronc, 33 m et plus) jusqu'a v -2 ; ensuite le trace et la distribution de S165 a l'identique (repere du
//    bloc de N192, nuke-s165.js --site=n192) : (130, -2), (90, -2), descente a 9 m, troncs ouest (v -77) et est (v 44),
//    rangees a 4 m, PipeInputFactory1 des 16 melangeurs.
// Hauteur : la sortie est a 113,75 m, le point le plus haut a 118 m (canyon, c15-c17) : poussee des sorties des melangeurs
// (10 m) et pompe du collecteur A de N309 (traversee) ; pas de pompe sur la ligne.
// Usage : node acide-n192.js pose [--dry]. Etat : acide-n192-state.json (non versionne). Etiquettes : module:nuke-n192,
//   circuit:acide-nitrique-n192, role:acide-nitrique.
'use strict';

const path = require('path');
const { call, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const R = repere({ centre: { x: 134991, y: -254223 }, axe: 90, origine: { x: -86200, y: -254500 }, dz: 1700 });
const P = poseur({ fichier: path.join(__dirname, 'acide-n192-state.json'), dry: DRY, nom: 'acide nitrique N192' });
const LIGNE = 'nit:N309E222>N254E135';

// point (u, v, hauteur monde en m) du repere du bloc -> monde (uu) ; site N309 (u est, v sud, m) -> monde
const W = (u, v, zm) => { const m = R.monde({ x: 100 * v - 86200, y: -100 * u - 254500 }); return { x: Math.round(m.x), y: Math.round(m.y), z: Math.round(zm * 100) }; };
const S309 = (u, v, zm) => ({ x: Math.round(223618 + 100 * u), y: Math.round(-311503 + 100 * v), z: Math.round(zm * 100) });
const deg = (r) => (r * 180) / Math.PI;
const rotv = (v, c) => { const a = (c * Math.PI) / 180; return { x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a), z: v.z || 0 }; };
// cap monde de l'axe +x du bloc (jonctions de la distribution « au cap 0 du bloc »)
const CAP0 = (() => { const a = W(0, 0, 0), b = W(0, 1, 0); return Math.round(deg(Math.atan2(b.y - a.y, b.x - a.x))); })();

// normales des connecteurs d'une jonction (a plat cap 0 : 0 ouest, 1 est, 2 sud, 3 nord ; debout : 0 / 1 le long du cap,
// 2 haut, 3 bas)
function normales(j) {
  const n = { Connection0: rotv({ x: -1, y: 0 }, j.cap), Connection1: rotv({ x: 1, y: 0 }, j.cap) };
  if (j.debout) return Object.assign(n, { Connection2: { x: 0, y: 0, z: 1 }, Connection3: { x: 0, y: 0, z: -1 } });
  return Object.assign(n, { Connection2: rotv({ x: 0, y: 1 }, j.cap), Connection3: rotv({ x: 0, y: -1 }, j.cap) });
}
function versC(j, q) {
  const d = { x: q.x - j.at.x, y: q.y - j.at.y, z: q.z - j.at.z }, L = Math.hypot(d.x, d.y, d.z) || 1;
  let best = null, bd = -2;
  for (const [n, v] of Object.entries(normales(j))) {
    if (j.pris.has(n)) continue;
    const s = (v.x * d.x + v.y * d.y + v.z * d.z) / L;
    if (s > bd) { bd = s; best = n; }
  }
  if (bd < 0.6) console.log('   attention :', j.cle, best, 'regarde le voisin a cos', bd.toFixed(2));
  j.pris.add(best);
  return best;
}
function densifier(pts, max = 5300) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / max);
    for (let k = 1; k <= n; k++) out.push({ x: Math.round(a.x + ((b.x - a.x) * k) / n), y: Math.round(a.y + ((b.y - a.y) * k) / n), z: Math.round(a.z + ((b.z - a.z) * k) / n) });
  }
  return out;
}
// polyligne (monde) decalee de d (uu) a droite du sens de marche (monde, y vers le sud : droite de (dx, dy) = (-dy, dx)),
// angles en onglet ; z garde
function decaler(cols, d) {
  const nrm = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); return { x: -dy / L, y: dx / L }; };
  return cols.map((c, i) => {
    const n0 = i ? nrm(cols[i - 1], c) : null, n1 = i < cols.length - 1 ? nrm(c, cols[i + 1]) : null;
    if (!n0 || !n1) { const n = n0 || n1; return { x: Math.round(c.x + d * n.x), y: Math.round(c.y + d * n.y), z: c.z }; }
    const bx = n0.x + n1.x, by = n0.y + n1.y, k = d / (bx * n1.x + by * n1.y);
    return { x: Math.round(c.x + k * bx), y: Math.round(c.y + k * by), z: c.z };
  });
}

// capDefaut : cap d'une jonction debout sans voisin horizontal (bas de la descente : connecteurs 0 / 1 vers les troncs de
// la distribution, au cap 0 du bloc ; acide-s222.js : cap 0, bloc d'axe 0)
async function conduite(cle, debut, pts, capFixe, capDefaut = 0) {
  const vert = (a, b) => a && b && Math.abs(a.x - b.x) < 50 && Math.abs(a.y - b.y) < 50;
  const J = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], prev = i ? pts[i - 1] : debut && debut.at, next = pts[i + 1];
    const debout = vert(p, pts[i - 1]) || vert(p, next);
    let cap;
    if (p.cap !== undefined) cap = p.cap; // cap impose (premiere jonction face a la sortie)
    else if (debout) {
      const h = [prev, next].find((q) => q && !vert(p, q));
      cap = h ? Math.round(deg(Math.atan2(h.y - p.y, h.x - p.x))) : capFixe !== undefined ? capFixe : capDefaut;
    } else if (capFixe !== undefined) cap = capFixe;
    else { const q = next || prev, s = next ? 1 : -1; cap = Math.round(deg(Math.atan2(s * (q.y - p.y), s * (q.x - p.x)))); }
    const j = { cle: cle + ' ' + i, at: p, cap, debout, pris: new Set() };
    j.actor = await P.build(j.cle, REC.junction, p, cap, debout ? { roll: -90 } : undefined);
    J.push(j);
  }
  if (debut) await P.link(cle + ' > 0', REC.pipe, debut.actor, debut.conn, J[0].actor, versC(J[0], debut.at));
  for (let i = 1; i < J.length; i++) {
    const a = versC(J[i - 1], J[i].at), b = versC(J[i], J[i - 1].at);
    await P.link(cle + ' ' + (i - 1) + ' > ' + i, REC.pipe, J[i - 1].actor, a, J[i].actor, b);
  }
  return J;
}

const ACC = { A: -91400, B: -84400 }, ACC_Y = [-247000, -250400, -253800, -257200];
const uRang = (i) => (-254500 - (ACC_Y[i] - 1400)) / 100; // rangee i : jonctions 14 m devant les faces

function route() {
  // 1. N309 : au-dessus de la crete de 70 m (u 40-45, v 50-60) jusqu'a la pointe nord du lac, descente a 45 m
  // premiere jonction 7,5 m au sud de la sortie, au cap 90 (Connection0 face a elle : a 4,5 m et au cap du troncon
  // suivant, tuyau refuse, FGCDPipeInvalidShape)
  const a = [Object.assign(S309(44, 40, 113.75), { cap: 90 }), S309(60, 60, 100), S309(60, 60, 45)];
  // 2. pile n309-acide, du bout nord a c0, cote ouest (droite en descendant vers le sud), a 45 m
  const fer = require('./layouts/pile-n309-acide.json').colonnes.slice().reverse().map((c) => ({ x: c.x, y: c.y, z: 4500 }));
  const b = decaler(fer, 500);
  // 3. pile du canyon, de c20 a c0, cote nord (droite en allant vers l'ouest), 2 m sous le pied des colonnes
  const can = require('./layouts/pile-n192-canyon.json').colonnes.slice(0, 21).reverse().map((c) => ({ x: c.x, y: c.y, z: c.base - 200 }));
  const c = decaler(can, 500);
  // 4. de K0 vers l'ouest jusqu'a u 181 (25 m), puis le long de u 181 jusqu'a v -2 ; a l'identique de S165 ensuite
  const k = c[c.length - 1], l = R.local(k), vK = (l.x + 86200) / 100;
  const d = [[181, vK, 25], [181, -2, 25], [130, -2, 25], [90, -2, 25], [90, -2, 9]].map(([u, v, z]) => W(u, v, z));
  return densifier([...a, ...b, ...c, ...d]);
}

const PHASES = {
  async pose() {
    etiquettes('module:nuke-n192', 'circuit:acide-nitrique-n192', 'role:acide-nitrique', 'ligne:' + LIGNE);
    const SORTIE = require('./n309-state.json').actors['acide sortie'];
    if (!SORTIE) throw new Error('sortie d\'acide de N309 absente (n309.js acide)');
    const c2 = (await call('connections', SORTIE)).find((x) => x.name === 'Connection2');
    if (!c2) throw new Error('connecteur Connection2 de la sortie d\'acide introuvable');
    if (c2.connected && !P.A('route 0')) throw new Error('Connection2 de la sortie d\'acide deja pris : ' + c2.to);
    const pts = route();
    console.log('route :', pts.length, 'jonctions ; cap 0 du bloc = cap monde', CAP0);
    const C = await conduite('route', { actor: SORTIE, conn: 'Connection2', at: c2.location }, pts, undefined, CAP0);
    const NX = C[C.length - 1];
    // distribution (repere du bloc, jonctions au cap 0 du bloc) : troncs ouest (v -77) et est (v 44), du nord (rangee 3)
    // au sud (rangee 0) ; rangees : A depuis l'ouest (A O puis A E), B depuis l'est (B E puis B O)
    const BL = require('./nuke-n192-state.json').actors;
    for (const [cote, v, mid] of [['O', -77, [[90, -40]]], ['E', 44, []]]) {
      const pts2 = [...mid, [90, v], ...[3, 2, 1, 0].map((i) => [uRang(i), v])].map(([u, vv]) => W(u, vv, 9));
      const T = await conduite('tronc ' + cote, { actor: NX.actor, conn: versC(NX, pts2[0]), at: NX.at }, pts2, CAP0);
      for (const [n, i] of [3, 2, 1, 0].entries()) {
        const tj = T[T.length - 4 + n], col = cote === 'O' ? 'A' : 'B', ordre = cote === 'O' ? ['O', 'E'] : ['E', 'O'];
        const rp = ordre.map((s) => W(uRang(i), (ACC[col] + (s === 'O' ? -1000 : 1000) - 600 + 86200) / 100, 4));
        const RJ = await conduite('rangee ' + col + i, { actor: tj.actor, conn: versC(tj, rp[0]), at: tj.at }, rp, CAP0);
        for (const [kk, s] of ordre.entries()) {
          const m = BL[col + i + ' melangeur ' + s];
          if (!m) throw new Error('melangeur ' + col + i + ' ' + s + ' absent de nuke-n192-state.json');
          const e = (await call('connections', m)).find((x) => x.name === 'PipeInputFactory1');
          await P.link('rangee ' + col + i + ' ' + s + ' > melangeur', REC.pipe, RJ[kk].actor, versC(RJ[kk], e.location), m, 'PipeInputFactory1');
        }
      }
    }
  },
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node acide-n192.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
