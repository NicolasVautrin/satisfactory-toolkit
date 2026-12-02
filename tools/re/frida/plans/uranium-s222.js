// Uranium de S222 O139 (Uranium:S92E38>S222O139, 600 au plan ; utilisateur, 01/12/2026 : « go pour l'uranium de S222 »).
// Chemin du plan S92 E38 -> S92 O5 -> S129 O48 -> S166 O94 -> S222 : celui du couloir sud (S129 O48 est a 54 m de S131
// O43, point du couloir pose) ; comme a S165 (« pourquoi tu n'utilises pas le couloir existant ? », 29/11/2026), la ligne
// prend le couloir existant. Coordonnees du monde (uu).
//  - gisement g515 = BP_ResourceNode576 (normal, (38 000 ; 91 736 ; -48 m)), juste sous le changement de palier 3 -> 4 du
//    couloir sud (230 -> 281 m) : foreuse Mk3 a 250 % au cap -90 (sortie au nord), posee et allumee EN DERNIER
//    ([[feedback-foreuses-uranium-dernier-moment]]) ; relais de pied 3 m devant sa sortie, colonne d'ascenseurs jusqu'a
//    l'etage 5 de la pile 4 (285 m), au nord de l'axe (au sud : colonne du soufre de S220 a 10 m ; dans l'axe : lignes
//    des piles 3 et 4) ; le gisement est dans une grotte sous le plateau (92 m) : la colonne traverse la roche (essai a
//    blanc du 01/12, zone chargee : foreuse au cap -90 et ascenseurs de -46 a 285 m acceptes) ;
//  - couloir sud : etage 5 des piles 4 et 5, etage 9 des piles 6 et 7 (pile 6 : cc 1, calcaire 3, cuivre 5, soufre 7 ;
//    pile 7 : etages 1 a 8 pris) ; changements de palier 4 -> 5 et 5 -> 6 : montage du soufre de S220 (relais de bout,
//    colonne, relais de tete) a 18 m a gauche (le soufre est a 10 m) ;
//  - transfert C' : pile 6 c37 -> ascenseur pose seul (137 -> 107 m), 6 m a cote de celui du soufre -> pile 7 c32 ;
//    pile 7 jusqu'a c34 -> ascenseur pose seul (107 -> 81 m) entre c34 et le debut du tronc de S222 ;
//  - S222 : etage 25 du tronc (t0 -> c7) et de l'entree (c0 -> c2), relais a l'aplomb de l'entree arriere de la racine de
//    l'arbre de l'uranium, ascenseur de 36 m : le montage de S165 (nuke-s165-couloir.js, ligne uranium).
// Phases : plan [--pose] [--force] | pied | relais | transitions | arrivee | racine | lignes [--dry] ; puis
//   pile-convoyeurs.js colonnes|convoyeurs --ligne uranium sur les piles 4 a 7 et s222-tronc / s222-entree ; foreuse et
//   courant en dernier. Etat : uranium-s222-state.json (non versionne). Etiquettes : module:nuke-s222, circuit:uranium-s222,
//   ligne:Uranium:S92E38>S222O139.
'use strict';
const fs = require('fs');
const path = require('path');
const CS = require('./couloir-sud');
const { repere } = require('./repere');

const G = CS.geometrie();
const ETAGE = { 4: 5, 5: 5, 6: 9, 7: 9 };
const zE = (g, e) => (g.base + 3 + 2 * (e - 1)) * 100; // monde (uu)
const gauche = (d) => ({ x: d.y, y: -d.x }); // y vers le sud : gauche du nord = ouest
const DIRc = (d) => CS.DIR[CS.card(d)];
const off = (p, v, m) => ({ x: Math.round(p.x + v.x * m * 100), y: Math.round(p.y + v.y * m * 100) });
const lay = (k) => JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', 'pile-couloir-sud-' + k + '.json'), 'utf8'));
const R222 = repere({ centre: { x: -168989, y: 244393 }, axe: 0, origine: { x: -86200, y: -254500 }, dz: 1700 });

