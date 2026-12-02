// Helice a double voie accrochee en haut a une double voie deja posee (22/11/2026, zone 12 : la pile de 7 gares est en
// l'air au-dessus des falaises, 62 m au-dessus de l'anneau rond ; utilisateur : « option 2, en l'air au-dessus des
// falaises », puis « go » pour l'helice entre la liaison et la pile). Meme plan que layouts/helice-double.js ; --haut
// <fichier json> { I: { path, near, far }, E: { ... } } decrit les rails en place au sommet (voie interieure I : celle des
// trains qui descendent ; exterieure E : celle des trains qui montent, a gauche en montant, circulation a gauche), leur
// bout near devant tomber sur le joint du sommet ; ils entrent dans le plan comme rails existants (accroches du jeu).
//   node railplan.js layouts/helice-pile.js check|build --origin <axe x,y,z du bas> --axis <cap des bouts bas> --rayon 17
//        --pente 25 --tours 1.5 --sens horaire --haut <fichier> --nom <nom>
'use strict';
const fs = require('fs');
const path = require('path');
const base = require('./helice-double.js');

module.exports = (o = {}) => {
  const p = base(o);
  if (!o.haut) return p;
  const [ox, oy, oz] = String(o.origin || '').split(',').map(Number);
  const a = (Number(o.axis) * Math.PI) / 180;
  const loc = (q) => {
    const dx = (q.x - ox) / 100, dy = (q.y - oy) / 100;
    return [dx * Math.cos(a) + dy * Math.sin(a), -dx * Math.sin(a) + dy * Math.cos(a), q.z != null ? (q.z - oz) / 100 : null];
  };
  const k = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', o.haut), 'utf8'));
  const Q = Math.round(Number(o.tours || 2) * 4);
  for (const t of ['I', 'E']) {
    const r = k[t];
    if (!r) throw new Error('--haut : rail ' + t + ' requis');
    const top = t + Q, n = loc(r.near), f = loc(r.far), j = p.joints[top];
    const d = Math.hypot(n[0] - j[0], n[1] - j[1], (n[2] != null ? n[2] : j[2]) - j[2]);
    if (d > 0.3) throw new Error('--haut : le bout de ' + t + ' est a ' + d.toFixed(2) + ' m du sommet de l\'helice');
    p.joints['k' + t + 'f'] = [f[0], f[1], j[2]];
    const cap = Math.round((Math.atan2(n[1] - f[1], n[0] - f[0]) * 180) / Math.PI);
    p.rails.push({ id: 'k' + t, from: 'k' + t + 'f', fromCap: cap, to: top, toCap: cap, existing: r.path });
  }
  return p;
};
