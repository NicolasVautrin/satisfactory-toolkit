// Fusionneur prioritaire a la sortie de l'ascenseur de la ligne S2 (utilisateur, 14/11/2026 : « est ce que tu peux mettre
// un priority merger a la sortie de ce lift en la surelevant un peu je voudrais y brancher la ligne sud en y greffant un
// splitter », « priorite au sud », puis « le fusionneur peut se brancher directement sur la sortie du lift, laisse le jeu
// faire, comme quand tu positionnes un splitter sur belt »).
// Ascenseur S2 (tampon de soufre de g) refait du meme convoyeur amont (+34,4 m) jusqu'a -9,6 m en (751 ; -2 698), 2 m plus
// haut que l'ancien bas, sortie tournee au nord comme l'ascenseur d'origine (molette 90 ou 270, gardee si la sortie
// regarde le nord, comme soufre-fuel-3-5.js) ; fusionneur prioritaire accroche par le jeu sur cette sortie (buildAim sur
// l'ascenseur) ; sa sortie -> convoyeur aval du poteau c0 (etage 2, -12 m). Priorite 1 a l'entree sud (celle de
// l'ascenseur), 0 aux entrees laterales (la ligne sud, par un repartiteur que l'utilisateur greffe).
// Premier essai (meme jour) : fusionneur pose a l'aplomb, ascenseur raccorde a son entree ouest par la tolerance
// d'accrochage, sortie de l'ascenseur restee tournee a l'ouest (defaut visuel, le soufre passait) : demonte ici.
// usage : node soufre-s2-prioritaire.js [--dry]     etat : soufre-s2-prioritaire-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const PR = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FILE = path.join(__dirname, 'soufre-s2-prioritaire-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
st.pieces = st.pieces || {}; st.demonte = st.demonte || []; st.v2 = st.v2 || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SOFT = 'FGCDEncroachingSoftClearance', AIR = 'FGCDInvalidFloor';
const REC = { prio: 'Recipe_ConveyorAttachmentMergerPriority_C', lift: 'Recipe_ConveyorLiftMk6_C', belt: 'Recipe_ConveyorBeltMk6_C' };

const AMONT = PR + 'Build_ConveyorBeltMk6_C_2146793563';         // arrive au haut de l'ascenseur (ConveyorAny1, +34,4 m)
const AVAL = PR + 'Build_ConveyorBeltMk6_C_2146792916';          // part du poteau c0 vers le nord (ConveyorAny0)
const BAS = { x: 75100, y: -269800, z: -960 };                   // bas de l'ascenseur, 2 m au-dessus de l'ancien (-11,6 m)
const fmt = (l) => [l.x, l.y, l.z].map((v) => Math.round(v / 10) / 10).join(',');