// gisement, foreuse au cap -90 (sortie 8 m au nord, +1,6 m), pied 3 m plus loin, colonne 3 m au nord du pied
const NOEUD = { x: 38000, y: 91736, z: -4809, path: 'BP_ResourceNode576' };
const CAP_FOREUSE = -90;
// pied a la hauteur reelle de la sortie (-46,73 m, +1,36 m du gisement) : pose a +1,6 m, le convoyeur de 3 m de la
// foreuse etait refuse « trop raide » (FGCDConveyorTooSteep) ; repose le 01/12/2026 avec son premier ascenseur
const PIED = { x: NOEUD.x, y: NOEUD.y - 1100, z: NOEUD.z + 136 };
const Z4 = zE(G[3], ETAGE[4]);
// changements de palier 4 -> 5 et 5 -> 6 (montage de s220-s222.js transitions, ecart 14 m)
function transitions() {
  const T = [];
  for (const k of [5, 6]) {
    const gp = G[k - 2], g = G[k - 1], d1 = DIRc(gp.d1), d0 = DIRc(g.d0);
    const meme = CS.card(gp.d1) === CS.card(g.d0);
    // 18 m : a 14 m, la colonne 4 -> 5 tombait sur le zigzag (bande de 4 m) de celle du soufre, a 10 m
    const e = meme ? 18 : 14;
    const C = meme ? off(g.C0, gauche(d1), e) : off(off(g.C0, gauche(d1), e), gauche(d0), e);
    T.push({ k, bout: off(gp.bout, gauche(d1), e), capBout: CS.card(gp.d1), zBout: zE(gp, ETAGE[gp.i]), C, tete: off(g.tete, gauche(d0), e), capTete: CS.card(g.d0), zTete: zE(g, ETAGE[g.i]) });
  }
  return T;
}
// transfert C' (pile 6 c37 -> pile 7 c32), 6 m a droite de celui du soufre ; descente vers le tronc de S222
const L6 = lay(6), L7 = lay(7);
const TC = { at: { x: -133571, y: 226219 }, haut: zE(G[5], ETAGE[6]) / 100, bas: zE(G[6], ETAGE[7]) / 100, de: L6.colonnes[37], vers: L7.colonnes[32] };
const TRONC = require('./layouts/pile-s222-tronc.json').colonnes;
// descente entre c34 et t0, a 13 m de l'ascenseur du caterium (-145 046 ; 223 500) : plus pres de c34 passent les
// ascenseurs du transfert A (soufre de S284 et de S220, limiteurs) ; 52 m de c34 (convoyeur de 56 m au plus)
const DESC = { at: { x: -146000, y: 222600 }, haut: zE(G[6], ETAGE[7]) / 100, bas: 81, de: L7.colonnes[34], vers: TRONC[0] };
// racine de l'arbre de l'uranium de S222 et relais a l'aplomb de son entree arriere (repere du bloc, comme S165)
const RELAIS = R222.monde({ x: -86300, y: -261100, z: 6400 });

module.exports = { G, ETAGE, zE, NOEUD, PIED, Z4, transitions, TC, DESC, RELAIS };

const CLE = 'Uranium:S92E38>S222O139', TAG = 'module:nuke-s222', CIRC = 'circuit:uranium-s222';
const capDe = (a, b) => Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);

