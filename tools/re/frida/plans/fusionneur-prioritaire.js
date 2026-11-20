// Remplace un fusionneur par un fusionneur prioritaire, priorite a l'entree d'un cote (utilisateur, 13/11/2026 : « je
// voudrais remplacer ce merger par un priority merger en donnant la priorite au sud », puis « passe le merger pointe et
// celui en dessous en priority merger, priority a l'est »). Raccords releves ; convoyeurs du fusionneur et fusionneur
// demontes (jamais de raccord force sur un convoyeur deja pose ; moniteurs de ces convoyeurs demontes et reposes) ;
// fusionneur prioritaire pose au meme endroit et au meme cap, avec les etiquettes de l'ancien ; convoyeurs refaits entre
// les memes connecteurs ; priorite 1 a l'entree du cote demande, 0 aux autres (le jeu sert la plus grande valeur en
// premier : AFGBuildableMergerPriority, lu dans Ghidra). Commande de l'agent : mergerPriorities.
// usage : node fusionneur-prioritaire.js <fusionneur> <N|S|E|O> [--dry]     etat : fusionneur-prioritaire-state.json
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2).filter((a) => !a.startsWith('--')), DRY = process.argv.includes('--dry');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const M = argv[0] && (argv[0].startsWith('/') ? argv[0] : PRE + argv[0]), COTE = argv[1];
const CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
if (!M || !CARD[COTE]) { console.error('usage : node fusionneur-prioritaire.js <fusionneur> <N|S|E|O> [--dry]'); process.exit(2); }
const FILE = path.join(__dirname, 'fusionneur-prioritaire-state.json');
const ALL = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const st = (ALL[short(M)] = ALL[short(M)] || { links: {}, demontes: {} });
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(ALL, null, 1) + '\n'); };
const BELT = 'Recipe_ConveyorBeltMk6_C', PRIO = 'Recipe_ConveyorAttachmentMergerPriority_C', SOFT = 'FGCDEncroachingSoftClearance';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche/.test(e.message)) throw e; await sleep(1500); } } }
const own = (v) => String(v).slice(0, String(v).lastIndexOf('.')), nom = (v) => String(v).split('.').pop();
const sens = (n) => Object.keys(CARD).find((k) => n.x * CARD[k].x + n.y * CARD[k].y > 0.7);

// Ascenseur (17/11/2026, relais du soufre du carburant en x 989 : repose depuis le bout du convoyeur, bras de travers,
// demonte par le garde face a face de client.js) : pose depuis le fusionneur prioritaire, puis depuis l'autre bout, en
// essayant les rotations du bras ; le garde demonte les mauvaises
async function poserAscenseur(key, from, fromName, to, toName) {
  const ordres = from === st.prioritaire ? [[from, fromName, to, toName], [to, toName, from, fromName]] : [[to, toName, from, fromName], [from, fromName, to, toName]];
  for (const [a, an, b, bn] of ordres) for (const scroll of [180, 90, -90, 0]) {
    try {
      const o = { snapTolerance: 400, endScroll: scroll };
      let r = await call('belt', 'Recipe_ConveyorLiftMk6_C', a, an, { path: b, name: bn }, o);
      if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await call('belt', 'Recipe_ConveyorLiftMk6_C', a, an, { path: b, name: bn }, Object.assign({}, o, { ignore: [SOFT] }));
      if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) { if (r.built) await call('dismantle', r.actor, true); continue; }
      st.links[key] = r.actor; save(); console.log(key.padEnd(24), 'pose', short(r.actor), '(bras ' + scroll + ')');
      return r.actor;
    } catch (e) {
      if (!/face a face|a distance/.test(e.message)) throw e;
      console.log(key.padEnd(24), 'bras', scroll, ':', e.message.split(',')[0]);
      await sleep(1500);
    }
  }
  throw new Error(key + ' : aucune rotation du bras ne raccorde face a face');
}

async function poser(key, from, fromName, to, toName, ascenseur) {
  if (st.links[key]) return st.links[key];
  if (ascenseur) return poserAscenseur(key, from, fromName, to, toName);
  const rec = ascenseur ? 'Recipe_ConveyorLiftMk6_C' : BELT, o = ascenseur ? { snapTolerance: 400 } : {};
  let r;
  try { r = await rpc('belt', rec, from, fromName, { path: to, name: toName }, o); } catch (e) {
    if (!/accroche au depart/.test(e.message)) throw e;
    console.log(key.padEnd(24), 'accroche au depart glissee, pose depuis l\'arrivee');
    r = await rpc('belt', rec, to, toName, { path: from, name: fromName }, o);
  }
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await rpc('belt', rec, from, fromName, { path: to, name: toName }, Object.assign({}, o, { ignore: [SOFT] }));
  if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' non pose ' + JSON.stringify(r).slice(0, 300));
  st.links[key] = r.actor; save(); console.log(key.padEnd(24), 'pose', short(r.actor));
  return r.actor;
}

