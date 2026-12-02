// N68 E62 : couloirs du site en hologramme « n68-couloirs » (utilisateur, 02/12/2026 : « go pour l'hologramme des
// couloirs ») ; site : hologrammes « n68 » (n68-plan.js) et « n68-eau » (n68-eau-plan.js). Repere du site : u est, v sud (m).
// 40 lignes du plan, toutes entrantes, par voisin :
//  - 12 gisements de l'amas et des abords (fer x5, cuivre, calcaire x6) : foreuses au sol (souvent sous les bandes) ;
//  - sud, N9E53 (-96 ; 594) : alclad 1 883, trigons de ficsite 1 464, cristaux temporels (S114, S28, S264), osc / sup / mfg
//    (S14 O27), pcc / tpr (S8 O1), calcaire S8 E64 ;
//  - nord-nord-ouest, N136E43 (-196 ; -675) : poudre (N136 O40, N135 O101), cristaux temporels (N108, N151, N135, N136),
//    plaques N135 O101, calcaire N129 O56, cuivre N168 E95 ;
//  - est-nord-est, N95E104 (416 ; -266) : poudre (N181 E333 1 628, N196 E257 966), cristaux temporels N181 E333, calcaire
//    (N65, N87, N108) ;
//  - sud-est, N17E114 (519 ; 512) : poudre S5 E148 1 313, calcaire N10 E120 1 200, fer N16 E116.
// Le bloc quantique (nord) consomme tout l'exterieur (poudre, calcaire du beton, cristaux, alclad...) ; le minerai local
// va aux bandes. Couloirs :
//  - nord : de N136E43 au bord nord du bloc quantique ; est : de N95E104 au bout est du bloc ;
//  - sud : de N9E53 le long de u -215 (27 m a l'ouest des bandes), a travers l'epine, jusqu'au bord sud du bloc ;
//  - sud-est : de N17E114 le long de u 215 (27 m a l'est des bandes) jusqu'au bord sud du bloc (fer aux bandes en passant) ;
//  - distribution du bloc : couloir est-ouest le long du bord sud du bloc (v -232), et les ecarts de 12 m entre ses colonnes ;
//  - epine des bandes (v 0) : piles du minerai local (une ligne par tete : fer et cuivre des bandes de rotors, fer des
//    plaques, cuivre de la poudre), foreuses des gisements sous les bandes.
// Usage : TRACER_AGENT=geo node n68-couloirs-plan.js [--z <m>] [--pose]
'use strict';
const fs = require('fs');
const path = require('path');

const FRAME = { x: 62231, y: -68236, z: 0, axis: 0 };
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const Z = Number(opt('z') || 200);
const B = [];
function seg(nom, u0, v0, u1, v1, z, h = 6, l = 6) {
  const du = u1 - u0, dv = v1 - v0, L = Math.hypot(du, dv);
  B.push({ nom, u: (u0 + u1) / 2, v: (v0 + v1) / 2, z: z + h / 2, lu: L / 2 + l / 2, lv: l / 2, lz: h / 2, yaw: (Math.atan2(dv, du) * 180) / Math.PI });
}
const bloc = (nom, u, v, z, lu, lv, h) => B.push({ nom, u, v, z: z + h / 2, lu, lv, lz: h / 2, yaw: 0 });

// emprise du site (hologramme n68) : bandes et bloc quantique
const plan = JSON.parse(fs.readFileSync(path.join(__dirname, 'n68-plan-state.json'), 'utf8')).blocs;
const ext = (re) => { const b = plan.filter((x) => re.test(x.nom)); return { u0: Math.min(...b.map((x) => x.u - x.lu)), u1: Math.max(...b.map((x) => x.u + x.lu)), v0: Math.min(...b.map((x) => x.v - x.lv)), v1: Math.max(...b.map((x) => x.v + x.lv)) }; };
const BD = ext(/^(rotors|plaques|poudre)/), QB = ext(/^quantique/);
console.log('bandes u', Math.round(BD.u0), '..', Math.round(BD.u1), 'v', Math.round(BD.v0), '..', Math.round(BD.v1), '| bloc quantique u', Math.round(QB.u0), '..', Math.round(QB.u1), 'v', Math.round(QB.v0), '..', Math.round(QB.v1));
const uO = BD.u0 - 27, uE = BD.u1 + 27, vD = QB.v1 + 6;   // couloirs ouest / est, distribution le long du bord sud du bloc

