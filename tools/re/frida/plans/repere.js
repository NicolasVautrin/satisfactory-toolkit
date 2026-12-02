// Repere local tourne (utilisateur, 26/11/2026 : tour de carburant au cap 304,6 deg, posee d'apres un hologramme) : un
// montage ecrit aligne sur les axes (caps 0 / 90 / 180 / -90, coordonnees x / y du plan) est pose tel quel, tourne et
// deplace. Toutes les coordonnees qui passent entre le script et le jeu sont converties ici :
//   monde = centre + R(axe) . (local - origine)       (z inchange ; cap monde = cap local + axe)
// Appels convertis (arguments vers le monde, resultats vers le local) :
//   build (position, cap, resultat.hologram), buildAim (de, vers), scan (centre ; items[].location), pose (location,
//   rotation.yaw), connections (location, normal), bubble (centre ; actors[].location), belt (bout libre en point).
// Appels sans coordonnees : passes tels quels (liste SANS) ; tout autre appel est refuse, pour qu'une coordonnee ne passe
// jamais sans conversion.
//   const R = repere({ centre: { x, y }, axe, origine: { x, y } }) ; R.call(fn, ...args) ; R.monde(p) ; R.local(p) ;
//   R.zone({ x0, y0, x1, y1 }) : boite monde qui contient une zone locale (chargement du terrain)
'use strict';
const { call } = require('./client');

const SANS = new Set(['wire', 'power', 'setRecipe', 'setClock', 'smartRules', 'machine', 'addShards', 'dismantle', 'dismantleMany',
  'dump', 'streamingSourceRemove', 'streamingSources', 'circuit', 'fields', 'tags', 'pipeFluid', 'fluidContent', 'player', 'recipe']);

// dz (uu, 0 par defaut) : decalage vertical, monde = local + dz (utilisateur, 27/11/2026 : bloc nucleaire du site S165 repris
// du module 1 et remonte de 17 m, ses hauteurs d'origine gardees telles quelles)
function repere({ centre, axe, origine, dz = 0 }) {
  const a = (axe * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const rot = (v, cc, ss) => ({ x: v.x * cc - v.y * ss, y: v.x * ss + v.y * cc });
  const monde = (p) => { if (!p) return p; const r = rot({ x: p.x - origine.x, y: p.y - origine.y }, c, s); return Object.assign({}, p, { x: centre.x + r.x, y: centre.y + r.y }, p.z != null ? { z: p.z + dz } : {}); };
  const local = (p) => { if (!p) return p; const r = rot({ x: p.x - centre.x, y: p.y - centre.y }, c, -s); return Object.assign({}, p, { x: origine.x + r.x, y: origine.y + r.y }, p.z != null ? { z: p.z - dz } : {}); };
  const dirLocal = (v) => (v ? Object.assign({}, v, rot(v, c, -s)) : v);
  const cap = (y, sens) => { let v = y + sens * axe; v = ((v % 360) + 540) % 360 - 180; return v; };
  const poseLocale = (r) => (r && r.location ? Object.assign({}, r, { location: local(r.location), rotation: r.rotation ? Object.assign({}, r.rotation, { yaw: cap(r.rotation.yaw || 0, -1) }) : r.rotation }) : r);
  const point = (v) => v && typeof v === 'object' && Number.isFinite(v.x) && Number.isFinite(v.y);
  async function rcall(fn, ...args) {
    if (fn === 'build') {
      const [recipe, at, yaw, opts] = args;
      const r = await call('build', recipe, monde(at), cap(yaw || 0, 1), opts);
      return r && r.hologram ? Object.assign({}, r, { hologram: poseLocale(r.hologram) }) : r;
    }
    if (fn === 'buildAim') {
      const [recipe, from, to, opts] = args;
      const r = await call('buildAim', recipe, monde(from), monde(to), opts);
      return r && r.hologram ? Object.assign({}, r, { hologram: poseLocale(r.hologram) }) : r;
    }
    if (fn === 'scan') {
      const [kind, center, radius, limit, opts] = args;
      const r = await call('scan', kind, center ? monde(center) : center, radius, limit, opts);
      return r && r.items ? Object.assign({}, r, { items: r.items.map((it) => (it.location ? Object.assign({}, it, { location: local(it.location) }) : it)) }) : r;
    }
    if (fn === 'pose') return poseLocale(await call('pose', ...args));
    if (fn === 'connections') {
      const r = await call('connections', ...args);
      return Array.isArray(r) ? r.map((k) => Object.assign({}, k, k.location ? { location: local(k.location) } : {}, k.normal ? { normal: dirLocal(k.normal) } : {})) : r;
    }
    if (fn === 'bubble') {
      const [center, radius, ...rest] = args;
      const r = await call('bubble', monde(center), radius, ...rest);
      return r && r.actors ? Object.assign({}, r, { actors: r.actors.map((x) => (x.location ? Object.assign({}, x, { location: local(x.location) }) : x)) }) : r;
    }
    if (fn === 'belt') {
      const [recipe, from, fromName, to, opts] = args;
      // endZ (hauteur de fin d'un ascenseur) est une hauteur du repere : la ramener au monde comme les points (oubli
      // constate le 28/11/2026 : colonnes d'ascenseurs de S181 posees 17 m trop bas)
      const o = opts && Number.isFinite(opts.endZ) ? Object.assign({}, opts, { endZ: opts.endZ + dz }) : opts;
      return call('belt', recipe, from, fromName, point(to) ? monde(to) : to, o);
    }
    if (fn === 'liftFree') {
      // ascenseur pose seul : pied au repere, hauteur du haut (topZ) ramenee au monde comme endZ
      const [recipe, bottom, opts] = args;
      const o = opts && Number.isFinite(opts.topZ) ? Object.assign({}, opts, { topZ: opts.topZ + dz }) : opts;
      const r = await call('liftFree', recipe, monde(bottom), o);
      return r && r.hologram ? Object.assign({}, r, { hologram: poseLocale(r.hologram) }) : r;
    }
    if (SANS.has(fn)) return call(fn, ...args);
    throw new Error('repere : appel « ' + fn + ' » non converti (coordonnees possibles) : l\'ajouter a repere.js');
  }
  const zone = (z) => {
    const pts = [[z.x0, z.y0], [z.x1, z.y0], [z.x0, z.y1], [z.x1, z.y1]].map(([x, y]) => monde({ x, y }));
    return { x0: Math.min(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), x1: Math.max(...pts.map((p) => p.x)), y1: Math.max(...pts.map((p) => p.y)) };
  };
  return { call: rcall, monde, local, dirLocal, cap: (y) => cap(y, 1), zone, centre, axe, origine };
}

module.exports = { repere };
