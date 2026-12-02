// Site N146 E267 : les deux bandes du nucleaire nord-est seules (utilisateur, 02/12/2026 : « seulement les deux bandes du
// nucleaire ») : rotors (5 modules, 48 /min) et poutres moulees (1 module, 64,8 /min), vers N254 E135 (N192 E195) par le
// canyon ; emplacements de l'hologramme « n146 » (n146-plan.js : rotors u -44, poutres u -132, rangee nord). Repere : centre
// au point du plan (266 869,8 ; -146 178,8), u vers l'est, v vers le sud (m).
// Montage de N68 (n68.js) : raffineries au pas de 12 m, k0 a 32 m de l'epine, etages 60 m (cap 90 : entrees a l'ouest,
// sorties a l'est) et 92 m (cap 270 : entrees a l'est, sorties a l'ouest) ; lignes 14 m de part et d'autre de l'axe.
//  - rotors (8 positions) : bas fer pur k0-4 (entree depuis l'epine, lingots vers l'epine : vis), cuivre pur k5-7 (3 a
//    85,3 % au lieu de 5 a 51 % : meme debit ; tete au bout exterieur, entree vers l'epine ; lingots vers l'exterieur, bout
//    libre en k7 sous la tete des toles) ; haut toles a la vapeur k2-6 (tete au-dela de k6, entree vers l'epine ; toles vers
//    l'exterieur, bout libre en k6, pile des rotors au bout de la bande) ;
//  - poutres (1 position) : beton humide en bas et en haut (72 %).
// Cadences : 48 rotors -> 832 vis -> 208 lingots de fer (fer pur 64 %), 96 toles -> 96 lingots de cuivre (85,3 %) ;
// 64,8 poutres -> 115,2 beton (72 %) + 172,8 acier (charbon compacte de S207 E187, non construit).
// Phases : raffineries | recettes | lignes | courant | bande (les quatre) | verifie [--bande <nom>] [--dry]
// Etat : n146-state.json (non versionne). Etiquettes : module:n146, circuit:n146.
'use strict';

const fs = require('fs');
const path = require('path');
const client = require('./client');
const { short, etiquettes } = client;
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const P = poseur({ fichier: path.join(__dirname, 'n146-state.json'), dry: DRY, nom: 'site N146 E267', appel: client.call });
const { st, save, A } = P;
const call = client.call;
const TAG = 'module:n146', CIRC = 'circuit:n146';
Object.assign(REC, { refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C' });
const AIR = { ignore: ['FGCDInvalidFloor'] };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';

const G = { x: 266869.8, y: -146178.8 };
const W = (u, v, zm) => ({ x: Math.round(G.x + 100 * u), y: Math.round(G.y + 100 * v), z: Math.round(zm * 100) });
const RECETTE = { fer: 'Recipe_Alternate_PureIronIngot_C', cuivre: 'Recipe_Alternate_PureCopperIngot_C', toles: 'Recipe_Alternate_SteamedCopperSheet_C', beton: 'Recipe_Alternate_WetConcrete_C' };
const ROTORS = 48, LINGOTS_FER = (ROTORS * 52) / 3 / 4, TOLES = ROTORS * 2;
// segments : famille, positions dans le sens du flux des entrees (tete 14 m avant la premiere), positions dans le sens du
// flux des sorties (bout libre a la derniere)
const BANDES = [
  { nom: 'rotors', u: -44, sens: -1, n: 8,
    fam: (f, k) => (f === 'bas' ? (k <= 4 ? 'fer' : 'cuivre') : k >= 2 && k <= 6 ? 'toles' : null),
    cad: { fer: LINGOTS_FER / (5 * 65), cuivre: TOLES / (3 * 37.5), toles: TOLES / (5 * 22.5) },
    seg: { bas: [{ fam: 'fer', ent: [0, 1, 2, 3, 4], sor: [4, 3, 2, 1, 0] }, { fam: 'cuivre', ent: [7, 6, 5], sor: [5, 6, 7] }],
      haut: [{ fam: 'toles', ent: [6, 5, 4, 3, 2], sor: [2, 3, 4, 5, 6] }] } },
  { nom: 'poutres', u: -132, sens: -1, n: 1, fam: () => 'beton', cad: { beton: (64.8 * 16) / 9 / (2 * 80) },
    seg: { bas: [{ fam: 'beton', ent: [0], sor: [0] }], haut: [{ fam: 'beton', ent: [0], sor: [0] }] } },
];
const MATIERE = { fer: ['minerai fer', 'lingots fer'], cuivre: ['minerai cuivre', 'lingots cuivre'], toles: ['lingots cuivre', 'toles'], beton: ['calcaire', 'beton'] };
const FLOORS = { bas: { z: 60, cap: 90, cote: -1, dv: 2, dp: -2 }, haut: { z: 92, cap: 270, cote: 1, dv: -2, dp: 2 } };
const SIDE = 14;
const vk = (b, k) => b.sens * (32 + 12 * k);
const ks = (b, f) => [...Array(b.n).keys()].filter((k) => b.fam(f, k));
const ref = (b, f, k) => A(b.nom + ' ' + f + ' raffinerie ' + k);
const COTE = { 90: { O: 2, E: 3 }, '-90': { E: 2, O: 3 } };
const bandes = () => { const s = opt('bande'); return s ? BANDES.filter((b) => s.split(',').includes(b.nom)) : BANDES; };
const groupes = (b, f) => { const kk = ks(b, f), g = []; for (let i = 0; i < kk.length; i += 4) g.push(kk.slice(i, i + 4)); return g; };
// sens en v d'une suite de positions (+1 vers le sud) ; une seule position : vers l'exterieur
const sensV = (b, list) => (list.length > 1 ? Math.sign(vk(b, list[1]) - vk(b, list[0])) : b.sens);
// poteau du circuit principal de reference : chaine du canyon (Mk3 2145771734, circuit 327 le 02/12/2026)
const PRINCIPAL = PRE + 'Build_PowerPoleMk3_C_2145771734';

async function reseauProche(depart) {
  const principal = (await call('power', PRINCIPAL)).circuitId;
  let best = null;
  for (const at of depart) {
    const p = (await call('pose', at)).location;
    for (const it of (await call('scan', 'FGBuildablePowerPole', p, 9500, 60, {})).items || []) {
      if (depart.includes(it.path)) continue;
      const d = Math.hypot(it.location.x - p.x, it.location.y - p.y, it.location.z - p.z);
      if (d > 9500 || (best && d >= best.d)) continue;
      const pw = await call('power', it.path);
      if (pw.circuitId === principal && pw.wires < pw.maxWires) best = { d, de: at, vers: it.path };
    }
  }
  return best;
}
// relie au circuit principal : poteau a moins de 95 m, sinon relais Mk3 en l'air (85 m au plus) vers le poteau du circuit
// le plus proche a moins de 300 m
async function relier(pole, nom) {
  if (st.wires[nom + ' reseau']) return;
  const r = await reseauProche([pole]);
  if (r) await P.cables([[r.de, r.vers]], () => nom + ' reseau');
  else {
    const principal = (await call('power', PRINCIPAL)).circuitId, p = (await call('pose', pole)).location;
    const items = ((await call('scan', 'FGBuildablePowerPole', p, 30000, 200, {})).items || []).filter((it) => it.path !== pole).sort((a, b) => a.distance - b.distance);
    let best = null;
    for (const it of items.slice(0, 40)) { const pw = await call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) { best = it; break; } }
    if (!best) throw new Error(nom + ' : aucun poteau du circuit principal a moins de 300 m');
    const q = best.location, n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) / 8500) - 1;
    let prev = pole;
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), rel = await P.build(nom + ' relais ' + i, REC.pole, { x: Math.round(p.x + (q.x - p.x) * t), y: Math.round(p.y + (q.y - p.y) * t), z: Math.round(p.z + (q.z - p.z) * t) }, 0, AIR);
      await P.cables([[prev, rel]], () => nom + ' relais ' + i);
      prev = rel;
    }
    await P.cables([[prev, best.path]], () => nom + ' reseau');
  }
  st.wires[nom + ' reseau'] = true; save();
}