(async () => {
  if (DRY) { console.log('pose reelle seulement : l\'ascenseur se pose bout libre puis se garde selon le sens de sa sortie'); return; }
  etiquettes('plan:soufre-s2-prioritaire', 'circuit:soufre-fuel-3-5', 'role:ligne');
  try {
    // premier essai demonte (sortie, ascenseur, fusionneur)
    for (const k of ['sortie', 'ascenseur', 'fusionneur']) {
      const p = st.pieces[k];
      if (!p || st.demonte.includes(p)) continue;
      const r = await call('dismantle', p, true);
      console.log('demonte (1er essai)'.padEnd(34), k, short(p), r && r.dismantled ? 'ok' : JSON.stringify(r).slice(0, 80));
      st.demonte.push(p); save();
      await sleep(500);
    }
    // ascenseur, bout bas libre, sortie au nord
    if (!st.v2.ascenseur) {
      const a1 = (await call('connections', AMONT)).find((c) => c.name === 'ConveyorAny1');
      if (a1.connected) throw new Error('le haut du convoyeur amont est encore raccorde : ' + a1.to);
      for (const es of [90, 270]) {
        const r = await call('belt', REC.lift, AMONT, 'ConveyorAny1', BAS, { endZ: BAS.z, snapTolerance: 400, endScroll: es, ignore: [SOFT] });
        if (!r.built) { console.log(('ascenseur (molette ' + es + ')').padEnd(34), 'NON construit', JSON.stringify(r.blocking || r).slice(0, 120)); continue; }
        const libre = (await call('connections', r.actor)).find((c) => !c.connected);
        const ok = libre && Math.abs(libre.location.z - BAS.z) < 60 && libre.normal.y < -0.9;
        console.log(('ascenseur (molette ' + es + ')').padEnd(34), short(r.actor), 'bas @' + (libre ? fmt(libre.location) + ' normale ' + libre.normal.x.toFixed(2) + ',' + libre.normal.y.toFixed(2) : '?'), ok ? 'ok' : 'mal tourne, demonte');
        if (ok) { st.v2.ascenseur = r.actor; st.v2.basAscenseur = libre.name; save(); break; }
        await call('dismantle', r.actor, true); await sleep(1500);
      }
      if (!st.v2.ascenseur) throw new Error('ascenseur : sortie pas au nord a ' + BAS.z / 100 + ' m');
    }
    // fusionneur accroche par le jeu sur la sortie de l'ascenseur, sortie au nord (vers c0) : rotation de la molette
    // essayee jusqu'a la bonne. Le jeu refait l'ascenseur quand on y accroche une piece (nouveau numero, constate le
    // 14/11/2026) : l'ascenseur courant est celui dont le haut part du convoyeur amont.
    const ascenseurCourant = async () => { const a1 = (await call('connections', AMONT)).find((c) => c.name === 'ConveyorAny1'); return a1.connected ? String(a1.to).slice(0, String(a1.to).lastIndexOf('.')) : null; };
    const decrire = (cs) => cs.filter((c) => /Input|Output/.test(c.name)).map((c) => c.name + '@' + fmt(c.location) + ' n=' + Math.round(c.normal.x) + ',' + Math.round(c.normal.y) + (c.connected ? ' -> ' + short(String(c.to).split('.').slice(0, -1).join('.')) : ' libre')).join(' | ');
    if (st.v2.fusionneur) {
      const o = (await call('connections', st.v2.fusionneur)).find((c) => c.name === 'Output1');
      if (!(o.normal.y < -0.9)) { await call('dismantle', st.v2.fusionneur, true); console.log('fusionneur (sortie pas au nord)'.padEnd(34), 'demonte', short(st.v2.fusionneur)); delete st.v2.fusionneur; save(); await sleep(1500); }
    }
    for (const sr of [undefined, 270, 90, 180]) {
      if (st.v2.fusionneur) break;
      const L = await ascenseurCourant();
      const bout = (await call('connections', L)).find((c) => !c.connected);
      if (!bout || !(bout.normal.y < -0.9)) throw new Error('bas de l\'ascenseur ' + short(L) + ' pas libre ou pas tourne au nord');
      const p = bout.location, o = { onActor: L, ignore: [SOFT] };
      if (sr !== undefined) o.scrollRotation = sr;
      const r = await call('buildAim', REC.prio, { x: p.x, y: p.y + 300, z: p.z + 800 }, p, o);
      if (!r.built) { console.log(('fusionneur (molette ' + sr + ')').padEnd(34), 'NON construit', JSON.stringify(r.blocking || r).slice(0, 120)); continue; }
      const cs = await call('connections', r.actor), out = cs.find((c) => c.name === 'Output1');
      const ok = out.normal.y < -0.9 && cs.some((c) => c.direction === 'input' && c.connected && /ConveyorLift/.test(String(c.to)));
      console.log(('fusionneur (molette ' + sr + ')').padEnd(34), short(r.actor), ok ? 'ok' : 'sortie pas au nord, demonte', '|', decrire(cs));
      if (ok) { st.v2.fusionneur = r.actor; save(); break; }
      await call('dismantle', r.actor, true); await sleep(1500);
    }
    if (!st.v2.fusionneur) throw new Error('aucune rotation ne tourne la sortie du fusionneur au nord');
    st.v2.ascenseur = await ascenseurCourant(); save();
    const M = st.v2.fusionneur, cs = await call('connections', M);
    console.log('   fusionneur :', decrire(cs));
    const entreeAsc = cs.find((c) => c.direction === 'input' && c.connected && String(c.to).includes(short(st.v2.ascenseur)));
    if (!entreeAsc) throw new Error('le fusionneur n\'est pas raccorde a l\'ascenseur ' + short(st.v2.ascenseur));
    // sortie -> convoyeur aval (poteau c0)
    if (!st.v2.sortie) {
      const r = await call('belt', REC.belt, M, 'Output1', { path: AVAL, name: 'ConveyorAny0' }, { ignore: [SOFT] });
      console.log('fusionneur > c0'.padEnd(34), r.built ? 'construit ' + short(r.actor) : 'NON construit ' + JSON.stringify(r.blocking || r).slice(0, 150), r.snapped && r.snapped.some((s) => s === null) ? 'BOUT NON ACCROCHE' : '');
      if (!r.built) throw new Error('sortie non construite');
      st.v2.sortie = r.actor; save();
    }
    // priorite au sud : l'entree de l'ascenseur
    const pr = {}; for (const c of cs.filter((x) => x.direction === 'input')) pr[c.name] = c.name === entreeAsc.name ? 1 : 0;
    console.log('priorites'.padEnd(34), JSON.stringify((await call('mergerPriorities', M, pr)).priorities), '(' + entreeAsc.name + ' = ascenseur, normale ' + Math.round(entreeAsc.normal.x) + ',' + Math.round(entreeAsc.normal.y) + ')');
    console.log('libres pour la ligne sud :', cs.filter((c) => c.direction === 'input' && !c.connected).map((c) => c.name + ' (' + (c.normal.x > 0.7 ? 'est' : c.normal.x < -0.7 ? 'ouest' : c.normal.y > 0.7 ? 'sud' : 'nord') + ')').join(', '));
  } finally { etiquettes(); }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
