// N211 O143 q1 / q2 : le trieur du q1 remplace par un tampon par quai (utilisateur, 13/11/2026 : « maintenant que souffre
// et caterium sont separes on a plus besoin de se trieur, un tampon simple suffit », puis « un tampon par quai » : chaque
// quai garde sa voie). q1 ne recoit plus que du caterium, q2 que du soufre (trieur de h3).
//  - tampons : conteneur 7 m devant chaque quai, dans l'axe de ses sorties, au cap 180 (entrees au sud, vers le quai ;
//    sorties au nord), comme le tampon du q2 de N211 O119 et l'ancien tampon du q2 (2145674443) ; deux convoyeurs de 3 m
//    quai -> tampon, un moniteur sur chacun (entree basse / haute, arrivees par train) ;
//  - caterium : sortie haute du tampon q1 -> Rc1 (8,5 m) -> ascenseur -> Rc2 (31 m) -> entree ouest de la tete T1
//    (2140796203, ligne du caterium vers le nord) ;
//  - soufre : sortie haute du tampon q2 -> Rs1 (20 m devant le quai, 8,5 m) -> ascenseur -> Rs2 (24 m) -> entree ouest
//    du premier relais de la ligne du soufre (2140285796) ; sortie basse libre (ligne vers les raffineries d'acide) ;
//  - demolition : repartiteurs, files, conteneurs C1 / C2, tete T2, broyeur et son cable, ascenseurs et moniteurs du
//    trieur ; controle par la position (piece de meme classe restee debout sous un autre nom).
// node o143-tampons.js demolir|poser|verifie [--dry]     etat : o143-tampons-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'o143-tampons-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'demontes']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const A = (n) => PRE + 'Build_' + n;
const REC = { belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', merger: 'Recipe_ConveyorAttachmentMerger_C', box: 'Recipe_StorageContainerMk2_C', monitor: 'Recipe_ConveyorMonitor_C' };
const AIR = ['FGCDInvalidFloor'], SOFT = 'FGCDEncroachingSoftClearance';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche/.test(e.message)) throw e; await sleep(1500); } } }

const Q1 = A('TrainDockingStation_C_2145676150'), Q2 = A('TrainDockingStation_C_2145676059');
const T1 = A('ConveyorAttachmentMerger_C_2140796203'), S0 = A('ConveyorAttachmentMerger_C_2140285796');
// pieces du trieur a demonter, dans l'ordre : moniteurs, convoyeurs, ascenseurs, repartiteurs et fusionneurs, conteneurs,
// broyeur et son cable
const DEMOLIR = [
  'ConveyorMonitor_C_2147393685', 'ConveyorMonitor_C_2147452016', 'ConveyorMonitor_C_2146491035', 'ConveyorMonitor_C_2146491378', 'ConveyorMonitor_C_2147393258', 'ConveyorMonitor_C_2147451709',
  'ConveyorBeltMk6_C_2147424433', 'ConveyorBeltMk6_C_2140796340', 'ConveyorBeltMk6_C_2147424332', 'ConveyorBeltMk6_C_2147424243', 'ConveyorBeltMk6_C_2147424388', 'ConveyorBeltMk6_C_2140796162',
  'ConveyorBeltMk6_C_2140795381', 'ConveyorBeltMk6_C_2140795673', 'ConveyorBeltMk6_C_2140795060', 'ConveyorBeltMk6_C_2140795120', 'ConveyorBeltMk6_C_2140794950', 'ConveyorBeltMk6_C_2147393480',
  'ConveyorBeltMk6_C_2147452122', 'ConveyorBeltMk6_C_2147393726', 'ConveyorBeltMk6_C_2147452465', 'ConveyorBeltMk6_C_2147393049', 'ConveyorBeltMk6_C_2147451809', 'ConveyorBeltMk6_C_2147393298',
  'ConveyorBeltMk6_C_2146400846', 'ConveyorBeltMk6_C_2140285760',
  'ConveyorLiftMk6_C_2140796318', 'ConveyorLiftMk6_C_2147393541', 'ConveyorLiftMk6_C_2147393789', 'ConveyorLiftMk6_C_2147393110', 'ConveyorLiftMk6_C_2147393361', 'ConveyorLiftMk6_C_2140795004',
  'ConveyorLiftMk6_C_2140796052', 'ConveyorLiftMk6_C_2140795521',
  'ConveyorAttachmentSplitterProgrammable_C_2140796288', 'ConveyorAttachmentSplitterProgrammable_C_2140795965', 'ConveyorAttachmentSplitterProgrammable_C_2140795790', 'ConveyorAttachmentSplitterProgrammable_C_2140795427',
  'ConveyorAttachmentMerger_C_2140796380', 'ConveyorAttachmentMerger_C_2147424464', 'ConveyorAttachmentMerger_C_2140796370', 'ConveyorAttachmentMerger_C_2140795239', 'ConveyorAttachmentMerger_C_2140795210', 'ConveyorAttachmentMerger_C_2140795726',
  'StorageContainerMk2_C_2140796227', 'StorageContainerMk2_C_2140795762',
  'PowerLine_C_2140794690', 'ResourceSink_C_2140795176',
];
const GARDER = new Set([T1, S0].map(short));

