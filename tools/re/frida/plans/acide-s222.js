// Acide nitrique de S126 O146 vers les melangeurs du bloc nucleaire S222 O139 (plan s-site1-cop-rf :
// nit:S126O146>S222O139, 216 /min, chemin S126 -> S172 O164 -> S222 ; utilisateur, 01/12/2026 : « go » pour l'acide
// nitrique de S126). Ligne de fluide d'un seul tuyau, par les couloirs existants, tout en descente (178 -> 9 m) : pas de
// pompe.
//  - depart : connecteur libre (Connection2) de la jonction « acide sortie » de l'atelier de S126 (l'autre, Connection1,
//    part vers S165, acide-s165.js) ; colonne (451, 466) jusqu'a 49 m ;
//  - le long de la conduite de S165 (repere de acide-s165.js : u vers le nord, v vers l'est, axe 338), 4 m plus haut
//    (49 m) et de son cote sud / est : v 429 dans la vallee, descente en (177, 402), puis u 177 a 25 m (entre la
//    conduite de S165, u 181, et
//    l'axe du tronc de S165, u 175, sous son pied de 30 m) jusqu'a la pile s181-s227 (v 205 dans ce repere) ;
//  - la pile s181-s227 par son cote ouest, a 5 m de son axe et a 25 m (pied de la pile a 64 m), de c0 a c9 ;
//  - de c9 au debut du tronc de S222 (t0), puis le cote nord du tronc a 6 m de son axe (repere du bloc de S222, axe 0) ;
//  - a partir de (181, 128) du bloc de S222 : le trace et la distribution de S165 a l'identique (le tronc ouest, la bande
//    commune, l'entree et les rangees de melangeurs de S222 sont ceux de S165 dans le meme repere local) : descente a
//    9 m en (90, -2), troncs ouest (v -77) et est (v 44), rangees a 4 m, PipeInputFactory1 des 16 melangeurs.
// Jonctions : a plat, au cap du troncon qui part (connecteur 1 vers lui) ; debout (roulis -90) a chaque point qui a un
// voisin a la verticale, au cap de son voisin horizontal ; connecteurs choisis par leur normale (celle qui regarde le
// voisin). Distribution : jonctions au cap 0 du bloc, comme a S165.
// Usage : node acide-s222.js pose [--dry]. Etat : acide-s222-state.json (non versionne). Etiquettes : module:nuke-s222,
//   circuit:acide-nitrique-s222, role:acide-nitrique.
'use strict';

const path = require('path');
const { call, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const R165 = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, origine: { x: -86200, y: -254500 }, dz: 1700 });
const R222 = repere({ centre: { x: -168989, y: 244393 }, axe: 0, origine: { x: -86200, y: -254500 }, dz: 1700 });
const P = poseur({ fichier: path.join(__dirname, 'acide-s222-state.json'), dry: DRY, nom: 'acide nitrique S222' });

// point (u, v, hauteur monde en m) d'un repere de bloc -> monde (uu)
const W = (R, u, v, zm) => { const m = R.monde({ x: 100 * v - 86200, y: -100 * u - 254500 }); return { x: Math.round(m.x), y: Math.round(m.y), z: Math.round(zm * 100) }; };
const deg = (r) => (r * 180) / Math.PI;
const rotv = (v, c) => { const a = (c * Math.PI) / 180; return { x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a), z: v.z || 0 }; };

// normales des connecteurs d'une jonction (a plat cap 0 : 0 ouest, 1 est, 2 sud, 3 nord ; debout : 0 / 1 le long du cap,
// 2 haut, 3 bas)
function normales(j) {
  const n = { Connection0: rotv({ x: -1, y: 0 }, j.cap), Connection1: rotv({ x: 1, y: 0 }, j.cap) };
  if (j.debout) return Object.assign(n, { Connection2: { x: 0, y: 0, z: 1 }, Connection3: { x: 0, y: 0, z: -1 } });
  return Object.assign(n, { Connection2: rotv({ x: 0, y: 1 }, j.cap), Connection3: rotv({ x: 0, y: -1 }, j.cap) });
}
// connecteur libre de la jonction j dont la normale regarde le point q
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
// points intermediaires : troncons de 53 m au plus
function densifier(pts, max = 5300) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / max);
    for (let k = 1; k <= n; k++) out.push({ x: Math.round(a.x + ((b.x - a.x) * k) / n), y: Math.round(a.y + ((b.y - a.y) * k) / n), z: Math.round(a.z + ((b.z - a.z) * k) / n) });
  }
  return out;
}
// polyligne decalee de d (m) a droite du sens de marche, dans le plan (u, v) (u nord, v est : droite de (du, dv) = (-dv, du)),
// angles en onglet
function decaler(cols, d) {
  const nrm = (a, b) => { const du = b.u - a.u, dv = b.v - a.v, L = Math.hypot(du, dv); return { u: -dv / L, v: du / L, du: du / L, dv: dv / L }; };
  return cols.map((c, i) => {
    const n0 = i ? nrm(cols[i - 1], c) : null, n1 = i < cols.length - 1 ? nrm(c, cols[i + 1]) : null;
    if (!n0 || !n1) { const n = n0 || n1; return { u: c.u + d * n.u, v: c.v + d * n.v }; }
    const bu = n0.u + n1.u, bv = n0.v + n1.v, k = d / (bu * n1.u + bv * n1.v); // onglet : projection sur la normale = d
    return { u: c.u + k * bu, v: c.v + k * bv };
  });
}

