// Tournee N266 E126 h3 -> N211 O143 refaite (utilisateur, 13/11/2026 : « il faut revoir le chargement de la gare pointee
// c'est incomprehensible, ce que je propose c'est un trieur souffre / cat sur la gare du dessous, les quais de chargement
// deviennent cat / souffre / rotor & stator / rubber & acier », puis « go pour la variante ») : q1 caterium, q2 soufre,
// q3 acier + caoutchouc (inchange), q4 rotors + stators.
// Etape 1 (h3-trieurs) : le caterium et le soufre de N266 E126 h0 q1, et les lignes soufre-e102 et soufre-carburant,
// arrivent melanges au tampon du q1 de h3 par deux entrees :
//  - basse (z 29) : fusionneur 2140802811 (colonne basse de h0 + les deux lignes de soufre) -> convoyeur -> Input0 ;
//  - haute (z 33) : colonne haute de h0 -> fusionneur 2140804061 -> 2140804042 -> Input1.
// Deux repartiteurs programmables trient : caterium tout droit vers le q1, soufre a l'ouest vers le tampon du q2 de h3
// (2145816028, Input0 en bas, Input1 en haut, libere des stators a l'etape 3). Bas : pose sur le convoyeur 2140802811 ->
// q1 (convoyeur demonte, repartiteur, deux convoyeurs). Haut : a la place du fusionneur 2140804061 (fusionneur, son
// convoyeur vers 2140804042 et l'ascenseur de la colonne demontes puis reposes). Regles provisoires : tout vers le q1
// (rien ne change avant la bascule) ; a la bascule, soufre a l'ouest seulement, caterium au q1, sans trop-plein de
// l'un vers l'autre (utilisateur, 13/11/2026 : « on a decide de separer souffre et cat et toi tu remelange tout ») :
// un tampon du q2 plein arrete le soufre au repartiteur, et le caterium qui le suit sur le meme convoyeur avec lui.
// Le 13/11/2026 apres-midi, ces deux repartiteurs ont fait place a un vrai trieur (phase h3-trieur) : le repartiteur
// du bas est garde comme P1, celui du haut et la colonne haute de h0 qui montait entre les tampons sont demontes.
// usage : node variante-n266e126.js h3-trieurs [--dry] | h3-regles provisoire|soufre | h3-trieur [--dry] | etat
// Etat : variante-n266e126-state.json (non versionne).
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'variante-n266e126-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {}, demontes: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const A = (n) => PRE + n;
const REC = { belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', prog: 'Recipe_ConveyorAttachmentSplitterProgrammable_C' };
const AIR = ['FGCDInvalidFloor'], SOFT = 'FGCDEncroachingSoftClearance';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche/.test(e.message)) throw e; await sleep(1500); } } }
const conn = async (a, n) => (await rpc('connections', a)).find((c) => c.name === n);
const yawOf = (v) => Math.round(Math.atan2(v.y, v.x) * 180 / Math.PI);

const Q1 = A('Build_StorageContainerMk2_C_2145816114'), Q2 = A('Build_StorageContainerMk2_C_2145816028');
const ARR_BAS = A('Build_ConveyorAttachmentMerger_C_2140802811'), BELT_BAS = A('Build_ConveyorBeltMk6_C_2140802544');
const HAUT = A('Build_ConveyorAttachmentMerger_C_2140804061'), HAUT_BELT = A('Build_ConveyorBeltMk6_C_2140803711');
const HAUT_LIFT = A('Build_ConveyorLiftMk6_C_2140803796'), PIED_HAUT = A('Build_ConveyorAttachmentMerger_C_2140804071');
const ARR_HAUT = A('Build_ConveyorAttachmentMerger_C_2140804042');
const CAT = '/Game/FactoryGame/Resource/RawResources/OreGold/Desc_OreGold.Desc_OreGold_C';
const SUL = '/Game/FactoryGame/Resource/RawResources/Sulfur/Desc_Sulfur.Desc_Sulfur_C';

async function build(key, recipe, at, yaw) {
  if (st.actors[key]) return st.actors[key];
  const pre = await rpc('build', recipe, at, yaw, { dryRun: true, ignore: AIR });
  const autres = (pre.blocking || []).filter((b) => b !== SOFT);
  console.log(key.padEnd(30), JSON.stringify(at), 'cap', yaw, DRY ? 'essai ' + JSON.stringify(pre.blocking || []) : '');
  if (autres.length) throw new Error(key + ' refuse ' + JSON.stringify(pre.blocking));
  if (DRY) return null;
  const r = await rpc('build', recipe, at, yaw, { ignore: (pre.blocking || []).length ? AIR.concat(SOFT) : AIR });
  if (!r.built) throw new Error(key + ' non construit');
  st.actors[key] = r.actor; save(); console.log(key.padEnd(30), 'construit', short(r.actor));
  return r.actor;
}
// convoyeur ou ascenseur entre deux connecteurs ; depart glisse (connecteurs face a face proches) : pose depuis l'arrivee
async function lien(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (DRY) { console.log(key.padEnd(30), 'a poser'); return null; }
  let r;
  try { r = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, opts || {}); } catch (e) {
    if (!/accroche au depart/.test(e.message)) throw e;
    console.log(key.padEnd(30), 'accroche au depart glissee, pose depuis l\'arrivee');
    r = await rpc('belt', recipe, to, toName, { path: from, name: fromName }, opts || {});
  }
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    console.log(key.padEnd(30), 'degagement souple seul en cause, accepte');
    r = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({}, opts || {}, { ignore: [SOFT] }));
  }
  if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' non pose ' + JSON.stringify(r).slice(0, 300));
  st.links[key] = r.actor; save(); console.log(key.padEnd(30), 'pose', short(r.actor));
  return r.actor;
}
async function demonte(key, a) {
  if (st.demontes[key] || DRY) { if (DRY) console.log(key.padEnd(30), 'a demonter', short(a)); return; }
  // controle par la position, pas par le nom (13/11/2026 : deux ascenseurs demontes par leur nom sont restes debout sous
  // un autre nom, entree libre, au q4 et au q2 de N211 O143) : piece de meme classe encore la a moins d'1 m -> demontee
  const p = (await rpc('pose', a)).location, cls = short(a).replace(/_\d+$/, '');
  await rpc('dismantle', a, true); st.demontes[key] = a; save(); console.log(key.padEnd(30), 'demonte', short(a));
  await sleep(1000);
  const reste = ((await rpc('scan', 'FGBuildable', p, 100, 20, {})).items || []).filter((it) => short(it.path).startsWith(cls));
  for (const it of reste) { console.log(key.padEnd(30), 'ENCORE LA sous', short(it.path), '-> demonte'); await rpc('dismantle', it.path, true); }
}
// sortie laterale d'un repartiteur tournee vers l'ouest (-X) et sortie centrale
async function sorties(S) {
  const cs = await rpc('connections', S);
  const ouest = cs.find((c) => /Output[23]/.test(c.name) && c.normal.x < -0.7);
  if (!ouest) throw new Error(short(S) + ' : pas de sortie a l\'ouest');
  return { ouest: ouest.name, idx: ouest.name === 'Output2' ? 1 : 2 };
}

