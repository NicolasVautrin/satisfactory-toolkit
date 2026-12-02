// Site voisin S181 O168 (plan s-site1-cop-rf : rotors 96 /min (48 pour S165 O195, 48 pour S222 O139), poutres moulees 64,8
// (S165), dissipateurs 36 (S222)), au point du plan sur la plaine cotiere, implantation validee le 28/11/2026 (hologramme
// « s181 » de s181-plan.js ; utilisateur : « go pour le montage »). Montage de la bande commune de S165 (nuke-s165-plaine.js),
// repere du bloc (x = 100 v - 86 200, y = -100 u - 254 500 ; hauteurs : monde - 17 m) : une rangee de 16 raffineries au pas
// de 12 m (v 253 a 433 m, axe u 110 m), en l'air au-dessus de la plaine sur deux etages, 20 m (cap 0 : entrees au sud,
// sorties au nord) et 52 m (cap 180 : entrees au nord, sorties au sud) ; lignes 14 m de part et d'autre de l'axe
// (convoyeurs +1 m, fluides +5 m). Cadences calees sur les debits du site :
//  - bas : k0-6 Pure Iron Ingot (91,4 % : 416 lingots pour les vis ; minerai de S180 O168 par la tete ouest), k7 libre
//    (tete du cuivre : minerai de S186 O172 venu du sud), k8-15 Pure Copper Ingot (100 % : 300 lingots) ; sorties vers
//    l'ouest (bouts libres en k0 et k8) ;
//  - haut : k0-13 Steamed Copper Sheet (95,2 % : 300 toles ; lingots du bas par la tete ouest), k14-15 Wet Concrete (72 % :
//    115,2 betons ; calcaire de S184 O151 par la tete est, cote nord) ; sorties vers l'ouest (bouts libres en k0 et k14 :
//    le cote sud du bout est touche le pied du plateau) ;
//  - eau (source du plan : mer S188 O187) : 3 extracteurs a 250 % au pied de la falaise, colonnes a pompes ; haut 444
//    m3/min (2 extracteurs), bas 208 (1) ; une conduite par etage jusqu'a la jonction du bout ouest de sa ligne.
// Piles sans fluide au-dessus de la bande (84 m, pile.js en l'air, dos au nord : tetes 26 m au nord de l'axe, entrees
// libres a l'ouest ; collecteurs 17 m au sud) : rotors A 1 x 5 et B 1 x 4 (Copper Rotor, 94,8 %), vis A 2 x 10 et B 2 x 8
// (Cast Screw, 92,4 % : A -> rotors A, B -> rotors B), dissipateurs 1 x 5 (Heat Sink, 96 %), acier 2 x 9 (Compacted Steel
// Ingot, 96 %), poutres 1 x 2 (Molded Beam, 72 %).
// Phases : raffineries | recettes | extracteurs | eau | pompes | entrees | sorties | courant | bande (raffineries a eau) |
//   piles [etapes] [--pile nom] | cadences | raccords [cuivre,fer,toles,vis,rotors,alclad,acier,beton,poutres] | verifie
//   (--dry : a blanc). Pose le 28/11/2026. Etat : s181-state.json (non versionne). Etiquettes : module:s181, circuit:s181.
'use strict';

