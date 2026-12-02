// Forme d'une spline de convoyeur (utilisateur, 28/11/2026, capture de deux boucles en haut de colonnes d'ascenseurs :
// « tu check pas la spline des belt que tu pose ? »). Points au format du jeu (mSplineData) : [x, y, z, arrivee(x, y, z),
// depart(x, y, z)], relatifs a la piece ; Hermite cubique, tangentes deja a l'echelle du troncon (format UE).
// forme(points) -> { corde, long (m), recul (cosinus le plus faible entre un troncon et la corde : < 0 = retour en
// arriere), rayon (m, rayon horizontal le plus serre) } ; defaut(f) -> raisons de refus (boucle, detour), [] si correcte.
'use strict';

function echantillons(pts, n = 16) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0, z0, , , , lx, ly, lz] = pts[i], [x1, y1, z1, ax, ay, az] = pts[i + 1];
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      out.push([h00 * x0 + h10 * lx + h01 * x1 + h11 * ax, h00 * y0 + h10 * ly + h01 * y1 + h11 * ay, h00 * z0 + h10 * lz + h01 * z1 + h11 * az]);
    }
  }
  return out;
}

function forme(pts) {
  const s = echantillons(pts), a = s[0], b = s[s.length - 1];
  const cx = b[0] - a[0], cy = b[1] - a[1], cz = b[2] - a[2], corde = Math.hypot(cx, cy, cz);
  let long = 0, recul = 1, rayon = Infinity;
  for (let i = 1; i < s.length; i++) {
    const dx = s[i][0] - s[i - 1][0], dy = s[i][1] - s[i - 1][1], dz = s[i][2] - s[i - 1][2], d = Math.hypot(dx, dy, dz);
    long += d;
    // les troncons de pile finissent par un point double (tangentes de 1 uu) : micro-segments ignores
    if (corde > 100 && d > 5) recul = Math.min(recul, (dx * cx + dy * cy + dz * cz) / (d * corde));
    if (i + 1 < s.length) {
      const [p, q, r] = [s[i - 1], s[i], s[i + 1]];
      const A = Math.hypot(q[0] - p[0], q[1] - p[1]), B = Math.hypot(r[0] - q[0], r[1] - q[1]), C = Math.hypot(r[0] - p[0], r[1] - p[1]);
      const aire = Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / 2;
      if (aire > 1 && A > 5 && B > 5) rayon = Math.min(rayon, (A * B * C) / (4 * aire));
    }
  }
  return { corde: corde / 100, long: long / 100, recul, rayon: rayon / 100 };
}

// refus : retour en arriere (boucle, demi-tour) ou detour de plus de 1,5 fois la corde
function defaut(f) {
  const why = [];
  if (f.recul < 0) why.push('retour en arriere (' + f.recul.toFixed(2) + ')');
  if (f.corde > 1 && f.long > 1.5 * f.corde) why.push('detour ' + f.long.toFixed(1) + ' m pour ' + f.corde.toFixed(1) + ' m');
  return why;
}

// mSplineData lu par l'agent (dump, profondeur 4) -> points
const depuisDump = (sp) => (Array.isArray(sp) ? sp.filter((p) => p && p.Location).map((p) => [p.Location.X, p.Location.Y, p.Location.Z,
  p.ArriveTangent.X, p.ArriveTangent.Y, p.ArriveTangent.Z, p.LeaveTangent.X, p.LeaveTangent.Y, p.LeaveTangent.Z]) : []);

module.exports = { forme, defaut, depuisDump, echantillons };
