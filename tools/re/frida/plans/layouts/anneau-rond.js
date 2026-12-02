// Anneau rond (utilisateur, 22/11/2026, zone 12 / S54 E105 a cinq branches : « essaye de faire un anneau rond ») : une
// voie unique en cercle, de niveau, parcourue cap croissant (sens horaire vu du dessus, nord en haut, comme les anneaux
// de la gare de triage), un seul bloc de chemin. Chaque branche (double voie a ECART m, circulation a gauche) s'y raccorde
// par l'exterieur, sans croisement : aiguillage de depart sur le cercle a beta - DELTA, arc qui tourne a gauche jusqu'a la
// voie qui s'eloigne (a gauche de l'axe de la branche) ; arc d'arrivee depuis la voie qui revient (a droite de l'axe),
// convergence sur le cercle a beta + DELTA. Signal de bloc en sortie (bout de l'arc de depart), de chemin en entree (debut
// de l'arc d'arrivee).
// Geometrie : DELTA = 20 deg (joints sur des caps multiples de 10 : les bouts libres sont arrondis au pas de 10 deg du jeu),
// rayon des arcs Ra = (R sin DELTA - ECART / 2) / (1 - sin DELTA) (17 m au moins), un rail par arc (70 deg). Entre deux
// aiguillages, 24 m au moins sur le cercle (deux rails de 12 m) : R (dbeta - 2 DELTA) >= 24 m.
// Repere de railplan : origine = centre de l'anneau, a son altitude ; --axis 0 (u = +x monde, v = +y monde, caps = caps
// monde).
//   node railplan.js layouts/anneau-rond.js check|build --origin <cx,cy,cz> --axis 0 --rayon 46 --branches 20,90,160,230,300
//        [--keep <fichier json>] [--long 40] --nom <nom>
// --branches : caps monde (multiples de 10) de l'axe de chaque branche, vers l'exterieur ; --keep : { "<cap>": { out:
// { path, near, far }, in: {...} } } = double voie deja posee au bout d'une branche (out : voie qui s'eloigne de l'anneau,
// in : celle qui y revient ; near = bout cote anneau, sur l'axe de la voie, a 12 m au moins du bout de l'arc) ; sans
// keep, bouts libres a --long m du bout des arcs.
'use strict';
const fs = require('fs');
const path = require('path');

const DELTA = 20, ECART = 7.5;
const LEVEL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const dir = (c) => [Math.cos(rad(c)), Math.sin(rad(c))];

