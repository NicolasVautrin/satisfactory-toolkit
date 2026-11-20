// Priorite du cuivre aux colonnes montantes du filactif (utilisateur, 12/11/2026 : « j'ai l'impression qu'on manque de
// cuivre », puis « go » pour la correction proposee). Analyse dans la base (reseau de cuivre des 70 assembleuses de
// filactif fusionne) : a 67 m, la ligne de chaque colonne passe par deux repartiteurs ordinaires ; celui de x -826 envoie la
// moitie du cuivre a sa colonne montante, l'autre moitie a un groupeur (x -845) qui alimente la troisieme colonne montante
// de y -224 et prend un tiers sur chacune de ses entrees (lignes y -224, y -218, y -232). Les colonnes montantes de x -826
// (y -224 et y -218) manquaient donc de 40 a 50 /min (assembleuses du haut a 42-84 %), pendant que le surplus de la ligne
// y -232 bloquait ses 4 dernieres raffineries.
// Correction : ces deux repartiteurs deviennent des repartiteurs intelligents, sortie vers la colonne montante = tout,
// sortie vers le groupeur = debordement. Methode de convoyeurs.md (« Remplacer un repartiteur par un repartiteur
// intelligent ») : demonter le repartiteur (le jeu recoud l'entree et la sortie centrale), poser le repartiteur
// intelligent sur le convoyeur recousu au meme point, reposer le convoyeur de la sortie laterale, regler les sorties.
// usage : node cuivre-filactif.js [plan|remplace] [--cible y-2268|y-2204|y-2344] [--dry]
//         node cuivre-filactif.js fusion [--dry] | appoint [--pose [--dry]]   (appoint de cuivre a la 3e colonne de y -224)
// Etat : cuivre-filactif-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { call, short, etiquettes } = require('./client');
const LOG = (...a) => console.log(...a); // trace du chantier

const DRY = process.argv.includes('--dry');
const FILE = path.join(__dirname, 'cuivre-filactif-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
st.cibles = st.cibles || {};
const save = () => fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n');
const SMART = 'Recipe_ConveyorAttachmentSplitterSmart_C', BELT = 'Recipe_ConveyorBeltMk6_C', SOFT = 'FGCDEncroachingSoftClearance';
// repartiteurs a remplacer : position relevee dans la base (12/11/2026), le chemin est relu dans la base
// y-2344 (ajoute apres coup, meme jour) : une fois y-2268 et y-2204 prioritaires, la 3e colonne montante de y -224 tirait
// davantage sur la ligne y -232 et le repartiteur de x -826 de cette ligne lui cedait la moitie : la penurie est passee en
// haut de la colonne montante x -828 de y -232 (6 / 2 / 1 cuivre, assembleuse pointee par l'utilisateur a 12 %)
const CIBLES = { 'y-2268': { x: -82600, y: -226800, z: 6700 }, 'y-2204': { x: -82600, y: -220400, z: 6700 }, 'y-2344': { x: -82600, y: -234400, z: 6700 } };
const opt = (k) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };

function trouve(p) {
  const db = new DatabaseSync(path.join(__dirname, 'cache', 'usine.sqlite'), { readOnly: true });
  const r = db.prepare("select path from piece where retire_t is null and classe like '%ConveyorAttachmentSplitter_C' and abs(x - ?) < 50 and abs(y - ?) < 50 and abs(z - ?) < 50").all(p.x, p.y, p.z);
  db.close();
  if (r.length !== 1) throw new Error('repartiteur en ' + JSON.stringify(p) + ' : ' + r.length + ' trouve(s) dans la base');
  return r[0].path;
}
async function voisin(comp) {
  const s = String((await call('dump', comp, 1, 3, ['mConnectedComponent'])).mConnectedComponent || '');
  return s && s !== 'null' ? s : null;
}
const actorOf = (c) => c.slice(0, c.lastIndexOf('.'));

