// Couloir S52 O76 -> S64 O145 -> S82 O153 du plan s-site1-cop-rf (utilisateur, 29/11/2026 : « pose l'uranium sans
// demarrer la foreuse on le fera en dernier »). Lignes du plan (node plan.js troncon S52O76 S64O145, S64O145 S82O153) :
//  - Uranium:S52O76>S165O195 (600, de S52 vers S82, puis la pile haute du couloir N80 -> S113 et S113) ;
//  - Gold:S82O153>S8O1 (1 200, de S82 vers S52, puis S14 / S8 ; gisement g300 sous c22 de la pile haute) ;
//  - Copper:S109O157>S62O101 et Copper:S113O160>S62O101 (300 + 252, de S82 vers S64, puis S56 / S62).
// Relief (base geo, 29/11) : plateau de S52 a 190-238 m sur 400 m, vallee de S64 (31 m), plateau de S82 (203-218 m). Une
// pile C a plat en l'air, pied 290 m comme la pile haute B (couloir-n80-s113.js), etages e1 or, e3 uranium, e5 cuivre (les
// etages de B pour l'uranium et le cuivre). C s'arrete a 25 m a l'est de c22 de B : sa ligne d'uranium finit dans la tete
// uranium de B, refaite a l'est de c22 (entree par l'est) ; sa ligne de cuivre part du bout cuivre de B, refait a l'est
// (sortie a l'est). Ce sont mes pieces, posees le 29/11 sans matiere (phase b-raccords).
// Uranium a S52 : gisement g516 (BP_ResourceNode598_0, normal, 191,5 m), foreuse posee en dernier au cap 180 (sortie a
// l'ouest) ; relais de pied 3 m devant sa sortie (entree laterale est libre), colonne d'ascenseurs jusqu'a l'etage 3, bras
// vers c0 ([[feedback-foreuses-uranium-dernier-moment]]).
// Phases : plan [--pose] | b-raccords | relais | u113 (bout uranium de B -> tete uranium du tronc de S113 par l'ouest) ;
// pile : node pile-convoyeurs.js layouts/pile-s52-s82.json axe|colonnes|convoyeurs|verifie ; puis plan.js propager.
// Etat : couloir-s52-s82-state.json (non versionne). Etiquettes : module:couloir-s52-s82, circuit:couloir-s52-s82, ligne:<cle>.
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'couloir-s52-s82-state.json'), dry: DRY, nom: 'couloir S52 -> S82', appel: call });
const TAG = 'module:couloir-s52-s82', CIRC = 'circuit:couloir-s52-s82';
const CAP = { E: 0, S: 90, O: 180, N: -90 };
const DIR = { E: { x: 1, y: 0 }, S: { x: 0, y: 1 }, O: { x: -1, y: 0 }, N: { x: 0, y: -1 } };
const K = { U: 'Uranium:S52O76>S165O195', OR: 'Gold:S82O153>S8O1', CU: ['Copper:S109O157>S62O101', 'Copper:S113O160>S62O101'] };
const lig = (...ks) => ks.flat().map((k) => 'ligne:' + k);

