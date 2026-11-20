// Trieur generique en sortie de quai de dechargement (utilisateur, 28/10/2026 : « il faut un layout generique, donc
// possiblement plus de 2 composants a trier », « le tampon a la sortie du quai ne sert a rien quand il y a un trieur
// derriere ») : tout le montage au sol tient dans la voie du quai (16 m), en modules de 25 m vers l'avant, un par objet.
//  - file a la hauteur de la sortie basse du quai, sur son axe : S1 4,3 m apres la sortie, puis par objet k :
//    S(k) (objet k -> a droite, le reste tout droit), M(k) 5 m plus loin (reunit la file et le trop-plein de BR(k)) ;
//  - colonne 5 m a droite de la file : BR(k) (tout au centre, trop-plein -> M(k)), conteneur C(k) dans l'axe de la
//    colonne (11 m de long, 5 m de large ; c'est lui le tampon), sortie haute (+8,5 m) -> R(k) -> ascenseur -> T(k) a la
//    hauteur de transit de l'objet (14 m au moins : au-dessus des conteneurs des voies voisines, 11,5 m ; une hauteur par
//    objet pour que les lignes ne se croisent jamais au meme niveau). T(k) est la tete libre de la ligne de l'objet ;
//  - broyeur au bout de la file : objets non prevus et trop-pleins.
// Ecarts du trieur valide de N211 O143 q3 (27/10/2026) : 5 m entre pieces, boites separees d'au moins 50 cm.
// Regles des repartiteurs intelligents (sorties : 0 = centre, 1 = Output2, 2 = Output3) : S(k) [non defini -> centre,
// objet -> Output2 (droite)] ; BR(k) [tout -> centre, trop-plein -> Output3 (gauche, vers la file)].
// Sortie de T(k) : vers l'avant par defaut, ou vers un point cardinal (N, S, E, O) pour partir droit vers le consommateur
// (utilisateur, 28/10/2026 : « c'est un peu le bordel dans l'approche acier et caoutchouc, simplifie ca ») ; prendre la
// hauteur de transit a la hauteur ou la ligne entre chez le consommateur, plutot que redescendre puis remonter.
// Variante compacte (--compact ; utilisateur, 28/10/2026 : « orienter les conteneurs a 90° quitte a placer les splitters
// au-dessus, ca devrait tenir dans une lane de quai ») : 5,5 m par objet. La sortie du quai monte a la file par un
// ascenseur pose directement sur elle (bras du haut vers l'avant), puis un convoyeur jusqu'a P1 a 5,5 m du quai ; file de
// repartiteurs programmables P(k) au-dessus des conteneurs couches en travers de la voie (11 m sur 16, entrees a
// gauche, sorties a droite). P(k) : objet k a gauche, le reste et le trop-plein tout droit (un repartiteur programmable
// accepte plusieurs regles par sortie : plus de BR ni de M). Ascenseur de la sortie gauche de P(k) dans l'entree haute de
// C(k) (meme aplomb, meme cote) ; tete de ligne : ascenseur de la sortie haute de C(k) jusqu'a la hauteur de l'objet,
// bout du haut libre tourne vers l'avant (24 m au moins, au-dessus de la tour du broyeur ; la plus haute pour le 1er
// objet, pour que les lignes ne croisent aucune colonne) : la ligne partira de ce bout. Broyeur au bout, sous la file (F,
// ascenseur). La tete peut aussi partir vers la gauche ou vers le quai (sens), jamais vers la droite. Plus de relais
// R0 / R1 ni de fusionneur T(k) depuis le 16/11/2026 (« c'est quoi ce merger ? », « tu peux placer ce lift directement a
// la sortie du quai », « on a dit compact donc tu rapproches le tampon le plus pres possible du quai ») : voir
// ascenseurDirect.
// Deux sorties (--compact --deux-sorties ; utilisateur, 28/10/2026 : « on pourrait avoir des repartiteurs au-dessus et sous
// les conteneurs ») : conteneurs releves de 5 m, la sortie basse du quai file tout droit dessous (Pb(k), a sa hauteur), la
// sortie haute monte dessus (ascenseur direct, P(k), 5 m plus haut). Ascenseur de la sortie gauche de Pb(k) dans l'entree basse de
// C(k) : meme colonne que celui de P(k) dans l'entree haute, sans chevauchement. Restes : FH (en haut, tourne vers la
// gauche) descend par ascenseur dans l'entree gauche de FB (en bas), FB -> ascenseur -> convoyeur -> broyeur, pose sous
// les conteneurs, entree tournee vers l'avant (16/11/2026, « place ce broyeur sous les tampons » : le trieur du q2 de
// N266 E102 h0 finit 2 m apres FB au lieu de 17 m).
// Ascenseurs P(k) / Pb(k) -> C(k) ecartes pour un moniteur (standard depuis le 13/11/2026, utilisateur : « ecarte les
// lifts des tampons que l'on puisse inserer un monitor entre le lift et le tampon », « ca doit rester compact, juste la
// place d'un monitor », « tu en feras le standard pour les trieurs ») : convoyeur de 3 m depuis la sortie du trieur,
// ascenseur, convoyeur de 3 m jusqu'a l'entree du tampon, moniteur dessus (voir ascenseurMesure). Un trieur pose avant
// garde son ascenseur direct ; ecarte-ascenseurs-o143.js a refait celui du quai q1 de N211 O143.
// usage : node trieur.js <quai> <objet:hauteur_m[:sens]>[,...] [--dry]
//         node trieur.js <quai> <objet[:hauteur_m[:sens]]>[,...] --compact [--deux-sorties] [--dry]
//   quai : acteur (Build_TrainDockingStation_C_...) ; objet : motif cherche dans l'inventaire du quai (Rotor, SteelIngot)
//   ou chemin de classe complet ; sens : N, S, E ou O (pas vers le quai). ex. node trieur.js <quai> SteelIngot:40:O,Rubber:52.5:E
// Etat : trieur-<quai>-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const SOFT = 'FGCDEncroachingSoftClearance';
const REC = {
  belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', merger: 'Recipe_ConveyorAttachmentMerger_C',
  smart: 'Recipe_ConveyorAttachmentSplitterSmart_C', box: 'Recipe_StorageContainerMk2_C', sink: 'Recipe_ResourceSink_C',
  prog: 'Recipe_ConveyorAttachmentSplitterProgrammable_C', monitor: 'Recipe_ConveyorMonitor_C',
};
// geometrie d'un module, en cm, le long de l'avant (a) et vers la droite (b) depuis la sortie basse du quai
const G = { s1: 430, pas: 2500, m: 500, b: 500, c: 1300, r: 2200, t: 2600, broyeur: 3550, bBroyeur: 100 };
// variante compacte : R0 / R1 (montee), P(k) tous les 5,5 m sur l'axe a +13,5 m, conteneur centre au milieu de la voie
// (b +3 m : entrees a b -1 m, sorties a b +7 m), T(k) a b +6 m, F au-dessus de l'entree du broyeur (b +1 m)
// (deux sorties : conteneurs et file du haut releves de dz, broyeur sous les conteneurs : sousRecul, sousB, sousZ)
// p1 : 5,5 m depuis que l'ascenseur part directement de la sortie du quai (16/11/2026, « on a dit compact donc tu
// rapproches le tampon le plus pres possible du quai ») : l'ascenseur tient dans les 2 premiers metres, le conteneur C1
// (2,5 m de part et d'autre de P1) commence a 3 m ; avant, 14,5 m (relais R0 a 5 m et R1 a 9 m)
// broyeur sous les conteneurs (deux sorties) : pivot 6 m avant le dernier P(k) (entree 1 m avant, tournee vers l'avant),
// 4,8 m a droite (boite de 16 m : 5,2 m a gauche de l'axe, 10,8 m a droite ; tour sous la file du bas, mat de 10 cm a
// 1 m a gauche de l'axe, entre deux convoyeurs Pb -> C), base 23,7 m sous les conteneurs (mat jusqu'a 23,4 m, sous eux ;
// tour jusqu'a 18,2 m, sous la file du bas ; entree 3 m au-dessus de la mer a -17 m au q2 de N266 E102 h0)
const GC = { p1: 550, pas: 550, zf: 1350, bc: 300, bt: 600, f: 550, broyeur: 900, bBroyeur: 100, zt: 2400, dzt: 400, dz: 500, sousRecul: 600, sousB: 480, sousZ: 2370 };
const COMPACT = process.argv.includes('--compact');
const DEUX = process.argv.includes('--deux-sorties');