// releve avant demontage : convoyeurs d'entree, de sortie centrale et de sortie laterale (vers la colonne montante)
async function releve(k) {
  const c = st.cibles[k] = st.cibles[k] || {};
  if (c.amont) return c;
  const S = trouve(CIBLES[k]);
  const cs = await call('connections', S);
  const by = Object.fromEntries(cs.map((x) => [x.name, x]));
  const beltOf = async (name) => { const v = await voisin(S + '.' + name); return v ? actorOf(v) : null; };
  const bIn = await beltOf('Input1'), bCentre = await beltOf('Output1');
  const lat = ['Output2', 'Output3'].filter((n) => by[n] && by[n].connected);
  if (!bIn || !bCentre || lat.length !== 1) throw new Error(k + ' : montage inattendu (entree ' + !!bIn + ', centre ' + !!bCentre + ', laterales ' + lat.join(',') + ')');
  const bLat = await beltOf(lat[0]);
  if (!/ConveyorBelt/.test(bLat)) throw new Error(k + ' : la sortie laterale n\'est pas un convoyeur (' + short(bLat) + ')');
  const amont = await voisin(bIn + '.ConveyorAny0'), aval = await voisin(bCentre + '.ConveyorAny1'), colonne = await voisin(bLat + '.ConveyorAny1');
  const pose = await call('pose', S);
  Object.assign(c, { repartiteur: S, at: pose.location, sortieLaterale: lat[0], posLaterale: by[lat[0]].location, convoyeurEntree: bIn, convoyeurCentre: bCentre, convoyeurLateral: bLat, amont, aval, colonne });
  save();
  return c;
}