// --- eau (~300 m3/min : rotors 154, poutres 144) : lac FGWaterVolume136_0 (surface 24 m, 350 m a l'ouest), deux
// extracteurs a 250 % (emplacements essayes a blanc, n146-lac-state.json), une colonne chacun 6 m devant la sortie (nord)
// jusqu'a 100 m ; sommets relies ; conduite le long de v -6 a 100 m, derivations vers les jonctions d'arrivee d'eau
// (poutres bas / haut, rotors bas / haut)
const LAC = PRE + 'FGWaterVolume136_0';
const EAU = { Z: 100, V: -6, EXT: [['e1', -396, 5, 0], ['e2', -421, 23, 0]] };
const DEB = { NS: { S: 'Connection0', N: 'Connection1', H: 'Connection2', B: 'Connection3' }, EO: { O: 'Connection0', E: 'Connection1', H: 'Connection2', B: 'Connection3' } };
const SPOTS = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'n146-lac-state.json'), 'utf8'));

// --- piles (pile.js, montage de N68) : rotors : vis 2 x 10 (v -50 / -62, 124 m, dos a l'est : arrivee du fer a u + 23,
// collecteur vers l'exterieur), rotors 1 x 5 (v -110, au bout de la bande, sous la sortie des toles ; 128 m, arrivees en
// mode ascenseur sous le pied, dos a l'ouest : toles et vis de ce cote) ; poutres : acier compacte 2 x 12 fonderies (v -14
// / -30, minerai + charbon compacte), poutres 1 x 2 fonderies (v -54, acier + beton), 124 m, dos a l'est
const ROTOR = 'Recipe_Alternate_CopperRotor_C', SCREW = 'Recipe_Alternate_Screw_C', ACIER = 'Recipe_Alternate_IngotSteel_2_C', POUTRE = 'Recipe_Alternate_SteelBeam_Molded_C';
const deuxRangs = (piles, pas, h, ly = 18) => { const lx = (k) => (k - (piles - 1) / 2) * pas, K = [...Array(piles).keys()]; return [...K.map((k) => [lx(k), ly, 0]), ...K.map((k) => [lx(k) + 4, ly, h])]; };
const sensLx = (dos, dirV) => ((dos === 'x') === (dirV > 0) ? '+lx' : '-lx');
function poteauHaut(b, v) {
  const gr = groupes(b, 'haut'), vs = gr.map((kk, g) => (g === 0 ? vk(b, kk[0]) : kk.reduce((s, k) => s + vk(b, k), 0) / kk.length));
  let g = 0; vs.forEach((x, i) => { if (Math.abs(x - v) < Math.abs(vs[g] - v)) g = i; });
  return b.nom + ' poteau haut ' + g;
}
function pilesDe(b) {
  const s = b.sens;
  const P_ = (pile, recette, v, piles, etages, pas, esp, dos, dessus, arrivees, coll, cad, poteaux) => ({ pile, nom: 'n146-' + b.nom + '-' + pile, recette, v, piles, etages, pas, esp, dos, dessus,
    arrivees: arrivees.map(([entree, hauteur, dirV, mode]) => Object.assign({ entree, hauteur, sens: sensLx(dos, dirV) }, mode ? { mode } : {})), coll: sensLx(dos, coll), cad, poteaux, reseau: poteauHaut(b, v) });
  if (b.nom === 'rotors') return [
    P_('vis', SCREW, s * 56, 2, 10, 12, 7, 'x', 124, [['Input0', 1, s]], s, (ROTORS * 52) / 3 / (20 * 50), deuxRangs(2, 12, 35)),
    // (toles par l'exterieur : arrivee 0 vers l'epine, tete tournee vers l'exterieur ; vis par l'epine : arrivee 1 vers
    // l'exterieur)
    P_('rotors', ROTOR, s * 110, 1, 5, 16, 10, '-x', 128, [['Input0', -6, -s, 'ascenseur'], ['Input1', 6, s, 'ascenseur']], s, ROTORS / (5 * 11.25)),
  ];
  return [
    P_('acier', ACIER, s * 22, 2, 12, 16, 10, 'x', 124, [['Input0', 2, s], ['Input1', 6, s]], s, 172.8 / (24 * 10), deuxRangs(2, 16, 60, 22)),
    P_('poutres', POUTRE, s * 54, 1, 2, 16, 10, 'x', 124, [['Input0', 2, s], ['Input1', 6, s]], s, 64.8 / (2 * 45)),
  ];
}