// --- geometrie (uu) ------------------------------------------------------------------------------------------------------
const PAS = 5000;
const C = { nom: 's52-s82', base: 29000, pts: [[-79500, 51400], [-144746, 64419], [-150500, 80800]] };
const zE = (e) => C.base + 300 + 200 * (e - 1);
function colonnes(pile) {
  const out = [{ x: pile.pts[0][0], y: pile.pts[0][1] }], som = [0];
  for (let k = 1; k < pile.pts.length; k++) {
    const [ax, ay] = pile.pts[k - 1], [bx, by] = pile.pts[k], n = Math.ceil(Math.hypot(bx - ax, by - ay) / PAS);
    for (let i = 1; i <= n; i++) out.push({ x: Math.round(ax + ((bx - ax) * i) / n), y: Math.round(ay + ((by - ay) * i) / n) });
    som.push(out.length - 1);
  }
  return { C: out, som };
}
const unit = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); return { x: dx / l, y: dy / l }; };
const sensA = (Cs, j) => unit(Cs[Math.max(0, j - 1)], Cs[Math.min(Cs.length - 1, j + 1)]);
// relais lateral a 10 m de l'axe du cote donne, decale de `le` m le long du sens de la pile (meme regle que couloir-n80-s113.js)
function lateral(G, j, cote, le) {
  const d = sensA(G.C, j), n1 = { x: d.y, y: -d.x }, n2 = { x: -d.y, y: d.x }, w = DIR[cote];
  const n = n1.x * w.x + n1.y * w.y > n2.x * w.x + n2.y * w.y ? n1 : n2;
  return { x: Math.round(G.C[j].x + 1000 * n.x + 100 * le * d.x), y: Math.round(G.C[j].y + 1000 * n.y + 100 * le * d.y) };
}
const GC = colonnes(C), FIN = GC.C.length - 1, S64 = GC.som[1];
// pile haute B du couloir N80 -> S113 : colonnes de son plan de pile, c22 = S82, pied 290 m
const LB = path.join(__dirname, 'layouts', 'pile-n80-s113-b.json');
const GB = { C: JSON.parse(fs.readFileSync(LB, 'utf8')).colonnes.map((c) => ({ x: c.x, y: c.y })) };
const B22 = 22, BFIN = GB.C.length - 1, zB = (e) => 29000 + 300 + 200 * (e - 1);
// gisement g516 (data/mapObjects.json) ; sortie future de la foreuse au cap 180 : 8 m a l'ouest, +1,6 m (releve sur la
// foreuse de g124, gisement -20,3 m, sortie -18,7 m) ; pied 3 m plus loin
const G516 = { x: -75893, y: 51637, z: 19146 };
const PIED = { x: G516.x - 1100, y: G516.y, z: G516.z + 160 };

// lignes de C (sens de la pile : de S52 vers S82) : id, etage, entree, sortie, cles du plan
const LIGNES = [['or', 1, FIN, 0, [K.OR]], ['uranium', 3, 0, FIN, [K.U]], ['cuivre', 5, FIN, S64, K.CU]];

