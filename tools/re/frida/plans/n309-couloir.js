// Arrivee et sortie du site N309 E222 (acide nitrique ; n309.js) par le couloir de l'acide de l'hologramme n192-couloirs
// (chemin « acide N309 E222 »), utilisateur, 02/12/2026 : « go pour le minerai et l'export ».
//  - minerai de fer de N240 E241 (plan : Iron:N240E241>N309E222, 92 /min ; le gisement donne aussi 508 a N146 E267, non
//    construit) : foreuse Mk3 a 250 % sur BP_ResourceNode36 (normal, 10 m, 600 /min), sortie au nord ; colonne
//    d'ascenseurs a la sortie jusqu'a l'etage 1 de la pile ; pile n309-acide (pile-convoyeurs.js) le long du couloir, a 59 m
//    (palier de l'hologramme) ; relais au bout de la pile, colonne jusqu'a 113 m, ligne vers l'est (v 86 du site) puis le
//    nord (u 242) jusqu'a la tete du minerai de la cellule de plaques (Input1 de « minerai S2 », n309-state.json).
//  - trace de la pile (releve du 02/12, base geo, sol sous 72 et 90 m le long de chaque portee, +-5 m) : chemin de
//    l'hologramme depuis le nord de la foreuse, coin de (256 000 ; -262 000) coupe (deux colonnes a 30 deg), puis au bout
//    nord le fond de la vallee a l'ouest du rocher de 90 m et plus (232 200 ; -289 700) au lieu des lacets de
//    l'hologramme (108 et 71 deg a une colonne, refuses par la garde de forme) ; angles de 14 a 39 deg ; sol a 30 m au plus
//    sous les portees, arches au-dessus (82 m et plus). Les « points hauts » releves en travers des portees sont les cables
//    de la chaine « courant acide N309 E222 » (59 m), transparents aux traces.
// Phases : depart | relais | plan | (pile-convoyeurs.js layouts/pile-n309-acide.json axe|colonnes|convoyeurs|verifie) |
//   arrivee | courant [--dry]. Foreuse : node foreuses.js 36@-90 --nom arrivees-n309 (FG_ETIQUETTES).
// Etat : n309-couloir-state.json (monde, non versionne). Etiquettes : module:n309, circuit:n309-fer.
'use strict';

const fs = require('fs');
const path = require('path');
const client = require('./client');
const { short, etiquettes } = client;
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const PM = poseur({ fichier: path.join(__dirname, 'n309-couloir-state.json'), dry: DRY, nom: 'couloir N309', appel: client.call });
const AIR = { ignore: ['FGCDInvalidFloor'] };
const CAPM = { E: 0, S: 90, O: 180, N: -90 };
const TAG = 'module:n309', IRON = 'Iron:N240E241>N309E222', G_FER = '36';
const zM = (base, e) => base + 300 + 200 * (e - 1); // etage e d'une pile (uu)

// --- pile n309-acide ----------------------------------------------------------------------------------------------
const BASE = 5900;
const chanfrein = (p, a, b, d) => {
  const n = (q, r) => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]); return [(r[0] - q[0]) / l, (r[1] - q[1]) / l]; };
  const ui = n(a, p), uo = n(p, b);
  return [[Math.round(p[0] - d * ui[0]), Math.round(p[1] - d * ui[1])], [Math.round(p[0] + d * uo[0]), Math.round(p[1] + d * uo[1])]];
};
const P2 = [254000, -256000], P3 = [256000, -262000], P4 = [242000, -278000];
const TRACE = [[241100, -244500], [243000, -249000], P2, ...chanfrein(P3, P2, P4, 2000), P4,
  [232500, -282500], [229500, -286000], [227500, -290000], [228000, -295000], [232500, -300000]];
const COLS = [TRACE[0]];
for (let i = 1; i < TRACE.length; i++) {
  const [ax, ay] = TRACE[i - 1], [bx, by] = TRACE[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 4800));
  for (let k = 1; k <= n; k++) COLS.push([Math.round(ax + (bx - ax) * k / n), Math.round(ay + (by - ay) * k / n)]);
}
const NOM_PILE = 'n309-acide', LAYOUT = path.join(__dirname, 'layouts', 'pile-' + NOM_PILE + '.json');
// relais au bout de la pile, 30 m au nord-nord-est de la derniere colonne (~22 deg), sortie au nord
const R_FIN = { x: 233500, y: -302800, z: zM(BASE, 1) };
// arrivee : colonne 3 m au nord du relais jusqu'a 113 m, est le long de y -303 100, nord le long de x 247 818 (u 242 du
// site), dernier relais au droit de l'axe du couloir du site (v 0), tete au nord (entree tournee vers le sud)
const Z_SITE = 11300, X_TETE = 247818;
const fer = () => { const f = path.join(__dirname, 'foreuses-arrivees-n309-state.json'); return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8'))[G_FER] || {}).foreuse || null : null; };
const site = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'n309-state.json'), 'utf8'));

