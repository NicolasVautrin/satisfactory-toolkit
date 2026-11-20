// Ascenseurs des tampons du trieur du quai q1 de N211 O143 ecartes (utilisateur, 13/11/2026 : « ecarte les lifts des
// tampons que l'on puisse inserer un monitor entre le lift et le tampon », pour mesurer le caterium et le soufre du quai).
// Montage de trieur.js --compact --deux-sorties : la sortie gauche (Output3) de chaque trieur P / Pb est a l'aplomb d'une
// entree du tampon, du meme cote, et l'ascenseur les reliait directement (colonne 3 m devant), sans convoyeur. Ici, par
// chaine (« ca doit rester compact, juste la place d'un monitor », « le relai sert a rien du coup tu pourras rapprocher
// le lift ») : convoyeur de 3 m depuis la sortie du trieur -> ascenseur vertical -> convoyeur de 3 m jusqu'a l'entree
// du tampon, ou se pose le moniteur. Pose : chaque convoyeur
// s'accroche a un relais provisoire (fusionneur en l'air a la place de l'ancienne colonne, demontee d'abord), les relais
// sont demontes, puis l'ascenseur se pose entre les deux bouts libres (empiles, tournes du meme cote : comme les
// ascenseurs de trieur.js entre deux connecteurs). 4 chaines : caterium (tampon y -2 145) et soufre (y -2 151), entree
// haute (trieur du haut, descente) et basse (trieur du bas, montee).
// Pendant la pose d'une chaine, la sortie du trieur est libre ou bouchee : ses regles envoient l'objet tout droit
// (trop-plein), vers le trieur suivant puis le broyeur ; coupure de quelques dizaines de secondes par chaine.
// usage : node ecarte-ascenseurs-o143.js plan | pose [--chaine <nom>] | moniteurs | verifie [--longueur <cm>]
//         node ecarte-ascenseurs-o143.js refais --chaine <nom> --longueur <cm>
// Etat : ecarte-ascenseurs-o143-state.json (non versionne).
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0];
const opt = (k) => { const i = argv.indexOf('--' + k); return i < 0 ? null : argv[i + 1]; };
const FILE = path.join(__dirname, 'ecarte-ascenseurs-o143-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const REC = { belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', merger: 'Recipe_ConveyorAttachmentMerger_C', monitor: 'Recipe_ConveyorMonitor_C' };
const AIR = ['FGCDInvalidFloor'], SOFT = 'FGCDEncroachingSoftClearance';
// longueur des deux convoyeurs d'une chaine (cm) : 3 m. Le moniteur mesure a 2,4 m du debut de son convoyeur
// (mOffsetAlongConveyor 240 uu) ; essai du 13/11/2026 : a 3 m 583/min pour 584/min en amont, a 2 m 16/min pour 582/min
const LB = Number(opt('longueur') || 300);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable/.test(e.message)) throw e; await sleep(1500); } } }