function plan(refs) {
  const ref = (k) => refs[k] || 'couloir:s52-s82.' + k;
  const L = {
    or: { de: ref('tete or') + '.Output1', a: ref('bout or') + '.Input1' },
    uranium: { de: ref('colonne uranium') + '.ConveyorAny1', a: ref('B tete uranium') + '.Input1' },
    cuivre: { de: ref('B bout cuivre') + '.Output1', a: ref('bout cuivre') + '.Input1' },
  };
  return { nom: C.nom, colonnes: GC.C.map((c) => ({ x: c.x, y: c.y, base: C.base })), lignes: LIGNES.map(([id, e, ent, sor, ks]) => ({ id, etage: e, entree: ent, sortie: sor, de: L[id].de, a: L[id].a, plan: ks })) };
}
const refsReelles = () => {
  const r = Object.fromEntries(Object.entries(P.st.actors).map(([k, v]) => [k, short(String(v))]));
  const k = Object.keys(P.st.links).filter((x) => x.startsWith('uranium S52 1 ascenseur ')).sort().pop();
  if (k) r['colonne uranium'] = short(String(P.st.links[k]));
  return r; // tete uranium et bout cuivre de B : refaits par b-raccords, dans l'etat de ce script
};
const ecrire = (p) => { fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-' + C.nom + '.json'), JSON.stringify(p, null, 1) + '\n'); console.log('plan de pile : layouts/pile-' + C.nom + '.json'); };
const pileB = (...a) => execFileSync(process.execPath, [path.join(__dirname, 'pile-convoyeurs.js'), 'layouts/pile-n80-s113-b.json', ...a], { cwd: __dirname, stdio: 'inherit' });

const PHASES = {
  async plan() {
    let L = 0; for (let k = 1; k < C.pts.length; k++) L += Math.hypot(C.pts[k][0] - C.pts[k - 1][0], C.pts[k][1] - C.pts[k - 1][1]) / 100;
    console.log('pile', C.nom, Math.round(L), 'm,', GC.C.length, 'colonnes, pied', C.base / 100, 'm, S64 = c' + S64, '| tete uranium de B (est de c22)', JSON.stringify(lateral(GB, B22, 'E', -5)), '| bout cuivre de B', JSON.stringify(lateral(GB, B22, 'E', -10)), '| pied', JSON.stringify(PIED));
    if (!DRY) ecrire(plan(refsReelles()));
    if (process.argv.includes('--pose')) {
      const FRAME = { x: C.pts[0][0], y: C.pts[0][1], z: 0, axis: 0 }, UV = (p) => ({ u: (p.x - FRAME.x) / 100, v: (p.y - FRAME.y) / 100 });
      const blocs = [];
      for (let k = 1; k < C.pts.length; k++) {
        const a = { x: C.pts[k - 1][0], y: C.pts[k - 1][1] }, b = { x: C.pts[k][0], y: C.pts[k][1] }, d = unit(a, b), m = UV({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        blocs.push({ u: m.u, v: m.v, z: (zE(1) + zE(5)) / 200, lu: Math.hypot(b.x - a.x, b.y - a.y) / 200, lv: 1, lz: (zE(5) - zE(1)) / 200 + 1, yaw: (Math.atan2(d.y, d.x) * 180) / Math.PI });
      }
      blocs.push(Object.assign(UV({ x: PIED.x, y: PIED.y - 300 }), { z: (PIED.z + zE(3)) / 200, lu: 1.5, lv: 1.5, lz: (zE(3) - PIED.z) / 200, yaw: 0 }));
      const r = await call('ghost', blocs, { name: 'couloir-s52-s82', center: [0, 0], frame: FRAME });
      console.log('hologramme couloir-s52-s82 :', r.blocks, 'blocs, fige');
    }
  },
  // tete uranium et bout cuivre de B refaits a l'est de c22 ; lignes de B reposees par pile-convoyeurs.js
  async 'b-raccords'() {
    const SB = path.join(__dirname, 'couloir-n80-s113-state.json'), PSB = path.join(__dirname, 'pile-n80-s113-b-state.json');
    const sb = JSON.parse(fs.readFileSync(SB, 'utf8')), lb = JSON.parse(fs.readFileSync(LB, 'utf8'));
    const lu = lb.lignes.find((l) => l.id === 'uranium'), lc = lb.lignes.find((l) => l.id === 'cuivre');
    const tu = lateral(GB, B22, 'E', -5), bc = lateral(GB, B22, 'E', -10);
    console.log('tete uranium de B ->', JSON.stringify(tu), zB(3) / 100, 'm, cap O ; bout cuivre de B ->', JSON.stringify(bc), zB(5) / 100, 'm, cap E');
    if (DRY) return;
    // uranium : la ligne de B part de sa tete ; toute la ligne (4 troncons, sans matiere) est retiree puis reposee
    if (!P.st.actors['B tete uranium']) {
      pileB('retire', '--ligne', 'uranium');
      await call('dismantle', sb.actors['B tete uranium'], true);
      etiquettes('module:couloir-n80-s113', 'circuit:couloir-n80-s113', 'role:couloir', ...lig(K.U));
      const nt = await P.build('B tete uranium', REC.merger, { x: tu.x, y: tu.y, z: zB(3) }, CAP.O);
      sb.actors['B tete uranium'] = nt; lu.de = short(String(nt)) + '.Output1';
      fs.writeFileSync(SB, JSON.stringify(sb, null, 1) + '\n'); fs.writeFileSync(LB, JSON.stringify(lb, null, 1) + '\n');
    }
    // cuivre : la ligne de B finit dans son bout ; dernier troncon retire, bout refait
    if (!P.st.actors['B bout cuivre']) {
      const psb = JSON.parse(fs.readFileSync(PSB, 'utf8')), segs = psb.lignes.cuivre, last = segs[segs.length - 1];
      const fin = (await call('connections', last)).find((c) => c.name === 'ConveyorAny1');
      if (fin && fin.connected && String(fin.to).includes(short(String(sb.actors['B bout cuivre'])))) {
        await call('dismantle', last, true); segs.pop(); fs.writeFileSync(PSB, JSON.stringify(psb, null, 1));
      }
      await call('dismantle', sb.actors['B bout cuivre'], true);
      etiquettes('module:couloir-n80-s113', 'circuit:couloir-n80-s113', 'role:couloir', ...lig(K.CU));
      const nb = await P.build('B bout cuivre', REC.merger, { x: bc.x, y: bc.y, z: zB(5) }, CAP.E);
      sb.actors['B bout cuivre'] = nb; lc.a = short(String(nb)) + '.Input1';
      fs.writeFileSync(SB, JSON.stringify(sb, null, 1) + '\n'); fs.writeFileSync(LB, JSON.stringify(lb, null, 1) + '\n');
    }
    P.st.refaits = true; P.save();
    pileB('convoyeurs', '--ligne', 'uranium');
    pileB('convoyeurs', '--ligne', 'cuivre');
    pileB('verifie');
  },
  // relais de C (tete et bout de l'or, bout du cuivre a S64), pied et colonne de l'uranium a S52 (sans foreuse)
  async relais() {
    const T = require('./trajet-lib')({ P, call, REC });
    etiquettes(TAG, CIRC, 'role:couloir', ...lig(K.OR));
    const to = lateral(GC, FIN, 'E', 5), bo = lateral(GC, 0, 'S', -5), bc = lateral(GC, S64, 'N', -5);
    await P.build('tete or', REC.merger, { x: to.x, y: to.y, z: zE(1) }, CAP.O);
    await P.build('bout or', REC.merger, { x: bo.x, y: bo.y, z: zE(1) }, CAP.E);
    etiquettes(TAG, CIRC, 'role:couloir', ...lig(K.CU));
    await P.build('bout cuivre', REC.merger, { x: bc.x, y: bc.y, z: zE(5) }, CAP.N);
    // uranium : relais de pied (sortie au nord, entree laterale est pour la foreuse future), colonne jusqu'a l'etage 3,
    // bras a l'ouest vers c0
    etiquettes(TAG, CIRC, 'role:uranium-s52', ...lig(K.U));
    await T.trajet('uranium S52', null, 'O', [PIED, { x: PIED.x, y: PIED.y, z: zE(3) }], null, 'E');
    if (DRY) return;
    ecrire(plan(refsReelles()));
  },
  // bout uranium de B (fin, ouest, sortie a l'ouest) -> relais 8 m a l'ouest -> colonne jusqu'a 205 m -> au sud le long de
  // x -161 242 (sol 98-169 m) -> relais au droit de la tete uranium du tronc de S113 -> son entree ouest
  async u113() {
    const T = require('./trajet-lib')({ P, call, REC });
    etiquettes(TAG, CIRC, 'role:uranium-s113', ...lig(K.U));
    const sb = JSON.parse(fs.readFileSync(path.join(__dirname, 'couloir-n80-s113-state.json'), 'utf8')).actors;
    const S = require('./noeud-s113-state.json').actors, b = lateral(GB, BFIN, 'O', 5), x = b.x - 800;
    await T.trajet('uranium S113', sb['B bout uranium'], 'O', [{ x, y: b.y, z: zB(3) }, { x, y: b.y, z: 20500 }, { x, y: 92799, z: 20500 }], S['tete uranium'], 'O');
  },
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node couloir-s52-s82.js <' + Object.keys(PHASES).join('|') + '> [--dry] [--pose]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