// --- pose (« go » sur l'hologramme uranium-s222, 01/12/2026) -----------------------------------------------------------
const SOFT = 'FGCDEncroachingSoftClearance';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dirv = (y) => ({ x: Math.cos((y * Math.PI) / 180), y: Math.sin((y * Math.PI) / 180) });
function pose() {
  const { call, short, etiquettes } = require('./client');
  const { poseur, REC } = require('./pose-lib');
  const DRY = process.argv.includes('--dry');
  const P = poseur({ fichier: path.join(__dirname, 'uranium-s222-state.json'), dry: DRY, nom: 'uranium S222', appel: call });
  const T = require('./trajet-lib')({ P, call, REC });
  // zone chargee le temps d'une pose loin du joueur (s220-s222.js)
  async function charge(pts, f) {
    const src = DRY ? [] : await call('streamingSourceAdd', pts.map((p) => ({ x: p.x, y: p.y, z: p.z || 15000 })));
    try {
      for (const t0 = Date.now(); src.length;) {
        const s = (await call('streamingSources')).filter((q) => src.includes(q.path));
        if (s.length && s.every((q) => q.completed)) break;
        if (Date.now() - t0 > 600000) throw new Error('zone pas chargee apres 10 min');
        await sleep(1000);
      }
      if (src.length) await sleep(5000);
      return await f();
    } finally { if (src.length) await call('streamingSourceRemove', src); }
  }
  // ascenseur pose seul (s220-s222.js descente) : bras du haut au cap `haut` (entree), du bas au cap `bas` (sortie)
  async function descente(cle, L, zb, zt) {
    if (P.st.actors[cle]) { console.log(cle.padEnd(44), 'deja pose', short(P.st.actors[cle])); return; }
    const ok = (c, y) => c.normal.x * dirv(y).x + c.normal.y * dirv(y).y > 0.9, why = [];
    for (const es of [0, 180, 90, 270]) {
      const opts = { topZ: zt, down: true, startScroll: L.bas, endScroll: es, ignore: ['FGCDInvalidFloor'] };
      const pied = { x: L.at.x, y: L.at.y, z: zb };
      const pre = await call('liftFree', REC.lift, pied, Object.assign({ dryRun: true }, opts));
      const autres = (pre.blocking || []).filter((d) => d !== SOFT);
      if (autres.length) { why.push(es + ' : ' + JSON.stringify(autres)); continue; }
      if (DRY) { console.log(cle.padEnd(44), 'valide (essai)', JSON.stringify(pre.blocking || [])); return; }
      const r = await call('liftFree', REC.lift, pied, Object.assign({}, opts, { ignore: ['FGCDInvalidFloor', SOFT] }));
      if (!r.built) { why.push(es + ' : non construit'); continue; }
      const cs = await call('connections', r.actor), hz = Math.max(...cs.map((c) => c.location.z));
      const h = cs.find((c) => c.location.z === hz), b = cs.find((c) => c !== h);
      if (ok(h, L.haut) && ok(b, L.bas) && h.direction === 'input') {
        P.st.actors[cle] = r.actor; P.save();
        console.log(cle.padEnd(44), 'construit', short(r.actor), 'haut', (h.location.z / 100).toFixed(1), 'm, bas', (b.location.z / 100).toFixed(1), 'm');
        return;
      }
      why.push(es + ' : bras (' + h.normal.x.toFixed(1) + ',' + h.normal.y.toFixed(1) + ') / (' + b.normal.x.toFixed(1) + ',' + b.normal.y.toFixed(1) + ')');
      await call('dismantle', r.actor, true);
      await sleep(1500);
    }
    throw new Error(cle + ' non pose (' + why.join(' ; ') + ')');
  }
  const ecart = (a, v) => Math.abs((((a - v + 540) % 360) + 360) % 360 - 180);
  const bras = (L, vers) => { const v = capDe(L.at, vers); return [0, 90, 180, 270].map((k) => L.haut + k).sort((a, b) => ecart(a, v) - ecart(b, v))[0]; };
  const PH = {
    // relais de pied (3 m devant la sortie de la future foreuse, entree arriere au sud) et colonne d'ascenseurs jusqu'a
    // l'etage 5 de la pile 4, bras du haut vers l'ouest (pile 4 c0)
    async pied() {
      etiquettes(TAG, CIRC, 'role:colonne', 'ligne:' + CLE);
      await charge([{ x: NOEUD.x, y: NOEUD.y, z: 0 }, { x: PIED.x, y: PIED.y - 300, z: 15000 }, { x: PIED.x, y: PIED.y - 300, z: Z4 }], async () => {
        await T.trajet('uranium g515', null, 'N', [PIED, { x: PIED.x, y: PIED.y, z: Z4 }], null, 'E');
      });
    },
    // relais de bout (pile k-1) et de tete (pile k) des changements de palier 4 -> 5 et 5 -> 6
    async relais() {
      etiquettes(TAG, CIRC, 'role:relais', 'ligne:' + CLE);
      await charge(transitions().flatMap((t) => [{ x: t.bout.x, y: t.bout.y, z: t.zBout }, { x: t.tete.x, y: t.tete.y, z: t.zTete }]), async () => {
        for (const t of transitions()) {
          await P.build('bout ' + (t.k - 1), REC.merger, { x: t.bout.x, y: t.bout.y, z: t.zBout }, CS.CAP[t.capBout], { ignore: ['FGCDInvalidFloor'] });
          await P.build('tete ' + t.k, REC.merger, { x: t.tete.x, y: t.tete.y, z: t.zTete }, CS.CAP[t.capTete], { ignore: ['FGCDInvalidFloor'] });
        }
      });
    },
    // colonnes des changements de palier : relais de bout -> relais a l'angle -> colonne -> relais de tete
    async transitions() {
      etiquettes(TAG, CIRC, 'role:colonne', 'ligne:' + CLE);
      const vise = transitions();
      await charge(vise.map((t) => ({ x: t.C.x, y: t.C.y, z: t.zBout })), async () => {
        for (const t of vise) {
          console.log('colonne', t.k, ':', (t.zBout / 100).toFixed(0), '->', (t.zTete / 100).toFixed(0), 'm en (' + t.C.x + ' ; ' + t.C.y + ')');
          await T.trajet('colonne ' + t.k, P.A('bout ' + (t.k - 1)), t.capBout, [{ x: t.C.x, y: t.C.y, z: t.zBout }, { x: t.C.x, y: t.C.y, z: t.zTete }], P.A('tete ' + t.k), CS.OPP[t.capTete]);
        }
      });
    },
    // transfert C' (pile 6 c37 -> pile 7 c32) et descente (pile 7 c34 -> tronc de S222), ascenseurs poses seuls
    async arrivee() {
      etiquettes(TAG, CIRC, 'role:colonne', 'ligne:' + CLE);
      const TCL = { at: TC.at, haut: capDe(TC.at, TC.de) };
      TCL.bas = bras(TCL, TC.vers);
      const DL = { at: DESC.at, haut: capDe(DESC.at, DESC.de) };
      DL.bas = bras(DL, DESC.vers);
      console.log('transfert C\' : haut', TCL.haut, 'bas', TCL.bas, '| descente : haut', DL.haut, 'bas', DL.bas);
      await charge([{ x: TC.at.x, y: TC.at.y, z: TC.bas * 100 }, { x: DESC.at.x, y: DESC.at.y, z: DESC.bas * 100 }], async () => {
        await descente('transfert C\'', TCL, TC.bas * 100, TC.haut * 100);
        await descente('descente', DL, DESC.bas * 100, DESC.haut * 100);
      });
    },
    // relais a l'aplomb de l'entree arriere de la racine (etage 25 de l'entree, sortie au nord) et ascenseur de 36 m dans
    // l'entree de la racine (uranium-s165.js racine)
    async racine() {
      etiquettes(TAG, CIRC, 'role:uranium-racine', 'ligne:' + CLE);
      await P.build('relais uranium', REC.merger, RELAIS, -90, { ignore: ['FGCDInvalidFloor'] });
      const rac = require('./nuke-s222-state.json').actors['uranium racine'];
      await T.lien('uranium racine', P.A('relais uranium'), 'N', rac, 'N', true);
    },
    // ligne uranium ajoutee aux plans des piles 4 a 7 du couloir sud, du tronc et de l'entree de S222
    async lignes() {
      const libre = async (a, io) => { const c = (await call('connections', a)).find((x) => x.direction === io && !x.connected); if (!c) throw new Error(short(a) + ' : aucun connecteur ' + io + ' libre'); return short(a) + '.' + c.name; };
      const entreeVers = async (a, col) => {
        const p = (await call('pose', a)).location, d = { x: col.x - p.x, y: col.y - p.y };
        const ins = (await call('connections', a)).filter((x) => x.direction === 'input' && !x.connected).sort((u, v) => (v.normal.x * d.x + v.normal.y * d.y) - (u.normal.x * d.x + u.normal.y * d.y));
        if (!ins.length) throw new Error(short(a) + ' : aucune entree libre'); return short(a) + '.' + ins[0].name;
      };
      const colonneHaut = P.st.links[Object.keys(P.st.links).filter((k) => /^uranium g515 1 ascenseur/.test(k)).sort().slice(-1)[0]];
      const plans = {};
      for (const k of [4, 5, 6, 7]) plans['pile-couloir-sud-' + k] = async (L) => {
        const n = L.colonnes.length;
        const entree = k === 7 ? 32 : 0, sortie = k === 6 ? 37 : k === 7 ? 34 : n - 1;
        const de = k === 4 ? await libre(colonneHaut, 'output') : k === 7 ? await libre(P.A('transfert C\''), 'output') : short(P.A('tete ' + k)) + '.Output1';
        const a = k === 6 ? await libre(P.A('transfert C\''), 'input') : k === 7 ? await libre(P.A('descente'), 'input') : await entreeVers(P.A('bout ' + k), L.colonnes[sortie]);
        return { id: 'uranium', etage: ETAGE[k], entree, sortie, de, a, plan: [CLE] };
      };
      plans['pile-s222-tronc'] = async () => ({ id: 'uranium', etage: 25, entree: 0, sortie: 7, de: await libre(P.A('descente'), 'output'), a: 'pile:pile-s222-entree.json', plan: [CLE] });
      plans['pile-s222-entree'] = async (L) => ({ id: 'uranium', etage: 25, entree: 0, sortie: 2, de: 'pile:pile-s222-tronc.json', a: await entreeVers(P.A('relais uranium'), L.colonnes[2]), plan: [CLE] });
      for (const [nom, fn] of Object.entries(plans)) {
        const f = path.join(__dirname, 'layouts', nom + '.json'), L = JSON.parse(fs.readFileSync(f, 'utf8'));
        let l;
        try { l = await fn(L); } catch (e) { console.log(nom, ': en attente (' + e.message + ')'); continue; }
        L.lignes = L.lignes.filter((x) => x.id !== 'uranium').concat([l]);
        if (!DRY) fs.writeFileSync(f, JSON.stringify(L, null, 1) + '\n');
        console.log(nom, '+', JSON.stringify(l));
      }
    },
  };
  return { PH, P };
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  (async () => {
    if (argv[0] !== 'plan') {
      const { PH, P } = pose();
      const phs = String(argv[0] || '').split(',');
      if (!phs.every((p) => PH[p])) throw new Error('phase : plan | ' + Object.keys(PH).join(' | '));
      for (const p of phs) await PH[p]();
      if (process.argv.includes('--dry')) await P.controle();
      return;
    }
    const I = require('./implantation-lib');
    const FRAME = { x: -138689, y: 222393, z: 0, axis: 0 }, F = { x: FRAME.x / 100, y: FRAME.y / 100 };
    const m = (p) => ({ x: p.x / 100, y: p.y / 100 });
    const troncon = (nom, a, b, z0, z1) => { a = m(a); b = m(b); const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; return { nom, u: (a.x + b.x) / 2 - F.x, v: (a.y + b.y) / 2 - F.y, z: (z0 + z1) / 2, lu: L / 2, lv: 1, lz: (z1 - z0) / 2, yaw: (Math.atan2(dy, dx) * 180) / Math.PI }; };
    const zone = (nom, p, r, z0, z1) => { p = m(p); return { nom, u: p.x - F.x, v: p.y - F.y, z: (z0 + z1) / 2, lu: r, lv: r, lz: (z1 - z0) / 2, yaw: 0 }; };
    const B = [];
    const L4 = lay(4).colonnes;
    B.push(zone('foreuse Mk3 sur le gisement d\'uranium g515 (posee en dernier)', NOEUD, 5, NOEUD.z / 100, NOEUD.z / 100 + 12));
    B.push(zone('relais de pied (3 m devant la sortie de la foreuse)', PIED, 1.2, PIED.z / 100 - 1, PIED.z / 100 + 2));
    const COL = { x: PIED.x, y: PIED.y - 300 };
    B.push(zone('colonne d\'ascenseurs ' + Math.round(PIED.z / 100) + ' -> ' + Math.round(Z4 / 100) + ' m', COL, 1.5, PIED.z / 100, Z4 / 100 + 1));
    B.push(troncon('colonne -> pile 4 c0 (etage 5)', COL, L4[0], Z4 / 100 - 1, Z4 / 100 + 1));
    for (const t of transitions()) {
      const z0 = t.zBout / 100, z1 = t.zTete / 100;
      B.push(zone('pile ' + (t.k - 1) + ' : relais de bout', t.bout, 1.2, z0 - 1.5, z0 + 1.5));
      B.push(troncon('pile ' + (t.k - 1) + ' -> colonne ' + t.k, t.bout, t.C, z0 - 1, z0 + 1));
      B.push(zone('colonne ' + t.k + ' : ' + Math.round(z0) + ' -> ' + Math.round(z1) + ' m', t.C, 2, Math.min(z0, z1) - 1, Math.max(z0, z1) + 1));
      B.push(troncon('colonne ' + t.k + ' -> pile ' + t.k, t.C, t.tete, z1 - 1, z1 + 1));
      B.push(zone('pile ' + t.k + ' : relais de tete', t.tete, 1.2, z1 - 1.5, z1 + 1.5));
    }
    B.push(troncon('transfert C\' : pile 6 c37 -> ascenseur', TC.de, TC.at, TC.haut - 1, TC.haut + 1));
    B.push(zone('transfert C\' : ascenseur ' + TC.haut + ' -> ' + TC.bas + ' m', TC.at, 1.5, TC.bas - 1, TC.haut + 1));
    B.push(troncon('transfert C\' : ascenseur -> pile 7 c32', TC.at, TC.vers, TC.bas - 1, TC.bas + 1));
    B.push(troncon('pile 7 c34 -> descente', DESC.de, DESC.at, DESC.haut - 1, DESC.haut + 1));
    B.push(zone('descente ' + DESC.haut + ' -> ' + DESC.bas + ' m', DESC.at, 1.5, DESC.bas - 1, DESC.haut + 1));
    B.push(troncon('descente -> tronc de S222 t0 (etage 25)', DESC.at, DESC.vers, DESC.bas - 1, DESC.bas + 1));
    B.push(zone('relais uranium (etage 25 de l\'entree)', RELAIS, 1.2, RELAIS.z / 100 - 1.5, RELAIS.z / 100 + 1.5));
    B.push(zone('ascenseur 81 -> 117 m dans l\'entree arriere de la racine', RELAIS, 1.5, RELAIS.z / 100, 118));
    const S = I.site('uranium-s222', FRAME);
    S.blocs = B.map((b) => Object.assign({ groupe: 'couloir', machines: 0 }, b));
    for (const t of transitions()) console.log('transition', (t.k - 1) + '->' + t.k, ':', Math.round(t.zBout / 100), '->', Math.round(t.zTete / 100), 'm | colonne (' + Math.round(t.C.x / 100) + ' ; ' + Math.round(t.C.y / 100) + ')');
    console.log('colonne du pied :', Math.round(PIED.z / 100), '->', Math.round(Z4 / 100), 'm ; transfert C\'', TC.haut, '->', TC.bas, 'm ; descente', DESC.haut, '->', DESC.bas, 'm');
    await I.lancer([S], { pose: argv.includes('--pose'), force: argv.includes('--force') });
  })().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
}