const args = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const QUAI = args[0] && (args[0].startsWith('/') ? args[0] : PREFIX + args[0]);
const OBJETS = (args[1] || '').split(',').filter(Boolean).map((s) => { const [motif, h, sens] = s.split(':'); return { motif, z: Math.round(Number(h) * 100), sens }; });
const CAP = { E: 0, S: 90, O: 180, N: -90 }, DIR = { E: [1, 0], S: [0, 1], O: [-1, 0], N: [0, -1] };
// entree libre d'une piece tournee vers (vx, vy)
async function entree(actor, vx, vy) {
  const l = (await call('connections', actor)).filter((c) => c.direction === 'input' && !c.connected).sort((a, b) => (b.normal.x * vx + b.normal.y * vy) - (a.normal.x * vx + a.normal.y * vy));
  if (!l.length || l[0].normal.x * vx + l[0].normal.y * vy < 0.7) throw new Error('aucune entree libre tournee vers ' + vx + ',' + vy + ' sur ' + short(actor));
  return l[0].name;
}

const FILE = QUAI && path.join(__dirname, 'trieur-' + short(QUAI).replace(/^Build_TrainDockingStation_C_/, 'quai-') + '-state.json');
const st = FILE && fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'rules']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? 'valide (essai)' : 'NON construit';
  console.log(key.padEnd(30), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw) {
  if (st.actors[key]) return st.actors[key];
  let r = await call('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, AIR));
  // degagement souple seul en cause (13/11/2026, q4 de N211 O143 : P2 et C2 sous la ligne gardee a 56 m) : accepte
  if (!r.built && !DRY && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    console.log(key.padEnd(30), 'degagement souple seul en cause, accepte');
    r = await call('build', recipe, at, yaw, { ignore: AIR.ignore.concat(SOFT) });
  }
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function link(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(30), 'a construire'); return null; }
  let r;
  try { r = await call('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({ dryRun: DRY }, opts || {})); } catch (e) {
    // connecteurs face a face a 2 m : la visee du depart glisse sur celui d'en face (« accroche au depart echouee (200 uu
    // ...) », 13/11/2026) ; pose depuis l'autre bout, le jeu oriente le convoyeur d'apres les connecteurs
    if (!/accroche au depart/.test(e.message)) throw e;
    console.log(key.padEnd(30), 'accroche au depart glissee, pose depuis l\'arrivee');
    [from, fromName, to, toName] = [to, toName, from, fromName];
    r = await call('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({ dryRun: DRY }, opts || {}));
  }
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || {}, { ignore: [SOFT] });
    const t = await call('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(30), 'degagement souple seul en cause, accepte'); r = DRY ? t : await call('belt', recipe, from, fromName, { path: to, name: toName }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
async function rules(key, actor, list) {
  if (st.rules[key] || DRY || !actor) return;
  const r = await call('smartRules', actor, list);
  st.rules[key] = true; save();
  console.log(('regles ' + key).padEnd(30), JSON.stringify(r.rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, ''));
}
// classe d'objet : chemin complet, ou motif cherche dans l'inventaire du quai
async function classe(motif) {
  if (motif.startsWith('/Game/')) return motif;
  const inv = (await call('dump', QUAI, 1, 1, ['mInventory'])).mInventory;
  const s = await call('dump', inv, 4, 60, ['mInventoryStacks']);
  const it = (s.mInventoryStacks || []).find((x) => x.NumItems && new RegExp(motif).test(String(x.Item.ItemClass)));
  if (!it) throw new Error('objet ' + motif + ' absent du quai : donner le chemin de classe complet');
  return String(it.Item.ItemClass);
}
// courant du broyeur : poteau alimente le plus proche qui a une place (100 m au plus)
async function courant(sink) {
  if (DRY || !sink || st.links['cable broyeur']) return;
  if ((await call('power', sink)).wires > 0) { st.links['cable broyeur'] = true; save(); return; }
  const at = (await call('pose', sink)).location;
  const poles = (await call('scan', 'FGBuildablePowerPole', at, 10000, 30, {})).items.sort((a, b) => a.distance - b.distance);
  for (const it of poles) {
    const pw = await call('power', it.path);
    if (!pw.wires || pw.wires >= pw.maxWires) continue;
    const w = await call('wire', it.path, sink, {});
    if (w.built) { st.links['cable broyeur'] = w.actor || true; save(); console.log('cable broyeur'.padEnd(30), short(it.path), Math.round(it.distance / 100), 'm'); return; }
  }
  throw new Error('broyeur : aucun poteau alimente libre a 100 m');
}

// Ascenseur d'une sortie de trieur dans une entree de tampon, ecarte pour un moniteur (voir l'en-tete). Sortie et entree
// a l'aplomb l'une de l'autre, tournees du meme cote (n). Le convoyeur du haut s'accroche d'abord a un relais provisoire
// (fusionneur en l'air, devant le connecteur), demonte ; l'ascenseur part de son bout libre, hauteur IMPOSEE (endZ) a
// celle du connecteur du bas ; le convoyeur du bas se pose depuis le bout libre de l'ascenseur. Descente (P -> entree
// haute) : convoyeur du trieur en haut ; montee (Pb -> entree basse) : convoyeur du tampon en haut. Hauteurs controlees
// a 50 cm pres. (Poses d'abord entre deux bouts libres sans hauteur : le jeu prenait celle du rayon de visee, descentes
// posees en montee, 19,5 -> 23,5 m au lieu de 18,5 -> 13,5 ; raccords inscrits de force mais ascenseurs a cote des
// convoyeurs, « t'as completement foire le trieur », 13/11/2026 ; refaits par repare-ascenseurs-mesure.js.)
// Moniteur au milieu du convoyeur du tampon, etiquettes role:moniteur + tags. Essai a blanc : rien (relais d'abord).
// 3 m : le moniteur mesure a 2,4 m du debut de son convoyeur (mOffsetAlongConveyor 240 uu). Essai du 13/11/2026 au q1 de
// N211 O143, 10 min, tampon jamais plein : convoyeur de 3 m 583/min pour 584/min sur la file en amont ; convoyeur de 2 m
// 16/min pour 582/min (point de mesure au-dela du bout).
const ECART = 300;
async function ascenseurMesure(key, from, fromName, to, toName, tags) {
  if (st.links[key]) return st.links[key];   // trieur pose avant le 13/11/2026 : ascenseur direct, garde
  if (!from || !to || DRY) { console.log(key.padEnd(30), DRY ? 'ascenseur ecarte : pose reelle seulement' : 'a construire'); return null; }
  const S = (await call('connections', from)).find((c) => c.name === fromName);
  const E = (await call('connections', to)).find((c) => c.name === toName);
  const n = S.normal;
  if (Math.hypot(S.location.x - E.location.x, S.location.y - E.location.y) > 20 || n.x * E.normal.x + n.y * E.normal.y < 0.99) throw new Error(key + ' : sortie et entree pas a l\'aplomb du meme cote');
  const at = (L, z) => ({ x: Math.round(S.location.x + n.x * L), y: Math.round(S.location.y + n.y * L), z: Math.round(z) });
  const cap = Math.round(Math.atan2(n.y, n.x) * 180 / Math.PI);
  let b1 = st.links[key + ' convoyeur trieur'], b2 = st.links[key + ' convoyeur tampon'];
  const descente = S.location.z > E.location.z;
  if (!st.links[key + ' ascenseur']) {
    // convoyeur du haut sur un relais provisoire, relais demonte
    if (descente && !b1) b1 = await link(key + ' convoyeur trieur', REC.belt, from, fromName, await build(key + ' relais 1', REC.merger, at(ECART + 100, S.location.z), cap), 'Input1');
    if (!descente && !b2) b2 = await link(key + ' convoyeur tampon', REC.belt, await build(key + ' relais 2', REC.merger, at(ECART + 100, E.location.z), cap + 180), 'Output1', to, toName);
    for (const k of [key + ' relais 1', key + ' relais 2']) {
      if (!st.actors[k]) continue;
      await call('dismantle', st.actors[k], true); console.log(k.padEnd(30), 'relais provisoire demonte');
      delete st.actors[k]; save();
      await new Promise((r) => setTimeout(r, 1500));   // un ascenseur voit encore les pieces demontees a l'instant
    }
    // ascenseur du bout libre du convoyeur du haut, hauteur imposee, verifiee
    const [hb, hc, zBas] = descente ? [b1, 'ConveyorAny1', E.location.z] : [b2, 'ConveyorAny0', S.location.z];
    const h = (await call('connections', hb)).find((c) => c.name === hc);
    const r = await call('belt', REC.lift, hb, hc, { x: Math.round(h.location.x), y: Math.round(h.location.y), z: Math.round(zBas) }, { endZ: Math.round(zBas), snapTolerance: 400 });
    report(key + ' ascenseur', r);
    const cs = await call('connections', r.actor), libre = cs.find((c) => !c.connected);
    if (!libre || Math.abs(libre.location.z - zBas) > 50) { await call('dismantle', r.actor, true); throw new Error(key + ' : ascenseur pose a la mauvaise hauteur, demonte (bout libre ' + (libre ? Math.round(libre.location.z) : 'aucun') + ' uu pour ' + Math.round(zBas) + ', haut ' + Math.round(h.location.z) + ')'); }
    st.links[key + ' ascenseur'] = r.actor; save();
    // convoyeur du bas, du bout libre de l'ascenseur
    if (descente) b2 = await link(key + ' convoyeur tampon', REC.belt, r.actor, libre.name, to, toName);
    else b1 = await link(key + ' convoyeur trieur', REC.belt, from, fromName, r.actor, libre.name);
  }
  if (!st.actors[key + ' moniteur']) {
    const m = at(ECART / 2, E.location.z), up = { x: m.x, y: m.y, z: m.z + 800 };
    etiquettes('role:moniteur', ...tags);
    let r = await call('buildAim', REC.monitor, up, m, { onActor: b2 });
    if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await call('buildAim', REC.monitor, up, m, { onActor: b2, ignore: [SOFT] });
    etiquettes();
    report(key + ' moniteur', r);
    st.actors[key + ' moniteur'] = r.actor; save();
  }
  return st.links[key + ' ascenseur'];
}

// Ascenseur pose directement sur un connecteur (sortie du quai, sortie haute d'un conteneur), sans relais (regle de
// l'utilisateur, 13/11/2026 : un ascenseur se raccorde directement ; un fusionneur seulement la ou des lignes se
// rejoignent ; 16/11/2026 au q2 de N266 E102 h0 : « c'est quoi ce merger ? » sur la tete T1, « tu peux placer ce lift
// directement a la sortie du quai » sur l'ascenseur R0 -> R1). Bout du haut libre a zHaut (endZ, verifie a 50 cm),
// tourne vers dir : rotation du bras essayee a 180, 90, -90 puis 0 degres, gardee si la normale du bout libre vaut dir
// (le bras du bas pointe vers le connecteur de depart). Sert a la montee du quai (puis convoyeur jusqu'a P1) et aux
// tetes de ligne (plus de fusionneur T(k) : la ligne partira du bout libre).
async function ascenseurDirect(key, C, sortie, zHaut, dir) {
  if (st.links[key]) return st.links[key];
  if (DRY || !C) { console.log(key.padEnd(30), DRY ? 'ascenseur direct : pose reelle seulement' : 'a construire'); return null; }
  for (const scroll of [180, 90, -90, 0]) {
    const s = (await call('connections', C)).find((c) => c.name === sortie);
    const cible = { x: Math.round(s.location.x), y: Math.round(s.location.y), z: Math.round(zHaut) }, o = { endZ: Math.round(zHaut), snapTolerance: 400, endScroll: scroll };
    let r = await call('belt', REC.lift, C, sortie, cible, o);
    // degagement souple seul (quai, repartiteur voisin) : accepte apres verification a blanc, comme pour les convoyeurs
    if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
      const t = await call('belt', REC.lift, C, sortie, cible, Object.assign({ dryRun: true, ignore: [SOFT] }, o));
      if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(30), 'degagement souple seul en cause, accepte'); r = await call('belt', REC.lift, C, sortie, cible, Object.assign({ ignore: [SOFT] }, o)); }
    }
    if (!r.built) { report(key, r); return null; }
    const cs = await call('connections', r.actor), libre = cs.find((c) => !c.connected);
    const ok = libre && Math.abs(libre.location.z - zHaut) <= 50 && libre.normal.x * dir.x + libre.normal.y * dir.y > 0.9;
    console.log(key.padEnd(30), 'essai bras', scroll, ':', cs.map((c) => c.name + (c.connected ? '*' : '') + ' z ' + Math.round(c.location.z) + ' n ' + [c.normal.x, c.normal.y, c.normal.z].map((v) => Math.round(v * 10) / 10).join(',')).join(' | '));
    if (ok) { report(key, r); console.log(key.padEnd(30), 'bout libre a', Math.round(libre.location.z / 10) / 10, 'm, bras tourne de', scroll); st.links[key] = r.actor; save(); return r.actor; }
    await call('dismantle', r.actor, true);
    await new Promise((res) => setTimeout(res, 1500));
  }
  throw new Error(key + ' : aucune rotation du bras ne tourne le bout libre vers ' + JSON.stringify(dir));
}
const boutLibre = async (lift) => (await call('connections', lift)).find((c) => !c.connected).name;