const PHASES = {
  async 'h3-trieurs'() {
    etiquettes('circuit:variante-n266e126', 'role:trieur', 'chaine:h3-q1-bas');
    // bas : repartiteur sur le convoyeur 2140802811 -> q1.Input0, a 6 m de l'arrivee (sortie au sud)
    if (!st.actors['trieur bas']) {
      const o = await conn(ARR_BAS, 'Output1'), i = await conn(Q1, 'Input0');
      const at = { x: Math.round(o.location.x), y: Math.round(o.location.y + 600), z: Math.round(o.location.z) };
      if (!DRY) await demonte('convoyeur arrivee basse > q1', BELT_BAS);
      await sleep(DRY ? 0 : 1000);
      await build('trieur bas', REC.prog, at, yawOf(o.normal));
      void i;
    }
    const SB = st.actors['trieur bas'];
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-q1-bas');
    await lien('arrivee basse > trieur bas', REC.belt, ARR_BAS, 'Output1', SB, 'Input1');
    await lien('trieur bas > q1', REC.belt, SB, 'Output1', Q1, 'Input0');
    if (SB && !DRY) await rpc('smartRules', SB, [{ item: 'any', output: 0 }]);
    if (SB) { const s = await sorties(SB); await lien('trieur bas > q2 (soufre)', REC.belt, SB, s.ouest, Q2, 'Input0'); }
    // haut : repartiteur a la place du fusionneur 2140804061 (entree au nord, sur l'ascenseur ; sortie centrale au sud)
    etiquettes('circuit:variante-n266e126', 'role:trieur', 'chaine:h3-q1-haut');
    if (!st.actors['trieur haut']) {
      const p = (await rpc('pose', HAUT)).location;
      if (!DRY) { await demonte('convoyeur haut > arrivee haute', HAUT_BELT); await demonte('ascenseur colonne haute', HAUT_LIFT); await demonte('fusionneur haut', HAUT); await sleep(1500); }
      await build('trieur haut', REC.prog, { x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z) }, 90);
    }
    const SH = st.actors['trieur haut'];
    if (SH && !DRY) await rpc('smartRules', SH, [{ item: 'any', output: (await sortiesEst(SH)).idx }]);
    etiquettes('circuit:variante-n266e126', 'role:ascenseur', 'chaine:h3-q1-haut');
    await lien('colonne haute > trieur haut', REC.lift, PIED_HAUT, 'Output1', SH, 'Input1', { snapTolerance: 400 });
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-q1-haut');
    if (SH) { const e = await sortiesEst(SH); await lien('trieur haut > arrivee haute', REC.belt, SH, e.est, ARR_HAUT, 'Input2'); }
    etiquettes();
  },
  // regles des deux repartiteurs : provisoire (tout vers le q1) ou soufre (soufre a l'ouest, caterium et objet egare
  // vers le q1, pas de trop-plein : le soufre ne passe jamais au q1)
  async 'h3-regles'(m) {
    const mode = m || argv[1];
    if (st.actors['h3t P2']) throw new Error('trieur du q1 de h3 refait : ses regles sont posees par h3-trieur');
    for (const k of ['trieur bas', 'trieur haut']) {
      const S = st.actors[k]; if (!S) throw new Error(k + ' absent');
      const q1 = k === 'trieur bas' ? 0 : (await sortiesEst(S)).idx, so = (await sorties(S)).idx;
      const r = mode === 'soufre' ? [{ item: 'undefined', output: q1 }, { item: SUL, output: so }, { item: CAT, output: q1 }] : [{ item: 'any', output: q1 }];
      console.log(k.padEnd(14), JSON.stringify((await rpc('smartRules', S, r)).rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, ''));
    }
  },
  // Etape 2, N211 O143 q4 (rotors puis rotors + stators) : tampon vide (rotors en surplus, accord de l'utilisateur) et
  // montage demonte jusqu'au fusionneur 2142744141 (56 m) exclu ; trieur.js pose ensuite le trieur standard.
  async 'o143-q4-demolir'() {
    const T = A('Build_StorageContainerMk2_C_2142744307');
    if (!st.demontes['q4 tampon'] && !DRY) {
      const d = await rpc('dump', T, 1, 5, ['mStorageInventory']);
      const r = await rpc('removeItems', d.mStorageInventory.path || d.mStorageInventory, 100000, '/Game/FactoryGame/Resource/Parts/Rotor/Desc_Rotor.Desc_Rotor_C');
      console.log('q4 tampon'.padEnd(30), 'rotors retires', r.before - r.now);
    }
    for (const [k, a] of [['q4 quai > tampon bas', 'Build_ConveyorBeltMk6_C_2142744286'], ['q4 quai > tampon haut', 'Build_ConveyorBeltMk6_C_2142744249'],
      ['q4 tampon', 'Build_StorageContainerMk2_C_2142744307'], ['q4 tampon > fusionneur', 'Build_ConveyorBeltMk6_C_2142744158'],
      ['q4 fusionneur pied', 'Build_ConveyorAttachmentMerger_C_2142744219'], ['q4 ascenseur 8-56', 'Build_ConveyorLiftMk6_C_2142744065']]) await demonte(k, A(a));
  },
  // tetes du trieur du q4 (etat de trieur.js) : T1 rotors -> fusionneur 2142744141 (ligne des barres de combustible,
  // entree est), T2 stators -> fusionneur 2142698566 (ligne des barres EM, 52 m, entree ouest)
  async 'o143-q4-tetes'() {
    const tr = JSON.parse(fs.readFileSync(path.join(__dirname, 'trieur-quai-2145675841-state.json'), 'utf8'));
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:o143-q4');
    await lien('q4 T1 rotors > ligne combustible', REC.belt, tr.actors.T1, 'Output1', A('Build_ConveyorAttachmentMerger_C_2142744141'), 'Input2');
    await lien('q4 T2 stators > ligne barres EM', REC.belt, tr.actors.T2, 'Output1', A('Build_ConveyorAttachmentMerger_C_2142698566'), 'Input3');
    etiquettes();
  },
  // Etape 3, h3 : stators vers la ligne des rotors. Depart : sortie est du fusionneur 2144504666 (fin du collecteur des
  // stators, 64 m), ou commencait l'ascenseur 2147423046 vers le tampon du q2 ; arrivee : entree nord du fusionneur
  // 2147415800 (ligne des rotors, 17 m, dernier fusionneur avant leur ascenseur). Trace par routeur-air.js (relais en
  // l'air, convoyeurs a plat, ascenseurs verticaux), comme soufre-carburant.js ; l'ancien ascenseur et son convoyeur vers
  // le q2 sont ignores au trace et demontes a la pose.
  async 'h3-stators-trace'() {
    const R = require('./routeur-air');
    // boite alignee sur la colonne d'arrivee (zone d'arrivee x0 = x1 = X : vide si X est hors de la grille de 4 m)
    const a0 = await conn(STATORS.arrivee, STATORS.entree), X0 = Math.round(a0.location.x);
    const M = await R.monde(Object.assign({}, STATORS.boite, { x0: X0 - 1600, x1: X0 + 10400 }), new Set([STATORS.vieux_lift, STATORS.vieux_belt].map(short)));
    const o = (await rpc('pose', STATORS.depart)).location, a = await conn(STATORS.arrivee, STATORS.entree);
    const dep = { x: Math.round(o.x), y: Math.round(o.y), z: Math.round(o.z), cap: 0 };
    const X = Math.round(a.location.x), Y = Math.round(a.location.y), Z = Math.round(a.location.z);
    const but = { x0: X, x1: X, y0: Y + 800, y1: Y + 2800, z: Z, sortie: 3, col: { x: X, y: Y, d: { x: 0, y: -1 } } };
    const r = R.route(M, dep, but);
    const pts = R.relais(M, r.path);
    st.traceStators = pts.map(({ x, y, z, lift }) => ({ x, y, z, lift })); save();
    console.log(pts.length, 'relais,', pts.filter((q) => q.lift).length, 'ascenseur(s),', r.explores, 'cases');
    console.log(pts.map((q) => (q.lift ? '^' : '') + [q.x, q.y, q.z].map((v) => Math.round(v / 100)).join(',')).join(' > '));
  },
  async 'h3-stators-ligne'() {
    if (!st.traceStators) throw new Error('h3-stators-trace d\'abord');
    if (!DRY) { await demonte('stators vieux convoyeur > q2', STATORS.vieux_belt); await demonte('stators vieil ascenseur', STATORS.vieux_lift); await sleep(1500); }
    etiquettes('circuit:variante-n266e126', 'role:relais', 'chaine:h3-stators');
    const last = await chemin('stators', STATORS.depart, 'E', st.traceStators, 'N');
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-stators');
    await lien('stators > ligne rotors', REC.belt, last, await port(last, 'output', 'N'), STATORS.arrivee, STATORS.entree);
    etiquettes();
  },
  // Etape 4, bascule (accord de l'utilisateur pour detruire les stators restants) :
  //  1. h3 : sortie ouest du repartiteur du haut -> Input1 du tampon du q2 (libere des stators) ;
  //  2. stators retires : tampon du q2 de h3, wagons 2 des 4 trains de la tournee, quai et tampon du q2 de N211 O143 ;
  //  3. N211 O143 q2 : les deux sorties du quai entrent dans le trieur du q1 (haute -> fusionneur R0 2140796380, cote
  //     ouest ; basse -> fusionneur neuf en tete de la file du bas), qui range le soufre et envoie tout objet egare au
  //     broyeur ; tampon du q2, son convoyeur vers la colonne des barres EM, le pied de cette colonne demontes (les
  //     barres EM sont servies par la tete des stators du trieur du q4) ;
  //  4. regles du soufre des repartiteurs de h3 ; 5. etiquettes des deux gares.
  async bascule() {
    const SH = st.actors['trieur haut'];
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-q1-haut');
    await lien('trieur haut > q2 (soufre)', REC.belt, SH, (await sorties(SH)).ouest, Q2, 'Input1');
    const STATOR = '/Game/FactoryGame/Resource/Parts/Stator/Desc_Stator.Desc_Stator_C';
    const vide = async (k, a, champ) => {
      if (st.demontes['vide ' + k]) return;
      const d = await rpc('dump', a, 1, 5, [champ]); const ip = d[champ] && (d[champ].path || d[champ]);
      const r = await rpc('removeItems', ip, 1000000, STATOR); st.demontes['vide ' + k] = r.before - r.now; save();
      console.log(('vide ' + k).padEnd(30), 'stators retires', r.before - r.now);
    };
    await vide('h3 q2 tampon', Q2, 'mStorageInventory');
    const tr0 = await rpc('trains'), trains = (tr0.trains || tr0).filter((t) => /N266 E126 h3 -> N211 O143/.test(t.name));
    for (const t of trains) { const w = t.vehicles.filter((v) => /FreightWagon/.test(v.class))[1]; if (w) await vide('wagon 2 ' + t.name, w.path, 'mStorageInventory'); }
    const Q2D = A('Build_TrainDockingStation_C_2145676059'), Q2T = A('Build_StorageContainerMk2_C_2145674443');
    await vide('O143 q2 quai', Q2D, 'mInventory');
    await vide('O143 q2 tampon', Q2T, 'mStorageInventory');
    for (const [k, a] of [['O143 q2 quai > tampon bas', 'Build_ConveyorBeltMk6_C_2145674375'], ['O143 q2 quai > tampon haut', 'Build_ConveyorBeltMk6_C_2145674336'],
      ['O143 q2 tampon > colonne EM', 'Build_ConveyorBeltMk6_C_2142698515'], ['O143 q2 tampon', 'Build_StorageContainerMk2_C_2145674443'],
      ['O143 colonne EM pied', 'Build_ConveyorAttachmentMerger_C_2142698576'], ['O143 colonne EM ascenseur 4-52', 'Build_ConveyorLiftMk6_C_2142698472'],
      ['O143 q1 quai > Pb1', 'Build_ConveyorBeltMk6_C_2140795931']]) await demonte(k, A(a));
    await sleep(1500);
    // file du bas du trieur du q1 : fusionneur neuf R0b sous R0 (4 m au-dessus du sol, sortie au nord)
    const Q1D = A('Build_TrainDockingStation_C_2145676150'), PB1 = A('Build_ConveyorAttachmentSplitterProgrammable_C_2140795965');
    const R0 = A('Build_ConveyorAttachmentMerger_C_2140796380');
    const o0 = await conn(Q1D, 'Output0'), pb = await conn(PB1, 'Input1');
    etiquettes('circuit:variante-n266e126', 'role:relais', 'chaine:o143-q2');
    const R0b = await build('O143 R0b', MRG, { x: Math.round(o0.location.x), y: Math.round((o0.location.y + pb.location.y) / 2), z: Math.round(o0.location.z) }, -90);
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:o143-q2');
    await lien('O143 q1 quai > R0b', REC.belt, Q1D, 'Output0', R0b, 'Input1');
    await lien('O143 R0b > Pb1', REC.belt, R0b, 'Output1', PB1, 'Input1');
    await lien('O143 q2 quai bas > R0b', REC.belt, Q2D, 'Output0', R0b, await port(R0b, 'input', 'O'));
    await lien('O143 q2 quai haut > R0', REC.belt, Q2D, 'Output1', R0, await port(R0, 'input', 'O'));
    etiquettes();
    await PHASES['h3-regles'].call(null, 'soufre');
  },
  // Trieur du q1 de h3 refait (utilisateur, 13/11/2026 : « fais un vrais trieur », « c'est le bordel aux abords de ce
  // quai essai de faire un truc plus propre », « on s'en fou de perdre de la matiere, l'enchevetrement de belt est
  // illisible ») : deux files droites vers l'ouest devant les tampons q1 et q2, la basse (entrees basses, 29 m) et la
  // haute (entrees hautes, 33 m), l'une au-dessus de l'autre.
  //  - tete basse : fusionneur d'arrivee 2140802811 (colonne basse de h0, soufre-e102, soufre-carburant) -> P1 (le
  //    repartiteur 'trieur bas', garde) ; tete haute : colonne haute de h0 remontee en tete de file, juste a cote :
  //    sortie haute du quai de h0 -> F (8,5 m) -> ascenseur -> A (33 m, 4 m au nord de P1h) -> P1h, a l'aplomb de P1.
  //    L'ancienne colonne montait entre les deux tampons, d'ou les convoyeurs croises ;
  //  - devant chaque tampon, un repartiteur programmable par file : son objet tout droit dans le tampon (7 m de
  //    convoyeur, moniteur), le reste et le trop-plein vers l'ouest ;
  //  - au bout, FH descend dans FB, FB -> broyeur au nord-ouest (devant le q2, hors de la voie du q3).
  // Le soufre ne passe jamais au q1, ni le caterium au q2 ; le surplus de l'un ou de l'autre part au broyeur.
  async 'h3-trieur'() {
    const P1 = st.actors['trieur bas'], H0 = A('Build_TrainDockingStation_C_2145830462');
    const pP1 = (await rpc('pose', P1)).location, q1c = await rpc('connections', Q1), q2c = await rpc('connections', Q2);
    const at = (l, n) => l.find((c) => c.name === n).location;
    const XB = Math.round(pP1.x), YF = Math.round(pP1.y), ZB = Math.round(pP1.z);
    const ZH = ZB + Math.round(at(q1c, 'Input1').z - at(q1c, 'Input0').z), X2 = Math.round(at(q2c, 'Input0').x);
    const zF = Math.round((await conn(H0, 'Output1')).location.z) + 1;
    const SINK = 'Recipe_ResourceSink_C', MON = 'Recipe_ConveyorMonitor_C';
    const regles = { cat: (w) => [{ item: CAT, output: 0 }, { item: 'undefined', output: w }, { item: 'overflow', output: w }],
      sou: (s) => [{ item: SUL, output: s }, { item: 'undefined', output: 0 }, { item: 'overflow', output: 0 }] };
    const sud = async (S) => { const c = (await rpc('connections', S)).find((x) => /Output[23]/.test(x.name) && x.normal.y > 0.7); if (!c) throw new Error(short(S) + ' : pas de sortie au sud'); return { nom: c.name, idx: c.name === 'Output2' ? 1 : 2 }; };
    const regle = async (k, S, r) => { if (DRY || !S || st.links['regles ' + k]) return; console.log(('regles ' + k).padEnd(30), JSON.stringify((await rpc('smartRules', S, r)).rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, '')); st.links['regles ' + k] = true; save(); };
    console.log('files a y', YF, '; basse z', ZB, 'haute z', ZH, '; q1 x', XB, 'q2 x', X2, '; pied de colonne z', zF);
    // 1. P1 : caterium tout droit, le reste a l'ouest (sortie ouest debranchee pendant le chantier : rien ne passe au q2)
    await regle('P1', P1, regles.cat((await sorties(P1)).idx));
    // 2. demolition : convoyeur P1 -> q2 en travers, repartiteur du haut et ses convoyeurs, colonne haute de h0
    if (!DRY) {
      for (const [k, a] of [['P1 > q2 (travers)', 'Build_ConveyorBeltMk6_C_2147443811'], ['trieur haut > q2', 'Build_ConveyorBeltMk6_C_2147424719'],
        ['trieur haut > arrivee haute', 'Build_ConveyorBeltMk6_C_2147443430'], ['arrivee haute > q1', 'Build_ConveyorBeltMk6_C_2140803687'],
        ['arrivee haute', 'Build_ConveyorAttachmentMerger_C_2140804042'], ['trieur haut', 'Build_ConveyorAttachmentSplitterProgrammable_C_2147443598'],
        ['colonne haute ascenseur', 'Build_ConveyorLiftMk6_C_2147443533'], ['colonne haute pied', 'Build_ConveyorAttachmentMerger_C_2140804071'],
        ['quai h0 > colonne haute', 'Build_ConveyorBeltMk6_C_2140803995']]) {
        if (st.demontes['h3t ' + k]) continue;
        if (!(await rpc('pose', A(a)).catch(() => null))) { st.demontes['h3t ' + k] = A(a); save(); continue; }
        await demonte('h3t ' + k, A(a));
      }
      await sleep(1500);
    }
    // 3. pieces
    etiquettes('circuit:variante-n266e126', 'role:trieur', 'chaine:h3-trieur');
    const P1h = await build('h3t P1h', REC.prog, { x: XB, y: YF, z: ZH }, 90);
    const P2 = await build('h3t P2', REC.prog, { x: X2, y: YF, z: ZB }, 180);
    const P2h = await build('h3t P2h', REC.prog, { x: X2, y: YF, z: ZH }, 180);
    if (P1h && !DRY) await regle('P1h', P1h, regles.cat((await sorties(P1h)).idx));
    if (P2 && !DRY) await regle('P2', P2, regles.sou((await sud(P2)).idx));
    if (P2h && !DRY) await regle('P2h', P2h, regles.sou((await sud(P2h)).idx));
    etiquettes('circuit:variante-n266e126', 'role:relais', 'chaine:h3-trieur');
    const FB = await build('h3t FB', MRG, { x: X2 - 500, y: YF, z: ZB }, -90);
    const FH = await build('h3t FH', MRG, { x: X2 - 500, y: YF, z: ZH }, 180);
    const F = await build('h3t F', MRG, { x: XB, y: YF - 400, z: zF }, 0);
    const Ah = await build('h3t A', MRG, { x: XB, y: YF - 400, z: ZH }, 90);
    etiquettes('circuit:variante-n266e126', 'role:broyeur', 'chaine:h3-trieur');
    const K = await build('h3t broyeur', SINK, { x: X2 - 500, y: YF - 1000, z: ZB - 100 }, 0);
    if (DRY) { etiquettes(); return; }
    // 4. liaisons, de l'aval vers l'amont
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-trieur');
    await lien('h3t FB > broyeur', REC.belt, FB, 'Output1', K, 'Input0');
    await lien('h3t FH > FB', REC.lift, FH, 'Output1', FB, await port(FB, 'input', 'O'), { snapTolerance: 400 });
    await lien('h3t P2 > FB', REC.belt, P2, 'Output1', FB, await port(FB, 'input', 'E'));
    await lien('h3t P2h > FH', REC.belt, P2h, 'Output1', FH, await port(FH, 'input', 'E'));
    await lien('h3t P2 > q2', REC.belt, P2, (await sud(P2)).nom, Q2, 'Input0');
    await lien('h3t P2h > q2', REC.belt, P2h, (await sud(P2h)).nom, Q2, 'Input1');
    await lien('h3t P1 > P2', REC.belt, P1, (await sorties(P1)).ouest, P2, 'Input1');
    await lien('h3t P1h > P2h', REC.belt, P1h, (await sorties(P1h)).ouest, P2h, 'Input1');
    await lien('h3t P1h > q1', REC.belt, P1h, 'Output1', Q1, 'Input1');
    await lien('h3t A > P1h', REC.belt, Ah, 'Output1', P1h, 'Input1');
    await lien('h3t F > A', REC.lift, F, 'Output1', Ah, await port(Ah, 'input', 'E'), { snapTolerance: 400 });
    await lien('h3t quai h0 > F', REC.belt, H0, 'Output1', F, await port(F, 'input', 'S'));
    // 5. moniteurs au milieu des convoyeurs repartiteur -> tampon
    const P1q1 = (await conn(P1, 'Output1')).to; const bP1 = P1q1 && P1q1.slice(0, P1q1.lastIndexOf('.'));
    for (const [k, b, objet, tampon, entree] of [['P1', bP1, 'OreGold', 'q1', 'basse'], ['P1h', st.links['h3t P1h > q1'], 'OreGold', 'q1', 'haute'],
      ['P2', st.links['h3t P2 > q2'], 'Sulfur', 'q2', 'basse'], ['P2h', st.links['h3t P2h > q2'], 'Sulfur', 'q2', 'haute']]) {
      if (st.actors['h3t moniteur ' + k]) continue;
      const cs = await rpc('connections', b), a0 = cs.find((c) => c.name === 'ConveyorAny0').location, a1 = cs.find((c) => c.name === 'ConveyorAny1').location;
      const m = { x: Math.round((a0.x + a1.x) / 2), y: Math.round((a0.y + a1.y) / 2), z: Math.round((a0.z + a1.z) / 2) };
      etiquettes('circuit:variante-n266e126', 'plan:moniteurs-quais-soufre', 'role:moniteur', 'chaine:h3-trieur', 'objet:' + objet, 'tampon:' + tampon, 'entree:' + entree, 'quai:N266-E126-h3-' + tampon);
      let r = await rpc('buildAim', MON, { x: m.x, y: m.y, z: m.z + 800 }, m, { onActor: b });
      if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await rpc('buildAim', MON, { x: m.x, y: m.y, z: m.z + 800 }, m, { onActor: b, ignore: [SOFT] });
      if (!r.built) throw new Error('moniteur ' + k + ' non pose ' + JSON.stringify(r).slice(0, 200));
      st.actors['h3t moniteur ' + k] = r.actor; save(); console.log(('h3t moniteur ' + k).padEnd(30), 'pose', short(r.actor));
    }
    etiquettes();
    // 6. courant du broyeur : poteau alimente le plus proche qui a une place (100 m au plus)
    if (!st.links['h3t cable broyeur'] && !((await rpc('power', K)).wires > 0)) {
      const poles = ((await rpc('scan', 'FGBuildablePowerPole', (await rpc('pose', K)).location, 10000, 30, {})).items || []).sort((a, b) => a.distance - b.distance);
      for (const it of poles) {
        const pw = await rpc('power', it.path);
        if (!pw.wires || pw.wires >= pw.maxWires) continue;
        const w = await rpc('wire', it.path, K, {});
        if (w.built) { st.links['h3t cable broyeur'] = w.actor || true; save(); console.log('h3t cable broyeur'.padEnd(30), short(it.path), Math.round(it.distance / 100), 'm'); break; }
      }
      if (!st.links['h3t cable broyeur']) throw new Error('broyeur : aucun poteau alimente libre a 100 m');
    }
    if (st.actors['trieur haut']) { st.demontes['h3t trieur haut (etat)'] = st.actors['trieur haut']; delete st.actors['trieur haut']; save(); }
  },
  // Ligne de h0 (tampon 2145816197 -> nord, 14 m) qui tournait au nord par le fusionneur 2147397337, sous la tete des
  // files du trieur du q1 de h3 (utilisateur, 13/11/2026 : « sors moi le merger pointe de la, ecarte le plus au nord ») :
  // coin neuf N1 13 m plus au nord, a l'ouest de la colonne basse de h0 ; du relais 2147396872, N1 puis directement le
  // fusionneur suivant de la ligne (2144305490, entree ouest), en descendant au-dessus du fusionneur 2144307415.
  async 'h3-ecarte-ligne'() {
    const R = A('Build_ConveyorAttachmentMerger_C_2147396872'), SUIV = A('Build_ConveyorAttachmentMerger_C_2144305490');
    const e = (await conn(SUIV, 'Input1')).location, z = Math.round((await conn(R, 'Output1')).location.z);
    const at = { x: Math.round(e.x) - 1700, y: Math.round(e.y) - 100, z };
    etiquettes('circuit:variante-n266e126', 'role:relais', 'chaine:h3-ligne-ecartee');
    const N1 = await build('h3e N1', MRG, at, 0);
    if (DRY) { etiquettes(); return; }
    for (const [k, a] of [['coin > suivant', 'Build_ConveyorBeltMk6_C_2147396617'], ['relais > coin', 'Build_ConveyorBeltMk6_C_2147396784'], ['coin', 'Build_ConveyorAttachmentMerger_C_2147397337']])
      if (!st.demontes['h3e ' + k]) await demonte('h3e ' + k, A(a));
    await sleep(1500);
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-ligne-ecartee');
    await lien('h3e relais > N1', REC.belt, R, 'Output1', N1, await port(N1, 'input', 'S'));
    await lien('h3e N1 > suivant', REC.belt, N1, 'Output1', SUIV, await port(SUIV, 'input', 'O'));
    etiquettes();
  },
  // Broyeur sur la 3e sortie (est) de P1 et P1h (utilisateur, 13/11/2026 : « tu place la sink sur la 3eme voie de ces 2
  // smart splitter »), apres qu'il a fait monter toute la sortie de h0 dans la file haute et entrer le soufre pur entre
  // P1 et P2, P1h et P2h : un trop-plein vers l'ouest (file engorgee) bloquait P1h, et le caterium derriere lui. Regles :
  // caterium au centre (q1), le reste a l'ouest, le trop-plein a l'est. EH (33 m) descend dans EB (29 m), EB -> broyeur,
  // a l'est, au nord du tampon q1.
  async 'h3-broyeur-est'() {
    const P1 = st.actors['trieur bas'], P1h = st.actors['h3t P1h'];
    const pP1 = (await rpc('pose', P1)).location, q1c = await rpc('connections', Q1);
    const at = (l, n) => l.find((c) => c.name === n).location;
    const XB = Math.round(pP1.x), YF = Math.round(pP1.y), ZB = Math.round(pP1.z), ZH = ZB + Math.round(at(q1c, 'Input1').z - at(q1c, 'Input0').z);
    const est = async (S) => { const c = (await rpc('connections', S)).find((x) => /Output[23]/.test(x.name) && x.normal.x > 0.7); if (!c) throw new Error(short(S) + ' : pas de sortie a l\'est'); return { nom: c.name, idx: c.name === 'Output2' ? 1 : 2 }; };
    etiquettes('circuit:variante-n266e126', 'role:relais', 'chaine:h3-broyeur-est');
    const EH = await build('h3b EH', MRG, { x: XB + 500, y: YF, z: ZH }, 90);
    const EB = await build('h3b EB', MRG, { x: XB + 500, y: YF, z: ZB }, 0);
    etiquettes('circuit:variante-n266e126', 'role:broyeur', 'chaine:h3-broyeur-est');
    const K = await build('h3b broyeur', 'Recipe_ResourceSink_C', { x: XB + 1540, y: YF, z: ZB - 100 }, 90);
    if (DRY) { etiquettes(); return; }
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-broyeur-est');
    await lien('h3b EB > broyeur', REC.belt, EB, 'Output1', K, 'Input0');
    await lien('h3b EH > EB', REC.lift, EH, 'Output1', EB, await port(EB, 'input', 'S'), { snapTolerance: 400 });
    await lien('h3b P1 > EB', REC.belt, P1, (await est(P1)).nom, EB, await port(EB, 'input', 'O'));
    await lien('h3b P1h > EH', REC.belt, P1h, (await est(P1h)).nom, EH, await port(EH, 'input', 'O'));
    etiquettes();
    for (const [k, S] of [['P1', P1], ['P1h', P1h]]) {
      const r = [{ item: CAT, output: 0 }, { item: 'undefined', output: (await sorties(S)).idx }, { item: 'overflow', output: (await est(S)).idx }];
      console.log(('regles ' + k).padEnd(30), JSON.stringify((await rpc('smartRules', S, r)).rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, ''));
    }
    // courant du broyeur : poteau alimente le plus proche qui a une place (100 m au plus)
    if (!st.links['h3b cable broyeur'] && !((await rpc('power', K)).wires > 0)) {
      const poles = ((await rpc('scan', 'FGBuildablePowerPole', (await rpc('pose', K)).location, 10000, 30, {})).items || []).sort((a, b) => a.distance - b.distance);
      for (const it of poles) {
        const pw = await rpc('power', it.path);
        if (!pw.wires || pw.wires >= pw.maxWires) continue;
        const w = await rpc('wire', it.path, K, {});
        if (w.built) { st.links['h3b cable broyeur'] = w.actor || true; save(); console.log('h3b cable broyeur'.padEnd(30), short(it.path), Math.round(it.distance / 100), 'm'); break; }
      }
      if (!st.links['h3b cable broyeur']) throw new Error('broyeur : aucun poteau alimente libre a 100 m');
    }
  },
  // Sortie basse du quai q1 de h0 rendue a la file basse (utilisateur, 13/11/2026 : « on fait 1 d'abord ») : depuis ses
  // retouches de 17 h 50, les deux sorties de h0 montaient dans A (file haute), P1 n'avait plus d'entree et la file haute
  // saturait apres P1h (1 200/min de soufre vers q2). Le chemin de la sortie basse vers A (convoyeur 2147220807,
  // fusionneur 2147223171, ascenseur 2147223170, poses par l'utilisateur) est demonte : de son fusionneur, aucun chemin
  // propre vers l'entree nord de P1 (sortie a l'est, 3 m hors de l'axe, ascenseur de la sortie haute au nord). A la
  // place : sortie basse du quai -> FB0 (8,5 m, sous A) -> ascenseur -> RB0 (29 m, sous A) -> P1.
  async 'h3-h0-bas'() {
    const P1 = st.actors['trieur bas'], H0 = A('Build_TrainDockingStation_C_2145830462'), AH = A('Build_ConveyorAttachmentMerger_C_2147348975');
    const pP1 = (await rpc('pose', P1)).location, pA = (await rpc('pose', AH)).location;
    const X = Math.round(pP1.x), YA = Math.round(pA.y), ZB = Math.round(pP1.z);
    const zF = Math.round((await conn(H0, 'Output0')).location.z) + 400;   // 8,5 m : comme le pied de l'ancienne colonne haute
    if (!DRY) for (const [k, a] of [['h0 bas > fusionneur joueur', 'Build_ConveyorBeltMk6_C_2147220807'], ['ascenseur joueur h0 bas > A', 'Build_ConveyorLiftMk6_C_2147223170'], ['fusionneur joueur h0 bas', 'Build_ConveyorAttachmentMerger_C_2147223171']]) {
      if (st.demontes['h3h ' + k]) continue;
      if (!(await rpc('pose', A(a)).catch(() => null))) { st.demontes['h3h ' + k] = A(a); save(); continue; }
      await demonte('h3h ' + k, A(a));
    }
    if (!DRY) await sleep(1500);
    etiquettes('circuit:variante-n266e126', 'role:relais', 'chaine:h3-colonnes-h0');
    const FB0 = await build('h3h FB0', MRG, { x: X, y: YA, z: zF }, 0);
    const RB0 = await build('h3h RB0', MRG, { x: X, y: YA, z: ZB }, 90);
    if (DRY) { etiquettes(); return; }
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-colonnes-h0');
    await lien('h3h quai h0 bas > FB0', REC.belt, H0, 'Output0', FB0, await port(FB0, 'input', 'S'));
    await lien('h3h FB0 > RB0', REC.lift, FB0, 'Output1', RB0, await port(RB0, 'input', 'E'), { snapTolerance: 400 });
    await lien('h3h RB0 > P1', REC.belt, RB0, 'Output1', P1, 'Input1');
    etiquettes();
  },
  // Fusionneur A retire (utilisateur, 13/11/2026 : « du coup le fusionneur n'est plus necessaire ») : apres h3-h0-bas, A ne
  // recevait plus que l'ascenseur de la sortie haute de h0 (2147231605, pose par l'utilisateur) et le renvoyait au sud vers
  // P1h. A et son convoyeur de 2 m demontes ; le haut de l'ascenseur, libre et tourne au sud, a la hauteur de P1h, est
  // raccorde a l'entree nord de P1h par un convoyeur droit neuf (l'ascenseur reste en place).
  async 'h3-sans-A'() {
    const AH = A('Build_ConveyorAttachmentMerger_C_2147348975'), LIFT = A('Build_ConveyorLiftMk6_C_2147231605'), P1h = st.actors['h3t P1h'];
    if (DRY) {
      const top = (await rpc('connections', LIFT)).find((c) => c.name === 'ConveyorAny1'), e = (await rpc('connections', P1h)).find((c) => c.name === 'Input1');
      console.log('haut de l\'ascenseur', JSON.stringify(top.location), 'n', Math.round(top.normal.x), Math.round(top.normal.y), '| entree de P1h', JSON.stringify(e.location), 'n', Math.round(e.normal.x), Math.round(e.normal.y));
      return;
    }
    for (const [k, a] of [['A > P1h', 'Build_ConveyorBeltMk6_C_2147348292'], ['fusionneur A', 'Build_ConveyorAttachmentMerger_C_2147348975']]) {
      if (st.demontes['h3a ' + k]) continue;
      if (!(await rpc('pose', A(a)).catch(() => null))) { st.demontes['h3a ' + k] = A(a); save(); continue; }
      await demonte('h3a ' + k, A(a));
    }
    if (st.actors['h3t A'] === AH) { delete st.actors['h3t A']; save(); }
    await sleep(1500);
    // le jeu reconstruit l'ascenseur sous un autre nom quand on demonte A (13/11/2026 : 2147231605 -> 2147026331) :
    // retrouve par la position, haut libre a la hauteur de P1h
    const e = (await rpc('connections', P1h)).find((c) => c.name === 'Input1').location;
    let L = null;
    for (const it of ((await rpc('scan', 'FGBuildableConveyorLift', { x: e.x, y: e.y - 700, z: e.z - 1000 }, 1500, 5, {})).items || [])) {
      const top = (await rpc('connections', it.path)).find((c) => c.name === 'ConveyorAny1');
      if (top && !top.connected && Math.abs(top.location.z - e.z) < 50 && Math.abs(top.location.x - e.x) < 50) L = it.path;
    }
    if (!L) throw new Error('ascenseur de la sortie haute de h0 introuvable sous P1h');
    console.log('ascenseur de la sortie haute de h0 :', short(L), short(L) === short(LIFT) ? '' : '(renomme par le jeu)');
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-colonnes-h0');
    await lien('h3a ascenseur h0 haut > P1h', REC.belt, L, 'ConveyorAny1', P1h, 'Input1');
    etiquettes();
  },
  // Arrivee du soufre pur au trieur de h3 inversee (utilisateur, 13/11/2026 : « dans les objets pointes je voudrais que tu
  // inverse, splitter en haut merger en bas ») : avant, repartiteur en bas (soufre-e102 -> file basse / ascenseur) et
  // fusionneur en haut (moitie de soufre-e102 + soufre-carburant -> file haute), poses par l'utilisateur. Apres : fusionneur
  // en bas (soufre-e102 a l'ouest, soufre-carburant a l'est, a plat a sa hauteur) -> ascenseur -> repartiteur en haut,
  // a la meme verticale (centre -> file haute, sortie ouest -> file basse, en descendant). Bouts lointains releves,
  // ascenseur demonte en premier (le jeu renomme un ascenseur quand on demonte une piece raccordee), puis le reste.
  async 'h3-arrivee-pure'() {
    const own = (v) => String(v).slice(0, String(v).lastIndexOf('.')), nom = (v) => String(v).split('.').pop();
    const S = A('Build_ConveyorAttachmentSplitter_C_2147277380'), M = A('Build_ConveyorAttachmentMerger_C_2147273706'), L = A('Build_ConveyorLiftMk6_C_2147273705');
    if (!st.arriveePure) {
      const bout = async (belt, cote) => (await rpc('connections', A(belt))).find((c) => c.name === cote).to;
      st.arriveePure = {
        e102: await bout('Build_ConveyorBeltMk6_C_2147277379', 'ConveyorAny0'), carburant: await bout('Build_ConveyorBeltMk6_C_2147261497', 'ConveyorAny0'),
        haute: await bout('Build_ConveyorBeltMk6_C_2147023481', 'ConveyorAny1'), basse: await bout('Build_ConveyorBeltMk6_C_2147023095', 'ConveyorAny1'),
        pM: (await rpc('pose', M)).location, pS: (await rpc('pose', S)).location,
      };
      save();
    }
    const R = st.arriveePure;
    console.log('e102 <-', short(own(R.e102)) + '.' + nom(R.e102), '| carburant <-', short(own(R.carburant)) + '.' + nom(R.carburant), '| file haute ->', short(own(R.haute)) + '.' + nom(R.haute), '| file basse ->', short(own(R.basse)) + '.' + nom(R.basse));
    const X = Math.round(R.pM.x), Y = Math.round(R.pM.y), ZB = Math.round(R.pS.z), ZH = Math.round(R.pM.z);
    if (!DRY) for (const [k, a] of [['ascenseur arrivee pure', L], ['e102 > repartiteur', A('Build_ConveyorBeltMk6_C_2147277379')], ['carburant > fusionneur', A('Build_ConveyorBeltMk6_C_2147261497')],
      ['fusionneur > file haute', A('Build_ConveyorBeltMk6_C_2147023481')], ['repartiteur > file basse', A('Build_ConveyorBeltMk6_C_2147023095')], ['repartiteur bas', S], ['fusionneur haut', M]]) {
      if (st.demontes['h3p ' + k]) continue;
      if (!(await rpc('pose', a).catch(() => null))) { st.demontes['h3p ' + k] = a; save(); continue; }
      await demonte('h3p ' + k, a);
    }
    if (!DRY) await sleep(1500);
    etiquettes('circuit:soufre-e102', 'circuit:soufre-carburant', 'role:relais', 'chaine:h3-arrivee');
    const Mb = await build('h3p fusionneur bas', MRG, { x: X, y: Y, z: ZB }, -90);
    const St = await build('h3p repartiteur haut', 'Recipe_ConveyorAttachmentSplitter_C', { x: X, y: Y, z: ZH }, 90);
    if (DRY) { etiquettes(); return; }
    etiquettes('circuit:soufre-e102', 'role:convoyeur', 'chaine:h3-arrivee');
    await lien('h3p e102 > fusionneur bas', REC.belt, own(R.e102), nom(R.e102), Mb, await port(Mb, 'input', 'O'));
    etiquettes('circuit:soufre-carburant', 'role:convoyeur', 'chaine:h3-arrivee');
    await lien('h3p carburant > fusionneur bas', REC.belt, own(R.carburant), nom(R.carburant), Mb, await port(Mb, 'input', 'E'));
    etiquettes('circuit:soufre-e102', 'circuit:soufre-carburant', 'role:ascenseur', 'chaine:h3-arrivee');
    await lien('h3p fusionneur bas > repartiteur haut', REC.lift, Mb, 'Output1', St, await port(St, 'input', 'N'), { snapTolerance: 400 });
    etiquettes('circuit:soufre-e102', 'circuit:soufre-carburant', 'role:convoyeur', 'chaine:h3-arrivee');
    await lien('h3p repartiteur haut > file haute', REC.belt, St, 'Output1', own(R.haute), nom(R.haute));
    await lien('h3p repartiteur haut > file basse', REC.belt, St, await port(St, 'output', 'O'), own(R.basse), nom(R.basse));
    etiquettes();
  },
  // P2 / P2h (repartiteurs du soufre devant le tampon q2 de h3) remplaces par des fusionneurs prioritaires, priorite a l'est
  // (utilisateur, 13/11/2026 : « je remplacerais les 2 splitters pointes par 2 merger prio », « avec prio a l'est »), apres
  // le constat : ~500/min de soufre au broyeur ouest, q2 plein. Tout ce qui arrive par les files entre au q2, plus rien au
  // broyeur ouest : q2 plein, les files refluent ; les fusionneurs des files (priorite a l'est, au soufre de h0) arretent
  // d'abord le soufre pur (soufre-carburant reflue vers le carburant) ; le soufre de h0 ne part au broyeur est (trop-plein
  // de P1 / P1h) que si le q2 ne le prend pas seul. Convoyeurs P2 -> FB, P2h -> FH demontes (le bout des files reste,
  // sans arrivee). Moniteurs des convoyeurs vers le q2 demontes et reposes.
  async 'h3-q2-prioritaires'() {
    const own = (v) => String(v).slice(0, String(v).lastIndexOf('.')), nom = (v) => String(v).split('.').pop();
    const PRIO = 'Recipe_ConveyorAttachmentMergerPriority_C';
    st.q2prio = st.q2prio || {};
    for (const k of ['h3t P2', 'h3t P2h']) {
      const S = st.actors[k];
      const r = st.q2prio[k] = st.q2prio[k] || {};
      if (!r.releve) {
        const p = await rpc('pose', S), cs = await rpc('connections', S);
        const est = cs.find((c) => c.direction === 'input' && c.connected), sud = cs.find((c) => c.direction === 'output' && c.connected && c.normal.y > 0.7);
        const ouest = cs.find((c) => c.direction === 'output' && c.connected && c.normal.x < -0.7);
        const bout = async (beltConn, cote) => (await rpc('connections', own(beltConn))).find((c) => c.name === cote).to;
        const mons = [];
        for (const m of ((await rpc('scan', 'FGBuildableConveyorMonitor', p.location, 1500, 20, {})).items || [])) {
          const d = await rpc('dump', m.path, 1, 1, ['mConveyorBase']);
          if (sud && String(d.mConveyorBase).endsWith(nom(own(sud.to)))) mons.push({ path: m.path, tags: (await rpc('tags', m.path)).tags || [] });
        }
        r.releve = { location: p.location, est: { belt: own(est.to), de: await bout(est.to, 'ConveyorAny0') }, sud: { belt: own(sud.to), vers: await bout(sud.to, 'ConveyorAny1'), tags: (await rpc('tags', own(sud.to))).tags || [] },
          ouest: ouest ? own(ouest.to) : null, moniteurs: mons, tags: (await rpc('tags', S)).tags || [] };
        if (!DRY) save();
      }
      const R = r.releve;
      console.log(k.padEnd(8), short(S), '| est <-', short(own(R.est.de)) + '.' + nom(R.est.de), '| sud ->', short(own(R.sud.vers)) + '.' + nom(R.sud.vers), '| ouest', R.ouest ? short(R.ouest) : '-', '| moniteurs', R.moniteurs.length);
      if (DRY) { const t = await rpc('build', PRIO, R.location, 90, { dryRun: true, ignore: ['FGCDInvalidFloor'] }); console.log('   fusionneur prioritaire (essai, repartiteur encore la)', JSON.stringify(t.blocking || [])); continue; }
      r.demontes = r.demontes || {};
      for (const m of R.moniteurs) if (!r.demontes[m.path]) { await rpc('dismantle', m.path, true).catch(() => {}); r.demontes[m.path] = true; save(); console.log('   moniteur demonte', short(m.path)); }
      for (const a of [R.ouest, R.est.belt, R.sud.belt, S].filter(Boolean)) {
        if (r.demontes[a]) continue;
        if (await rpc('pose', a).then(() => true).catch(() => false)) { await rpc('dismantle', a, true); console.log('   demonte', short(a)); }
        r.demontes[a] = true; save();
      }
      await sleep(1500);
      if (!r.pm) {
        etiquettes(...R.tags.filter((t) => !/^(plan|role):/.test(t)), 'role:relais-prioritaire');
        let b = await rpc('build', PRIO, R.location, 90, { ignore: ['FGCDInvalidFloor'] });
        if (!b.built && b.blocking && b.blocking.length === 1 && b.blocking[0] === SOFT) b = await rpc('build', PRIO, R.location, 90, { ignore: ['FGCDInvalidFloor', SOFT] });
        etiquettes();
        if (!b.built) throw new Error(k + ' : fusionneur prioritaire non construit ' + JSON.stringify(b.blocking));
        r.pm = b.actor; st.actors[k] = b.actor; save(); console.log('   fusionneur prioritaire', short(b.actor));
      }
      etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-trieur');
      await lien(k + ' prio est', REC.belt, own(R.est.de), nom(R.est.de), r.pm, await port(r.pm, 'input', 'E'));
      etiquettes(...R.sud.tags.filter((t) => !/^plan:/.test(t)));
      const bq = await lien(k + ' prio > q2', REC.belt, r.pm, 'Output1', own(R.sud.vers), nom(R.sud.vers));
      etiquettes();
      const ins = (await rpc('connections', r.pm)).filter((c) => c.direction === 'input');
      const prios = Object.fromEntries(ins.map((c) => [c.name, c.normal.x > 0.7 ? 1 : 0]));
      console.log('   priorites', JSON.stringify((await rpc('mergerPriorities', r.pm, prios)).priorities), '(est :', ins.find((c) => c.normal.x > 0.7).name + ')');
      for (const m of R.moniteurs) {
        if (r['moniteur ' + m.path]) continue;
        const cs = await rpc('connections', bq), a0 = cs.find((c) => c.name === 'ConveyorAny0').location, a1 = cs.find((c) => c.name === 'ConveyorAny1').location;
        const q = { x: Math.round((a0.x + a1.x) / 2), y: Math.round((a0.y + a1.y) / 2), z: Math.round((a0.z + a1.z) / 2) };
        etiquettes(...m.tags.filter((t) => !/^plan:/.test(t)));
        const mm = await rpc('buildAim', 'Recipe_ConveyorMonitor_C', { x: q.x, y: q.y, z: q.z + 800 }, q, { onActor: bq });
        etiquettes();
        r['moniteur ' + m.path] = mm.built ? mm.actor : 'NON pose'; save();
        console.log('   moniteur repose', mm.built ? short(mm.actor) : 'NON pose');
      }
    }
  },
  // Soufre pur branche sur les fusionneurs prioritaires du q2 (utilisateur, 13/11/2026 : « tu branche les 2 sorties de ce
  // splitter sur les mergers prio qu'on vient de faire ») : le repartiteur haut de l'arrivee pure (2147017718) n'alimente
  // plus les fusionneurs des files (entrees nord, en amont du trieur) mais l'entree nord, priorite 0, des fusionneurs
  // prioritaires devant le q2 : sortie sud -> file haute (33 m), sortie ouest -> file basse (29 m). Le soufre pur
  // n'entre au q2 que dans la place laissee par les files, sinon il reflue (soufre-carburant vers le carburant).
  async 'h3-pur-vers-q2'() {
    const St = A('Build_ConveyorAttachmentSplitter_C_2147017718');
    const PMb = st.q2prio['h3t P2'].pm, PMh = st.q2prio['h3t P2h'].pm;
    if (!DRY) for (const [k, a] of [['pur > file haute', 'Build_ConveyorBeltMk6_C_2147017383'], ['pur > file basse', 'Build_ConveyorBeltMk6_C_2147017287']]) {
      if (st.demontes['h3v ' + k]) continue;
      if (!(await rpc('pose', A(a)).catch(() => null))) { st.demontes['h3v ' + k] = A(a); save(); continue; }
      await demonte('h3v ' + k, A(a));
    }
    if (DRY) { console.log('a poser : repartiteur haut sortie sud -> ' + short(PMh) + ' (nord), sortie ouest -> ' + short(PMb) + ' (nord)'); return; }
    await sleep(1000);
    etiquettes('circuit:soufre-e102', 'circuit:soufre-carburant', 'role:convoyeur', 'chaine:h3-arrivee');
    await lien('h3v pur > q2 haute', REC.belt, St, await port(St, 'output', 'S'), PMh, await port(PMh, 'input', 'N'));
    await lien('h3v pur > q2 basse', REC.belt, St, await port(St, 'output', 'O'), PMb, await port(PMb, 'input', 'N'));
    etiquettes();
    for (const [k, pm] of [['file haute', PMh], ['file basse', PMb]]) {
      const pr = (await rpc('mergerPriorities', pm)).priorities, cs = await rpc('connections', pm);
      console.log(k.padEnd(11), short(pm), cs.filter((c) => c.direction === 'input').map((c) => c.name + '(' + (c.normal.x > 0.7 ? 'est' : c.normal.y < -0.7 ? 'nord' : 'ouest') + ') prio ' + pr[c.name] + (c.connected ? '' : ' libre')).join(' | '));
    }
  },
  // Tampon de reserve dans les files du trieur de h3, a la place des fusionneurs prioritaires des files (utilisateur,
  // 13/11/2026 : « est ce qu'il y a la place pour inserer un tampon a la place des 2 mergers pointes », « go ») : depuis
  // h3-pur-vers-q2, ces fusionneurs ne recevaient plus que la file (simples relais). Conteneur au cap 90 (entrees a l'est,
  // sorties a l'ouest), base a la hauteur des tampons q1 / q2 : entrees a 29,4 / 33,4 m, celles des files. P1 -> entree
  // basse, P1h -> entree haute, sorties -> entrees est (priorite 1) des fusionneurs du q2. Il ne recoit que du soufre de h0
  // (le caterium sort a P1 / P1h) ; q2 plein, les files le remplissent avant que P1 / P1h ne debordent au broyeur est.
  // Moniteurs sur ses deux entrees.
  async 'h3-tampon-files'() {
    const own = (v) => String(v).slice(0, String(v).lastIndexOf('.')), nom = (v) => String(v).split('.').pop();
    const P1 = st.actors['trieur bas'], P1h = st.actors['h3t P1h'], QB = st.q2prio['h3t P2'].pm, QH = st.q2prio['h3t P2h'].pm;
    const pP1 = (await rpc('pose', P1)).location, eQ = (await rpc('connections', QB)).find((c) => c.direction === 'input' && c.normal.x > 0.7).location;
    const ouestP1 = (await sorties(P1)).ouest;
    const wP1 = (await rpc('connections', P1)).find((c) => c.name === ouestP1).location;
    const Xc = Math.round((wP1.x + eQ.x) / 2), Y = Math.round(pP1.y), Zb = Math.round(pP1.z) - 100;
    console.log('tampon a x', Xc, '(sortie de P1 a', Math.round(wP1.x), ', entree du q2 a', Math.round(eQ.x) + ')', 'base z', Zb);
    if (!DRY) for (const [k, a] of [['P1 > fusionneur file basse', 'Build_ConveyorBeltMk6_C_2147023207'], ['fusionneur file basse > q2', 'Build_ConveyorBeltMk6_C_2147008202'],
      ['P1h > fusionneur file haute', 'Build_ConveyorBeltMk6_C_2147023578'], ['fusionneur file haute > q2', 'Build_ConveyorBeltMk6_C_2147007922'],
      ['fusionneur file basse', 'Build_ConveyorAttachmentMergerPriority_C_2147023236'], ['fusionneur file haute', 'Build_ConveyorAttachmentMergerPriority_C_2147023651']]) {
      if (st.demontes['h3r ' + k]) continue;
      if (!(await rpc('pose', A(a)).catch(() => null))) { st.demontes['h3r ' + k] = A(a); save(); continue; }
      await demonte('h3r ' + k, A(a));
    }
    if (!DRY) await sleep(1500);
    etiquettes('circuit:variante-n266e126', 'role:tampon', 'chaine:h3-trieur', 'objet:Sulfur', 'tampon:reserve-h0');
    const C = await build('h3r tampon de reserve', 'Recipe_StorageContainerMk2_C', { x: Xc, y: Y, z: Zb }, 90);
    if (DRY) { etiquettes(); return; }
    const cc = await rpc('connections', C);
    console.log('   connecteurs', cc.map((c) => c.name + ' z ' + Math.round(c.location.z) + ' n(' + Math.round(c.normal.x) + ',' + Math.round(c.normal.y) + ')').join(' | '));
    const cin = (z) => cc.find((c) => c.direction === 'input' && Math.abs(c.location.z - z) < 60).name;
    const cout = (z) => cc.find((c) => c.direction === 'output' && Math.abs(c.location.z - z) < 60).name;
    etiquettes('circuit:variante-n266e126', 'role:convoyeur', 'chaine:h3-trieur');
    const b1 = await lien('h3r P1 > tampon', REC.belt, P1, (await sorties(P1)).ouest, C, cin(Zb + 100));
    const b2 = await lien('h3r P1h > tampon', REC.belt, P1h, (await sorties(P1h)).ouest, C, cin(Zb + 500));
    await lien('h3r tampon > q2 basse', REC.belt, C, cout(Zb + 100), QB, await port(QB, 'input', 'E'));
    await lien('h3r tampon > q2 haute', REC.belt, C, cout(Zb + 500), QH, await port(QH, 'input', 'E'));
    etiquettes();
    for (const [k, pm] of [['q2 basse', QB], ['q2 haute', QH]]) {
      const pr = (await rpc('mergerPriorities', pm)).priorities, cs = await rpc('connections', pm);
      console.log('   ' + k.padEnd(9), cs.filter((c) => c.direction === 'input').map((c) => c.name + '(' + (c.normal.x > 0.7 ? 'est' : c.normal.y < -0.7 ? 'nord' : 'ouest') + ') prio ' + pr[c.name] + (c.connected ? '' : ' libre')).join(' | '));
    }
    for (const [k, b, entree] of [['basse', b1, 'basse'], ['haute', b2, 'haute']]) {
      if (st.actors['h3r moniteur ' + k]) continue;
      const cs = await rpc('connections', b), a0 = cs.find((c) => c.name === 'ConveyorAny0').location, a1 = cs.find((c) => c.name === 'ConveyorAny1').location;
      const q = { x: Math.round((a0.x + a1.x) / 2), y: Math.round((a0.y + a1.y) / 2), z: Math.round((a0.z + a1.z) / 2) };
      etiquettes('circuit:variante-n266e126', 'role:moniteur', 'chaine:h3-trieur', 'objet:Sulfur', 'tampon:reserve-h0', 'entree:' + entree);
      const r = await rpc('buildAim', 'Recipe_ConveyorMonitor_C', { x: q.x, y: q.y, z: q.z + 800 }, q, { onActor: b });
      etiquettes();
      st.actors['h3r moniteur ' + k] = r.built ? r.actor : null; save();
      console.log('   moniteur entree ' + k, r.built ? short(r.actor) : 'NON pose', '(' + Math.round(Math.hypot(a1.x - a0.x, a1.y - a0.y) / 100 * 10) / 10 + ' m)');
    }
  },
  // Petit tampon sur soufre-e102, juste avant le fusionneur prioritaire de l'arrivee pure (utilisateur, 13/11/2026 :
  // « installe un tampon sur la ligne que je pointe », « un petit tampon devrait suffir ») : conteneur Mk1 au milieu du
  // convoyeur 2146927642 (relais 2146420232 -> entree ouest, prioritaire, du fusionneur 2146927902), dans l'axe du relais ;
  // le moniteur « ligne entiere » de soufre-e102 est repose en amont du tampon.
  async 'h3-tampon-e102'() {
    const R = A('Build_ConveyorAttachmentMerger_C_2146420232'), PM = A('Build_ConveyorAttachmentMergerPriority_C_2146927902');
    const B = A('Build_ConveyorBeltMk6_C_2146927642'), MON = A('Build_ConveyorMonitor_C_2146927508');
    const o = (await conn(R, 'Output1')).location, e = (await rpc('connections', PM)).find((c) => c.direction === 'input' && c.normal.x < -0.7).location;
    const at = { x: Math.round((o.x + e.x) / 2 / 100) * 100, y: Math.round(o.y), z: Math.round(o.z) - 100 };
    if (!st.tamponE102) { st.tamponE102 = { monTags: ((await rpc('tags', MON).catch(() => ({ tags: [] }))).tags || []) }; if (!DRY) save(); }
    console.log('petit tampon a', JSON.stringify(at), '(relais', Math.round(o.x), '-> fusionneur', Math.round(e.x) + ')');
    if (!DRY) for (const [k, a] of [['moniteur e102', MON], ['e102 > fusionneur prio', B]]) {
      if (st.demontes['h3e102 ' + k]) continue;
      if (!(await rpc('pose', a).catch(() => null))) { st.demontes['h3e102 ' + k] = a; save(); continue; }
      await rpc('dismantle', a, true); st.demontes['h3e102 ' + k] = a; save(); console.log(('h3e102 ' + k).padEnd(30), 'demonte', short(a));
    }
    if (!DRY) await sleep(1000);
    etiquettes('circuit:soufre-e102', 'role:tampon', 'chaine:h3-arrivee');
    const T = await build('h3e102 petit tampon', 'Recipe_StorageContainerMk1_C', at, -90);
    if (DRY) { etiquettes(); return; }
    const cs = await rpc('connections', T);
    console.log('   connecteurs', cs.map((c) => c.name + ' ' + c.direction + ' @' + Math.round(c.location.x) + ',' + Math.round(c.location.y) + ',' + Math.round(c.location.z) + ' n(' + Math.round(c.normal.x) + ',' + Math.round(c.normal.y) + ')').join(' | '));
    const ti = cs.find((c) => c.direction === 'input'), to = cs.find((c) => c.direction === 'output');
    if (ti.normal.x > -0.7 || to.normal.x < 0.7) throw new Error('tampon mal oriente (entree a l\'ouest et sortie a l\'est attendues)');
    etiquettes('circuit:soufre-e102', 'role:convoyeur', 'chaine:h3-arrivee');
    const b1 = await lien('h3e102 relais > tampon', REC.belt, R, 'Output1', T, ti.name);
    await lien('h3e102 tampon > fusionneur prio', REC.belt, T, to.name, PM, await port(PM, 'input', 'O'));
    etiquettes();
    if (!st.actors['h3e102 moniteur']) {
      const bc = await rpc('connections', b1), a0 = bc.find((c) => c.name === 'ConveyorAny0').location, a1 = bc.find((c) => c.name === 'ConveyorAny1').location;
      const q = { x: Math.round((a0.x + a1.x) / 2), y: Math.round((a0.y + a1.y) / 2), z: Math.round((a0.z + a1.z) / 2) };
      etiquettes(...st.tamponE102.monTags.filter((t) => !/^plan:/.test(t)));
      let r = await rpc('buildAim', 'Recipe_ConveyorMonitor_C', { x: q.x, y: q.y, z: q.z + 800 }, q, { onActor: b1 });
      if (!r.built && r.blocking && r.blocking.every((x) => /Soft/.test(x))) r = await rpc('buildAim', 'Recipe_ConveyorMonitor_C', { x: q.x, y: q.y, z: q.z + 800 }, q, { onActor: b1, ignore: r.blocking });
      etiquettes();
      st.actors['h3e102 moniteur'] = r.built ? r.actor : null; save();
      console.log('   moniteur soufre-e102', r.built ? short(r.actor) : 'NON pose', '(' + Math.round(Math.hypot(a1.x - a0.x, a1.y - a0.y) / 100) + ' m, en amont du tampon)');
    }
  },
  async etat() {
    for (const [k, a] of Object.entries(Object.assign({}, st.actors, st.links))) {
      const cs = await rpc('connections', a);
      console.log(k.padEnd(30), short(a).padEnd(52), cs.filter((c) => /Input1|Output1|ConveyorAny/.test(c.name) && !c.connected).map((c) => 'LIBRE ' + c.name).join(' ') || 'ok');
    }
  },
};
const STATORS = {
  depart: A('Build_ConveyorAttachmentMerger_C_2144504666'), arrivee: A('Build_ConveyorAttachmentMerger_C_2147415800'), entree: 'Input2', // entree sud : au nord, les ascenseurs du q3 de h0
 
  vieux_lift: A('Build_ConveyorLiftMk6_C_2147423046'), vieux_belt: A('Build_ConveyorBeltMk6_C_2145801843'),
  boite: { x0: 114900, y0: -271500, x1: 126900, y1: -267500, z0: 450, z1: 7650 },
};
// chemin de relais (chemin() de soufre-carburant.js) : fusionneur tourne vers le suivant, le dernier vers sortie ; point
// a la verticale du precedent : ascenseur vertical, connecteurs empiles du meme cote. Rend le dernier relais
const CAP = { E: 0, S: 90, O: 180, N: -90 }, OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const PERP = { N: ['E', 'O'], S: ['E', 'O'], E: ['N', 'S'], O: ['N', 'S'] };
const MRG = 'Recipe_ConveyorAttachmentMerger_C';
async function port(actor, direction, d) {
  const v = CARD[d];
  const list = (await rpc('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
const card = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
async function chemin(key, from, fromDir, pts, sortie) {
  const vert = (i) => i > 0 && pts[i - 1].x === pts[i].x && pts[i - 1].y === pts[i].y && pts[i - 1].z !== pts[i].z;
  const Ar = [], O = [], L = [];
  for (let i = 0; i < pts.length; i++) {
    Ar[i] = i === 0 ? fromDir : vert(i) ? null : card(pts[i - 1], pts[i]);
    O[i] = i < pts.length - 1 ? (vert(i + 1) ? null : card(pts[i], pts[i + 1])) : sortie;
  }
  for (let i = 1; i < pts.length; i++) {
    if (!vert(i)) continue;
    if (vert(i - 1) || !Ar[i - 1]) throw new Error(key + ' : ascenseur vertical ' + i + ' sans sens d\'arrivee au relais du haut');
    L[i] = [Ar[i - 1], ...PERP[Ar[i - 1]]].find((d) => d !== OPP[Ar[i - 1]] && d !== O[i]);
    if (!L[i]) throw new Error(key + ' : pas de cote libre pour l\'ascenseur ' + i);
    O[i - 1] = L[i];
  }
  let prev = from, pd = fromDir;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], lift = vert(i), dIn = lift ? OPP[L[i]] : Ar[i];
    const r = await build(key + ' ' + i, MRG, { x: p.x, y: p.y, z: p.z }, CAP[O[i]]);
    if (DRY) { prev = r; pd = O[i]; continue; }
    await lien(key + ' > ' + i, lift ? REC.lift : REC.belt, prev, await port(prev, 'output', pd), r, await port(r, 'input', OPP[dIn]), lift ? { snapTolerance: 400 } : undefined);
    prev = r; pd = O[i];
  }
  return prev;
}
// sortie laterale tournee vers l'est (+X) du repartiteur du haut (le caterium vers l'arrivee haute)
async function sortiesEst(S) {
  const cs = await rpc('connections', S);
  const est = cs.find((c) => /Output[23]/.test(c.name) && c.normal.x > 0.7);
  if (!est) throw new Error(short(S) + ' : pas de sortie a l\'est');
  return { est: est.name, idx: est.name === 'Output2' ? 1 : 2 };
}
if (!PHASES[phase]) { console.error('usage : node variante-n266e126.js h3-trieurs [--dry] | h3-regles provisoire|soufre | o143-q4-demolir | o143-q4-tetes | h3-stators-trace | h3-stators-ligne [--dry] | bascule | h3-trieur [--dry] | etat'); process.exit(2); }
PHASES[phase]().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