const PHASES = {
  // node n146.js piles [etapes] [--bande <nom>] [--pile <nom>]
  async piles() {
    const { execFileSync } = require('child_process');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'machines,raccords,branches,ascenseurs,arrivees,collecteur,recettes,courant').split(',');
    const seule = opt('pile');
    for (const b of bandes()) for (const p of pilesDe(b)) {
      if (seule && p.pile !== seule) continue;
      const o = W(b.u, p.v, 0), res = A(p.reseau);
      if (!res && !DRY) throw new Error(b.nom + ' ' + p.pile + ' : poteau ' + p.reseau + ' absent (phase courant)');
      const cfg = { nom: p.nom, recette: p.recette, plateforme: { origine: { x: o.x, y: o.y }, cap: 0, dessus: p.dessus * 100 }, dos: p.dos, centre: [0, 0],
        piles: p.piles, etages: p.etages, pas: p.pas, espacement: p.esp, enLAir: true, arrivees: p.arrivees, collecteur: { sens: p.coll }, reseau: res || 'PLAN' };
      if (p.poteaux) cfg.poteaux = p.poteaux;
      const file = path.join(__dirname, cfg.nom + '-config-state.json');
      fs.writeFileSync(file, JSON.stringify(cfg, null, 1));
      const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:pile-' + p.pile].join(',') });
      for (const e of etapes) {
        let out;
        try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile.js'), e, '--config', file].concat(DRY ? ['--dry'] : []), { encoding: 'utf8', maxBuffer: 64 << 20, env }); }
        catch (err) { out = String(err.stdout || '') + String(err.stderr || ''); if (!(err.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log((p.nom + ' ' + e).padEnd(36), 'ECHEC', out.split('\n').filter((l) => l.trim()).slice(-3).join(' / ')); throw new Error(p.nom + ' ' + e); } }
        const bad = out.split('\n').filter((l) => /NON|ECHEC|BLOQUANT|REFUSE/.test(l));
        console.log((p.nom + ' ' + e).padEnd(36), bad.length ? bad.slice(0, 3).join(' / ') : 'ok');
      }
    }
  },
  // raccords internes (trajet-lib ; positions relues en jeu) :
  //  - fer : lingots du bas (k0) -> 10 m vers l'epine -> a l'est -> colonne a l'aplomb de l'arrivee des vis -> tete ;
  //  - cuivre : lingots du bas (k7, vers l'exterieur) -> 13 m -> colonne jusqu'a 93 m -> dos de la tete des toles ;
  //  - toles : k6 (vers l'exterieur) -> relais 17 m plus loin -> colonne 3 m a l'est jusqu'a l'arrivee 0 des rotors -> tete
  //    (par l'exterieur) ;
  //  - vis : collecteur -> colonne descendante 3 m devant (118 m) -> relais a l'aplomb de l'arrivee 1 des rotors -> tete ;
  //  - acier : collecteur -> 7 m -> traversee a v -40 vers l'est -> relais au droit de l'arrivee 0 des poutres -> tete ;
  //  - beton : bas (k0) et haut (k0) -> fusionneur MB (v -44, 130 m) -> arrivee 1 des poutres.
  async raccords() {
    etiquettes(TAG, CIRC, 'role:raccord');
    const TM = require('./trajet-lib')({ P, call, REC });
    const P3 = (x, y, z) => ({ x: Math.round(x), y: Math.round(y), z: Math.round(z) });
    const loc = async (a, nom) => (await call('connections', a)).find((c) => c.name === nom).location;
    const fait = (key) => !!(st.links[key + ' > fin'] || st.links[key]);
    const ps = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, 'n146-' + n + '-pile-state.json'), 'utf8')).parts;
    const tete = async (n, f) => { for (const [k, a] of Object.entries(ps(n))) if (new RegExp('^arrivee ' + f + ' pile').test(k)) { const c = (await call('connections', a)).find((x) => x.name === 'Input1' && !x.connected); if (c) return { a, l: c.location }; } return null; };
    const sortie = async (n) => { for (const [k, a] of Object.entries(ps(n))) if (/^collecteur pile/.test(k)) { const c = (await call('connections', a)).find((x) => x.name === 'Output1' && !x.connected); if (c) return { a, l: c.location }; } return null; };
    // fer
    if (!fait('fer vers vis')) {
      const m = A('rotors bas lingots fer 0'), o = await loc(m, 'Output1'), h = await tete('rotors-vis', 0), vF = o.y + 1000;
      await TM.trajet('fer vers vis', m, 'S', [P3(o.x, vF, o.z), P3(h.l.x - 300, vF, o.z), { col: true, x: Math.round(h.l.x), y: Math.round(vF), z: Math.round(h.l.z) }], h.a, 'S');
    }
    // cuivre -> toles
    if (!fait('cuivre vers toles')) {
      const m = A('rotors bas lingots cuivre 7'), o = await loc(m, 'Output1'), t = A('rotors haut lingots cuivre tete'), tl = await loc(t, 'Input1');
      await TM.trajet('cuivre vers toles', m, 'N', [P3(o.x, o.y - 1300, o.z), { col: true, x: Math.round(o.x), y: Math.round(o.y - 1600), z: Math.round(tl.z) }], t, 'N');
    }
    // toles -> rotors (arrivee 0)
    if (!fait('toles vers rotors')) {
      const m = A('rotors haut toles 6'), o = await loc(m, 'Output1'), h = await tete('rotors-rotors', 0), yR = h.l.y - 1300;
      await TM.trajet('toles vers rotors', m, 'N', [P3(o.x, yR, o.z), { col: true, x: Math.round(h.l.x), y: Math.round(yR), z: Math.round(h.l.z) }], h.a, 'N');
    }
    // vis -> rotors (arrivee 1)
    if (!fait('vis vers rotors')) {
      const c = await sortie('rotors-vis'), h = await tete('rotors-rotors', 1), yL = c.l.y - 300;
      await TM.trajet('vis vers rotors', c.a, 'N', [{ col: true, x: Math.round(c.l.x), y: Math.round(yL), z: Math.round(h.l.z) }, P3(h.l.x, yL, h.l.z)], h.a, 'S');
    }
    // acier -> poutres (arrivee 0)
    if (!fait('acier vers poutres')) {
      const c = await sortie('poutres-acier'), h = await tete('poutres-poutres', 0), yA = c.l.y - 700;
      await TM.trajet('acier vers poutres', c.a, 'N', [P3(c.l.x, yA, c.l.z), P3(h.l.x, yA, c.l.z)], h.a, 'S');
    }
    // beton -> MB -> poutres (arrivee 1)
    if (!fait('beton MB > poutres')) {
      const h = await tete('poutres-poutres', 1), yM = h.l.y + 1100;
      const MB = await P.build('beton MB', REC.merger, P3(h.l.x, yM, h.l.z), -90, AIR);
      if (!fait('beton bas vers MB')) {
        const m = A('poutres bas beton 0'), o = await loc(m, 'Output1'), y1 = o.y - 500;
        await TM.trajet('beton bas vers MB', m, 'N', [P3(o.x, y1, o.z), { col: true, x: Math.round(o.x + 300), y: Math.round(y1), z: Math.round(h.l.z) }, P3(h.l.x, y1, h.l.z)], MB, 'S');
      }
      if (!fait('beton haut vers MB')) {
        const m = A('poutres haut beton 0'), o = await loc(m, 'Output1');
        await TM.trajet('beton haut vers MB', m, 'N', [P3(o.x, yM, o.z), { col: true, x: Math.round(o.x + 300), y: Math.round(yM), z: Math.round(h.l.z) }], MB, 'O');
      }
      await TM.lien('beton MB > poutres', MB, 'N', h.a, 'S');
    }
  },
  // fer : foreuse Mk3 250 % sur N148E274 (BP_ResourceNode207, pur, sortie au sud) -> colonne jusqu'a 61 m -> relais (69 ;
  // 6) -> le long de v 6 vers l'ouest (au sud de la conduite d'eau, a l'ecart de la tour de l'observatoire) -> repartiteur
  // F1 (-58 ; 6) : nord -> tete du fer des rotors (bas, par l'epine) ; tout droit -> relais (-106 ; 6) -> colonne a u -109
  // jusqu'a l'arrivee 0 (minerai) de l'acier compacte -> tete. Courant : poteau du circuit le plus proche.
  async fer() {
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:Iron:N148E274>N146E267');
    const { execFileSync } = require('child_process');
    const fsf = path.join(__dirname, 'foreuses-n146-state.json');
    if (!fs.existsSync(fsf) || !JSON.parse(fs.readFileSync(fsf, 'utf8'))['207']) {
      const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:minerai'].join(',') });
      let out;
      try { out = execFileSync(process.execPath, [path.join(__dirname, 'foreuses.js'), '207@90', '--nom', 'n146'].concat(DRY ? ['--dry'] : []), { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 << 20, env }); }
      catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); if (!(e.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log(out.split('\n').slice(-6).join('\n')); throw new Error('foreuse 207'); } }
      console.log(out.split('\n').filter((l) => l.trim()).slice(-3).join('\n'));
    }
    if (DRY) return;
    const f = JSON.parse(fs.readFileSync(fsf, 'utf8'))['207'];
    const TM = require('./trajet-lib')({ P, call, REC });
    const P3 = (x, y, z) => ({ x: Math.round(x), y: Math.round(y), z: Math.round(z) });
    const z = 6100, y6 = Math.round(G.y + 600);
    const tR = A('rotors bas minerai fer tete');
    const F1 = await P.build('fer F1', REC.splitter, P3(G.x - 5800, y6, z), 180, AIR);
    // (relais tous les 46 m au plus entre les points ; dernier point a 28 m de F1)
    await TM.trajet('fer foreuse > F1', f.foreuse, 'S', [{ col: true, x: Math.round(f.sortie.x), y: Math.round(f.sortie.y + 300), z, sortie: 'S' }, P3(f.sortie.x, y6, z), P3(G.x - 3000, y6, z)], F1, 'E');
    await TM.lien('fer F1 > rotors', F1, 'N', tR, 'S');
    // acier : tete de l'arrivee 0 (minerai)
    const ps = JSON.parse(fs.readFileSync(path.join(__dirname, 'n146-poutres-acier-pile-state.json'), 'utf8')).parts;
    let h = null;
    for (const [k, a] of Object.entries(ps)) if (/^arrivee 0 pile/.test(k)) { const c = (await call('connections', a)).find((x) => x.name === 'Input1' && !x.connected); if (c) h = { a, l: c.location }; }
    if (h) await TM.trajet('fer F1 > acier', F1, 'O', [P3(h.l.x + 300, y6, z), { col: true, x: Math.round(h.l.x), y: y6, z: Math.round(h.l.z) }], h.a, 'S');
    await relier(f.foreuse, 'foreuse 207');
    const m = await call('machine', f.foreuse);
    console.log('foreuse 207'.padEnd(44), m.power && m.power.hasPower ? 'alimentee, circuit ' + m.power.circuitId : 'SANS COURANT');
  },
  // cuivre (38,4 /min, Copper:N162E253>N146E267) : trop-plein de la ligne « cuivre sud » de N196 (foreuse N162, gisement
  // normal 600 /min) : repartiteur intelligent insere au tiers de son premier convoyeur (colonne de la foreuse -> relais 1),
  // tout droit (N196) en « tout », sortie laterale vers le sud-est (N146) en « trop-plein » ; relais 20 m dans l'axe de la
  // sortie, relais au nord de la tete (-58 ; -160 ; 60 m), tete du cuivre des rotors par le nord
  async cuivre() {
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:Copper:N162E253>N146E267');
    const TM = require('./trajet-lib')({ P, call, REC });
    const P3 = (x, y, z) => ({ x: Math.round(x), y: Math.round(y), z: Math.round(z) });
    const tC = A('rotors bas minerai cuivre tete'), tl = (await call('connections', tC)).find((c) => c.name === 'Input1').location;
    let SI = st.actors['cuivre SI'];
    if (!SI) {
      const s196 = JSON.parse(fs.readFileSync(path.join(__dirname, 'n196-minerai-state.json'), 'utf8')), belt = s196.links['cuivre sud > 1'];
      const cs = await call('connections', belt), a0 = cs.find((c) => c.name === 'ConveyorAny0').location, a1 = cs.find((c) => c.name === 'ConveyorAny1').location;
      const at = P3(a0.x + (a1.x - a0.x) * 0.35, a0.y + (a1.y - a0.y) * 0.35, a0.z + (a1.z - a0.z) * 0.35);
      const r = await call('buildAim', REC.smart, { x: at.x, y: at.y, z: at.z + 300 }, at, { onActor: belt, dryRun: DRY });
      P.report('cuivre SI', r);
      if (DRY) return;
      SI = st.actors['cuivre SI'] = r.actor; save();
    }
    // sortie laterale libre tournee vers la tete ; regles : tout droit en « tout », elle en « trop-plein »
    const cs = (await call('connections', SI)).filter((c) => c.direction === 'output');
    const sl = (await call('pose', SI)).location, d = { x: tl.x - sl.x, y: tl.y - sl.y }, nd = Math.hypot(d.x, d.y);
    const lat = cs.filter((c) => c.name !== 'Output1').sort((p, q) => (q.normal.x * d.x + q.normal.y * d.y) - (p.normal.x * d.x + p.normal.y * d.y))[0];
    const idx = { Output1: 0, Output2: 1, Output3: 2 };
    if (!st.links['cuivre SI regles']) {
      const r = await call('smartRules', SI, [{ item: 'any', output: 0 }, { item: 'overflow', output: idx[lat.name] }]);
      st.links['cuivre SI regles'] = true; save();
      console.log('cuivre SI regles'.padEnd(44), JSON.stringify(r.rules || r).slice(0, 120));
    }
    const n = { x: lat.normal.x, y: lat.normal.y };
    console.log('cuivre SI'.padEnd(44), short(SI), lat.name, 'vers (' + n.x.toFixed(2) + ' ; ' + n.y.toFixed(2) + ')', Math.round(nd / 100), 'm de la tete');
    await TM.trajet('cuivre vers rotors', SI, n, [P3(lat.location.x + 2000 * n.x, lat.location.y + 2000 * n.y, lat.location.z), P3(tl.x, tl.y - 3100, lat.location.z)], tC, 'N', { diag: true });
  },
  // calcaire (172,8 /min, Stone:N165E237>N146E267) : trop-plein de la ligne du calcaire de N165 pour le nucleaire (foreuse
  // impure, 300 /min) : repartiteur intelligent au milieu de son premier convoyeur (vers le sud), tout droit (nucleaire) en
  // « tout », sortie est (N146) en « trop-plein » ; colonne jusqu'a 65 m, a l'est le long de v -157, au sud le long de
  // u -160 (entre la bande des poutres et le futur cablage 0), repartiteur L1 (-146 ; -5) : nord -> tete du bas ; tout droit
  // -> colonne a u -118 jusqu'a 93 m -> tete du haut
  async calcaire() {
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:Stone:N165E237>N146E267');
    const TM = require('./trajet-lib')({ P, call, REC });
    const P3 = (x, y, z) => ({ x: Math.round(x), y: Math.round(y), z: Math.round(z) });
    const U = (u) => G.x + 100 * u, V = (v) => G.y + 100 * v, z = 6500;
    let SI = st.actors['calcaire SI'];
    if (!SI) {
      const s = JSON.parse(fs.readFileSync(path.join(__dirname, 'nuke-n192-couloir-plaine-state.json'), 'utf8')), belt = s.links['calcaire N165 > 0'];
      const cs = await call('connections', belt), a0 = cs.find((c) => c.name === 'ConveyorAny0').location, a1 = cs.find((c) => c.name === 'ConveyorAny1').location;
      const at = P3((a0.x + a1.x) / 2, (a0.y + a1.y) / 2, (a0.z + a1.z) / 2);
      const r = await call('buildAim', REC.smart, { x: at.x, y: at.y, z: at.z + 300 }, at, { onActor: belt, dryRun: DRY });
      P.report('calcaire SI', r);
      if (DRY) return;
      SI = st.actors['calcaire SI'] = r.actor; save();
    }
    const est = (await call('connections', SI)).filter((c) => c.direction === 'output' && c.name !== 'Output1').sort((p, q) => q.normal.x - p.normal.x)[0];
    if (!st.links['calcaire SI regles']) {
      const r = await call('smartRules', SI, [{ item: 'any', output: 0 }, { item: 'overflow', output: { Output2: 1, Output3: 2 }[est.name] }]);
      st.links['calcaire SI regles'] = true; save();
      console.log('calcaire SI regles'.padEnd(44), JSON.stringify(r.rules || r).slice(0, 120));
    }
    const y0 = est.location.y;
    const L1 = await P.build('calcaire L1', REC.splitter, P3(U(-146), V(-5), z), 0, AIR);
    await TM.trajet('calcaire vers L1', SI, 'E', [{ col: true, x: Math.round(est.location.x + 300), y: Math.round(y0), z, sortie: 'E' }, P3(U(-160), y0, z), P3(U(-160), V(-5), z)], L1, 'O');
    await TM.lien('calcaire L1 > bas', L1, 'N', A('poutres bas calcaire tete'), 'S');
    const tH = A('poutres haut calcaire tete'), th = (await call('connections', tH)).find((c) => c.name === 'Input1').location;
    await TM.trajet('calcaire L1 > haut', L1, 'E', [P3(th.x - 300, V(-5), z), { col: true, x: Math.round(th.x), y: Math.round(V(-5)), z: Math.round(th.z) }], tH, 'S');
  },
  async cadencesPiles() {
    for (const b of bandes()) for (const p of pilesDe(b)) {
      const f = path.join(__dirname, p.nom + '-pile-state.json'), s = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
      for (const [k, a] of Object.entries(s.machines || {})) {
        if (DRY || st.links['cadence ' + p.nom + ' ' + k]) continue;
        await call('setClock', a, p.cad);
        st.links['cadence ' + p.nom + ' ' + k] = p.cad; save();
      }
      console.log(('cadence ' + p.nom).padEnd(44), Math.round(p.cad * 10000) / 100, '%');
    }
  },
  // extracteurs (250 %), colonnes (pied 6 m devant la sortie, au nord ; sommet EO a 100 m), sommets relies, conduite vers
  // l'est, derivations ; node n146.js eau [--dry]
  async eau() {
    etiquettes(TAG, CIRC, 'role:eau');
    const z = EAU.Z * 100;
    const tops = [];
    for (const [id, u, v, mol] of EAU.EXT) {
      const key = 'eau extracteur ' + id;
      if (!st.actors[key]) {
        const s = SPOTS().find((q) => q.u === u && q.v === v);
        const b = await call('bounds', LAC), top = b.location.z + b.max.z, p = W(u, v, 0);
        const r = await call('buildAim', REC.extractor, { x: p.x, y: p.y, z: top + 2000 }, { x: p.x, y: p.y, z: top - (s ? s.vise : 150) }, { dryRun: DRY, onActor: LAC, scrollRotation: mol });
        P.report(key, r);
        if (r.built) { st.actors[key] = r.actor; save(); }
      }
      const a = st.actors[key];
      let o = { x: G.x + 100 * u, y: G.y + 100 * (v - 4.6), z: 3100 };
      if (a && !DRY) {
        if (!st.links['recette ' + key]) { await call('addShards', a, 3); await call('setClock', a, 2.5); st.links['recette ' + key] = true; save(); }
        const c = (await call('connections', a)).find((k) => k.name === 'FGPipeConnectionFactory');
        if (c.normal.y > -0.9) throw new Error(key + ' : sortie tournee vers ' + JSON.stringify(c.normal));
        o = c.location;
      }
      const x = Math.round(o.x), y = Math.round(o.y - 600), z0 = Math.round(o.z);
      const pied = await P.debout('eau ' + id + ' pied', { x, y, z: z0 }, 'NS');
      await P.link('eau ' + id + ' sortie', REC.pipe, a, 'FGPipeConnectionFactory', pied, DEB.NS.S);
      const n = Math.ceil((z - z0) / 4500) - 1;
      let bas = pied;
      for (let i = 1; i <= n; i++) { const r = await P.debout('eau ' + id + ' ' + i, { x, y, z: Math.round(z0 + ((z - z0) * i) / (n + 1)) }, 'NS'); await P.link('eau ' + id + ' > ' + i, REC.pipe, bas, DEB.NS.H, r, DEB.NS.B); bas = r; }
      const som = await P.debout('eau ' + id + ' sommet', { x, y, z }, 'EO');
      await P.link('eau ' + id + ' > sommet', REC.pipe, bas, DEB.NS.H, som, DEB.EO.B);
      tops.push({ id, som, x, y });
    }
    // e2 (a l'ouest) -> e1 (cote ouest), e1 (cote est) -> conduite
    await P.link('eau e2 > e1', REC.pipe, tops[1].som, DEB.EO.E, tops[0].som, DEB.EO.O);
    const yC = Math.round(G.y + 100 * EAU.V);
    const ders = [];
    for (const b of BANDES) for (const [f, F] of Object.entries(FLOORS)) ders.push({ u: b.u + SIDE * F.cote, b, f });
    ders.sort((p, q) => p.u - q.u);
    let prev = tops[0].som, prevCon = DEB.EO.E, prevU = (tops[0].x - G.x) / 100;
    for (const d of ders) {
      // relais tous les 48 m au plus, jonction de derivation au droit de l'arrivee
      const nR = Math.ceil((d.u - prevU) / 48) - 1;
      for (let i = 1; i <= nR; i++) {
        const uR = prevU + ((d.u - prevU) * i) / (nR + 1), key = 'eau conduite ' + Math.round(uR);
        const j = await P.build(key, REC.junction, { x: Math.round(G.x + 100 * uR), y: yC, z }, 0, AIR);
        await P.link(key + ' <', REC.pipe, prev, prevCon, j, 'Connection0');
        prev = j; prevCon = 'Connection1';
      }
      const key = 'eau derivation ' + d.b.nom + ' ' + d.f, j = await P.build(key, REC.junction, { x: Math.round(G.x + 100 * d.u), y: yC, z }, 0, AIR);
      await P.link(key + ' <', REC.pipe, prev, prevCon, j, 'Connection0');
      await P.link(key + ' > arrivee', REC.pipe, j, d.b.sens < 0 ? 'Connection3' : 'Connection2', A(d.b.nom + ' ' + d.f + ' eau arrivee'), d.b.sens < 0 ? 'Connection2' : 'Connection3');
      prev = j; prevCon = 'Connection1'; prevU = d.u;
    }
  },
  async eauPompes() {
    etiquettes(TAG, CIRC, 'role:eau');
    for (const [id] of EAU.EXT) {
      const pied = A('eau ' + id + ' pied'); if (!pied || DRY) continue;
      const l = (await call('pose', pied)).location;
      await P.pompesColonne('eau ' + id + ' colonne', { x: Math.round(l.x), y: Math.round(l.y) }, Math.round(l.z), Math.round(l.z) + 1000, EAU.Z * 100);
    }
  },
  // un poteau a 60 m entre les deux colonnes (extracteurs, pompes), relie au circuit principal
  async eauCourant() {
    etiquettes(TAG, CIRC, 'role:courant');
    if (DRY) return;
    const p1 = (await call('pose', A('eau e1 pied'))).location, p2 = (await call('pose', A('eau e2 pied'))).location;
    const pole = await P.build('eau poteau', REC.pole, { x: Math.round((p1.x + p2.x) / 2 + 500), y: Math.round((p1.y + p2.y) / 2), z: 6000 }, 0, AIR);
    const pieces = Object.keys(st.actors).filter((k) => /^eau extracteur /.test(k) || /^eau e\d colonne pompe /.test(k)).map((k) => st.actors[k]);
    await P.cables(pieces.map((p) => [pole, p]), () => 'eau poteau');
    await relier(pole, 'eau');
    console.log('eau courant'.padEnd(44), 'circuit', (await call('power', pole)).circuitId);
  },
  async raffineries() {
    etiquettes(TAG, CIRC, 'role:raffinerie');
    for (const b of bandes()) for (const [f, F] of Object.entries(FLOORS)) for (const k of ks(b, f)) await P.build(b.nom + ' ' + f + ' raffinerie ' + k, REC.refinery, W(b.u, vk(b, k), F.z), F.cap);
  },
  async recettes() {
    for (const b of bandes()) {
      for (const f of Object.keys(FLOORS)) for (const k of ks(b, f)) {
        const key = b.nom + ' ' + f + ' raffinerie ' + k, a = st.actors[key], fam = b.fam(f, k);
        if (!a || DRY || st.links['recette ' + key]) continue;
        const r = await call('setRecipe', a, RECETTE[fam]);
        await call('setClock', a, b.cad[fam]);
        st.links['recette ' + key] = r.recipe || true; save();
      }
      console.log(('recettes ' + b.nom).padEnd(44), Object.entries(b.cad).map(([fam, c]) => fam + ' ' + Math.round(c * 1000) / 10 + ' %').join(', '));
    }
  },
  // entrees (repartiteurs + tete), sorties (fusionneurs), eau (jonctions + arrivee) ; sens de chaque segment donne par ses
  // positions
  async lignes() {
    etiquettes(TAG, CIRC, 'role:ligne');
    for (const b of bandes()) for (const [f, F] of Object.entries(FLOORS)) {
      const uE = b.u + SIDE * F.cote, uS = b.u - SIDE * F.cote;
      const versRef = F.cote < 0 ? 'E' : 'O', versRefS = versRef === 'E' ? 'O' : 'E';
      const nom = (x) => b.nom + ' ' + f + ' ' + x;
      for (const sg of b.seg[f]) {
        const [ent, sor] = MATIERE[sg.fam];
        const fe = sensV(b, sg.ent), capE = fe > 0 ? 90 : -90, fs_ = sensV(b, sg.sor), capS = fs_ > 0 ? 90 : -90;
        const S = (k) => A(nom(ent + ' ' + k));
        for (const k of sg.ent) await P.build(nom(ent + ' ' + k), REC.splitter, W(uE, vk(b, k) + F.dv, F.z + 1), capE);
        const tete = await P.build(nom(ent + ' tete'), REC.merger, W(uE, vk(b, sg.ent[0]) + F.dv - 14 * fe, F.z + 1), capE);
        await P.link(nom(ent + ' tete > ' + sg.ent[0]), REC.belt, tete, 'Output1', S(sg.ent[0]), 'Input1');
        for (let i = 1; i < sg.ent.length; i++) await P.link(nom(ent + ' ' + sg.ent[i - 1] + ' > ' + sg.ent[i]), REC.belt, S(sg.ent[i - 1]), 'Output1', S(sg.ent[i]), 'Input1');
        for (const k of sg.ent) await P.link(nom(ent + ' > raffinerie ' + k), REC.belt, S(k), 'Output' + COTE[capE][versRef], ref(b, f, k), 'Input0');
        const M = (k) => A(nom(sor + ' ' + k));
        for (const k of sg.sor) await P.build(nom(sor + ' ' + k), REC.merger, W(uS, vk(b, k) + F.dv, F.z + 1), capS);
        for (const k of sg.sor) await P.link(nom('raffinerie ' + k + ' > ' + sor), REC.belt, ref(b, f, k), 'Output1', M(k), 'Input' + COTE[capS][versRefS]);
        for (let i = 1; i < sg.sor.length; i++) await P.link(nom(sor + ' ' + sg.sor[i - 1] + ' > ' + sg.sor[i]), REC.belt, M(sg.sor[i - 1]), 'Output1', M(sg.sor[i]), 'Input1');
      }
      // eau : jonctions a plat (0 ouest, 1 est, 2 sud, 3 nord) face a PipeInputFactory, arrivee 8 m avant la premiere
      // position (cote epine), chainees sur toutes les positions occupees de l'etage
      const kk = ks(b, f), J = (k) => A(nom('eau ' + k));
      for (const k of kk) await P.build(nom('eau ' + k), REC.junction, W(uE, vk(b, k) + F.dp, F.z + 5), 0);
      const ja = await P.build(nom('eau arrivee'), REC.junction, W(uE, vk(b, kk[0]) + F.dp - 8 * b.sens, F.z + 5), 0);
      const versExt = b.sens > 0 ? 'Connection2' : 'Connection3', versEpine = b.sens > 0 ? 'Connection3' : 'Connection2';
      await P.link(nom('eau arrivee > ' + kk[0]), REC.pipe, ja, versExt, J(kk[0]), versEpine);
      for (let i = 1; i < kk.length; i++) await P.link(nom('eau ' + kk[i - 1] + ' > ' + kk[i]), REC.pipe, J(kk[i - 1]), versExt, J(kk[i]), versEpine);
      for (const k of kk) await P.link(nom('eau > raffinerie ' + k), REC.pipe, J(k), F.cote < 0 ? 'Connection1' : 'Connection0', ref(b, f, k), 'PipeInputFactory');
    }
  },
  // poteaux : un pour 4 raffineries par etage, 10 m au-dela de la ligne des sorties (groupe 0 au droit de la premiere
  // position) ; chaine de l'etage, etages relies ; bande reliee au circuit principal (relais en l'air si besoin)
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    for (const b of bandes()) {
      for (const [f, F] of Object.entries(FLOORS)) {
        const gr = groupes(b, f);
        for (const [g, kk] of gr.entries()) {
          const vm = g === 0 ? vk(b, kk[0]) : kk.reduce((s, k) => s + vk(b, k), 0) / kk.length;
          const Pp = await P.build(b.nom + ' poteau ' + f + ' ' + g, REC.pole, W(b.u - (SIDE + 10) * F.cote, vm, F.z), 0, AIR);
          if (!DRY) await P.cables(kk.map((k) => [Pp, ref(b, f, k)]), () => b.nom + ' poteau ' + f + ' ' + g);
        }
        if (!DRY) await P.cables(gr.slice(1).map((_, g) => [A(b.nom + ' poteau ' + f + ' ' + g), A(b.nom + ' poteau ' + f + ' ' + (g + 1))]), () => b.nom + ' chaine ' + f);
      }
      if (DRY) continue;
      await P.cables([[A(b.nom + ' poteau bas 0'), A(b.nom + ' poteau haut 0')]], () => b.nom + ' etages');
      await relier(A(b.nom + ' poteau bas 0'), b.nom);
      const pw = await call('power', A(b.nom + ' poteau bas 0'));
      console.log((b.nom + ' courant').padEnd(44), 'circuit', pw.circuitId);
    }
  },
  async bande() { for (const n of ['raffineries', 'recettes', 'lignes', 'courant']) { console.log('--- ' + n); await PHASES[n](); } },
  // --- sorties vers le nucleaire nord-est (hologramme n146-sorties, n146-sorties-plan.js) ------------------------------
  // node n146.js sorties [etapes] [--dry] ; etapes : relais,haute,descentes,canyon,tronc,entree,bloc (toutes par defaut)
  //  - relais : R1 des poutres (-146 ; -112 ; 125 m, nord) + convoyeur depuis le collecteur ; relais de descente (rotors
  //    (-248 ; -146 ; 129 m), poutres (-240 ; -142 ; 125 m), sortie a l'ouest) ; relais du bloc de S165 (rotors U1b, poutres
  //    PuB) ;
  //  - haute : pile n146-sorties (layouts/pile-n146-sorties.json), colonnes et convoyeurs ;
  //  - descentes : colonne d'ascenseurs 3 m a l'ouest de chaque relais de descente, bras du bas au nord, jusqu'a l'etage de
  //    la ligne a K39 (rotors e7, poutres e5) ;
  //  - canyon : lignes ajoutees au plan du canyon (K39 -> K0), poteaux, convoyeurs ; tronc : c6 a contre-sens (etages 14 /
  //    11), un convoyeur vers c0 de l'entree ; entree : c0 -> c4 (rotors) / c7 (poutres) -> relais du bloc ;
  //  - bloc : raccords de S165 (relais rotors U1b -> U1b arrivee 2, relais poutres PuB -> PuB arrivee 0).
  // Les lignes sont ecrites dans les plans de pile existants sans toucher aux autres (comme n196-minerai.js sortieStators).
  async sorties() {
    const SO = require('./n146-sorties-plan');
    const { execFileSync } = require('child_process');
    const { repere } = require('./repere');
    const LROT = 'rot:N146E267>N254E135', LPMO = 'pmo:N146E267>N254E135';
    const CS = 'circuit:n146-sorties';
    const RB = repere({ centre: { x: 134991, y: -254223 }, axe: 90, origine: { x: -86200, y: -254500 }, dz: 1700 });
    const PB = poseur({ fichier: path.join(__dirname, 'n146-bloc-state.json'), dry: DRY, nom: 'sorties N146 (bloc N192)', appel: RB.call });
    const CAPB = { E: 0, S: 90, O: 180, N: -90 };
    const TM = require('./trajet-lib')({ P, call, REC });
    const TB = require('./trajet-lib')({ P: PB, call: RB.call, REC });
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'relais,haute,descentes,canyon,tronc,entree,bloc').split(',');
    // essai a blanc : plans de pile copies dans un dossier temporaire (les lignes y sont ecrites pour le controle d'axe ;
    // les plans en service ne changent pas). Les etats de pile restent ceux de plans/ (lus seulement).
    const DOSSIER = DRY ? path.join(require('os').tmpdir(), 'n146-sorties-essai') : path.join(__dirname, 'layouts');
    if (DRY) { fs.mkdirSync(DOSSIER, { recursive: true }); for (const f of fs.readdirSync(path.join(__dirname, 'layouts')).filter((x) => /^pile-n(192|146)-.*\.json$/.test(x))) fs.copyFileSync(path.join(__dirname, 'layouts', f), path.join(DOSSIER, f)); }
    const lay = (f) => path.join(DOSSIER, f);
    const lire = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
    const ecrireLigne = (fichier, ligne) => {
      const L = JSON.parse(fs.readFileSync(lay(fichier), 'utf8')), i = L.lignes.findIndex((l) => l.id === ligne.id);
      if (i < 0) L.lignes.push(ligne); else L.lignes[i] = Object.assign(L.lignes[i], ligne);
      fs.writeFileSync(lay(fichier), JSON.stringify(L, null, 1) + '\n');
    };
    // pile-convoyeurs sur un plan (phase, ligne) ; sortie 9 de libuv sans erreur = fin normale
    const pile = (fichier, phase, ligne) => {
      const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CS, 'role:sortie'].join(',') });
      const args = [path.join(__dirname, 'pile-convoyeurs.js'), lay(fichier), phase].concat(ligne ? ['--ligne', ligne] : [], DRY && phase !== 'axe' && phase !== 'verifie' ? ['--dry'] : []);
      let out;
      try { out = execFileSync(process.execPath, args, { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 << 20, env }); }
      catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); if (!(e.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log(out.split('\n').filter((l) => l.trim()).slice(-8).join('\n')); throw new Error('pile ' + fichier + ' ' + phase + (ligne ? ' ' + ligne : '')); } }
      return out;
    };
    const resume = (fichier, phase, ligne) => { const o = pile(fichier, phase, ligne); console.log((fichier.replace(/^pile-|\.json$/g, '') + ' ' + phase + (ligne ? ' ' + ligne : '')).padEnd(44), o.split('\n').filter((l) => /NON|ECHEC|REFUS|BLOQUANT|COLONNE|VERS|TROP|CROISEMENT|probleme|libre|posees/.test(l)).slice(0, 8).join('\n' + ' '.repeat(45)) || 'ok'); return o; };
    // zone chargee le temps d'une pose loin du joueur (sources de streaming retirees ensuite)
    const Tr = require('./tracer');
    const enZone = async (box, f) => { const src = DRY ? [] : await Tr.loadArea(box); if (src.length) await new Promise((r) => setTimeout(r, 15000)); try { return await f(); } finally { if (src.length) await call('streamingSourceRemove', src); } };
    // entree libre d'une piece la plus tournee vers un point (monde)
    const entreeVers = async (a, vers) => {
      const p = (await call('pose', a)).location, d = { x: vers.x - p.x, y: vers.y - p.y }, n = Math.hypot(d.x, d.y) || 1;
      const cs = (await call('connections', a)).filter((c) => c.direction === 'input' && !c.connected).sort((u, w) => (w.normal.x * d.x + w.normal.y * d.y) - (u.normal.x * d.x + u.normal.y * d.y));
      if (!cs.length || (cs[0].normal.x * d.x + cs[0].normal.y * d.y) / n < 0.15) throw new Error(short(a) + ' : aucune entree libre tournee vers (' + Math.round(vers.x) + ' ; ' + Math.round(vers.y) + ')');
      return short(a) + '.' + cs[0].name;
    };
    const sortieLibre = async (a) => { const o = (await call('connections', a)).find((c) => c.direction === 'output' && !c.connected); if (!o) throw new Error(short(a) + ' : aucune sortie libre'); return short(a) + '.' + o.name; };
    const collecteur = (pileNom) => { const s = lire('n146-' + pileNom + '-pile-state.json'); return s.parts['collecteur pile 0']; };
    const canyon = JSON.parse(fs.readFileSync(lay('pile-n192-canyon.json'), 'utf8'));
    const zK39 = (e) => canyon.colonnes[39].base + 300 + 200 * (e - 1);
    // Etages (controle d'axe hors du jeu, 02/12/2026) : rotors sous les poutres de K39 au bloc (raccords entre piles sans
    // croisement) ; canyon 4 / 5 (l'etage 7 passait a 1 m sous l'eau de N196, 66 m, entre K31 et K32) ; tronc et entree 15 /
    // 16 (61 / 63 m) : aux etages 14 / 11 de S165, le raccord K0 -> c6 longeait le quartz (13) et les stators (12) a 1-2 m, et
    // le raccord c6 -> entree traversait l'ascenseur du soufre des cellules (37 -> 57 m, 16 m au sud de c6)
    const LIG = { rotors: { id: 'rotors-n146', plan: [LROT], haute: 3, canyon: 4, bloc: 15, entreeHaute: 0, sortieEntree: 4, relaisBloc: 'relais rotors U1b', descente: 'sortie rotors descente' },
      poutres: { id: 'poutres-n146', plan: [LPMO], haute: 1, canyon: 5, bloc: 16, entreeHaute: 2, sortieEntree: 7, relaisBloc: 'relais poutres PuB', descente: 'sortie poutres descente' } };
    // hauteur d'un etage du tronc / de l'entree dans le repere du bloc (pied 13 m du bloc)
    const zBloc = (e) => 1300 + 300 + 200 * (e - 1);
    const BOX_N192 = { x0: 120000, y0: -272000, x1: 160000, y1: -238000 };
    etiquettes(TAG, CS, 'role:sortie');

    // nord de N146 et colonne 39 du canyon, charges le temps de la pose quand le joueur est loin
    const BOX_N146 = { x0: 238000, y0: -168000, x1: 268000, y1: -150000 };
    if (etapes.includes('relais')) await enZone(BOX_N146, async () => {
      const z = (m) => m * 100;
      await P.build('sortie poutres R1', REC.merger, { ...SO.R1, z: z(125) }, -90, AIR);
      await P.build('sortie rotors descente', REC.merger, { ...SO.RR, z: z(129) }, 180, AIR);
      await P.build('sortie poutres descente', REC.merger, { ...SO.RP, z: z(125) }, 180, AIR);
      await TM.lien('sortie poutres > R1', collecteur('poutres-poutres'), 'N', A('sortie poutres R1'), 'S');
    });
    if (etapes.includes('relais')) {
      await enZone(BOX_N192, async () => {
        // positions des relais de S165, a la hauteur de la ligne
        await PB.build('relais rotors U1b', REC.merger, { x: -89300, y: -253305, z: zBloc(LIG.rotors.bloc) }, CAPB.O, AIR);
        await PB.build('relais poutres PuB', REC.merger, { x: -86400, y: -243695, z: zBloc(LIG.poutres.bloc) }, CAPB.E, AIR);
      });
    }
    if (etapes.includes('haute')) {
      // plan de la pile haute (monde, pied en l'air) : departs et arrivees relus en jeu
      const L = { nom: 'n146-sorties', colonnes: SO.COLS.map((c) => ({ x: c.x, y: c.y, base: SO.BASE * 100 })), lignes: [] };
      for (const k of ['rotors', 'poutres']) {
        const l = LIG[k], c3 = SO.COLS[3];
        const de = k === 'rotors' ? short(collecteur('rotors-rotors')) + '.Output1' : A('sortie poutres R1') ? await sortieLibre(A('sortie poutres R1')).catch(() => null) : null;
        const a = A(l.descente) ? await entreeVers(A(l.descente), c3).catch(() => null) : null;
        L.lignes.push({ id: l.id, etage: l.haute, entree: l.entreeHaute, sortie: 3, de, a, plan: l.plan });
      }
      // reprise : depart et arrivee deja raccordes, gardes du plan ecrit
      if (fs.existsSync(lay('pile-n146-sorties.json'))) { const old = JSON.parse(fs.readFileSync(lay('pile-n146-sorties.json'), 'utf8')); for (const l of L.lignes) { const o = old.lignes.find((x) => x.id === l.id); if (o) { l.de = l.de || o.de; l.a = l.a || o.a; } } }
      fs.writeFileSync(lay('pile-n146-sorties.json'), JSON.stringify(L, null, 1) + '\n');
      console.log('pile-n146-sorties.json'.padEnd(44), L.lignes.map((l) => l.id + ' e' + l.etage + ' c' + l.entree + '->c' + l.sortie + ' ' + l.de + ' -> ' + l.a).join(' | '));
      resume('pile-n146-sorties.json', 'axe');
      if (!DRY) await enZone(BOX_N146, async () => { resume('pile-n146-sorties.json', 'colonnes'); for (const k of ['rotors', 'poutres']) resume('pile-n146-sorties.json', 'convoyeurs', LIG[k].id); });
    }
    if (etapes.includes('descentes')) await enZone(BOX_N146, async () => {
      for (const k of ['rotors', 'poutres']) {
        const l = LIG[k], rel = A(l.descente), cle = 'sortie ' + k + ' colonne';
        if (!rel) { console.log(cle.padEnd(44), 'saute (relais absent)'); continue; }
        if (st.actors[cle]) { console.log(cle.padEnd(44), 'deja posee', short(st.actors[cle])); continue; }
        if (P.isPlan(rel)) { console.log(cle.padEnd(44), 'a poser apres le relais (essai) :', (zK39(l.canyon) / 100).toFixed(1), 'm a K39'); continue; }
        const o = (await call('connections', rel)).find((c) => c.direction === 'output');
        console.log(cle.padEnd(44), (o.location.z / 100).toFixed(1), '->', (zK39(l.canyon) / 100).toFixed(1), 'm', DRY ? '(essai)' : '');
        if (DRY) continue;
        st.actors[cle] = await TM.colonne(cle, rel, 'O', o.location.z, zK39(l.canyon), 'N'); save();
      }
    });
    if (etapes.includes('canyon')) {
      for (const k of ['rotors', 'poutres']) {
        const l = LIG[k], col = st.actors['sortie ' + k + ' colonne'];
        ecrireLigne('pile-n192-canyon.json', { id: l.id, etage: l.canyon, entree: 39, sortie: 0, de: col ? await sortieLibre(col).catch(() => (JSON.parse(fs.readFileSync(lay('pile-n192-canyon.json'), 'utf8')).lignes.find((x) => x.id === l.id) || {}).de || null) : null, a: 'pile:pile-n192-tronc.json', plan: l.plan });
        ecrireLigne('pile-n192-tronc.json', { id: l.id, etage: l.bloc, entree: 6, sortie: 6, sens: -1, de: 'pile:pile-n192-canyon.json', a: 'pile:pile-n192-entree.json', plan: l.plan });
      }
      await enZone({ x0: 150000, y0: -265000, x1: 252000, y1: -155000 }, async () => {
        resume('pile-n192-canyon.json', 'axe');
        if (!DRY) { resume('pile-n192-canyon.json', 'colonnes'); for (const k of ['poutres', 'rotors']) resume('pile-n192-canyon.json', 'convoyeurs', LIG[k].id); }
      });
    }
    if (etapes.includes('tronc') || etapes.includes('entree')) {
      const E = JSON.parse(fs.readFileSync(lay('pile-n192-entree.json'), 'utf8'));
      for (const k of ['rotors', 'poutres']) {
        const l = LIG[k], rel = PB.st.actors[l.relaisBloc];
        const old = E.lignes.find((x) => x.id === l.id);
        const a = old && old.a ? old.a : rel ? await entreeVers(rel, E.colonnes[l.sortieEntree]).catch((e) => { console.log(l.relaisBloc.padEnd(44), e.message); return null; }) : null;
        ecrireLigne('pile-n192-entree.json', { id: l.id, etage: l.bloc, entree: 0, sortie: l.sortieEntree, de: 'pile:pile-n192-tronc.json', a, plan: l.plan });
      }
      await enZone(BOX_N192, async () => {
        resume('pile-n192-tronc.json', 'axe');
        resume('pile-n192-entree.json', 'axe');
        if (DRY) return;
        if (etapes.includes('tronc')) for (const k of ['poutres', 'rotors']) resume('pile-n192-tronc.json', 'convoyeurs', LIG[k].id);
        if (etapes.includes('entree')) { resume('pile-n192-entree.json', 'colonnes'); for (const k of ['poutres', 'rotors']) resume('pile-n192-entree.json', 'convoyeurs', LIG[k].id); }
      });
    }
    if (etapes.includes('bloc')) {
      const tete = (nom, f) => lire('nuke-n192-' + nom + '-pile-state.json').parts['arrivee ' + f + ' pile 0'];
      await enZone(BOX_N192, async () => {
        // raccords de S165 (nuke-s165-couloir.js raccords bloc), a la hauteur des lignes
        const zr = zBloc(LIG.rotors.bloc), zp = zBloc(LIG.poutres.bloc);
        await TB.trajet('rotors U1b', PB.A('relais rotors U1b'), 'O', [{ x: -90800, y: -253305, z: zr }], tete('U1b', 2), 'O', { finLift: true });
        await TB.trajet('poutres PuB', PB.A('relais poutres PuB'), 'E', [{ x: -83400, y: -243695, z: zp }, { x: -80400, y: -243695, z: zp }], tete('PuB', 0), 'E', { finLift: true });
      });
      if (DRY) await PB.controle();
    }
  },
  // controle de bout en bout des sorties : chaque pile, puis les tetes du bloc
  async sortiesVerifie() {
    const { execFileSync } = require('child_process');
    for (const f of ['pile-n146-sorties.json', 'pile-n192-canyon.json', 'pile-n192-tronc.json', 'pile-n192-entree.json']) for (const id of ['rotors-n146', 'poutres-n146']) {
      let out; try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile-convoyeurs.js'), 'layouts/' + f, 'verifie', '--ligne', id], { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 << 20 }); } catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); }
      console.log((f.replace(/^pile-|\.json$/g, '') + ' ' + id).padEnd(36), out.split('\n').filter((l) => l.includes(id)).slice(-2).join(' / ') || out.split('\n').filter((l) => l.trim()).slice(-1)[0]);
    }
  },
  async verifie() {
    for (const b of bandes()) {
      let libres = 0, sans = 0, n = 0;
      for (const f of Object.keys(FLOORS)) for (const k of ks(b, f)) {
        const a = ref(b, f, k); if (!a) continue;
        n++;
        const m = await call('machine', a);
        if (!m.power || !m.power.hasPower) sans++;
        libres += (await call('connections', a)).filter((c) => !c.connected && c.name !== 'PipeOutputFactory').length;
      }
      console.log(b.nom.padEnd(12), 'raffineries', n, '| connecteurs libres', libres, '| sans courant', sans);
    }
  },
};

(async () => {
  const noms = (process.argv[2] || '').split(',').filter(Boolean);
  if (!noms.length || noms.some((n) => !PHASES[n])) { console.error('usage : node n146.js <' + Object.keys(PHASES).join('|') + '>[,...] [--bande <nom>] [--dry]'); process.exit(2); }
  for (const n of noms) { console.log('=== ' + n + (DRY ? ' (essai)' : '')); await PHASES[n](); }
  if (DRY) await P.controle();
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