// Variante compacte (voir l'en-tete) ; P(a, b, z) : repere du quai, cap : cap de l'avant, Z / Z1 : hauteur des sorties
// basse / haute du quai, d : vecteur vers la droite, f : vers l'avant
async function compact(P, cap, Z, Z1, d, f) {
  const dz = DEUX ? GC.dz : 0, ZC = Z - 100 + dz, ZP = GC.zf + dz, n = OBJETS.length;
  // montee de la sortie (haute) du quai a la file des P(k) : convoyeur, ascenseur au pied (a r0), bras du haut retourne
  // vers l'avant, convoyeur jusqu'a P1 (plus de relais R0 / R1)
  // ascenseur pose AVANT P1 : P1 deja la, a 3,2 m de son bout et face a lui, le jeu y accrochait l'ascenseur de lui-meme
  // (raccord a distance, hauteur demandee ignoree, 16/11/2026) ; puis P1, puis convoyeur droit jusqu'a son entree
  const montee = await ascenseurDirect('quai > P1 ascenseur', QUAI, DEUX ? 'Output1' : 'Output0', ZP, f);
  const P1 = await build('P1', REC.prog, P(GC.p1, 0, ZP), cap);
  if (montee && !st.links['quai > P1']) await link('quai > P1', REC.belt, montee, await boutLibre(montee), P1, 'Input1');
  let prev = null, prevB = QUAI, prevBOut = 'Output0';
  const regles = (item) => [{ item: 'undefined', output: 0 }, { item: 'overflow', output: 0 }, { item, output: 2 }];
  for (const [k, o] of OBJETS.entries()) {
    const a = GC.p1 + GC.pas * k, i = k + 1;
    const item = st.rules['P' + i] && (!DEUX || st.rules['Pb' + i]) ? null : await classe(o.motif);
    const Pk = i === 1 ? P1 : await build('P' + i, REC.prog, P(a, 0, ZP), cap);
    const C = await build('C' + i, REC.box, P(a, GC.bc, ZC), cap);
    if (i > 1) await link('P' + k + ' > P' + i, REC.belt, prev, 'Output1', Pk, 'Input1');
    // sortie gauche de P(k) a l'aplomb de l'entree haute de C(k), meme cote (ascenseur ecarte, moniteur) ; sortie haute
    // de C(k) : ascenseur jusqu'a la hauteur de transit, tete libre vers l'avant (ou vers son sens)
    await ascenseurMesure('P' + i + ' > C' + i, Pk, 'Output3', C, 'Input1', ['objet:' + o.motif, 'tampon:C' + i, 'entree:haute']);
    await ascenseurDirect('C' + i + ' > tete', C, 'Output2', o.z, o.sens ? { x: DIR[o.sens][0], y: DIR[o.sens][1] } : f);
    await rules('P' + i, Pk, regles(item));
    prev = Pk;
    if (!DEUX) continue;
    // file du bas : sortie gauche de Pb(k) a l'aplomb de l'entree basse de C(k)
    const B = await build('Pb' + i, REC.prog, P(a, 0, Z), cap);
    await link((i === 1 ? 'quai' : 'Pb' + k) + ' > Pb' + i, REC.belt, prevB, prevBOut, B, 'Input1');
    await ascenseurMesure('Pb' + i + ' > C' + i, B, 'Output3', C, 'Input0', ['objet:' + o.motif, 'tampon:C' + i, 'entree:basse']);
    await rules('Pb' + i, B, regles(item));
    prevB = B; prevBOut = 'Output1';
  }
  const aF = GC.p1 + GC.pas * (n - 1) + GC.f;
  let K;
  if (!DEUX) {
    const F = await build('F', REC.merger, P(aF, GC.bBroyeur, GC.zf), cap);
    K = await build('broyeur', REC.sink, P(aF + GC.broyeur, GC.bBroyeur, ZC), cap + 90);
    await link('P' + n + ' > F', REC.belt, prev, 'Output1', F, 'Input1');
    await link('F > broyeur', REC.lift, F, 'Output1', K, 'Input0', { snapTolerance: 400 });
  } else {
    // FH tourne vers la gauche : la file du haut entre par son cote (entree gauche, tournee vers le quai) et sa sortie
    // est a l'aplomb de l'entree gauche de FB
    const FH = await build('FH', REC.merger, P(aF, GC.bBroyeur, ZP), cap - 90);
    const FB = await build('FB', REC.merger, P(aF, GC.bBroyeur, Z), cap);
    await link('P' + n + ' > FH', REC.belt, prev, 'Output1', FH, 'Input3');
    await link('Pb' + n + ' > FB', REC.belt, prevB, prevBOut, FB, 'Input1');
    await link('FH > FB', REC.lift, FH, 'Output1', FB, 'Input3', { snapTolerance: 400 });
    // broyeur sous les conteneurs (utilisateur, 16/11/2026, q2 de N266 E102 h0 : « place ce broyeur sous les tampons ») :
    // entree tournee vers l'avant, sous le dernier conteneur ; FB -> ascenseur (bout du bas tourne vers le quai) ->
    // convoyeur -> broyeur. Avant, broyeur au bout de la file (10 m apres FB) : demonte et repose ici.
    if (st.actors.broyeur && !st.broyeurSous && !DRY) {
      const vieux = [st.links['FB > broyeur'], st.actors.broyeur].filter(Boolean);
      console.log('ancien broyeur'.padEnd(30), 'demonte', JSON.stringify(await call('dismantleMany', vieux, true)));
      for (const k of ['FB > broyeur', 'cable broyeur']) delete st.links[k];
      delete st.actors.broyeur; save();
      await new Promise((r) => setTimeout(r, 1500));
    }
    const aLast = GC.p1 + GC.pas * (n - 1);
    K = await build('broyeur', REC.sink, P(aLast - GC.sousRecul, GC.sousB, ZC - GC.sousZ), cap - 90);
    if (K && !DRY) { st.broyeurSous = true; save(); }
    const entreeK = K && !DRY ? (await call('connections', K)).find((c) => c.name === 'Input0') : null;
    const desc = entreeK && await ascenseurDirect('FB > broyeur ascenseur', FB, 'Output1', Math.round(entreeK.location.z), { x: -f.x, y: -f.y });
    if (desc && !st.links['FB > broyeur']) await link('FB > broyeur', REC.belt, desc, await boutLibre(desc), K, 'Input0');
  }
  await courant(K);
}

