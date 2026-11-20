// Uranium de la foreuse n632 (impure, 300/min a 250 %) vers le demi-module 4 (plan-uranium-n632.html, couloir B ;
// utilisateur, 12/11/2026 : « couloir B, stack les convoyeurs si il faut pour gagner de la place », « on descend au niveau
// de la mer le plus tot possible », « il faudra un repartiteur 2/3 1/3 alors », « go tu pourras supprimer tout ce qui s'y
// attache actuellement »). Phases, dans l'ordre :
//  - falaise : sortie de la foreuse (467 m) -> R1, 10 m dans l'axe de la sortie -> nord a plat, au-dessus du pic voisin
//    (~380 m) -> colonne au pied de la falaise, 87 m au nord de R1 (au-dela du surplomb releve a 76 m) : 11 relais empiles
//    tournes nord / sud en alternance (montage de la colonne de la racine), 10 ascenseurs droits de 47 m, jusqu'a -3 m ;
//    le dernier sort vers l'est ;
//  - cote : trace en l'air (tracer.js convoyeur --aerien, TRACER_AGENT=geo) du pied de la colonne a l'entree ouest du
//    relais du pied de la descente de la ligne B (n598, x -893, y -1 980, -8 m), pose par beltline.js : n632 verse dans
//    la ligne B (600 + 300 = 900, un Mk6 en porte 1 200), qui mene au coin du module 3 ;
//  - partage (2/3 - 1/3) : coin de la ligne B au module 3 (repartiteur ; est -> module 3, nord et ouest libres) : sortie
//    ouest -> boucle (ascenseur a -1 m, au-dessus de la branche nord, puis retour a -5 m) -> entree nord libre du relais 1
//    de la ligne est du module 3 : deux sorties au module 3, la troisieme (nord) au module 4 ;
//  - branche : sortie nord du coin -> nord a -5 m le long de x -939 (2,5 m au-dessus du tronc d'acide nitrique, relais a
//    16 m au moins de ses jonctions) -> coin du module 4 au y de la colonne de la racine -> est -> entree ouest du pied de
//    la colonne. Le convoyeur coin -> premier relais se pose en dernier (--ouvrir), quand l'uranium de n632 arrive dans la
//    ligne B : ouverte avant, la branche prendrait un tiers des 600 de n598 au module 3 ;
//  - demontage : ancienne ligne de la foreuse (1,1 km vers l'ouest, sans debouche) et ses poteaux, relevee en jeu en
//    suivant les raccords depuis la foreuse (pieces de ce script exclues) ;
//  - raccord : sortie de la foreuse -> R1.
// node uranium-n632.js <phase> [--dry] [--ouvrir]
// Etat : uranium-n632-state.json.
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2);
const phase = argv[0];
const DRY = argv.includes('--dry');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FOREUSE = PRE + 'Build_MinerMk3_C_2145772426';
const LIGNE_B_PIED = PRE + 'Build_ConveyorAttachmentMerger_C_2140959038'; // relais du pied de la descente de la ligne B (cote)
const FILE = path.join(__dirname, 'uranium-n632-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const etat = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f + '-state.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const MRG = 'Recipe_ConveyorAttachmentMerger_C', BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C';
const CAP = { E: 0, S: 90, O: 180, N: -90 };
const CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? 'valide (essai)' : 'NON construit';
  console.log(key.padEnd(34), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, at, cap) {
  if (st.actors[key]) return st.actors[key];
  const r = await call('build', MRG, at, CAP[cap], Object.assign({ dryRun: DRY }, AIR));
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function port(actor, direction, d) {
  const v = CARD[d];
  if (!v) return d;
  const list = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
// convoyeur (ou ascenseur) d'une sortie tournee vers fromDir a une entree tournee vers toDir ; degagement souple seul
// accepte apres essai a blanc
async function lien(key, from, fromDir, to, toDir, lift) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(34), 'a construire'); return null; }
  const a = await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  const opts = lift ? { snapTolerance: 400 } : {};
  let r = await call('belt', lift ? LIFT : BELT, from, a, { path: to, name: b }, Object.assign({ dryRun: DRY }, opts));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts, { ignore: [SOFT] });
    const t = await call('belt', lift ? LIFT : BELT, from, a, { path: to, name: b }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(34), 'degagement souple seul en cause, accepte'); r = DRY ? t : await call('belt', lift ? LIFT : BELT, from, a, { path: to, name: b }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
const pose = async (a) => { const l = (await call('pose', a)).location; return { x: Math.round(l.x), y: Math.round(l.y), z: Math.round(l.z) }; };

// --- falaise --------------------------------------------------------------------------------------------------------
async function falaise() {
  etiquettes('circuit:uranium-n632', 'role:descente', 'module:4');
  const o = (await call('connections', FOREUSE)).find((c) => c.name === 'Output0');
  const n = Math.hypot(o.normal.x, o.normal.y), u = { x: o.normal.x / n, y: o.normal.y / n };
  const zh = Math.round(o.location.z);
  const x = Math.round(o.location.x + u.x * 1000), y1 = Math.round(o.location.y + u.y * 1000);
  const yc = y1 - 8670, Z0 = -300, N = 10, pas = (zh - Z0) / N;
  if (pas > 4800) throw new Error('falaise : ascenseurs de ' + Math.round(pas) + ' uu (48 m au plus)');
  st.geo = { x, y1, yc, zh, Z0 }; save();
  const R1 = await build('R1', { x, y: y1, z: zh }, 'N');
  const R2 = await build('R2', { x, y: Math.round((y1 + yc) / 2), z: zh }, 'N');
  const P = [];
  for (let k = 0; k <= N; k++) P.push(await build('P' + k, { x, y: yc, z: Math.round(zh - pas * k) }, k === N ? 'E' : k % 2 ? 'S' : 'N'));
  await lien('R1 > R2', R1, 'N', R2, 'S');
  await lien('R2 > P0', R2, 'N', P[0], 'S');
  // P pair (cap nord) : sortie nord, ascenseur cote nord vers l'entree arriere (nord) du suivant (cap sud) ; P impair :
  // sortie sud, ascenseur cote sud ; P10 (cap est) recoit par son cote sud
  for (let k = 0; k < N; k++) { const d = k % 2 ? 'S' : 'N'; await lien('P' + k + ' > P' + (k + 1), P[k], d, P[k + 1], d, true); }
}

// --- cote : trace en base geographique, puis pose ------------------------------------------------------------------
function cote() {
  const P10 = st.actors.P10;
  if (!P10) throw new Error('cote : colonne de la falaise d\'abord (falaise)');
  const { execFileSync } = require('child_process');
  const run = (script, args, env) => {
    console.log('>> node', script, args.join(' '));
    execFileSync(process.execPath, [path.join(__dirname, script), ...args], { cwd: __dirname, stdio: 'inherit', env: Object.assign({}, process.env, env) });
  };
  const ligne = path.join(__dirname, 'traces', 'uranium-n632-cote-ligne.json');
  if (!fs.existsSync(ligne) || argv.includes('--retracer')) {
    run('tracer.js', ['convoyeur', '--de', short(P10) + '.Output1', '--a', short(LIGNE_B_PIED) + '.Input3', '--nom', 'uranium-n632-cote', '--aerien'], { TRACER_AGENT: 'geo' });
  }
  if (argv.includes('--trace')) return;
  run('beltline.js', [ligne, DRY ? 'check' : 'build', '--nom', 'uranium-n632-cote'], { FG_ETIQUETTES: 'circuit:uranium-n632,role:cote,module:4' });
}
// raccord final de la cote (beltline.js refuse le degagement souple seul, constate le 12/11/2026 sur ce raccord) : bout
// libre de la derniere piece posee -> entree ouest du relais de la ligne B, degagement souple accepte apres essai a blanc
async function coteFin() {
  etiquettes('circuit:uranium-n632', 'role:cote', 'module:4');
  // etat de beltline.js : segments[] { belt, relay, next: { path, name } }, next du dernier = bout libre de la ligne
  const bs = JSON.parse(fs.readFileSync(path.join(__dirname, 'uranium-n632-cote-state.json'), 'utf8'));
  const last = (bs.segments || []).slice(-1)[0], libre = last && last.next;
  if (!libre) throw new Error('cote-fin : bout libre de la ligne de la cote introuvable dans son etat');
  await lien('cote > ligne B', libre.path, libre.name, LIGNE_B_PIED, 'Input3');
}

// --- partage 2/3 - 1/3 au coin du module 3 ----------------------------------------------------------------------------
// Montage de l'utilisateur sur les oscillateurs du tronc (12/11/2026, « il faut faire pareil avec toutes les lignes que
// m3 et m4 se partagent » ; couloir-principal.js partage23) : sorties ouest et est du coin -> ascenseurs droits de 4 m ->
// fusionneurs 4 m de part et d'autre, 1 m au nord, tournes vers l'est ; l'ouest se verse dans l'entree arriere de l'est,
// qui repart vers le relais 1 de la ligne est du module 3 (son convoyeur depuis le coin est demonte puis remplace). La
// sortie nord (branche) va au module 4.
async function partage() {
  etiquettes('circuit:uranium-n632', 'role:partage', 'module:3');
  const F3 = path.join(__dirname, 'module3-state.json'), m3 = JSON.parse(fs.readFileSync(F3, 'utf8'));
  const C = m3.actors['uraniumM3 coin'], E1 = m3.actors['uraniumM3 est relais 1'];
  const c = await pose(C);
  const MW = await build('partage O', { x: c.x - 400, y: c.y - 100, z: c.z + 400 }, 'E');
  const ME = await build('partage E', { x: c.x + 400, y: c.y - 100, z: c.z + 400 }, 'E');
  if (DRY) return;
  await lien('partage O ascenseur', C, 'O', MW, 'S', true);
  await lien('partage O > E', MW, 'E', ME, 'O');
  const ancien = m3.links['uraniumM3 est 1'];
  if (ancien && !st['partage ancien']) {
    st['partage ancien'] = ancien; save();
    await call('dismantle', ancien, true);
    delete m3.links['uraniumM3 est 1']; fs.writeFileSync(F3, JSON.stringify(m3, null, 1) + '\n');
    await sleep(2000);
  }
  await lien('partage E ascenseur', C, 'E', ME, 'S', true);
  await lien('partage E > ligne est', ME, 'E', E1, 'O');
}

// --- branche vers le module 4 ---------------------------------------------------------------------------------------
async function branche() {
  etiquettes('circuit:uranium-n632', 'role:branche', 'module:4');
  const m3 = etat('module3'), m4 = etat('module4'), C = m3.actors['uraniumM3 coin'], U1 = m4.actors['uranium colonne U1'];
  if (!U1) throw new Error('branche : colonne de la racine du module 4 absente (module-nuke1.js uraniumColonne4 --module=4)');
  const c = await pose(C), u = (await call('connections', U1)).find((x) => x.name === 'Input3');
  const yK = Math.round(u.location.y);
  // relais a 16 m au moins des jonctions du tronc d'acide nitrique (y -3 174, -3 208, -3 242, -3 276 ; relais -3 131)
  const ys = [-314800, -319100, -322500, -326000, -330000];
  const N = [];
  for (const [i, y] of ys.entries()) N.push(await build('branche N' + (i + 1), { x: c.x, y, z: c.z }, 'N'));
  const K = await build('branche coin m4', { x: c.x, y: yK, z: c.z }, 'E');
  for (let i = 1; i < N.length; i++) await lien('branche N' + i + ' > N' + (i + 1), N[i - 1], 'N', N[i], 'S');
  await lien('branche N' + N.length + ' > coin m4', N[N.length - 1], 'N', K, 'S');
  await lien('branche coin m4 > colonne', K, 'E', U1, 'O');
  // ouverture : sortie nord du coin du module 3 -> N1 (en dernier)
  if (argv.includes('--ouvrir')) await lien('branche coin m3 > N1', C, 'N', N[0], 'S');
  else console.log('branche coin m3 > N1'.padEnd(34), 'ferme (--ouvrir quand l\'uranium de n632 arrive dans la ligne B)');
}

// --- demontage de l'ancienne ligne -----------------------------------------------------------------------------------
async function demontage() {
  const nouvelles = new Set([...Object.values(st.actors), ...Object.values(st.links)]);
  const owner = (s) => s.slice(0, s.lastIndexOf('.'));
  const vus = [], q = [FOREUSE], seen = new Set([FOREUSE]);
  while (q.length) {
    const a = q.shift();
    for (const c of await call('connections', a)) {
      if (!c.connected || c.direction !== 'output') continue;
      const o = owner(String((await call('dump', a + '.' + c.name, 1, 1, ['mConnectedComponent'])).mConnectedComponent || ''));
      if (!o || seen.has(o)) continue;
      if (nouvelles.has(o)) continue; // la nouvelle ligne (deja raccordee) n'est pas demontee
      if (!/Conveyor/.test(o)) throw new Error('demontage : piece inattendue en aval : ' + short(o));
      seen.add(o); vus.push(o); q.push(o);
    }
  }
  // poteaux : colonnes de poteaux empilables sous les bouts des convoyeurs de l'ancienne ligne (1,5 m en plan)
  const poteaux = new Set();
  for (const p of vus.filter((x) => /ConveyorBelt/.test(x))) {
    for (const c of await call('connections', p)) {
      const r = await call('scan', 'Build_ConveyorPoleStackable_C', c.location, 6000, 60, {});
      for (const it of r.items) if (Math.hypot(it.location.x - c.location.x, it.location.y - c.location.y) < 150 && it.location.z < c.location.z + 50) poteaux.add(it.path);
    }
  }
  console.log('ancienne ligne :', vus.length, 'pieces (', vus.filter((x) => /Belt/.test(x)).length, 'convoyeurs,', vus.filter((x) => /Lift/.test(x)).length, 'ascenseurs,', vus.filter((x) => /Attachment/.test(x)).length, 'repartiteurs ou relais ) |', poteaux.size, 'poteaux');
  if (DRY) return;
  let n = 0;
  for (const p of [...vus, ...poteaux]) {
    try { await call('dismantle', p, true); n++; } catch (e) { if (!/introuvable/.test(e.message)) throw e; }
  }
  st.demontees = (st.demontees || 0) + n; save();
  console.log('demontees :', n);
}

// --- raccord de la foreuse -------------------------------------------------------------------------------------------
async function raccord() {
  etiquettes('circuit:uranium-n632', 'role:descente', 'module:4');
  if (!st.actors.R1) throw new Error('raccord : falaise d\'abord');
  await lien('foreuse > R1', FOREUSE, 'Output0', st.actors.R1, 'S');
}

(async () => {
  const ph = { falaise, cote, 'cote-fin': coteFin, partage, branche, demontage, raccord }[phase];
  if (!ph) throw new Error('phase : falaise | cote [--retracer] [--trace] | cote-fin | partage | branche [--ouvrir] | demontage | raccord  [--dry]');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