// Remplacement par reconstruction (12/11/2026) : au demontage du repartiteur y-2268, le jeu n'a PAS recousu l'entree et la
// sortie centrale (repartiteur pose avec ses convoyeurs, pas sur un convoyeur) ; le repartiteur intelligent pose sur le
// bout libre du convoyeur d'entree ne l'a pas coupe (pose a l'envers, 1 m plus haut, entree et centre libres). Methode
// retenue : demonter le repartiteur et ses trois convoyeurs, poser le repartiteur intelligent (build) au meme point, sortie
// centrale vers l'aval, puis trois convoyeurs neufs : amont -> entree, centre -> aval, laterale -> colonne montante
async function remplace(k) {
  const c = await releve(k);
  LOG(k, ': repartiteur', short(c.repartiteur), '| amont', short(c.amont), '| aval', short(c.aval), '| laterale', c.sortieLaterale, '->', short(c.colonne));
  if (DRY) return;
  etiquettes('circuit:filactif-cuivre', 'role:priorite');
  const OK = [SOFT, 'FGCDInvalidFloor'];
  // premier essai sur y-2268 (repartiteur intelligent mal pose) : retire avec son convoyeur lateral
  if (c.intelligent && !c.reconstruit) {
    for (const a of [c.lien, c.intelligent]) if (a) { await call('dismantle', a, true); LOG(k, ': retire', short(a)); }
    delete c.intelligent; delete c.lien; delete c.regles; delete c.nouvelleLaterale; save();
  }
  // 1. demontage du repartiteur et de ses trois convoyeurs
  for (const [flag, a] of [['demonte', c.repartiteur], ['entreeDemontee', c.convoyeurEntree], ['centreDemonte', c.convoyeurCentre], ['ancienLateralDemonte', c.convoyeurLateral]]) {
    if (c[flag] || !a) continue;
    await call('dismantle', a, true);
    c[flag] = true; save();
    LOG(k, ': demonte', short(a));
  }
  // 2. repartiteur intelligent au meme point, Output1 (+x local) vers l'aval
  if (!c.intelligent) {
    const A = (await call('pose', actorOf(c.amont))).location, B = (await call('pose', actorOf(c.aval))).location;
    const yaw = Math.round((Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI / 90) * 90;
    const at = { x: Math.round(c.at.x), y: Math.round(c.at.y), z: Math.round(c.at.z) };
    const pre = await call('build', SMART, at, yaw, { dryRun: true });
    const autres = (pre.blocking || []).filter((b) => !OK.includes(b));
    if (autres.length) throw new Error(k + ' : repartiteur intelligent refuse ' + JSON.stringify(pre.blocking));
    const r = await call('build', SMART, at, yaw, { ignore: OK });
    if (!r.built) throw new Error(k + ' : repartiteur intelligent non construit ' + JSON.stringify(r).slice(0, 300));
    c.intelligent = r.actor; c.reconstruit = true; save();
    LOG(k, ': repartiteur intelligent', short(r.actor), 'cap', yaw);
  }
  // 3. convoyeurs neufs
  const lien = async (flag, from, fromName, to, toName) => {
    if (c[flag]) return;
    const r = await call('belt', BELT, from, fromName, { path: to, name: toName }, {});
    if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error(k + ' : convoyeur ' + flag + ' non pose ' + JSON.stringify(r).slice(0, 300));
    c[flag] = r.actor; save();
    LOG(k, ': convoyeur', flag, short(r.actor));
  };
  const nom = (cn) => cn.slice(cn.lastIndexOf('.') + 1);
  await lien('lienEntree', actorOf(c.amont), nom(c.amont), c.intelligent, 'Input1');
  await lien('lienCentre', c.intelligent, 'Output1', actorOf(c.aval), nom(c.aval));
  if (!c.nouvelleLaterale) {
    const col = (await call('pose', actorOf(c.colonne))).location;
    const cs = await call('connections', c.intelligent);
    c.nouvelleLaterale = cs.filter((x) => /Output[23]/.test(x.name)).sort((a, b) => Math.hypot(a.location.x - col.x, a.location.y - col.y) - Math.hypot(b.location.x - col.x, b.location.y - col.y))[0].name;
    save();
  }
  await lien('lien', c.intelligent, c.nouvelleLaterale, actorOf(c.colonne), nom(c.colonne));
  // 4. regles : 0 = centre (Output1), 1 = Output2, 2 = Output3 ; laterale = tout, centre = debordement
  if (!c.regles) {
    const r = await call('smartRules', c.intelligent, [{ item: 'any', output: c.nouvelleLaterale === 'Output2' ? 1 : 2 }, { item: 'overflow', output: 0 }]);
    c.regles = c.nouvelleLaterale + ' = tout, Output1 = debordement'; save();
    LOG(k, ': regles', c.regles, JSON.stringify(r.rules || r).replace(/\/Game\/FactoryGame\/[^"]*\./g, '').slice(0, 160));
  }
  // controle : tous les connecteurs du repartiteur intelligent pris sauf la seconde laterale
  const cs = await call('connections', c.intelligent);
  LOG(k, ': controle', cs.map((x) => x.name + (x.connected ? '+' : '-')).join(' '));
}

// Appoint de cuivre (utilisateur, 12/11/2026 : « je pense que tu peux acheminer du cuivre au quick wire depuis le splitter
// que je pointe », puis « il faut que tu remplaces le splitter que je pointe par un merger et que tu amenes le surplus de
// cuivre ici ») : apres les trois repartiteurs intelligents, le manque se concentre sur la 3e colonne montante de y -224
// (x -863, alimentee par le trop-plein des trois lignes ; le minerai de cuivre manque de 60 /min a 44 raffineries).
// Le repartiteur R (-863 ; -2 268 ; 67 m, sortie laterale vers la colonne montante, centre et autre laterale libres) devient
// un fusionneur au meme point, sortie vers la colonne montante : entree est <- groupeur x -845 (ligne actuelle), entree
// ouest <- ligne d'appoint depuis la sortie libre du repartiteur de l'utilisateur au bout de la ligne de lingots de
// l'ouest (-1 082 ; -2 346 ; 67 m), tracee hors du jeu (tracer.js, base geographique) et posee par beltline.js.
const MRG = 'Recipe_ConveyorAttachmentMerger_C';
const APPOINT_DE = 'Build_ConveyorAttachmentSplitter_C_2147132692.Output1';
async function fusion() {
  const c = st.fusion = st.fusion || {};
  const OK = [SOFT, 'FGCDInvalidFloor'];
  if (!c.amont) {
    const S = trouve({ x: -86300, y: -226800, z: 6700 });
    const cs = await call('connections', S), by = Object.fromEntries(cs.map((x) => [x.name, x]));
    const lat = ['Output1', 'Output2', 'Output3'].filter((n) => by[n] && by[n].connected);
    if (!by.Input1.connected || lat.length !== 1) throw new Error('fusion : montage inattendu (sorties prises : ' + lat.join(',') + ')');
    const bIn = actorOf(await voisin(S + '.Input1')), bLat = actorOf(await voisin(S + '.' + lat[0]));
    Object.assign(c, { repartiteur: S, at: (await call('pose', S)).location, convoyeurEntree: bIn, convoyeurLateral: bLat, amont: await voisin(bIn + '.ConveyorAny0'), colonne: await voisin(bLat + '.ConveyorAny1') });
    save();
  }
  LOG('fusion : repartiteur', short(c.repartiteur), '| amont', short(c.amont), '| colonne', short(c.colonne));
  if (DRY) return;
  etiquettes('circuit:filactif-cuivre', 'role:appoint');
  for (const [flag, a] of [['demonte', c.repartiteur], ['entreeDemontee', c.convoyeurEntree], ['lateralDemonte', c.convoyeurLateral]]) {
    if (c[flag]) continue;
    await call('dismantle', a, true); c[flag] = true; save(); LOG('fusion : demonte', short(a));
  }
  if (!c.fusionneur) {
    const col = (await call('pose', actorOf(c.colonne))).location;
    const yaw = Math.round((Math.atan2(col.y - c.at.y, col.x - c.at.x) * 180) / Math.PI / 90) * 90;
    const at = { x: Math.round(c.at.x), y: Math.round(c.at.y), z: Math.round(c.at.z) };
    const pre = await call('build', MRG, at, yaw, { dryRun: true });
    const autres = (pre.blocking || []).filter((b) => !OK.includes(b));
    if (autres.length) throw new Error('fusion : fusionneur refuse ' + JSON.stringify(pre.blocking));
    const r = await call('build', MRG, at, yaw, { ignore: OK });
    if (!r.built) throw new Error('fusion : fusionneur non construit ' + JSON.stringify(r).slice(0, 300));
    c.fusionneur = r.actor; c.cap = yaw; save();
    LOG('fusion : fusionneur', short(r.actor), 'cap', yaw);
  }
  // entrees laterales : celle tournee vers l'amont (est) et l'autre (ouest, pour l'appoint)
  if (!c.entreeAmont) {
    const A = (await call('pose', actorOf(c.amont))).location;
    const ins = (await call('connections', c.fusionneur)).filter((x) => /Input[23]/.test(x.name));
    ins.sort((a, b) => ((b.normal.x * (A.x - c.at.x) + b.normal.y * (A.y - c.at.y)) - (a.normal.x * (A.x - c.at.x) + a.normal.y * (A.y - c.at.y))));
    c.entreeAmont = ins[0].name; c.entreeAppoint = ins[1].name; save();
  }
  const lien = async (flag, from, fromName, to, toName) => {
    if (c[flag]) return;
    const r = await call('belt', BELT, from, fromName, { path: to, name: toName }, {});
    if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error('fusion : convoyeur ' + flag + ' non pose ' + JSON.stringify(r).slice(0, 300));
    c[flag] = r.actor; save(); LOG('fusion : convoyeur', flag, short(r.actor));
  };
  const nom = (cn) => cn.slice(cn.lastIndexOf('.') + 1);
  await lien('lienAmont', actorOf(c.amont), nom(c.amont), c.fusionneur, c.entreeAmont);
  await lien('lienColonne', c.fusionneur, 'Output1', actorOf(c.colonne), nom(c.colonne));
  const cs = await call('connections', c.fusionneur);
  LOG('fusion : controle', cs.map((x) => x.name + (x.connected ? '+' : '-')).join(' '), '| entree de l\'appoint :', c.entreeAppoint);
}

// ligne d'appoint : trace (hors du jeu) puis pose (agent du jeu)
async function appoint() {
  const c = st.fusion || {};
  if (!c.fusionneur || !c.entreeAppoint) throw new Error('appoint : fusionneur absent (phase fusion)');
  const { execFileSync } = require('child_process');
  const geo = Object.assign({}, process.env, { TRACER_AGENT: 'geo' });
  if (!process.argv.includes('--pose')) {
    const out = execFileSync(process.execPath, [path.join(__dirname, 'tracer.js'), 'convoyeur', '--de', APPOINT_DE, '--a', short(c.fusionneur) + '.' + c.entreeAppoint, '--nom', 'cuivre-filactif-appoint'], { encoding: 'utf8', maxBuffer: 64 << 20, env: geo });
    LOG(out.split('\n').filter((l) => !/^relief \d|^$/.test(l)).join('\n'));
    return;
  }
  const jeu = Object.assign({}, process.env, { FG_ETIQUETTES: 'circuit:filactif-cuivre,role:appoint' }); delete jeu.TRACER_AGENT;
  const out = execFileSync(process.execPath, [path.join(__dirname, 'beltline.js'), 'traces/cuivre-filactif-appoint-ligne.json', DRY ? 'check' : 'build', '--nom', 'cuivre-filactif-appoint'], { encoding: 'utf8', maxBuffer: 64 << 20, env: jeu });
  LOG(out.trim().split('\n').slice(-12).join('\n'));
}

// Surplus des lignes de cuivre de l'ouest (utilisateur, 12/11/2026 : « sous moi y'a 3 lignes de cuivre qui saturent, pour
// moi elles devraient etre mergees en une seule », solution 1 retenue : reunir seulement leurs surplus). Les trois lignes
// finissent sur l'axe y -2 346 a 67 m : sud a x -1 242, 75 m a x -1 158, nord a x -1 082 (repartiteur de l'utilisateur,
// depart de la ligne d'appoint). Les deux premieres envoient leur surplus par la sortie nord de leur repartiteur de bout
// vers l'entree laterale du relais voisin de la ligne nord (en l'air a 67 m sur y -2 362), en face, 15 m plus au nord.
const SURPLUS = [
  ['surplus sud', 'Build_ConveyorAttachmentSplitter_C_2147160128', 'Output3', 'Build_ConveyorAttachmentMerger_C_2147032776', 'Input2'],
  ['surplus 75 m', 'Build_ConveyorAttachmentSplitter_C_2147141513', 'Output3', 'Build_ConveyorAttachmentMerger_C_2147032716', 'Input2'],
];
async function surplus() {
  st.surplus = st.surplus || {};
  if (!DRY) etiquettes('circuit:filactif-cuivre', 'role:surplus');
  for (const [k, a, an, b, bn] of SURPLUS) {
    if (st.surplus[k]) { LOG(k, 'deja pose', short(st.surplus[k])); continue; }
    const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
    const r = await call('belt', BELT, PRE + a, an, { path: PRE + b, name: bn }, { dryRun: DRY });
    if (DRY) { LOG(k, r.blocking && r.blocking.length ? 'REFUS ' + JSON.stringify(r.blocking) : 'valide (essai)'); continue; }
    if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error(k + ' : convoyeur non pose ' + JSON.stringify(r).slice(0, 300));
    st.surplus[k] = r.actor; save();
    LOG(k, ': convoyeur', short(r.actor), a.split('_').pop() + '.' + an, '->', b.split('_').pop() + '.' + bn);
  }
}

// Repartiteur de bout en debordement (utilisateur, 12/11/2026 : « il faut que tu remplaces le splitter selectionne par un
// smart splitter, tu renvoies que l'overflow vers la ligne du nord ») : repartiteur ordinaire dont une laterale va a la
// colonne montante et l'autre au convoyeur de surplus (SURPLUS) ; reconstruit en repartiteur intelligent au meme point et au
// meme cap : laterale de la colonne = tout, laterale du surplus = debordement. Cible : nom du repartiteur (--repartiteur).
async function debordement(nomRep) {
  const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
  const S0 = PRE + nomRep;
  st.debordement = st.debordement || {};
  const c = st.debordement[nomRep] = st.debordement[nomRep] || {};
  const OK = [SOFT, 'FGCDInvalidFloor'];
  const surplusBelts = new Set(Object.values(st.surplus || {}));
  if (!c.amont) {
    const cs = await call('connections', S0);
    const outs = cs.filter((x) => /Output/.test(x.name) && x.connected);
    const info = [];
    for (const o of outs) { const b = actorOf(await voisin(S0 + '.' + o.name)); info.push({ sortie: o.name, belt: b, dest: await voisin(b + '.ConveyorAny1'), surplus: surplusBelts.has(b) }); }
    // surplus : convoyeur de SURPLUS, sinon la sortie centrale (bout de la ligne nord : depart de la ligne d'appoint)
    if (!info.some((i) => i.surplus)) for (const i of info) if (i.sortie === 'Output1') i.surplus = true;
    const deb = info.filter((i) => i.surplus), tout = info.filter((i) => !i.surplus);
    c.sortieDebOrigine = deb.length === 1 ? deb[0].sortie : null;
    if (deb.length !== 1 || tout.length !== 1) throw new Error(nomRep + ' : montage inattendu ' + JSON.stringify(info.map((i) => [i.sortie, short(i.belt), i.surplus])));
    const bIn = actorOf(await voisin(S0 + '.Input1'));
    const pose = await call('pose', S0);
    Object.assign(c, { repartiteur: S0, at: pose.location, cap: Math.round(pose.rotation.yaw), convoyeurEntree: bIn, amont: await voisin(bIn + '.ConveyorAny0'), convoyeurTout: tout[0].belt, destTout: tout[0].dest, convoyeurDeb: deb[0].belt, destDeb: deb[0].dest });
    save();
  }
  LOG(nomRep, ': amont', short(c.amont), '| tout ->', short(c.destTout), '| debordement ->', short(c.destDeb), '| cap', c.cap);
  if (DRY) return;
  etiquettes('circuit:filactif-cuivre', 'role:surplus');
  for (const [flag, a] of [['demonte', c.repartiteur], ['entreeDemontee', c.convoyeurEntree], ['toutDemonte', c.convoyeurTout], ['debDemonte', c.convoyeurDeb]]) {
    if (c[flag]) continue;
    await call('dismantle', a, true); c[flag] = true; save(); LOG(nomRep, ': demonte', short(a));
  }
  // le convoyeur de surplus demonte n'est plus dans SURPLUS : retire de l'etat (le nouveau est note ici)
  for (const [k, v] of Object.entries(st.surplus || {})) if (v === c.convoyeurDeb) { delete st.surplus[k]; save(); }
  if (!c.intelligent) {
    const at = { x: Math.round(c.at.x), y: Math.round(c.at.y), z: Math.round(c.at.z) };
    const pre = await call('build', SMART, at, c.cap, { dryRun: true });
    const autres = (pre.blocking || []).filter((b) => !OK.includes(b));
    if (autres.length) throw new Error(nomRep + ' : repartiteur intelligent refuse ' + JSON.stringify(pre.blocking));
    const r = await call('build', SMART, at, c.cap, { ignore: OK });
    if (!r.built) throw new Error(nomRep + ' : repartiteur intelligent non construit ' + JSON.stringify(r).slice(0, 300));
    c.intelligent = r.actor; save(); LOG(nomRep, ': repartiteur intelligent', short(r.actor), 'cap', c.cap);
  }
  if (!c.sortieTout) {
    const T = (await call('pose', actorOf(c.destTout))).location, B = (await call('pose', actorOf(c.destDeb))).location;
    const lat = (await call('connections', c.intelligent)).filter((x) => /Output[23]/.test(x.name));
    const d = (o, p) => Math.hypot(o.location.x - p.x, o.location.y - p.y);
    lat.sort((a, b) => d(a, T) - d(b, T));
    c.sortieTout = lat[0].name; c.sortieDeb = c.sortieDebOrigine === 'Output1' ? 'Output1' : lat[1].name; save();
  }
  const lien = async (flag, from, fromName, to, toName) => {
    if (c[flag]) return;
    const r = await call('belt', BELT, from, fromName, { path: to, name: toName }, {});
    if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error(nomRep + ' : convoyeur ' + flag + ' non pose ' + JSON.stringify(r).slice(0, 300));
    c[flag] = r.actor; save(); LOG(nomRep, ': convoyeur', flag, short(r.actor));
  };
  const nom = (cn) => cn.slice(cn.lastIndexOf('.') + 1);
  await lien('lienEntree', actorOf(c.amont), nom(c.amont), c.intelligent, 'Input1');
  await lien('lienTout', c.intelligent, c.sortieTout, actorOf(c.destTout), nom(c.destTout));
  await lien('lienDeb', c.intelligent, c.sortieDeb, actorOf(c.destDeb), nom(c.destDeb));
  if (!c.regles) {
    const idx = (n) => ({ Output1: 0, Output2: 1, Output3: 2 })[n];
    const r = await call('smartRules', c.intelligent, [{ item: 'any', output: idx(c.sortieTout) }, { item: 'overflow', output: idx(c.sortieDeb) }]);
    c.regles = c.sortieTout + ' = tout, ' + c.sortieDeb + ' = debordement'; save();
    LOG(nomRep, ': regles', c.regles, JSON.stringify(r.rules || r).replace(/\/Game\/FactoryGame\/[^"]*\./g, '').slice(0, 160));
  }
  const cs = await call('connections', c.intelligent);
  LOG(nomRep, ': controle', cs.map((x) => x.name + (x.connected ? '+' : '-')).join(' '));
}

const phase = process.argv[2] || 'plan';
(async () => {
  if (phase === 'debordement') return debordement(opt('repartiteur'));
  if (phase === 'surplus') return surplus();
  if (phase === 'fusion') return fusion();
  if (phase === 'appoint') return appoint();
  const ks = opt('cible') ? [opt('cible')] : Object.keys(CIBLES);
  for (const k of ks) {
    if (!CIBLES[k]) throw new Error('cible inconnue ' + k);
    if (phase === 'plan') { const c = await releve(k); LOG(k, JSON.stringify(c, null, 1).replace(/\/Game\/FactoryGame\/Map\/GameLevel01\/Persistent_Level\.Persistent_Level:PersistentLevel\./g, '')); }
    else if (phase === 'remplace') await remplace(k);
    else throw new Error('usage : node cuivre-filactif.js [plan|remplace] [--cible y-2268|y-2204] [--dry]');
  }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