// conduite : jonctions aux points (monde), tuyaux de proche en proche ; debut : { actor, conn, at } (connecteur existant)
// ou null ; capFixe : cap des jonctions a plat (sinon celui du troncon qui part)
async function conduite(cle, debut, pts, capFixe) {
  const vert = (a, b) => a && b && Math.abs(a.x - b.x) < 50 && Math.abs(a.y - b.y) < 50;
  const J = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], prev = i ? pts[i - 1] : debut && debut.at, next = pts[i + 1];
    const debout = vert(p, pts[i - 1]) || vert(p, next);
    let cap;
    if (debout) {
      const h = [prev, next].find((q) => q && !vert(p, q));
      cap = h ? Math.round(deg(Math.atan2(h.y - p.y, h.x - p.x))) : capFixe || 0;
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
  // 1. S126 -> pile s181-s227 (repere de S165)
  // (descente a v 402 : a v 399, la jonction du coude a 49 m empietait sur le degagement de celle de S165 en (181, 395))
  const a = [[451, 466, 177.75], [451, 466, 49], [451, 429, 49], [196, 429, 49], [196, 402, 49], [177, 402, 49], [177, 402, 25],
    [177, 346, 25], [177, 293, 25], [177, 240, 25], [177, 200, 25]].map(([u, v, z]) => W(R165, u, v, z));
  // 2. pile s181-s227, cote ouest a 5 m de l'axe, c0 .. c9
  const pile = require('./layouts/pile-s181-s227.json').colonnes.slice(0, 10).map((c) => {
    const l = R165.local(c); return { u: (-254500 - l.y) / 100, v: (l.x + 86200) / 100 };
  });
  const b = decaler(pile, 5).map((p) => W(R165, p.u, p.v, 25));
  // 3. tronc de S222, cote nord a 6 m de l'axe (t0, t1, t2, c3, puis le long de u 175 vers l'ouest)
  const tronc = require('./layouts/pile-s222-tronc.json').colonnes.slice(0, 5).map((c) => {
    const l = R222.local(c); return { u: (-254500 - l.y) / 100, v: (l.x + 86200) / 100 };
  });
  const t = decaler(tronc, 6).slice(0, 4).map((p) => W(R222, p.u, p.v, 25));
  // 4. a l'identique de S165 (repere du bloc de S222)
  const c = [[181, 77, 25], [181, 24, 25], [181, -2, 25], [130, -2, 25], [90, -2, 25], [90, -2, 9]].map(([u, v, z]) => W(R222, u, v, z));
  return densifier([...a, ...b, ...t, ...c]);
}

const PHASES = {
  async pose() {
    etiquettes('module:nuke-s222', 'circuit:acide-nitrique-s222', 'role:acide-nitrique');
    const SORTIE = require('./s126-state.json').actors['acide sortie'];
    if (!SORTIE) throw new Error('sortie d\'acide de S126 absente (s126.js)');
    const c2 = (await call('connections', SORTIE)).find((x) => x.name === 'Connection2');
    if (!c2) throw new Error('connecteur Connection2 de la sortie d\'acide introuvable');
    if (c2.connected && !P.A('route 0')) throw new Error('Connection2 de la sortie d\'acide deja pris : ' + c2.to);
    const pts = route();
    console.log('route :', pts.length, 'jonctions');
    const C = await conduite('route', { actor: SORTIE, conn: 'Connection2', at: c2.location }, pts);
    const NX = C[C.length - 1];
    // distribution (repere du bloc de S222, jonctions au cap 0) : troncs ouest (v -77) et est (v 44), du nord (rangee 3)
    // au sud (rangee 0) ; rangees : A depuis l'ouest (A O puis A E), B depuis l'est (B E puis B O)
    const BL = require('./nuke-s222-state.json').actors;
    for (const [cote, v, mid] of [['O', -77, [[90, -40]]], ['E', 44, []]]) {
      const pts2 = [...mid, [90, v], ...[3, 2, 1, 0].map((i) => [uRang(i), v])].map(([u, vv]) => W(R222, u, vv, 9));
      const T = await conduite('tronc ' + cote, { actor: NX.actor, conn: versC(NX, pts2[0]), at: NX.at }, pts2, 0);
      for (const [n, i] of [3, 2, 1, 0].entries()) {
        const tj = T[T.length - 4 + n], col = cote === 'O' ? 'A' : 'B', ordre = cote === 'O' ? ['O', 'E'] : ['E', 'O'];
        const rp = ordre.map((s) => W(R222, uRang(i), (ACC[col] + (s === 'O' ? -1000 : 1000) - 600 + 86200) / 100, 4));
        const RJ = await conduite('rangee ' + col + i, { actor: tj.actor, conn: versC(tj, rp[0]), at: tj.at }, rp, 0);
        for (const [k, s] of ordre.entries()) {
          const m = BL[col + i + ' melangeur ' + s];
          if (!m) throw new Error('melangeur ' + col + i + ' ' + s + ' absent de nuke-s222-state.json');
          const e = (await call('connections', m)).find((x) => x.name === 'PipeInputFactory1');
          await P.link('rangee ' + col + i + ' ' + s + ' > melangeur', REC.pipe, RJ[k].actor, versC(RJ[k], e.location), m, 'PipeInputFactory1');
        }
      }
    }
  },
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node acide-s222.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