(async () => {
  // 1. releve : chaque raccord du fusionneur, son convoyeur, le connecteur au bout de ce convoyeur, ses moniteurs
  if (!st.releve) {
    const p = await rpc('pose', M), tags = (await rpc('tags', M)).tags || [];
    const r = { location: p.location, yaw: Math.round(p.rotation.yaw), tags, raccords: [] };
    for (const c of (await rpc('connections', M)).filter((x) => /Input|Output/.test(x.name) && x.connected)) {
      const b = own(c.to), bc = await rpc('connections', b);
      const bout = bc.find((x) => x.name === (c.direction === 'input' ? 'ConveyorAny0' : 'ConveyorAny1'));
      if (!/ConveyorBelt|ConveyorLift/.test(b)) throw new Error(c.name + ' raccorde a ' + short(b) + ' (ni convoyeur ni ascenseur) : cas non traite');
      // ascenseur : demonte et repose entre le fusionneur prioritaire et le meme connecteur d'en face (13/11/2026)
      r.raccords.push({ nom: c.name, direction: c.direction, cote: sens(c.normal), belt: b, ascenseur: /ConveyorLift/.test(b), bout: bout.to, beltTags: (await rpc('tags', b)).tags || [] });
    }
    const mons = ((await rpc('scan', 'FGBuildableConveyorMonitor', p.location, 6000, 30, {})).items || []);
    r.moniteurs = [];
    for (const m of mons) {
      const d = await rpc('dump', m.path, 1, 1, ['mConveyorBase']), rc = r.raccords.find((x) => String(d.mConveyorBase).endsWith(nom(x.belt)));
      if (rc) r.moniteurs.push({ path: m.path, raccord: rc.nom, tags: (await rpc('tags', m.path)).tags || [] });
    }
    st.releve = r; save();
  }
  const R = st.releve;
  console.log(short(M), 'cap', R.yaw, '|', R.raccords.map((x) => x.nom + ' (' + x.cote + ') ' + (x.direction === 'input' ? '<- ' : '-> ') + nom(x.bout) + ' de ' + short(own(x.bout))).join(' | '), '| moniteurs', R.moniteurs.length);
  if (!R.raccords.some((x) => x.direction === 'input' && x.cote === COTE)) throw new Error('aucune entree raccordee du cote ' + COTE);
  if (DRY) { const t = await rpc('build', PRIO, R.location, R.yaw, { dryRun: true, ignore: ['FGCDInvalidFloor'] }); console.log('fusionneur prioritaire (essai, ancien encore la)', JSON.stringify(t.blocking || [])); return; }
  // 2. demontage : moniteurs, convoyeurs, fusionneur
  for (const m of R.moniteurs) if (!st.demontes[m.path]) { await rpc('dismantle', m.path, true).catch(() => {}); st.demontes[m.path] = true; save(); console.log('moniteur demonte', short(m.path)); }
  for (const a of R.raccords.map((x) => x.belt).concat([M])) {
    if (st.demontes[a]) continue;
    if (await rpc('pose', a).then(() => true).catch(() => false)) { await rpc('dismantle', a, true); console.log('demonte', short(a)); }
    st.demontes[a] = true; save();
  }
  await sleep(1500);
  // 3. fusionneur prioritaire, convoyeurs refaits
  if (!st.prioritaire) {
    etiquettes(...R.tags.filter((t) => !/^plan:/.test(t)), 'role:relais-prioritaire');
    let r = await rpc('build', PRIO, R.location, R.yaw, { ignore: ['FGCDInvalidFloor'] });
    if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await rpc('build', PRIO, R.location, R.yaw, { ignore: ['FGCDInvalidFloor', SOFT] });
    etiquettes();
    if (!r.built) throw new Error('fusionneur prioritaire non construit ' + JSON.stringify(r.blocking));
    st.prioritaire = r.actor; save(); console.log('fusionneur prioritaire', short(r.actor));
  }
  const PM = st.prioritaire, pc = await rpc('connections', PM);
  const nouveaux = {};
  for (const x of R.raccords) {
    const c = pc.find((y) => y.direction === x.direction && sens(y.normal) === x.cote);
    if (!c) throw new Error('pas de connecteur ' + x.direction + ' du cote ' + x.cote + ' sur le fusionneur prioritaire');
    etiquettes(...x.beltTags.filter((t) => !/^plan:/.test(t)));
    nouveaux[x.nom] = x.direction === 'input' ? await poser(x.nom + ' ' + x.cote, own(x.bout), nom(x.bout), PM, c.name, x.ascenseur) : await poser(x.nom + ' ' + x.cote, PM, c.name, own(x.bout), nom(x.bout), x.ascenseur);
    etiquettes();
  }
  // 4. priorites
  const ins = (await rpc('connections', PM)).filter((c) => c.direction === 'input');
  const prios = Object.fromEntries(ins.map((c) => [c.name, sens(c.normal) === COTE ? 1 : 0]));
  console.log('priorites', JSON.stringify((await rpc('mergerPriorities', PM, prios)).priorities), '(' + COTE + ' : ' + ins.find((c) => sens(c.normal) === COTE).name + ')');
  // 5. moniteurs reposes sur les convoyeurs neufs
  for (const m of R.moniteurs) {
    if (st.links['moniteur ' + m.path]) continue;
    const b = nouveaux[m.raccord], cs = await rpc('connections', b), a0 = cs.find((c) => c.name === 'ConveyorAny0').location, a1 = cs.find((c) => c.name === 'ConveyorAny1').location;
    const q = { x: Math.round((a0.x + a1.x) / 2), y: Math.round((a0.y + a1.y) / 2), z: Math.round((a0.z + a1.z) / 2) };
    etiquettes(...m.tags.filter((t) => !/^plan:/.test(t)));
    const r = await rpc('buildAim', 'Recipe_ConveyorMonitor_C', { x: q.x, y: q.y, z: q.z + 800 }, q, { onActor: b });
    etiquettes();
    st.links['moniteur ' + m.path] = r.built ? r.actor : 'NON pose'; save();
    console.log('moniteur repose', r.built ? short(r.actor) : 'NON pose');
  }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