(async () => {
  if (!QUAI || !OBJETS.length) throw new Error('usage : node trieur.js <quai> <objet:hauteur_m>[,...] [--compact] [--dry]');
  if (COMPACT) {
    // hauteurs par defaut : la plus basse (24 m) pour le dernier objet, 4 m de plus par objet en remontant la file
    OBJETS.forEach((o, k) => { if (!(o.z > 0)) o.z = GC.zt + GC.dzt * (OBJETS.length - 1 - k); });
    if (OBJETS.some((o) => o.z < GC.zt)) throw new Error('variante compacte : hauteur de transit sous 24 m (tour du broyeur)');
  }
  if (DEUX && !COMPACT) throw new Error('--deux-sorties : variante compacte seulement');
  if (OBJETS.some((o) => !(o.z >= 1400))) throw new Error('hauteur de transit manquante ou sous 14 m');
  if (OBJETS.some((o) => o.sens && !CAP.hasOwnProperty(o.sens))) throw new Error('sens de sortie : N, S, E ou O');
  const outs = await call('connections', QUAI);
  const out = outs.find((c) => c.name === 'Output0'), out1 = outs.find((c) => c.name === 'Output1');
  if (out.connected && !st.links['quai > S1'] && !st.links[DEUX ? 'quai > Pb1' : 'quai > P1 ascenseur']) throw new Error('sortie basse du quai deja raccordee : demonter son montage avant');
  if (DEUX && out1.connected && !st.links['quai > P1 ascenseur']) throw new Error('sortie haute du quai deja raccordee : demonter son montage avant');
  // repere : origine a la sortie basse, a vers l'avant (normale de la sortie), b vers la droite
  const O = out.location, f = { x: Math.round(out.normal.x), y: Math.round(out.normal.y) }, d = { x: -f.y, y: f.x };
  const cap = Math.round(Math.atan2(f.y, f.x) * 180 / Math.PI);
  const P = (a, b, z) => ({ x: O.x + f.x * a + d.x * b, y: O.y + f.y * a + d.y * b, z });
  const Z = Math.round(O.z), ZC = Z - 100, ZR = Z + 400;
  st.quai = QUAI; st.objets = OBJETS; save();
  if (COMPACT && OBJETS.some((o) => o.sens && DIR[o.sens][0] === d.x && DIR[o.sens][1] === d.y)) throw new Error('variante compacte : pas de sortie vers la droite (l\'ascenseur du conteneur y arrive)');
  if (COMPACT) return compact(P, cap, Z, Math.round(out1.location.z), d, f);
  let prev = QUAI, prevOut = 'Output0';
  for (const [k, o] of OBJETS.entries()) {
    const a0 = G.s1 + G.pas * k, n = k + 1;
    const item = st.rules['S' + n] ? null : await classe(o.motif); // regles deja posees : classe inutile
    const S = await build('S' + n, REC.smart, P(a0, 0, Z), cap);
    const M = await build('M' + n, REC.merger, P(a0 + G.m, 0, Z), cap);
    const BR = await build('BR' + n, REC.smart, P(a0 + G.m, G.b, Z), cap);
    const C = await build('C' + n, REC.box, P(a0 + G.c, G.b, ZC), cap - 90);
    const R = await build('R' + n, REC.merger, P(a0 + G.r, G.b, ZR), cap);
    if (o.sens && DIR[o.sens][0] === -f.x && DIR[o.sens][1] === -f.y) throw new Error(o.motif + ' : la sortie ne peut pas revenir vers le quai');
    const T = await build('T' + n, REC.merger, P(a0 + G.t, G.b, o.z), o.sens ? CAP[o.sens] : cap);
    await link((n === 1 ? 'quai' : 'M' + k) + ' > S' + n, REC.belt, prev, prevOut, S, 'Input1');
    await link('S' + n + ' > M' + n, REC.belt, S, 'Output1', M, 'Input1');
    await link('S' + n + ' > BR' + n, REC.belt, S, 'Output2', BR, 'Input1');
    await link('BR' + n + ' > C' + n, REC.belt, BR, 'Output1', C, 'Input0');
    await link('BR' + n + ' trop-plein > M' + n, REC.belt, BR, 'Output3', M, 'Input2');
    await link('C' + n + ' > R' + n, REC.belt, C, 'Output2', R, 'Input1');
    // l'ascenseur arrive par l'entree de T tournee vers le quai (l'entree arriere si T sort vers l'avant, sinon un cote)
    await link('R' + n + ' > T' + n, REC.lift, R, 'Output1', T, T && !DRY ? await entree(T, -f.x, -f.y) : 'Input1', { snapTolerance: 400 });
    await rules('S' + n, S, [{ item: 'undefined', output: 0 }, { item, output: 1 }]);
    await rules('BR' + n, BR, [{ item: 'any', output: 0 }, { item: 'overflow', output: 2 }]);
    prev = M; prevOut = 'Output1';
  }
  const aLast = G.s1 + G.pas * (OBJETS.length - 1);
  const K = await build('broyeur', REC.sink, P(aLast + G.broyeur, G.bBroyeur, ZC), cap + 90);
  await link('M' + OBJETS.length + ' > broyeur', REC.belt, prev, prevOut, K, 'Input0');
  await courant(K);
})().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