module.exports = (o = {}) => {
  const R = Number(o.rayon || 46);
  const sd = Math.sin(rad(DELTA));
  const Ra = (R * sd - ECART / 2) / (1 - sd);
  if (Ra < 17) throw new Error('rayon des arcs ' + Ra.toFixed(1) + ' m < 17 m : agrandir --rayon');
  const B = String(o.branches || '').split(',').map(Number).filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (B.length < 2 || B.some((b) => b % 10)) throw new Error('--branches : au moins deux caps, multiples de 10');
  for (let i = 0; i < B.length; i++) {
    const gap = ((B[(i + 1) % B.length] - B[i] + 360) % 360) || 360;
    if (R * rad(gap - 2 * DELTA) < 24 - 1e-6) throw new Error('branches ' + B[i] + ' et ' + B[(i + 1) % B.length] + ' trop proches pour un rayon de ' + R + ' m');
  }
  const keep = !o.keep ? {} : typeof o.keep !== 'string' ? o.keep
    : o.keep.trim().startsWith('{') ? JSON.parse(o.keep) : JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', o.keep), 'utf8'));
  const [ox, oy, oz] = String(o.origin || '0,0,0').split(',').map(Number);
  const loc = (p) => [(p.x - ox) / 100, (p.y - oy) / 100];
  const LONG = Number(o.long || 40);
  const joints = {}, rails = [], signals = [];
  const J = (n, u, v, z = 0) => { joints[n] = [u, v, z]; return n; };
  const rail = (id, from, fromCap, to, toCap, extra) => rails.push(Object.assign({ id, from, fromCap, to, toCap }, extra || {}));
  const sig = (id, type, r, end) => signals.push({ id, type, rail: r, end });
  const onRing = (n, phi) => J(n, R * Math.cos(rad(phi)), R * Math.sin(rad(phi)));
  // cercle : joints aux aiguillages et convergences, et au milieu de chaque intervalle (jamais un seul rail entre deux
  // aiguillages) ; intervalles de 40 deg au plus
  const marks = [];
  for (const b of B) { marks.push({ phi: b - DELTA, k: 'S' + b }); marks.push({ phi: b + DELTA, k: 'M' + b }); }
  marks.sort((a, b) => a.phi - b.phi);
  const ring = [];
  for (let i = 0; i < marks.length; i++) {
    const a = marks[i], b = marks[(i + 1) % marks.length];
    const span = ((b.phi - a.phi + 360) % 360) || 360;
    ring.push(a);
    const n = Math.max(2, Math.ceil(span / 40));
    for (let k = 1; k < n; k++) ring.push({ phi: a.phi + (span * k) / n, k: a.k + 'r' + k });
  }
  for (const m of ring) onRing(m.k, m.phi);
  ring.forEach((m, i) => {
    const nx = ring[(i + 1) % ring.length];
    let p1 = nx.phi; if (p1 <= m.phi) p1 += 360;
    rail('c' + i, m.k, m.phi + 90, nx.k, p1 + 90);
  });
  // branches : arcs, puis amorces droites (ou rails gardes)
  for (const b of B) {
    const Qo = [(R + Ra) * Math.cos(rad(b - DELTA)), (R + Ra) * Math.sin(rad(b - DELTA))];
    const Qi = [(R + Ra) * Math.cos(rad(b + DELTA)), (R + Ra) * Math.sin(rad(b + DELTA))];
    const Eo = [Qo[0] + Ra * dir(b + 90)[0], Qo[1] + Ra * dir(b + 90)[1]];
    const Ei = [Qi[0] - Ra * dir(b + 90)[0], Qi[1] - Ra * dir(b + 90)[1]];
    J('Eo' + b, Eo[0], Eo[1]); J('Ei' + b, Ei[0], Ei[1]);
    rail('d' + b, 'S' + b, b + 90 - DELTA, 'Eo' + b, b); // depart : tourne a gauche de b + 70 a b
    sig('x' + b, 'block', 'd' + b, 'to');
    const g = keep[String(b)];
    if (g) {
      for (const [s, E, cap] of [['out', 'Eo', b], ['in', 'Ei', b + 180]]) {
        const r = g[s]; if (!r) throw new Error('keep.' + b + '.' + s + ' requis');
        const n = loc(r.near), f = loc(r.far), z = r.near.z != null ? (r.near.z - oz) / 100 : 0;
        const e = joints[E + b], along = (n[0] - e[0]) * dir(b)[0] + (n[1] - e[1]) * dir(b)[1];
        const lat = (n[0] - e[0]) * dir(b + 90)[0] + (n[1] - e[1]) * dir(b + 90)[1];
        if (Math.abs(lat) > 0.5 || along < 12) throw new Error('keep.' + b + '.' + s + ' : bout hors de l\'axe de la voie ou a moins de 12 m de l\'arc');
        J('K' + s + b, n[0], n[1], z); J('K' + s + b + 'f', f[0], f[1], z);
        const kc = Math.round(deg(Math.atan2(n[1] - f[1], n[0] - f[0])));
        rail('k' + s + b, 'K' + s + b + 'f', kc, 'K' + s + b, kc, { existing: r.path.startsWith('/') ? r.path : LEVEL + r.path });
      }
      rail('o' + b, 'Eo' + b, b, 'Kout' + b, b);
      rail('i' + b, 'Kin' + b, b + 180, 'Ei' + b, b + 180);
    } else {
      J('Lo' + b, Eo[0] + LONG * dir(b)[0], Eo[1] + LONG * dir(b)[1]);
      J('Li' + b, Ei[0] + LONG * dir(b)[0], Ei[1] + LONG * dir(b)[1]);
      rail('o' + b, 'Eo' + b, b, 'Lo' + b, b);
      rail('i' + b, 'Li' + b, b + 180, 'Ei' + b, b + 180);
    }
    sig('e' + b, 'path', 'i' + b, 'to');
    rail('a' + b, 'Ei' + b, b + 180, 'M' + b, b + 90 + DELTA); // arrivee : tourne a gauche de b + 180 a b + 110
  }
  return { joints, rails, signals, signalsLeftHanded: true, Ra };
};