const fs = require('fs');
const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const R = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, origine: { x: -86200, y: -254500 }, dz: 1700 });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 's181-state.json'), dry: DRY, nom: 'site S181 O168', appel: call });
const { st, save, A } = P;
const TAG = 'module:s181', CIRC = 'circuit:s181';
Object.assign(REC, { refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C' });
const RECETTE = { fer: 'Recipe_Alternate_PureIronIngot_C', cuivre: 'Recipe_Alternate_PureCopperIngot_C', toles: 'Recipe_Alternate_SteamedCopperSheet_C', beton: 'Recipe_Alternate_WetConcrete_C' };
// cadences : debit voulu / (machines x debit nominal)
const CADENCE = { fer: 416 / (7 * 65), cuivre: 300 / (8 * 37.5), toles: 300 / (14 * 22.5), beton: 115.2 / (2 * 80) };
// famille -> objet entrant (tete) et sortant (ligne de sortie)
const MATIERE = { fer: ['minerai fer', 'lingots fer'], cuivre: ['minerai cuivre', 'lingots cuivre'], toles: ['lingots cuivre', 'toles'], beton: ['calcaire', 'beton'] };

// --- geometrie (repere du bloc, uu ; hauteurs : monde - 17 m) ------------------------------------------------------
const Y = -265500;                                              // axe u 110 m
const X = (k) => -60900 + 1200 * k;                             // k0 a v 253 m, k15 a v 433 m
const XY = (u, v) => ({ x: -86200 + 100 * v, y: -254500 - 100 * u });
const ZB = 100, ZF = 500, SIDE = 1400;
const FLOORS = { bas: { Z: 300, yaw: 0, s: 1, db: 200, dp: -200, ref: 'S' }, haut: { Z: 3500, yaw: 180, s: -1, db: -200, dp: 200, ref: 'N' } };
const FAM = { bas: (k) => (k <= 6 ? 'fer' : k === 7 ? null : 'cuivre'), haut: (k) => (k <= 13 ? 'toles' : 'beton') };
const SLOTS = (f) => [...Array(16).keys()].filter((k) => FAM[f](k));
const R_ = (a, b) => { const o = []; for (let k = a; a <= b ? k <= b : k >= b; k += a <= b ? 1 : -1) o.push(k); return o; };
// segments d'entree / de sortie : positions dans le sens du flux, cap de la ligne (0 : vers l'est, 180 : vers l'ouest)
const SEG = {
  bas: { entree: [{ fam: 'fer', ks: R_(0, 6), cap: 0 }, { fam: 'cuivre', ks: R_(8, 15), cap: 0 }],
    sortie: [{ fam: 'fer', ks: R_(6, 0), cap: 180 }, { fam: 'cuivre', ks: R_(15, 8), cap: 180 }] },
  haut: { entree: [{ fam: 'toles', ks: R_(0, 13), cap: 0 }, { fam: 'beton', ks: R_(15, 14), cap: 180 }],
    sortie: [{ fam: 'toles', ks: R_(13, 0), cap: 180 }, { fam: 'beton', ks: R_(15, 14), cap: 180 }] },
};
// repartiteurs / fusionneurs : cap 0 -> 2 sud, 3 nord ; cap 180 -> 2 nord, 3 sud
const COTE = { 0: { S: 2, N: 3 }, 180: { N: 2, S: 3 } };
const OPPOSE = { N: 'S', S: 'N' };
const ref = (f, k) => A(f + ' raffinerie ' + k);
// eau : extracteurs (emplacements de la base, mer, ok), molette tournee pour que la sortie regarde vers `vers` ; colonne
// debout 12 m devant, jusqu'a zHaut ; conduite (points u, v) jusqu'a la jonction du bout ouest de la ligne de l'etage
const XW = X(0) - 800;                                          // jonction d'arrivee : v 245 m (8 m a l'ouest de k0)
const EAU = {
  // fond trop haut au pied de la falaise entre u 128 et 150 (FGCDResourceIsTooShallow) : h1 au large en (165, 112) ;
  // h2 : colonne au sud de l'extracteur (a l'est, un fusionneur de la bande commune a 37 m), sommet relie a celui de h1 par
  // son connecteur nord ; poteaux Q (u, v) a l'ecart du tronc et de la bande commune
  haut: { zHaut: 4300, ext: [{ id: 'h1', u: 165, v: 112, vers: { u: 0, v: 1 }, q: [152, 128] }, { id: 'h2', u: 156, v: 88, vers: { u: 1, v: 0 }, sommet: 'S', q: [146, 80] }],
    // sommet de h1 (60 m, local 4300) -> jonction d'arrivee (124, 245), au sud du tronc puis au-dessus des rochers de 55 m
    conduite: [[160, 168], [140, 205], [126, 233]], arrivee: 'Connection0' },
  // b1 : seule la molette 0 passe (sortie au nord, fond trop haut sinon) : colonne au nord, depart de la conduite par le
  // connecteur nord de son sommet
  bas: { zHaut: 1300, ext: [{ id: 'b1', u: 61, v: 125, vers: { u: 1, v: 0 }, depart: 'N' }],
    conduite: [[78, 165], [78, 205], [80, 238], [86, 245]], arrivee: 'Connection2' },
};

const PHASES = {
  async raffineries() {
    etiquettes(TAG, CIRC, 'role:raffinerie');
    for (const [f, F] of Object.entries(FLOORS)) for (const k of SLOTS(f)) await P.build(f + ' raffinerie ' + k, REC.refinery, { x: X(k), y: Y, z: F.Z }, F.yaw);
  },
  async recettes() {
    for (const f of Object.keys(FLOORS)) for (const k of SLOTS(f)) {
      const key = f + ' raffinerie ' + k, a = st.actors[key], fam = FAM[f](k);
      if (!a || DRY || st.links['recette ' + key]) continue;
      const r = await call('setRecipe', a, RECETTE[fam]);
      await call('setClock', a, CADENCE[fam]);
      st.links['recette ' + key] = r.recipe || true; save();
      console.log(('recette ' + key).padEnd(44), r.recipe, Math.round(CADENCE[fam] * 1000) / 10, '%');
    }
  },
  async extracteurs() {
    etiquettes(TAG, CIRC, 'role:eau');
    for (const [f, E] of Object.entries(EAU)) for (const e of E.ext) {
      const key = 'extracteur ' + e.id;
      if (st.actors[key]) continue;
      const p = XY(e.u, e.v), vers = { x: e.vers.v, y: -e.vers.u };
      const W = await volume(p);
      if (DRY) { const t = await call('buildAim', REC.extractor, { x: p.x, y: p.y, z: -700 }, { x: p.x, y: p.y, z: -3515 }, { dryRun: true, onActor: W }); P.report(key, t); continue; }
      let ok = null;
      for (const sr of [0, 90, 180, 270]) {
        const t = await call('buildAim', REC.extractor, { x: p.x, y: p.y, z: -700 }, { x: p.x, y: p.y, z: -3515 }, { onActor: W, scrollRotation: sr });
        if (!t.built) { console.log(key.padEnd(44), 'molette', sr, 'NON construit', JSON.stringify(t.blocking || [])); continue; }
        const out = (await call('connections', t.actor)).find((c) => c.direction === 'output' || /Factory/.test(c.name));
        const d = out ? out.normal.x * vers.x + out.normal.y * vers.y : -1;
        if (d > 0.9) { ok = t.actor; console.log(key.padEnd(44), 'construit', short(t.actor), 'molette', sr); break; }
        // sens de la sortie en (u, v) : u = -y, v = x du repere du bloc (l'extracteur garde les axes du monde : 22 deg d'ecart)
        if (out) console.log(key.padEnd(44), 'molette', sr, 'sortie vers (u, v) (' + Math.round(-out.normal.y * 100) / 100 + ', ' + Math.round(out.normal.x * 100) / 100 + '), retire');
        await call('dismantle', t.actor, true);
      }
      if (!ok) throw new Error(key + ' : aucune molette ne tourne la sortie vers la bande');
      st.actors[key] = ok; save();
      const m = await call('machine', ok);
      if ((m.powerShards || 0) < 3) await call('addShards', ok, 3 - (m.powerShards || 0));
      await call('setClock', ok, 2.5);
    }
  },
  // ligne de jonctions a +5 m cote entrees par etage (une par raffinerie + jonction d'arrivee a l'ouest) ; colonnes debout
  // au-dessus de la sortie de chaque extracteur ; conduite jusqu'a la jonction d'arrivee
  async eau() {
    etiquettes(TAG, CIRC, 'role:eau');
    for (const [f, F] of Object.entries(FLOORS)) {
      const y = Y + SIDE * F.s, z = F.Z + ZF, ks = SLOTS(f);
      const J = await P.junctionLine(f + ' eau', ks.map((k) => X(k) + F.dp).concat([XW]), y, z);
      // jonction a plat : 2 sud, 3 nord ; la raffinerie est au nord de la ligne du bas, au sud de celle du haut
      for (const k of ks) await P.link(f + ' eau > raffinerie ' + k, REC.pipe, J(X(k) + F.dp), F.s > 0 ? 'Connection3' : 'Connection2', ref(f, k), 'PipeInputFactory');
      const E = EAU[f];
      // colonnes : sortie de l'extracteur -> jonction debout au pied (12 m devant, +10 m) -> sommet (zHaut)
      const tops = [];
      for (const e of E.ext) {
        const p = XY(e.u + 12 * e.vers.u, e.v + 12 * e.vers.v);
        const axe = Math.abs(e.vers.v) > Math.abs(e.vers.u) ? 'EO' : 'NS';
        const pied = await P.debout(f + ' colonne ' + e.id + ' pied', { x: p.x, y: p.y, z: -2500 }, axe);
        // connecteur du pied tourne vers l'extracteur (derriere la colonne)
        const verso = e.vers.v > 0 ? 'O' : e.vers.v < 0 ? 'E' : e.vers.u > 0 ? 'S' : 'N';
        await P.link(f + ' colonne ' + e.id + ' sortie', REC.pipe, A('extracteur ' + e.id), 'FGPipeConnectionFactory', pied, debCon(axe, verso));
        let bas = pied, zb = -2500;
        const etapes = [];
        for (let zz = zb + 4500; zz < E.zHaut; zz += 4500) etapes.push(zz);
        etapes.push(E.zHaut);
        for (const [i, zz] of etapes.entries()) {
          const d = await P.debout(f + ' colonne ' + e.id + ' ' + i, { x: p.x, y: p.y, z: zz }, axe);
          await P.link(f + ' colonne ' + e.id + ' > ' + i, REC.pipe, bas, debCon(axe, 'H'), d, debCon(axe, 'B'));
          bas = d;
        }
        tops.push({ e, top: bas, p, axe });
      }
      // haut : sommet de h2 -> sommet de h1 (cote ouest de h1), puis conduite ; bas : conduite depuis b1
      let prev = tops[0].top, prevName = debCon(tops[0].axe, tops[0].e.depart || 'E'), prevAt = { u: tops[0].e.u + 12 * tops[0].e.vers.u, v: tops[0].e.v + 12 * tops[0].e.vers.v };
      if (tops[1]) await P.link(f + ' conduite h2 > h1', REC.pipe, tops[1].top, debCon(tops[1].axe, tops[1].e.sommet || 'E'), tops[0].top, debCon(tops[0].axe, 'O'));
      for (const [i, [u, v]] of E.conduite.entries()) {
        const p = XY(u, v), j = await P.build(f + ' conduite ' + i, REC.junction, { x: p.x, y: p.y, z: E.zHaut }, 0);
        const d = { u: u - prevAt.u, v: v - prevAt.v };
        await P.link(f + ' conduite > ' + i, REC.pipe, prev, prevName, j, plat(d, true));
        prev = j; prevName = plat(E.conduite[i + 1] ? { u: E.conduite[i + 1][0] - u, v: E.conduite[i + 1][1] - v } : arriveeDir(f), false); prevAt = { u, v };
      }
      await P.link(f + ' conduite > arrivee', REC.pipe, prev, prevName, J(XW), E.arrivee);
    }
  },
  async pompes() {
    etiquettes(TAG, CIRC, 'role:eau');
    if (DRY) { console.log('pompes : posees sur les tuyaux construits (pose reelle)'); return; }
    for (const [f, E] of Object.entries(EAU)) for (const e of E.ext) {
      const sortie = st.links[f + ' colonne ' + e.id + ' sortie'];
      const k1 = f + ' colonne ' + e.id + ' pompe 0';
      let z0 = st.pompesZ && st.pompesZ[k1];
      if (sortie && !st.actors[k1]) z0 = await P.pompeHaut(k1, REC.pump2, sortie, -3200, -2500, true);
      if (z0 == null) throw new Error(k1 + ' : aucun point accepte sur la sortie de l\'extracteur');
      const p = XY(e.u + 12 * e.vers.u, e.v + 12 * e.vers.v);
      await P.pompesColonne(f + ' colonne ' + e.id, p, z0, z0 + 5000, E.zHaut);
    }
  },
  // entrees : repartiteurs devant chaque entree ; tete (fusionneur, entree libre) 14 m avant le premier repartiteur de
  // chaque segment ; branche vers la raffinerie
  async entrees() {
    etiquettes(TAG, CIRC, 'role:entree');
    for (const [f, F] of Object.entries(FLOORS)) {
      const y = Y + SIDE * F.s, z = F.Z + ZB;
      for (const seg of SEG[f].entree) {
        const id = MATIERE[seg.fam][0], dir = seg.cap === 0 ? 1 : -1;
        const branch = 'Output' + COTE[seg.cap][OPPOSE[F.ref]];       // raffinerie de l'autre cote de la ligne d'entree
        const S = (k) => A(f + ' ' + id + ' ' + k);
        for (const k of seg.ks) await P.build(f + ' ' + id + ' ' + k, REC.splitter, { x: X(k) + F.db, y, z }, seg.cap);
        const head = await P.build(f + ' ' + id + ' tete', REC.merger, { x: X(seg.ks[0]) + F.db - 1400 * dir, y, z }, seg.cap);
        await P.link(f + ' ' + id + ' tete > ' + seg.ks[0], REC.belt, head, 'Output1', S(seg.ks[0]), 'Input1');
        for (let i = 1; i < seg.ks.length; i++) await P.link(f + ' ' + id + ' ' + seg.ks[i - 1] + ' > ' + seg.ks[i], REC.belt, S(seg.ks[i - 1]), 'Output1', S(seg.ks[i]), 'Input1');
        for (const k of seg.ks) await P.link(f + ' ' + id + ' > raffinerie ' + k, REC.belt, S(k), branch, ref(f, k), 'Input0');
      }
    }
  },
  // sorties : fusionneurs devant les sorties, de l'autre cote, bout libre au bout du segment dans le sens du flux
  async sorties() {
    etiquettes(TAG, CIRC, 'role:sortie');
    for (const [f, F] of Object.entries(FLOORS)) {
      const y = Y - SIDE * F.s, z = F.Z + ZB;
      for (const seg of SEG[f].sortie) {
        const id = MATIERE[seg.fam][1], fromRef = 'Input' + COTE[seg.cap][F.ref === 'S' ? 'S' : 'N'];
        const M = (k) => A(f + ' ' + id + ' ' + k);
        for (const k of seg.ks) await P.build(f + ' ' + id + ' ' + k, REC.merger, { x: X(k) + F.db, y, z }, seg.cap);
        for (const k of seg.ks) await P.link(f + ' raffinerie ' + k + ' > ' + id, REC.belt, ref(f, k), 'Output1', M(k), fromRef);
        for (let i = 1; i < seg.ks.length; i++) await P.link(f + ' ' + id + ' ' + seg.ks[i - 1] + ' > ' + seg.ks[i], REC.belt, M(seg.ks[i - 1]), 'Output1', M(seg.ks[i]), 'Input1');
      }
    }
  },
  // poteaux Mk3 : un pour 4 raffineries a chaque etage (cote sorties), en chaine ; reseau : poteau alimente le plus proche
  // du bout ouest (Mk2 de la ligne de la plaine) ; extracteurs et pompes : poteau Q au pied de leur colonne, relie au
  // poteau alimente le plus proche
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    const GR = (f) => { const ks = SLOTS(f), g = []; for (let i = 0; i < ks.length; i += 4) g.push(ks.slice(i, i + 4)); return g; };
    for (const [f, F] of Object.entries(FLOORS)) for (const [g, ks] of GR(f).entries()) {
      const xm = Math.round(ks.reduce((a, k) => a + X(k), 0) / ks.length);
      const Pp = await P.build('poteau ' + f + ' ' + g, REC.pole, { x: xm, y: Y - 2400 * F.s, z: F.Z }, 0);
      await P.cables(ks.map((k) => [Pp, ref(f, k)]), () => 'poteau ' + f + ' ' + g);
    }
    const chaine = [];
    for (const f of Object.keys(FLOORS)) for (let g = 1; g < GR(f).length; g++) chaine.push([A('poteau ' + f + ' ' + (g - 1)), A('poteau ' + f + ' ' + g)]);
    chaine.push([A('poteau bas 0'), A('poteau haut 0')]);
    await P.cables(chaine, (a) => 'chaine ' + short(String(a)));
    const res = await reseauProche(A('poteau bas 0'));
    await P.cables([[A('poteau bas 0'), res]], () => 'reseau bande');
    for (const [f, E] of Object.entries(EAU)) for (const e of E.ext) {
      const p = e.q ? XY(e.q[0], e.q[1]) : XY(e.u - 12 * e.vers.u, e.v - 12 * e.vers.v);
      const Q = await P.build('poteau extracteur ' + e.id, REC.pole, { x: p.x, y: p.y, z: -1700 }, 0);
      const pumps = Object.keys(st.actors).filter((x) => x.startsWith(f + ' colonne ' + e.id + ' pompe')).map((x) => st.actors[x]);
      await P.cables([[Q, A('extracteur ' + e.id)], ...pumps.map((p2) => [Q, p2])], () => 'poteau extracteur ' + e.id);
      const r2 = await reseauProche(Q);
      await P.cables([[Q, r2]], () => 'reseau extracteur ' + e.id);
    }
  },
  // piles sans fluide au-dessus de la bande (84 m), dos au nord, entrees libres a l'ouest (sens +lx) ;
  // arrivee 0 (Input0, +2 m) et 1 (Input1, +6 m) : rotors -> 0 toles, 1 vis ; dissipateurs -> 0 alclad, 1 toles ;
  // acier -> 0 minerai de fer, 1 charbon compacte ; poutres -> 0 acier, 1 beton ; vis -> 0 lingots de fer
  async piles() {
    const { execFileSync } = require('child_process');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'machines,raccords,branches,ascenseurs,arrivees,collecteur,recettes,courant').split(',');
    const seule = opt('pile');
    for (const [nom, recette, v, piles, etages, pas, arrivees, , reseau, sensCol] of PILES) {
      if (seule && nom !== seule) continue;
      const o = R.monde({ x: -86200 + 100 * v, y: Y });
      let res = reseau.startsWith('@') ? null : st.actors[reseau];
      if (reseau.startsWith('@')) { const ps = pileState(reseau.slice(1)); res = Object.values(ps.poles || {})[0]; }
      if (!res && !DRY) throw new Error(nom + ' : poteau du reseau ' + reseau + ' introuvable');
      // pile.js travaille en coordonnees du monde : pied a 84 m (8 400), cap de l'axe x du repere (338 = -22)
      const cfg = { nom: 's181-' + nom, recette, plateforme: { origine: { x: Math.round(o.x), y: Math.round(o.y) }, cap: -22, dessus: 8400 },
        dos: '-y', centre: [0, 0], piles, etages, pas, espacement: 10, enLAir: true, arrivees, collecteur: { sens: sensCol || '-lx' }, reseau: res };
      if (etages > 8) cfg.poteaux = [...Array(piles).keys()].flatMap((k) => { const lx = (k - (piles - 1) / 2) * pas; return [[lx, 23, 0], [lx + 4, 23, 70]]; });
      const file = path.join(__dirname, cfg.nom + '-config-state.json');
      fs.writeFileSync(file, JSON.stringify(cfg, null, 1));
      const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:pile-' + nom].join(',') });
      for (const s of etapes) {
        let out;
        try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile.js'), s, '--config', file].concat(DRY ? ['--dry'] : []), { encoding: 'utf8', maxBuffer: 64 << 20, env }); }
        catch (err) { out = String(err.stdout || '') + String(err.stderr || ''); console.log((nom + ' ' + s).padEnd(28), 'ECHEC', out.split('\n').filter((l) => l.trim()).slice(-3).join(' / ')); throw new Error(nom + ' ' + s); }
        const bad = out.split('\n').filter((l) => /NON|ECHEC|BLOQUANT|REFUSE/.test(l));
        console.log((nom + ' ' + s).padEnd(28), bad.length ? bad.slice(0, 3).join(' / ') : 'ok');
      }
    }
  },
  // cadences des machines des piles (pile.js pose a 100 %)
  async cadences() {
    for (const [nom, , , , , , , cad] of PILES) {
      const s = pileState(nom);
      for (const [k, a] of Object.entries(s.machines || {})) {
        if (st.links['cadence ' + nom + ' ' + k] && !DRY) continue;
        if (DRY) { console.log(('cadence ' + nom + ' ' + k).padEnd(44), Math.round(cad * 10000) / 100, '%'); continue; }
        await call('setClock', a, cad);
        st.links['cadence ' + nom + ' ' + k] = cad; save();
      }
      console.log(('cadence ' + nom).padEnd(44), Math.round(cad * 10000) / 100, '%');
    }
  },
  async verifie() {
    for (const [key, a] of Object.entries(st.actors)) {
      const free = (await call('connections', a)).filter((c) => !c.connected).map((c) => c.name);
      if (free.length) console.log(key.padEnd(44), 'libres :', free.join(' '));
    }
  },
};