// chaines : trieur (sortie Output3) -> entree du tampon ; les ascenseurs d'origine sont retrouves par leurs raccords
const T_CAT = PRE + 'Build_StorageContainerMk2_C_2140796227', T_SOU = PRE + 'Build_StorageContainerMk2_C_2140795762';
const CHAINES = [
  { nom: 'caterium-haute', circuit: 'caterium', trieur: PRE + 'Build_ConveyorAttachmentSplitterProgrammable_C_2140796288', tampon: T_CAT, entree: 'Input1' },
  { nom: 'caterium-basse', circuit: 'caterium', trieur: PRE + 'Build_ConveyorAttachmentSplitterProgrammable_C_2140795965', tampon: T_CAT, entree: 'Input0' },
  { nom: 'soufre-haute', circuit: 'soufre', trieur: PRE + 'Build_ConveyorAttachmentSplitterProgrammable_C_2140795790', tampon: T_SOU, entree: 'Input1' },
  { nom: 'soufre-basse', circuit: 'soufre', trieur: PRE + 'Build_ConveyorAttachmentSplitterProgrammable_C_2140795427', tampon: T_SOU, entree: 'Input0' },
];
const conn = async (a, n) => (await rpc('connections', a)).find((c) => c.name === n);
const yawOf = (v) => Math.round(Math.atan2(v.y, v.x) * 180 / Math.PI);
// geometrie d'une chaine, lue sur les connecteurs : sortie S du trieur et entree E du tampon, a la meme verticale et
// tournees du meme cote (n)
async function geo(c) {
  const S = await conn(c.trieur, 'Output3'), E = await conn(c.tampon, c.entree);
  const n = S.normal;
  if (Math.hypot(S.location.x - E.location.x, S.location.y - E.location.y) > 20 || n.x * E.normal.x + n.y * E.normal.y < 0.99) throw new Error(c.nom + ' : sortie et entree pas a la meme verticale du meme cote');
  const at = (L, z) => ({ x: Math.round(S.location.x + n.x * L), y: Math.round(S.location.y + n.y * L), z: Math.round(z) });
  return { S, E, n, r1: at(LB + 100, S.location.z), r2: at(LB + 100, E.location.z), yaw1: yawOf(n), yaw2: yawOf({ x: -n.x, y: -n.y }), mid: at(LB / 2, E.location.z) };
}
// relais : fusionneur en l'air ; Output1 doit regarder le cap voulu
async function relais(key, at, yaw, dry) {
  if (st.actors[key]) return st.actors[key];
  const pre = await rpc('build', REC.merger, at, yaw, { dryRun: true, ignore: AIR });
  const autres = (pre.blocking || []).filter((b) => b !== SOFT);
  console.log(key.padEnd(26), JSON.stringify(at), 'cap', yaw, dry ? 'essai ' + JSON.stringify(pre.blocking || []) : '');
  if (autres.length) throw new Error(key + ' refuse ' + JSON.stringify(pre.blocking));
  if (dry) return null;
  const r = await rpc('build', REC.merger, at, yaw, { ignore: (pre.blocking || []).length ? AIR.concat(SOFT) : AIR });
  if (!r.built) throw new Error(key + ' non construit ' + JSON.stringify(r).slice(0, 200));
  const o = await conn(r.actor, 'Output1');
  if (Math.abs(yawOf(o.normal) - yaw) % 360 > 2 && Math.abs(Math.abs(yawOf(o.normal) - yaw) - 360) > 2) { await rpc('dismantle', r.actor, true); throw new Error(key + ' : sortie au cap ' + yawOf(o.normal) + ' au lieu de ' + yaw); }
  st.actors[key] = r.actor; save(); console.log(key.padEnd(26), 'construit', short(r.actor));
  return r.actor;
}
async function lien(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  let r;
  try { r = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, opts || {}); } catch (e) {
    // connecteur d'arrivee face au depart a 2 m : la visee du depart glisse sur lui (« accroche au depart echouee
    // (200 uu ...) », 13/11/2026, relais -> tampon, meme avec la visee fabriquee) ; pose depuis l'autre bout (le jeu
    // oriente le convoyeur d'apres les connecteurs : sortie -> entree)
    if (!/accroche au depart/.test(e.message)) throw e;
    console.log(key.padEnd(26), 'accroche au depart glissee, pose depuis l\'arrivee');
    r = await rpc('belt', recipe, to, toName, { path: from, name: fromName }, opts || {});
  }
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || {}, { ignore: [SOFT] });
    const t = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(26), 'degagement souple seul en cause, accepte'); r = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, o); }
  }
  if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' non pose ' + JSON.stringify(r).slice(0, 300));
  st.links[key] = r.actor; save(); console.log(key.padEnd(26), 'pose', short(r.actor));
  return r.actor;
}