// couloirs exterieurs (11 / 9 / 6 / 3 lignes : largeur ~ une pile)
seg('couloir sud (N9E53, 11 lignes)', -96, 594, uO, 260, Z);
seg('couloir sud le long des bandes', uO, 260, uO, vD, Z);
seg('couloir sud-est (N17E114, 3 lignes)', 519, 512, uE, 260, Z);
seg('couloir sud-est le long des bandes', uE, 260, uE, vD, Z);
seg('couloir nord (N136E43, 9 lignes)', -196, -675, -196, QB.v0 - 6, Z + 40);
seg('couloir est (N95E104, 6 lignes)', 416, -266, QB.u1 + 6, -266, Z + 40);
// distribution du bloc quantique : le long de son bord sud, et dans les ecarts entre ses colonnes
seg('distribution sud du bloc', uO, vD, uE, vD, Z + 40);
const cols = [...new Set(plan.filter((x) => /^quantique \d+ collisionneur 0$/.test(x.nom)).map((x) => Math.round(x.u - x.lu - 6)))].sort((a, b) => a - b);
for (const u of cols.slice(1)) seg('distribution entre colonnes u ' + u, u, QB.v0, u, QB.v1, Z + 40, 6, 4);
// epine des bandes : piles du minerai local (v 0), comme a N196
seg('epine (minerai local)', BD.u0 - 10, 0, BD.u1 + 10, 0, 160, 12, 4);
// foreuses des gisements du plan (data/mapObjects.json, au plus pres des noeuds du plan)
const data = require('../../../../data/mapObjects.json');
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const NODES = find(data.options.find((t) => t.tabId === 'resource_nodes'));
const GIS = { 'cuivre N86E56': [-61, -177], 'fer N91E84': [213, -223], 'fer N81E68': [58, -128], 'fer N78E71': [86, -99], 'fer N72E59': [-31, -33],
  'calcaire N88E121': [591, -201], 'calcaire N43E107': [451, 250], 'calcaire N100E70': [73, -321], 'calcaire N96E68': [56, -275], 'calcaire N76E80': [174, -76], 'calcaire N78E61': [-16, -97] };
for (const [n, [u, v]] of Object.entries(GIS)) {
  const x = FRAME.x + 100 * u, y = FRAME.y + 100 * v;
  const m = NODES.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
  bloc('foreuse ' + n, (m.x - FRAME.x) / 100, (m.y - FRAME.y) / 100, m.z / 100, 5, 9, 18);
}
console.log('n68-couloirs :', B.length, 'blocs ; couloirs a', Z, 'm (nord, est, distribution a', Z + 40, 'm)');

(async () => {
  if (process.env.TRACER_AGENT !== 'geo') throw new Error('lancer avec TRACER_AGENT=geo');
  const geo = require('./geo-agent');
  const W = (u, v) => ({ x: FRAME.x + 100 * u, y: FRAME.y + 100 * v });
  for (const b of B.filter((x) => /couloir|distribution|epine/.test(x.nom))) {
    const a = (b.yaw * Math.PI) / 180, pts = [];
    for (let t = -b.lu; t <= b.lu; t += 8) pts.push(W(b.u + t * Math.cos(a), b.v + t * Math.sin(a)));
    const z = (await geo.call('reliefPoints', pts, 60000, -20000)).z.filter((h) => h != null);
    const sol = Math.max(...z) / 100, bas = b.z - b.lz;
    console.log('  ' + b.nom.padEnd(44), 'bas', bas.toFixed(0), 'm, sol max', sol.toFixed(0), 'm', bas - sol < 4 ? '<-- TROP BAS' : '');
  }
  fs.writeFileSync(path.join(__dirname, 'n68-couloirs-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, blocs: B }, null, 1));
  if (process.argv.includes('--pose')) {
    const { call } = require('./client');
    try { await call('ghostRemove', 'n68-couloirs'); } catch (e) { /* pas encore pose */ }
    const r = await call('ghost', B.map(({ nom, ...p }) => p), { name: 'n68-couloirs', center: [0, 0], frame: FRAME });
    console.log('hologramme n68-couloirs :', r.blocks, 'blocs, fige');
  }
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