const PH = {
  // colonne d'ascenseurs accrochee a la sortie de la foreuse (nord) jusqu'a l'etage 1 de c0, bras du haut au nord
  async depart() {
    etiquettes(TAG, 'circuit:n309-fer', 'role:arrivee', 'ligne:' + IRON);
    const F = fer();
    if (!F && !DRY) throw new Error('foreuse du fer non posee (node foreuses.js ' + G_FER + '@-90 --nom arrivees-n309)');
    if (DRY || PM.st.actors['fer colonne']) { console.log('fer colonne'.padEnd(44), PM.st.actors['fer colonne'] ? 'deja posee' : 'essai : apres la foreuse'); return; }
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    const z0 = (await client.call('connections', F)).find((c) => c.direction === 'output').location.z;
    PM.st.actors['fer colonne'] = await TM.colonne('fer', F, 'N', z0, zM(BASE, 1), 'N'); PM.save();
    console.log('fer colonne'.padEnd(44), short(PM.st.actors['fer colonne']));
  },
  async relais() {
    etiquettes(TAG, 'circuit:n309-fer', 'role:relais', 'ligne:' + IRON);
    await PM.build('relais fer N309', REC.merger, R_FIN, CAPM.N, AIR);
  },
  // plan de pile-convoyeurs : ligne fer, etage 1, c0 -> derniere colonne ; depart = bras libre de la colonne de la
  // foreuse ; arrivee = entree du relais la plus tournee vers la derniere colonne
  async plan() {
    const cols = COLS.map(([x, y]) => ({ x, y, base: BASE }));
    const lignes = [];
    const C = PM.st.actors['fer colonne'], R = PM.st.actors['relais fer N309'];
    if (C && R) {
      const o = (await client.call('connections', C)).find((c) => c.direction === 'output' && !c.connected);
      const last = cols[cols.length - 1], d = { x: last.x - R_FIN.x, y: last.y - R_FIN.y };
      const ins = (await client.call('connections', R)).filter((c) => c.direction === 'input' && !c.connected).sort((p, q) => (q.normal.x * d.x + q.normal.y * d.y) - (p.normal.x * d.x + p.normal.y * d.y));
      if (!o || !ins.length) throw new Error('bout libre absent (colonne ou relais)');
      lignes.push({ id: 'fer', etage: 1, entree: 0, sortie: cols.length - 1, de: short(C) + '.' + o.name, a: short(R) + '.' + ins[0].name, plan: [IRON] });
    } else console.log('   ligne fer : en attente (colonne de la foreuse et relais : phases depart, relais)');
    if (!DRY) fs.writeFileSync(LAYOUT, JSON.stringify({ nom: NOM_PILE, colonnes: cols, lignes }, null, 1) + '\n');
    console.log(path.basename(LAYOUT), ':', cols.length, 'colonnes,', lignes.length, 'ligne(s)', DRY ? '(essai, non ecrit)' : '');
    if (DRY) for (const l of lignes) console.log('   ', l.id, 'e' + l.etage, 'c' + l.entree + '->c' + l.sortie, l.de, '->', l.a);
  },
  // relais du bout -> colonne jusqu'a 113 m -> est -> nord -> tete du minerai de la cellule (Input1 de minerai S2)
  async arrivee() {
    etiquettes(TAG, 'circuit:n309-fer', 'role:arrivee', 'ligne:' + IRON);
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    const S2 = site().actors['minerai S2'];
    if (!S2) throw new Error('tete du minerai absente (n309.js tolesMinerai)');
    const y0 = R_FIN.y - 300;
    await TM.trajet('fer N309', PM.A('relais fer N309'), 'N', [{ col: true, x: R_FIN.x, y: y0, z: Z_SITE }, { x: X_TETE, y: y0, z: Z_SITE }, { x: X_TETE, y: -311500, z: Z_SITE }], S2, 'S');
  },
  // courant de la foreuse : poteau a cote d'elle, puis le poteau du circuit principal le plus proche (canyon, chaine de
  // l'acide)
  async courant() {
    etiquettes(TAG, 'circuit:n309-fer', 'role:courant');
    const PRINCIPAL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145135876';
    const principal = (await client.call('power', PRINCIPAL)).circuitId;
    const F = fer(); if (!F && !DRY) throw new Error('foreuse absente');
    const at = { x: 242300, y: -239800, z: 2000 };
    await PM.build('courant fer 0', REC.pole, at, 0, AIR);
    if (DRY) return;
    const items = (await client.call('scan', 'FGBuildablePowerPole', at, 9000, 40, {})).items;
    let Q = null;
    for (const it of items) { if (Object.values(PM.st.actors).includes(it.path)) continue; const pw = await client.call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) { Q = it; break; } }
    if (!Q) throw new Error('aucun poteau du circuit principal a moins de 90 m');
    await PM.cables([[F, PM.A('courant fer 0')], [PM.A('courant fer 0'), Q.path]], (a) => (a === F ? 'foreuse fer' : 'courant fer 0'));
    const pw = await client.call('power', F);
    console.log('foreuse fer'.padEnd(44), 'circuit', pw.circuitId, pw.hasPower ? 'alimentee' : 'SANS COURANT', '| relie a', short(Q.path));
  },
};

(async () => {
  const noms = (process.argv[2] || '').split(',').filter(Boolean);
  if (!noms.length || noms.some((n) => !PH[n])) { console.error('usage : node n309-couloir.js <' + Object.keys(PH).join('|') + '>[,...] [--dry]'); process.exit(2); }
  for (const n of noms) { console.log('=== ' + n + (DRY ? ' (essai)' : '')); await PH[n](); }
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