const PHASES = {
  async plan() {
    for (const c of CHAINES) {
      const g = await geo(c);
      console.log(c.nom, '| sortie', JSON.stringify(g.S.location), '| entree', JSON.stringify(g.E.location), '| ascenseur', g.S.to ? short(g.S.to.split('.').slice(0, -1).join('.')) : '-');
      await relais(c.nom + ' R1', g.r1, g.yaw1, true);
      await relais(c.nom + ' R2', g.r2, g.yaw2, true);
    }
  },
  async pose() {
    // OBSOLETE (13/11/2026) : l'ascenseur pose entre deux bouts de convoyeur sans hauteur imposee prend celle du rayon de
    // visee (descentes posees en montee) ; chaines refaites par repare-ascenseurs-mesure.js, pose juste dans
    // ascenseurMesure de trieur.js
    throw new Error('pose obsolete : voir repare-ascenseurs-mesure.js et ascenseurMesure de trieur.js');
    // eslint-disable-next-line no-unreachable
    const only = opt('chaine');
    for (const c of CHAINES.filter((x) => !only || x.nom === only)) {
      const g = await geo(c);
      if (st.links[c.nom + ' ascenseur']) continue;
      // ancien ascenseur (celui qui tient encore la sortie du trieur), demonte d'abord : les relais prennent sa place
      if (!st.links[c.nom + ' trieur > R1']) {
        const S = await conn(c.trieur, 'Output3');
        if (S.connected) {
          const old = S.to.slice(0, S.to.lastIndexOf('.'));
          if (!/ConveyorLift/.test(old)) throw new Error(c.nom + ' : sortie du trieur tenue par ' + short(old) + ', pas un ascenseur');
          st.actors[c.nom + ' ancien ascenseur'] = old; save();
          await rpc('dismantle', old, true); console.log(c.nom.padEnd(26), 'ancien ascenseur demonte', short(old));
          await sleep(1500);
        }
      }
      // convoyeurs de 2 m, accroches a des relais provisoires
      etiquettes('circuit:' + c.circuit + '-o143', 'role:relais-provisoire', 'chaine:' + c.nom);
      const R1 = st.links[c.nom + ' trieur > R1'] ? null : await relais(c.nom + ' R1', g.r1, g.yaw1, false);
      const R2 = st.links[c.nom + ' R2 > tampon'] ? null : await relais(c.nom + ' R2', g.r2, g.yaw2, false);
      etiquettes('circuit:' + c.circuit + '-o143', 'role:convoyeur', 'chaine:' + c.nom);
      const b1 = await lien(c.nom + ' trieur > R1', REC.belt, c.trieur, 'Output3', R1, 'Input1');
      const b2 = await lien(c.nom + ' R2 > tampon', REC.belt, R2, 'Output1', c.tampon, c.entree);
      // relais provisoires (et ascenseur entre eux, premiere version de la chaine caterium-haute) demontes
      let demonte = false;
      for (const k of [c.nom + ' R1 > R2', c.nom + ' R1', c.nom + ' R2']) {
        const a = st.links[k] || st.actors[k];
        if (!a) continue;
        await rpc('dismantle', a, true); console.log(k.padEnd(26), 'demonte', short(a));
        delete st.links[k]; delete st.actors[k]; save(); demonte = true;
      }
      if (demonte) await sleep(1500);
      // ascenseur entre le bout du convoyeur du trieur et le debut de celui du tampon
      etiquettes('circuit:' + c.circuit + '-o143', 'role:ascenseur', 'chaine:' + c.nom);
      await lien(c.nom + ' ascenseur', REC.lift, b1, 'ConveyorAny1', b2, 'ConveyorAny0', { snapTolerance: 400 });
    }
  },
  // moniteur au milieu du convoyeur R2 -> tampon ; etiquettes de la mesure des quais (plan:moniteurs-quais-soufre)
  async moniteurs() {
    for (const c of CHAINES) {
      const key = c.nom + ' moniteur', belt = st.links[c.nom + ' R2 > tampon'];
      if (st.actors[key]) continue;
      if (!belt) { console.log(key.padEnd(26), 'convoyeur R2 > tampon absent'); continue; }
      const g = await geo(c), from = { x: g.mid.x, y: g.mid.y, z: g.mid.z + 800 };
      let r = await rpc('buildAim', REC.monitor, from, g.mid, { onActor: belt });
      if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await rpc('buildAim', REC.monitor, from, g.mid, { onActor: belt, ignore: [SOFT] });
      if (!r.built) throw new Error(key + ' non construit ' + JSON.stringify(r.blocking || r).slice(0, 200));
      await rpc('tags', r.actor, ['plan:moniteurs-quais-soufre', 'circuit:' + c.circuit, 'role:moniteur', 'quai:N211-O143-q1', 'tampon:' + c.circuit, 'entree:' + c.nom.split('-')[1]]);
      st.actors[key] = r.actor; save(); console.log(key.padEnd(26), 'construit', short(r.actor));
    }
  },
  // chaine refaite a une autre longueur (--chaine <nom> --longueur <cm>) : moniteur, convoyeurs et ascenseur demontes,
  // puis pose et moniteur (essai du 13/11/2026 : a 2 m le moniteur ne mesure pas)
  async refais() {
    const only = opt('chaine');
    if (!only || !CHAINES.some((c) => c.nom === only)) throw new Error('--chaine <nom> obligatoire');
    for (const k of [only + ' moniteur', only + ' R2 > tampon', only + ' ascenseur', only + ' trieur > R1']) {
      const a = st.actors[k] || st.links[k];
      if (!a) continue;
      await rpc('dismantle', a, true); console.log(k.padEnd(26), 'demonte', short(a));
      delete st.actors[k]; delete st.links[k]; save();
    }
    await sleep(1500);
    await PHASES.pose();
    await PHASES.moniteurs();
  },
  async verifie() {
    for (const [k, a] of Object.entries(Object.assign({}, st.actors, st.links))) {
      if (/ancien/.test(k)) continue;
      const cs = await rpc('connections', a);
      const libres = cs.filter((c) => !c.connected && /Conveyor|Input|Output/.test(c.name) && !/Input[23]|Output[23]/.test(c.name));
      console.log(k.padEnd(26), short(a).padEnd(44), libres.length ? 'LIBRE ' + libres.map((c) => c.name).join(',') : 'ok');
    }
  },
};
if (!PHASES[phase]) { console.error('usage : node ecarte-ascenseurs-o143.js plan | pose [--chaine <nom>] | moniteurs | verifie | refais --chaine <nom> --longueur <cm>'); process.exit(2); }
PHASES[phase]().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