async function demonte(a) {
  const key = short(a);
  if (st.demontes[key]) return;
  const p = await rpc('pose', a).catch(() => null);
  if (!p) { console.log(key.padEnd(52), 'deja absent'); st.demontes[key] = 'absent'; save(); return; }
  if (DRY) { console.log(key.padEnd(52), 'a demonter'); return; }
  await rpc('dismantle', a, true); st.demontes[key] = a; save(); console.log(key.padEnd(52), 'demonte');
  if (/PowerLine|Monitor/.test(key)) return;
  // controle par la position : piece de meme classe encore la a moins d'1 m (renommee), hors pieces gardees
  await sleep(800);
  const cls = key.replace(/_\d+$/, '');
  const reste = ((await rpc('scan', 'FGBuildable', p.location, 100, 20, {})).items || []).filter((it) => short(it.path).startsWith(cls) && !GARDER.has(short(it.path)));
  for (const it of reste) { console.log(key.padEnd(52), 'ENCORE LA sous', short(it.path), '-> demonte'); await rpc('dismantle', it.path, true); }
}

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
const CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
async function port(actor, direction, d) {
  const v = CARD[d];
  const list = (await rpc('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
async function moniteur(key, belt, tags) {
  if (st.actors[key] || DRY) return;
  const cs = await rpc('connections', belt), a0 = cs.find((c) => c.name === 'ConveyorAny0').location, a1 = cs.find((c) => c.name === 'ConveyorAny1').location;
  const L = Math.hypot(a1.x - a0.x, a1.y - a0.y, a1.z - a0.z);
  if (L < 300) { console.log(key.padEnd(30), 'convoyeur de ' + Math.round(L) + ' uu : pas de moniteur (3 m au moins)'); return; }
  const m = { x: Math.round((a0.x + a1.x) / 2), y: Math.round((a0.y + a1.y) / 2), z: Math.round((a0.z + a1.z) / 2) };
  etiquettes(...tags);
  let r = await rpc('buildAim', REC.monitor, { x: m.x, y: m.y, z: m.z + 800 }, m, { onActor: belt });
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await rpc('buildAim', REC.monitor, { x: m.x, y: m.y, z: m.z + 800 }, m, { onActor: belt, ignore: [SOFT] });
  etiquettes();
  if (!r.built) throw new Error(key + ' non pose');
  st.actors[key] = r.actor; save(); console.log(key.padEnd(30), 'pose', short(r.actor), '(' + Math.round(L / 100) + ' m)');
}

const PHASES = {
  async demolir() { for (const n of DEMOLIR) await demonte(A(n)); },
  async poser() {
    const q1 = await rpc('connections', Q1), q2 = await rpc('connections', Q2);
    const o = (l, n) => l.find((c) => c.name === n).location;
    const Y = Math.round(o(q1, 'Output0').y) - 700, X1 = Math.round(o(q1, 'Output0').x), X2 = Math.round(o(q2, 'Output0').x);
    const ZB = Math.round(o(q1, 'Output0').z), ZH = Math.round(o(q1, 'Output1').z), ZBOX = ZB - 100;
    const ZT1 = Math.round((await rpc('pose', T1)).location.z), ZS0 = Math.round((await rpc('pose', S0)).location.z);
    const YS = Math.round((await rpc('pose', S0)).location.y), YT1 = Math.round((await rpc('pose', T1)).location.y);
    // tampons
    etiquettes('circuit:caterium-o143', 'role:tampon', 'quai:N211-O143-q1');
    const C = await build('tampon q1', REC.box, { x: X1, y: Y, z: ZBOX }, 180);
    etiquettes('circuit:soufre-o143', 'role:tampon', 'quai:N211-O143-q2');
    const S = await build('tampon q2', REC.box, { x: X2, y: Y, z: ZBOX }, 180);
    // relais du caterium (a l'aplomb de la sortie haute du tampon, au y de T1) et du soufre (au y du relais 2140285796)
    etiquettes('circuit:caterium-o143', 'role:relais', 'chaine:o143-q1');
    const Rc1 = await build('Rc1', REC.merger, { x: X1, y: YT1, z: ZH }, -90);
    const Rc2 = await build('Rc2', REC.merger, { x: X1, y: YT1, z: ZT1 }, 0);
    etiquettes('circuit:soufre-o143', 'role:relais', 'chaine:o143-q2');
    const Rs1 = await build('Rs1', REC.merger, { x: X2, y: YS, z: ZH }, -90);
    const Rs2 = await build('Rs2', REC.merger, { x: X2, y: YS, z: ZS0 }, 0);
    if (DRY) { etiquettes(); return; }
    // quai -> tampon
    etiquettes('circuit:caterium-o143', 'role:convoyeur', 'chaine:o143-q1');
    const b1 = await lien('q1 bas > tampon', REC.belt, Q1, 'Output0', C, 'Input0');
    const b2 = await lien('q1 haut > tampon', REC.belt, Q1, 'Output1', C, 'Input1');
    etiquettes('circuit:soufre-o143', 'role:convoyeur', 'chaine:o143-q2');
    const b3 = await lien('q2 bas > tampon', REC.belt, Q2, 'Output0', S, 'Input0');
    const b4 = await lien('q2 haut > tampon', REC.belt, Q2, 'Output1', S, 'Input1');
    // caterium vers T1, soufre vers la ligne
    etiquettes('circuit:caterium-o143', 'role:convoyeur', 'chaine:o143-q1');
    await lien('tampon q1 > Rc1', REC.belt, C, 'Output2', Rc1, 'Input1');
    await lien('Rc1 > Rc2', REC.lift, Rc1, 'Output1', Rc2, await port(Rc2, 'input', 'N'), { snapTolerance: 400 });
    await lien('Rc2 > T1', REC.belt, Rc2, 'Output1', T1, await port(T1, 'input', 'O'));
    etiquettes('circuit:soufre-o143', 'role:convoyeur', 'chaine:o143-q2');
    await lien('tampon q2 > Rs1', REC.belt, S, 'Output2', Rs1, 'Input1');
    await lien('Rs1 > Rs2', REC.lift, Rs1, 'Output1', Rs2, await port(Rs2, 'input', 'N'), { snapTolerance: 400 });
    await lien('Rs2 > ligne du soufre', REC.belt, Rs2, 'Output1', S0, await port(S0, 'input', 'O'));
    etiquettes();
    // moniteurs : arrivees par train, quai -> tampon
    await moniteur('moniteur q1 bas', b1, ['circuit:caterium-o143', 'role:moniteur', 'quai:N211-O143-q1', 'tampon:caterium', 'entree:basse']);
    await moniteur('moniteur q1 haut', b2, ['circuit:caterium-o143', 'role:moniteur', 'quai:N211-O143-q1', 'tampon:caterium', 'entree:haute']);
    await moniteur('moniteur q2 bas', b3, ['circuit:soufre-o143', 'role:moniteur', 'quai:N211-O143-q2', 'tampon:soufre', 'entree:basse']);
    await moniteur('moniteur q2 haut', b4, ['circuit:soufre-o143', 'role:moniteur', 'quai:N211-O143-q2', 'tampon:soufre', 'entree:haute']);
  },
  async verifie() {
    for (const [k, a] of Object.entries(Object.assign({}, st.actors, st.links))) {
      const cs = await rpc('connections', a).catch(() => null);
      if (!cs) { console.log(k.padEnd(30), 'ABSENT'); continue; }
      let e = '';
      if (/Lift/.test(a)) for (const c of cs) { const own = String(c.to).slice(0, String(c.to).lastIndexOf('.')); const t = (await rpc('connections', own)).find((x) => x.name === String(c.to).split('.').pop()); e += ' ecart ' + Math.round(Math.abs(t.location.z - c.location.z)); }
      console.log(k.padEnd(30), short(a).padEnd(44), cs.filter((c) => /Input|Output|ConveyorAny/.test(c.name)).map((c) => c.name + (c.connected ? '' : '(libre)')).join(' ') + e);
    }
  },
};
if (!PHASES[phase]) { console.error('usage : node o143-tampons.js demolir|poser|verifie [--dry]'); process.exit(2); }
PHASES[phase]().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
