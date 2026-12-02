// Trop-plein du soufre de S220 vers S222 (Sulfur:S220E91>S222O139, 132 au plan ; utilisateur, 01/12/2026 : « on redirige
// l'overflow de s220 sur le nuke », puis « il faut comprendre pourquoi on toucherait rien de s220 alors que le plan le
// prevoit »). Bilan releve le 01/12 : la foreuse de S220 E91 (impur, 300) se verse dans la ligne de S220 E96 (normal, 600)
// de la tour de 7 ; la ligne ne prend que 672 /min (tour de 7 : 235, tour de 8 : ~437), le fusionneur partage a parts
// egales : E91 a 100 %, E96 a 62 % ; ~228 /min de S220 E96 restent inemployes, plus que les 132 du plan pour S222.
// Montage (coordonnees du monde) :
//  - prise : repartiteur intelligent pose sur la ligne soufre2 (separation de la tour de 7 -> tour de 8, 259 m) la ou elle
//    passe au-dessus de la pile 1 du couloir sud (entre ses colonnes 3 et 4) : devant (vers la tour de 8) = tout, cote
//    sud-ouest = debordement ; colonne d'ascenseurs 259 -> 89 m, entree dans la pile 1 a la colonne 4 ;
//  - couloir sud (chemin du plan S207 -> ... -> S166 -> S222) : etage 3 des piles 1 a 5, etage 7 des piles 6 et 7 (etage
//    3 de la pile 6 : calcaire de S153, 5 : cuivre de S166) ; aux changements de palier, montage du charbon compacte
//    (couloir-sud.js : relais de bout, colonne d'ascenseurs, relais de tete) decale de 5 m a gauche (les poteaux du courant
//    sont a 7 m a droite), la colonne a l'angle exterieur (aucun croisement avec la colonne du charbon compacte) ;
//  - transfert C (s222-couloir-plan.js) : pile 6 c37 -> ascenseur pose seul (133 -> 103 m, au-dessus de la colonne de l'or
//    de S222, qui s'arrete a 91 m) -> pile 7 c32 ; pile 7 jusqu'a c34 -> ascenseur pose seul (103 -> 57 m) -> entree
//    arriere du relais de la ligne de S284 (fusionneur prioritaire de la ligne basse du soufre de S166, avant le partage).
// Phases : plan [--pose] [--force] | ... (pose ensuite)
'use strict';
const fs = require('fs');
const path = require('path');
const CS = require('./couloir-sud');

const G = CS.geometrie();
const ETAGE = { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 7, 7: 7 };
const zE = (g, e) => (g.base + 3 + 2 * (e - 1)) * 100; // monde (uu)
const gauche = (d) => ({ x: d.y, y: -d.x }); // y vers le sud : gauche du nord = ouest
const DIRc = (d) => CS.DIR[CS.card(d)];
const off = (p, v, m) => ({ x: Math.round(p.x + v.x * m * 100), y: Math.round(p.y + v.y * m * 100) });
const lay = (k) => JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', 'pile-couloir-sud-' + k + '.json'), 'utf8'));

// prise sur la ligne soufre2 (convoyeur entre ses relais 2 et 3), colonne au cote sud-ouest
const PRISE = { belt: '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_ConveyorBeltMk6_C_2147428382', at: { x: 168800, y: 197310, z: 25900 }, cap: 35.2, colonne: { x: 168630, y: 197560 } };
// transitions entre piles : relais de bout (pile k-1), colonne a l'angle exterieur, relais de tete (pile k)
function transitions() {
  const T = [];
  for (let k = 2; k <= 6; k++) {
    const gp = G[k - 2], g = G[k - 1], d1 = DIRc(gp.d1), d0 = DIRc(g.d0);
    const meme = CS.card(gp.d1) === CS.card(g.d0);
    // transition droite : tout a 10 m a gauche (la colonne du charbon compacte zigzague jusqu'a 4 m de l'axe, de ce cote a
    // la transition 4 -> 5) ; coude : 6 m a gauche de chaque branche, colonne a l'angle exterieur
    const e = meme ? 10 : 6;
    const C = meme ? off(g.C0, gauche(d1), e) : off(off(g.C0, gauche(d1), e), gauche(d0), e);
    T.push({ k, bout: off(gp.bout, gauche(d1), e), capBout: CS.card(gp.d1), zBout: zE(gp, ETAGE[gp.i]), C, tete: off(g.tete, gauche(d0), e), capTete: CS.card(g.d0), zTete: zE(g, ETAGE[g.i]) });
  }
  return T;
}
// transfert C et arrivee a S222
const L6 = lay(6), L7 = lay(7);
const TC = { at: { x: -134000, y: 225800 }, haut: 133, bas: 103, de: L6.colonnes[37], vers: L7.colonnes[32] };
const A220 = { at: { x: -143400, y: 223400 }, haut: 103, bas: 57, de: L7.colonnes[34] };
const RELAIS284 = { x: -145000, y: 220800, z: 5700 };