// nom, recette, v du centre (m), piles, etages, pas (m), arrivees, cadence, poteau du reseau, sens du collecteur (defaut
// -lx : sortie a l'ouest ; vis B et acier sortent a l'est, vers les rotors B et les poutres)
const UNE = [{ entree: 'Input0', hauteur: 2, sens: '+lx' }], DEUX = [...UNE, { entree: 'Input1', hauteur: 6, sens: '+lx' }];
const PILES = [
  ['rotors-A', 'Recipe_Alternate_CopperRotor_C', 248, 1, 5, 16, DEUX, 96 / (9 * 11.25), 'poteau bas 0'],
  ['vis-A', 'Recipe_Alternate_Screw_C', 278, 2, 10, 12, UNE, 1664 / (36 * 50), 'poteau bas 0'],
  ['vis-B', 'Recipe_Alternate_Screw_C', 314, 2, 8, 12, UNE, 1664 / (36 * 50), 'poteau bas 1', '+lx'],
  ['rotors-B', 'Recipe_Alternate_CopperRotor_C', 344, 1, 4, 16, DEUX, 96 / (9 * 11.25), 'poteau bas 1'],
  ['dissipateurs', 'Recipe_HeatSink_C', 368, 1, 5, 16, DEUX, 36 / (5 * 7.5), 'poteau bas 2'],
  // fonderies au pas de 16 m (piles de l'utilisateur, acier-compacte.js) : a 12 m, les ascenseurs de cote des deux piles
  // se superposent (FGCDIdenticalOverlappingBuildable, 28/11/2026)
  ['acier', 'Recipe_Alternate_IngotSteel_2_C', 398, 2, 9, 16, DEUX, 172.8 / (18 * 10), 'poteau bas 2', '+lx'],
  ['poutres', 'Recipe_Alternate_SteelBeam_Molded_C', 428, 1, 2, 12, DEUX, 64.8 / (2 * 45), 'poteau bas 3'],
];
const pileState = (nom) => { const f = path.join(__dirname, 's181-' + nom + '-pile-state.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; };

// connecteurs des jonctions debout (pose-lib.js DEBOUT) et a plat (cap 0 : 0 ouest, 1 est, 2 sud, 3 nord) ; dans le repere
// du bloc, ouest = -x = v decroissant, sud = +y = u decroissant
const DEB = { NS: { S: 'Connection0', N: 'Connection1', H: 'Connection2', B: 'Connection3' }, EO: { O: 'Connection0', E: 'Connection1', H: 'Connection2', B: 'Connection3' } };
const debCon = (axe, c) => DEB[axe][c];
// connecteur d'une jonction a plat vers une direction (u, v) ; entree : du cote d'ou l'on vient
function plat(d, entree) {
  const v = entree ? { u: -d.u, v: -d.v } : d;
  if (Math.abs(v.v) >= Math.abs(v.u)) return v.v > 0 ? 'Connection1' : 'Connection0';
  return v.u > 0 ? 'Connection3' : 'Connection2';
}
const arriveeDir = (f) => (EAU[f].arrivee === 'Connection0' ? { u: 0, v: 1 } : { u: 1, v: 0 });
// volume d'eau sous un extracteur : premier volume proche qui l'accepte a blanc (garde dans l'etat)
async function volume(p) {
  st.eau = st.eau || {};
  const k = Math.round(p.x) + ',' + Math.round(p.y);
  if (st.eau[k]) return st.eau[k];
  const c = R.monde({ x: p.x, y: p.y, z: -3400 });
  const r = await require('./client').call('scan', 'FGWaterVolume', c, 300000, 40, {});
  for (const it of r.items || []) {
    const t = await call('buildAim', REC.extractor, { x: p.x, y: p.y, z: -700 }, { x: p.x, y: p.y, z: -3515 }, { dryRun: true, onActor: it.path });
    if (t.blocking && t.blocking.length) continue;
    st.eau[k] = it.path; save();
    console.log('volume d\'eau', k, ':', short(it.path));
    return it.path;
  }
  throw new Error('aucun volume d\'eau n\'accepte d\'extracteur en ' + k);
}
// poteau alimente le plus proche (fils libres) a moins de 90 m, hors pieces de ce site
async function reseauProche(a) {
  if (!a || P.isPlan(a)) return null;
  const mine = new Set(Object.values(st.actors));
  const at = (await require('./client').call('pose', a)).location;
  const items = (await require('./client').call('scan', 'FGBuildablePowerPole', at, 9000, 60, {})).items.filter((i) => !mine.has(i.path));
  for (const it of items) {
    const p = await require('./client').call('power', it.path);
    if (p.circuitId >= 0 && p.wires < p.maxWires) { console.log('reseau'.padEnd(44), short(it.path), 'a', Math.round(it.distance / 100), 'm, circuit', p.circuitId); return it.path; }
  }
  throw new Error('aucun poteau alimente a moins de 90 m de ' + short(a));
}

// --- raccords (trajet-lib.js : relais entre les points ; point a la verticale du precedent = ascenseur vertical ; finLift :
// tete atteinte par un ascenseur depuis un relais pose sous elle) ------------------------------------------------------
// Points en (u, v, hauteur monde en m). Couloirs de la bande et des piles :
//  - nord de la bande (u 124) : sorties du bas a 21 m, entrees du haut a 53 m, eau du haut a 57 m ; poteaux du bas a u 134 ;
//  - sud (u 96) : entrees du bas a 21 m, eau du bas a 25 m, sorties du haut a 53 m ; poteaux du haut a u 86 ; toits a 67 m,
//    mais cheminees jusqu'a 82 m dans l'axe de chaque raffinerie (2,5 m de part et d'autre) : traverser entre deux axes ;
//  - piles a 84 m : collecteurs a u 93-95 (85 m), arrivees a u 133-136 (86 / 90 m) ; tetes du tronc de S165 a u 165.
// Lignes : cuivre (bas k8 -> tete des toles, a 45 m sous la ligne d'entree du haut) ; fer (bas k0 -> vis A -> vis B, colonne
// en (133, 244) a l'ecart du gisement S180 (132, 255)) ; toles (haut k0 -> rotors A -> rotors B -> dissipateurs, par l'ouest
// des piles, chaine a u 142) ; vis A -> rotors A et vis B -> rotors B (arrivees 1, 90 m) ; rotors A + B -> fusionneur M et
// repartiteur SR (u 88-92, 80 m, sud de la bande) : nord -> tete rotors du tronc, cotes libres (S222) ; toles alclad (relais
// du tronc -> dissipateurs, u 147 a 63 m) ; acier et beton -> poutres ; poutres -> tete poutres du tronc (ligne a 105 m).
// Restent libres pour les sources : tetes du fer (bas, ouest), du cuivre (bas k7, entree sud), du calcaire (haut, est),
// arrivees de l'acier (minerai de fer, charbon compacte) ; sortie des dissipateurs et cotes de SR (vers S222).
const T = require('./trajet-lib')({ P, call, REC });
const L = (u, v, zm) => ({ x: Math.round(-86200 + 100 * v), y: Math.round(-254500 - 100 * u), z: Math.round(zm * 100 - 1700) });
const tete = (nom, f, der) => { const s = pileState(nom), ks = Object.keys(s.parts || {}).filter((k) => k.startsWith('arrivee ' + f + ' pile ')); return s.parts && s.parts['arrivee ' + f + ' pile ' + (der ? ks.length - 1 : 0)]; };
async function sortie(nom) {
  const s = pileState(nom);
  for (const k of Object.keys(s.parts || {}).filter((x) => x.startsWith('collecteur'))) if ((await call('connections', s.parts[k])).some((c) => c.direction === 'output' && !c.connected)) return s.parts[k];
  throw new Error(nom + ' : aucune sortie libre au collecteur');
}
const COULOIR = () => require('./nuke-s165-couloir-state.json').actors;
// trajet deja pose jusqu'au bout (sa derniere liaison est dans l'etat) : le collecteur n'a plus de sortie libre
const fait = (k) => !!st.links[k + ' > fin'];
const RACCORDS = {
  async cuivre() {
    await T.trajet('cuivre', A('bas lingots cuivre 8'), 'O', [L(124, 347, 21), L(124, 347, 45), L(124, 227, 45), L(124, 227, 53)], A('haut lingots cuivre tete'), 'O');
  },
  async fer() {
    await T.trajet('fer', A('bas lingots fer 0'), 'O', [L(124, 244, 21), L(133, 244, 21), L(133, 244, 61), L(140, 244, 61), L(140, 272, 61), L(133, 272, 61)], tete('vis-A', 0), 'O', { finLift: true });
    await T.lien('chaine fer vis-A > vis-B', tete('vis-A', 0, true), 'E', tete('vis-B', 0), 'O');
  },
  async toles() {
    await T.trajet('toles', A('haut toles 0'), 'O', [L(96, 240, 53), L(96, 240, 70), L(136, 240, 70), L(136, 240, 86)], tete('rotors-A', 0), 'O');
    // chaine rotors-A -> rotors-B : par le couloir des arrivees (s181-arrivees.js, 29/11/2026), plus de trajet le long de u 142
    await T.trajet('toles chaine dissipateurs', tete('rotors-B', 0, true), 'E', [L(136, 352, 86), L(136, 352, 90)], tete('dissipateurs', 1), 'O');
  },
  async vis() {
    if (!fait('vis A')) await T.trajet('vis A', await sortie('vis-A'), 'O', [L(95, 268, 85), L(95, 268, 75), L(95, 234, 75), L(136, 234, 75), L(136, 234, 90)], tete('rotors-A', 1), 'O');
    // v 331 : entre les axes des raffineries du haut k6 (325) et k7 (337) ; au-dessus d'un axe, les cheminees montent a 82 m
    if (!fait('vis B')) await T.trajet('vis B', await sortie('vis-B'), 'E', [L(95, 331, 85), L(95, 331, 72), L(136, 331, 72), L(136, 331, 90)], tete('rotors-B', 1), 'O');
  },
  async rotors() {
    // ligne du tronc au milieu de l'ecart rotors A / vis A (v 260 : a v 265, le relais touchait le pied des vis A)
    const M = await P.build('rotors M', REC.merger, L(88, 260, 80), T.CAP.N, T.AIR);
    const SR = await P.build('rotors SR', REC.splitter, L(92, 260, 80), T.CAP.N, T.AIR);
    if (!fait('rotors A')) await T.trajet('rotors A', await sortie('rotors-A'), 'O', [L(93, 244, 85), L(93, 244, 80), L(88, 244, 80)], M, 'O');
    if (!fait('rotors B')) await T.trajet('rotors B', await sortie('rotors-B'), 'O', [L(93, 340, 85), L(93, 340, 80), L(88, 340, 80), L(88, 300, 80)], M, 'E');
    await T.lien('rotors M > SR', M, 'N', SR, 'S');
    await T.trajet('rotors tronc', SR, 'N', [L(125, 260, 80), L(153, 260, 80), L(153, 260, 59), L(153, 265, 59)], COULOIR()['tete rotors'], 'S');
  },
  // alclad, minerai de l'acier, poutres vers le tronc : par le couloir des arrivees (s181-arrivees.js, 29/11/2026 :
  // « on se fait chier a faire des couloirs, c'est pas pour que tu fasses ce genre de merde ») ; plus de trajet ici
  async alclad() { throw new Error('alclad : voir s181-arrivees.js'); },
  // bout est : acier (sortie est du collecteur) -> poutres arrivee 0 ; beton (haut k14, sortie ouest) -> poutres arrivee 1 ;
  // couloirs a 72 et 76 m (v 408 / 415), au-dessus des toits
  async acier() {
    // v 403 : entre les axes du haut k12 (397) et k13 (409)
    if (!fait('acier')) await T.trajet('acier', await sortie('acier'), 'E', [L(96, 408, 85), L(96, 408, 72), L(96, 403, 72), L(128, 403, 72), L(128, 420, 72), L(133, 420, 72), L(133, 420, 86)], tete('poutres', 0), 'O');
  },
  async beton() {
    // ascenseur aux bras cote sud (cote ouest : FGCDEncroachingSoftClearance contre la bande, 28/11/2026)
    await T.trajet('beton', A('haut beton 14'), 'O', [L(96, 415, 53), Object.assign(L(96, 415, 76), { cote: 'S' }), L(133, 415, 76), L(133, 415, 90)], tete('poutres', 1), 'O');
  },
  // minerai de fer de l'acier (Iron:S180O168>S181O168, 29/11/2026 : « go ») : sortie est (Output3) du repartiteur pose a la
  // place du relais « fer S181 1.1 » de gisements-s165 (u 119,5, v 246, 17 m, sous le bord nord de la bande) ; au nord le
  // long de v 250 jusqu'a u 155 (hors de la bande et des tetes a u 133-136), colonne jusqu'a 86 m, a l'est le long de u 155
  // (lignes de toles a u 142, d'alclad a u 147, tetes du tronc de S165 a u 165), au sud jusqu'au droit de la tete, entree ouest
  async minerai() {
    const sp = require('./gisements-s165-state.json').actors['fer S181 1.1'];
    if (!/Splitter/.test(String(sp))) throw new Error('repartiteur fer S181 1.1 absent (gisements-s165-state.json)');
    // seuls le relais « minerai acier 0 » (119,5, 250, 17 m) et son convoyeur restent d'ici ; la suite passe par le couloir
    // des arrivees (s181-arrivees.js entrees minerai)
    throw new Error('minerai : voir s181-arrivees.js (relais minerai acier 0 garde : ' + short(String(sp)) + ' -> ' + short(String(st.actors['minerai acier 0'])) + ')');
  },
  // poutres -> tete poutres du tronc (u 165, v 260, 53 m) : ligne haute (105 m) au nord des piles, entree ouest de la tete
  // (le relais des limiteurs IA vers S181 est au sud, en (159, 260))
  async poutres() { throw new Error('poutres : voir s181-arrivees.js'); },
};
PHASES.raccords = async () => {
  const noms = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : Object.keys(RACCORDS);
  etiquettes(TAG, CIRC, 'role:raccord');
  for (const n of noms) {
    if (!RACCORDS[n]) throw new Error('raccord inconnu : ' + n + ' (' + Object.keys(RACCORDS).join(', ') + ')');
    console.log('--- ' + n);
    await RACCORDS[n]();
  }
};

// bande : raffineries, entrees, sorties et eau d'un coup (a blanc, le controle porte sur l'ensemble)
PHASES.bande = async () => { for (const p of ['raffineries', 'entrees', 'sorties', 'eau']) await PHASES[p](); };

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node s181.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