module.exports = { G, ETAGE, zE, PRISE, transitions, TC, A220, RELAIS284 };

// --- pose (« go » sur l'hologramme s220-s222, 01/12/2026) -------------------------------------------------------------
// Phases : prise | relais | transitions [k...] | arrivee | lignes [--dry] ; puis pour chaque pile k de 1 a 7 :
//   node pile-convoyeurs.js layouts/pile-couloir-sud-<k>.json colonnes|convoyeurs --ligne soufre-s220|verifie
// Etat : s220-s222-state.json (non versionne). Etiquettes : module:couloir-sud, circuit:soufre-s220, ligne:<cle>.
const CLE = 'Sulfur:S220E91>S222O139', TAG = 'module:couloir-sud', CIRC = 'circuit:soufre-s220';
const SOFT = 'FGCDEncroachingSoftClearance';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dirv = (y) => ({ x: Math.cos((y * Math.PI) / 180), y: Math.sin((y * Math.PI) / 180) });
function pose() {
  const { call, short, etiquettes } = require('./client');
  const { poseur, REC } = require('./pose-lib');
  const DRY = process.argv.includes('--dry');
  const P = poseur({ fichier: path.join(__dirname, 's220-s222-state.json'), dry: DRY, nom: 'soufre S220', appel: call });
  const T = require('./trajet-lib')({ P, call, REC });
  // zone chargee le temps d'une pose loin du joueur (couloir-sud.js transitions : un ascenseur loin du joueur ne trouve
  // rien sous son point d'arrivee)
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
  // ascenseur pose seul (meme regle que nuke-s222-couloir.js descente) : bras du haut au cap `haut` (entree), du bas au cap
  // `bas` (sortie)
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
  const capDe = (a, b) => Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
  const PH = {
    // repartiteur intelligent pose sur la ligne soufre2 (le jeu coupe le convoyeur et raccorde), devant = tout (tour de
    // 8), cote sud-ouest = debordement ; colonne d'ascenseurs de ce cote jusqu'a l'etage 3 de la pile 1, bras vers c4
    async prise() {
      const c4 = lay(1).colonnes[4], zBas = zE(G[0], ETAGE[1]);
      await charge([PRISE.at, { x: PRISE.colonne.x, y: PRISE.colonne.y, z: zBas }], async () => {
        etiquettes(TAG, CIRC, 'role:prise', 'ligne:' + CLE);
        if (!P.st.actors['prise']) {
          const vise = { x: PRISE.at.x, y: PRISE.at.y, z: PRISE.at.z + 300 };
          const pre = await call('buildAim', REC.smart, vise, PRISE.at, { onActor: PRISE.belt, dryRun: true });
          console.log('prise'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '');
          if (DRY) return;
          const r = await call('buildAim', REC.smart, vise, PRISE.at, { onActor: PRISE.belt });
          if (!r.built) throw new Error('prise non construite ' + JSON.stringify(r).slice(0, 200));
          P.st.actors['prise'] = r.actor; P.save();
          console.log('prise'.padEnd(44), 'construite', short(r.actor));
        }
        const S = P.st.actors['prise'], cs = await call('connections', S);
        const sw = dirv(PRISE.cap + 90), deb = cs.filter((c) => c.direction === 'output' && c.name !== 'Output1').sort((a, b) => (b.normal.x * sw.x + b.normal.y * sw.y) - (a.normal.x * sw.x + a.normal.y * sw.y))[0];
        if (!P.st.actors['prise regles']) {
          const idx = { Output1: 0, Output2: 1, Output3: 2 };
          const r = await call('smartRules', S, [{ item: 'any', output: 0 }, { item: 'overflow', output: idx[deb.name] }]);
          P.st.actors['prise regles'] = 'Output1 = tout (tour de 8), ' + deb.name + ' = debordement (S222)'; P.save();
          console.log('prise'.padEnd(44), 'regles', P.st.actors['prise regles'], JSON.stringify(r.rules || r).replace(/\/Game\/FactoryGame\/[^"]*\./g, '').slice(0, 120));
        }
        if (!P.st.actors['prise colonne bas']) {
          etiquettes(TAG, CIRC, 'role:colonne', 'ligne:' + CLE);
          const v = dirv(capDe({ x: deb.location.x, y: deb.location.y }, c4));
          P.st.actors['prise colonne bas'] = await T.colonne('prise colonne', S, deb.name, deb.location.z, zBas, v);
          P.save();
        }
      });
    },
    // relais de bout (pile k-1) et de tete (pile k) des changements de palier, tournes au cap cardinal du trace
    async relais() {
      etiquettes(TAG, CIRC, 'role:relais', 'ligne:' + CLE);
      for (const t of transitions()) {
        await P.build('bout ' + (t.k - 1), REC.merger, { x: t.bout.x, y: t.bout.y, z: t.zBout }, CS.CAP[t.capBout]);
        await P.build('tete ' + t.k, REC.merger, { x: t.tete.x, y: t.tete.y, z: t.zTete }, CS.CAP[t.capTete]);
      }
    },
    // colonnes d'ascenseurs des changements de palier : relais de bout -> relais a l'angle -> colonne -> relais de tete
    async transitions() {
      const only = process.argv.slice(3).filter((a) => /^\d+$/.test(a)).map(Number);
      const vise = transitions().filter((t) => !only.length || only.includes(t.k));
      etiquettes(TAG, CIRC, 'role:colonne', 'ligne:' + CLE);
      await charge(vise.map((t) => ({ x: t.C.x, y: t.C.y, z: t.zBout })), async () => {
        for (const t of vise) {
          console.log('colonne', t.k, ':', (t.zBout / 100).toFixed(0), '->', (t.zTete / 100).toFixed(0), 'm en (' + t.C.x + ' ; ' + t.C.y + ')');
          await T.trajet('colonne ' + t.k, P.A('bout ' + (t.k - 1)), t.capBout, [{ x: t.C.x, y: t.C.y, z: t.zBout }, { x: t.C.x, y: t.C.y, z: t.zTete }], P.A('tete ' + t.k), CS.OPP[t.capTete]);
        }
      });
    },
    // transfert C (pile 6 c37 -> pile 7 c32) et arrivee (pile 7 c34 -> relais de la ligne de S284, entree arriere)
    async arrivee() {
      etiquettes(TAG, CIRC, 'role:colonne', 'ligne:' + CLE);
      const TCL = { at: TC.at, haut: capDe(TC.at, TC.de), bas: capDe(TC.at, TC.de) + 180 };
      // bras du bas : l'axe de l'ascenseur le plus proche de la direction de c32
      const vC = capDe(TC.at, TC.vers);
      const ecart = (a, v) => Math.abs((((a - v + 540) % 360) + 360) % 360 - 180);
      TCL.bas = [0, 90, 180, 270].map((k) => TCL.haut + k).sort((a, b) => ecart(a, vC) - ecart(b, vC))[0];
      const AL = { at: A220.at, haut: capDe(A220.at, A220.de) };
      const vR = capDe(A220.at, RELAIS284);
      AL.bas = [0, 90, 180, 270].map((k) => AL.haut + k).sort((a, b) => ecart(a, vR) - ecart(b, vR))[0];
      console.log('transfert C : haut', TCL.haut, 'bas', TCL.bas, '| arrivee : haut', AL.haut, 'bas', AL.bas);
      await descente('transfert C', TCL, TC.bas * 100, TC.haut * 100);
      await descente('arrivee', AL, A220.bas * 100, A220.haut * 100);
      if (DRY) return;
      const rel = JSON.parse(fs.readFileSync(path.join(__dirname, 'nuke-s222-couloir-state.json'), 'utf8')).actors['soufre S284 bas 0'];
      const a = P.A('arrivee'), o = (await call('connections', a)).find((c) => c.direction === 'output' && !c.connected);
      if (o) await T.lien('arrivee > relais S284', a, o.name, rel, 'E');
    },
    // ligne soufre-s220 ajoutee au plan de chaque pile du couloir sud (connecteurs du moment)
    async lignes() {
      const libre = async (a, io) => { const c = (await call('connections', a)).find((x) => x.direction === io && !x.connected); if (!c) throw new Error(short(a) + ' : aucun connecteur ' + io + ' libre'); return short(a) + '.' + c.name; };
      const entreeVers = async (a, col) => {
        const p = (await call('pose', a)).location, d = { x: col.x - p.x, y: col.y - p.y };
        const ins = (await call('connections', a)).filter((x) => x.direction === 'input' && !x.connected).sort((u, v) => (v.normal.x * d.x + v.normal.y * d.y) - (u.normal.x * d.x + u.normal.y * d.y));
        if (!ins.length) throw new Error(short(a) + ' : aucune entree libre'); return short(a) + '.' + ins[0].name;
      };
      for (let k = 1; k <= 7; k++) {
        const f = path.join(__dirname, 'layouts', 'pile-couloir-sud-' + k + '.json'), L = JSON.parse(fs.readFileSync(f, 'utf8'));
        const fe = path.join(__dirname, 'pile-couloir-sud-' + k + '-state.json'), etat = fs.existsSync(fe) ? JSON.parse(fs.readFileSync(fe, 'utf8')) : { lignes: {} };
        if ((etat.lignes['soufre-s220'] || []).length) { console.log('pile', k, ': soufre-s220 deja posee'); continue; }
        const n = L.colonnes.length;
        const entree = k === 1 ? 4 : k === 7 ? 32 : 0, sortie = k === 6 ? 37 : k === 7 ? 34 : n - 1;
        let l;
        try {
          const de = k === 1 ? await libre(P.A('prise colonne bas'), 'output') : k === 7 ? await libre(P.A('transfert C'), 'output') : short(P.A('tete ' + k)) + '.Output1';
          const a = k === 6 ? await libre(P.A('transfert C'), 'input') : k === 7 ? await libre(P.A('arrivee'), 'input') : await entreeVers(P.A('bout ' + k), L.colonnes[sortie]);
          l = { id: 'soufre-s220', etage: ETAGE[k], entree, sortie, de, a, plan: [CLE] };
        } catch (e) { console.log('pile', k, ': en attente (' + e.message + ')'); continue; }
        L.lignes = L.lignes.filter((x) => x.id !== 'soufre-s220').concat([l]);
        if (!DRY) fs.writeFileSync(f, JSON.stringify(L, null, 1) + '\n');
        console.log('pile', k, '+', JSON.stringify(l));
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
    const c4 = lay(1).colonnes[4];
    B.push(zone('prise : repartiteur intelligent sur la ligne soufre2 (259 m)', PRISE.at, 1.5, 257, 261));
    B.push(zone('prise : colonne d\'ascenseurs 259 -> 89 m', PRISE.colonne, 2, 88, 260));
    B.push(troncon('prise -> pile 1 c4 (etage 3)', PRISE.colonne, c4, 88, 90));
    for (const t of transitions()) {
      const z0 = t.zBout / 100, z1 = t.zTete / 100;
      B.push(zone('pile ' + (t.k - 1) + ' : relais de bout', t.bout, 1.2, z0 - 1.5, z0 + 1.5));
      B.push(troncon('pile ' + (t.k - 1) + ' -> colonne ' + t.k, t.bout, t.C, z0 - 1, z0 + 1));
      B.push(zone('colonne ' + t.k + ' : ' + Math.round(z0) + ' -> ' + Math.round(z1) + ' m', t.C, 2, Math.min(z0, z1) - 1, Math.max(z0, z1) + 1));
      B.push(troncon('colonne ' + t.k + ' -> pile ' + t.k, t.C, t.tete, z1 - 1, z1 + 1));
      B.push(zone('pile ' + t.k + ' : relais de tete', t.tete, 1.2, z1 - 1.5, z1 + 1.5));
    }
    B.push(troncon('transfert C : pile 6 c37 -> ascenseur', TC.de, TC.at, TC.haut - 1, TC.haut + 1));
    B.push(zone('transfert C : ascenseur 133 -> 103 m', TC.at, 1.5, TC.bas - 1, TC.haut + 1));
    B.push(troncon('transfert C : ascenseur -> pile 7 c32', TC.at, TC.vers, TC.bas - 1, TC.bas + 1));
    B.push(troncon('pile 7 c34 -> ascenseur d\'arrivee', A220.de, A220.at, A220.haut - 1, A220.haut + 1));
    B.push(zone('arrivee : ascenseur 103 -> 57 m', A220.at, 1.5, A220.bas - 1, A220.haut + 1));
    B.push(troncon('arrivee -> relais de la ligne de S284 (57 m)', A220.at, RELAIS284, 56, 58));
    const S = I.site('s220-s222', FRAME);
    S.blocs = B.map((b) => Object.assign({ groupe: 'couloir', machines: 0 }, b));
    for (const t of transitions()) console.log('transition', (t.k - 1) + '->' + t.k, ':', Math.round(t.zBout / 100), '->', Math.round(t.zTete / 100), 'm, bout', CS.card({ x: 0, y: 0 }) && t.capBout, '-> tete', t.capTete, '| colonne (' + Math.round(t.C.x / 100) + ' ; ' + Math.round(t.C.y / 100) + ')');
    await I.lancer([S], { pose: argv.includes('--pose'), force: argv.includes('--force') });
  })().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
}
