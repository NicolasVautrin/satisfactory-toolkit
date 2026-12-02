// Observatoire : tour de poutres electrifiee pour le hoverpack, posee a une balise ou a un point (utilisateur, 14/11/2026 :
// « tu peux me faire un observatoire au marker solver g17 et m'y amener » ; modele : tour-centre.js, dimensionnee sur les
// limites du jeu). Poutres peintes verticales de 40 m (le maximum, Default__Build_Beam_Painted_C.mMaxLength = 4 000) du
// sommet vers le sol, la derniere plus courte ; prises murales tous les 97 m depuis le sommet (cable de 100 m au plus,
// Build_PowerLine_C.mMaxLength = 10 000 ; le hoverpack se raccroche a moins de 62 m), 20 cm a l'ouest de l'axe, tournees a
// l'ouest, reliees par des cables verticaux ; la prise la plus basse qui a un poteau ou une prise alimente a moins de
// 100 m y est cablee. Sol lu dans la base geographique (geo-agent.js) au point de la tour.
// usage : node observatoire.js <nom> (--balise <motif> | --point x,y) [--haut <m>] [--relais "x,y[,z];..."] [--dry]
//         --relais : chaine de poteaux Mk3 imposee, de la source vers la tour (au-dela de 200 m, ou pour suivre un couloir)
//         etat : observatoire-<nom>-state.json (non versionne) ; etiquettes circuit:observatoire-<nom>
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const NOM = argv[0] && !argv[0].startsWith('--') ? argv[0] : null;
const DRY = argv.includes('--dry');
if (!NOM || (!opt('balise') && !opt('point'))) { console.error('usage : node observatoire.js <nom> (--balise <motif> | --point x,y) [--haut <m>] [--dry]'); process.exit(2); }
const FILE = path.join(__dirname, 'observatoire-' + NOM + '-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable|pas face a face/.test(e.message)) throw e; await sleep(1500); } } }

const BEAM = 'Recipe_Beam_Painted_C', OUTLET = 'Recipe_PowerPoleWall_C';
const L = 4000, PAS_PRISES = 9700, RESEAU_MAX = 10000;
const AIR = { ignore: ['FGCDInvalidFloor'] };
const PRISE = { ignore: ['FGCDInvalidFloor', 'FGCDMustSnapWall'] };
const SOFT = 'FGCDEncroachingSoftClearance';

async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  let r = await rpc('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts, { ignore: [...(opts.ignore || []), SOFT] });
    const t = await rpc('build', recipe, at, yaw, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) r = DRY ? t : await rpc('build', recipe, at, yaw, o);
  }
  console.log(key.padEnd(28), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai ' + JSON.stringify(r.blocking || []) : 'NON construit ' + JSON.stringify(r.blocking || []));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key] || (DRY ? 'PLAN:' + key : null);
}
async function cable(key, a, b) {
  if (st.links[key]) return st.links[key];
  if (!a || !b || String(a).startsWith('PLAN:') || String(b).startsWith('PLAN:')) { console.log(key.padEnd(28), 'a construire'); return null; }
  const r = await rpc('wire', a, b, { dryRun: DRY });
  console.log(key.padEnd(28), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai ' + JSON.stringify(r.blocking || []) : 'NON construit ' + JSON.stringify(r.blocking || []));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
  if (r.built) { st.links[key] = r.actor; save(); }
  return st.links[key];
}
// poteau ou prise alimente le plus proche (fils libres) a moins de 100 m, hors pieces de cet observatoire
async function reseau(at) {
  const mine = new Set(Object.values(st.actors));
  const items = (await rpc('scan', 'FGBuildablePowerPole', at, RESEAU_MAX, 60, {})).items.filter((i) => !mine.has(i.path));
  for (const it of items) {
    const p = await rpc('power', it.path);
    if (p.circuitId >= 0 && p.wires < p.maxWires) return { path: it.path, d: Math.round(it.distance / 100) };
  }
  return null;
}

(async () => {
  // point de la tour : balise ou coordonnees ; sol de la base geographique
  let X, Y;
  if (opt('balise')) {
    const re = new RegExp(opt('balise'), 'i');
    // balises du gestionnaire de carte (comme fg.js markers)
    const manager = (await rpc('scan', 'FGMapManager', null, 0, 1, {})).items[0];
    if (!manager) throw new Error('gestionnaire de carte introuvable');
    const list = (await rpc('dump', manager.path, 3, 100000, ['mMapMarkers'])).mMapMarkers || [];
    const b = list.find((x) => re.test(x.Name));
    if (!b) throw new Error('balise introuvable : ' + opt('balise'));
    X = Math.round(b.Location.X); Y = Math.round(b.Location.Y);
    console.log('balise'.padEnd(28), b.Name, '(' + X / 100 + ' ; ' + Y / 100 + ')');
  } else { [X, Y] = opt('point').split(',').map(Number); }
  const z = await require('./geo-agent').call('ground', X, Y, 100000, -60000);
  if (z === null || z === undefined) throw new Error('pas de sol trouve sous (' + X / 100 + ' ; ' + Y / 100 + ')');
  const Z_SOL = Math.round(z), Z_HAUT = Math.round(Number(opt('haut') || 400) * 100);
  if (Z_HAUT <= Z_SOL + 1000) throw new Error('sommet trop bas : sol a ' + Z_SOL / 100 + ' m');
  const bases = [];
  for (let zb = Z_HAUT - L; zb + L > Z_SOL; zb -= L) bases.push(zb);
  console.log('observatoire ' + NOM + ' (' + X / 100 + ' ; ' + Y / 100 + ') : sol', Z_SOL / 100, 'm, sommet', Z_HAUT / 100, 'm,', bases.length, 'poutres');
  etiquettes('circuit:observatoire-' + NOM, 'role:tour');
  for (const [i, zb] of bases.slice().reverse().entries()) {
    const base = Math.max(zb, Z_SOL), len = zb + L - base;
    await build('poutre ' + i, BEAM, { x: X, y: Y, z: base }, 180, Object.assign({ pitch: 90, holoFields: { mCurrentLength: len } }, AIR));
  }
  // prises : sommet, puis tous les 97 m tant qu'on reste 10 m au-dessus du sol
  const zs = [];
  for (let zp = Z_HAUT; zp > Z_SOL + 1000; zp -= PAS_PRISES) zs.push(zp);
  etiquettes('circuit:observatoire-' + NOM, 'role:prise');
  const prises = [];
  for (const zp of zs) prises.push(await build('prise ' + Math.round(zp / 100), OUTLET, { x: X - 20, y: Y, z: zp }, 180, PRISE));
  etiquettes('circuit:observatoire-' + NOM, 'role:cable');
  for (let i = 0; i + 1 < prises.length; i++) await cable('cable ' + Math.round(zs[i] / 100) + ' > ' + Math.round(zs[i + 1] / 100), prises[i], prises[i + 1]);
  if (opt('relais')) {
    // chaine imposee (S257, 29/11/2026 : poteau alimente le plus proche a 284 m, au-dela du relais unique a 200 m, et
    // trajet a garder dans les couloirs de l'implantation) : poteaux Mk3 aux points donnes, de la source vers la tour (sol
    // de la base geographique sauf z donne), cables de proche en proche ; le premier au poteau alimente le plus proche (a
    // moins de 100 m), le dernier a la prise la plus proche
    const pts = [];
    for (const s of opt('relais').split(';')) {
      const [x, y, zz] = s.split(',').map(Number);
      const zg = Number.isFinite(zz) ? zz : await require('./geo-agent').call('ground', x, y, 100000, -60000);
      if (zg === null || zg === undefined) throw new Error('pas de sol sous le relais (' + x / 100 + ' ; ' + y / 100 + ')');
      pts.push({ x, y, z: Math.round(zg) });
    }
    const d3 = (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / 100);
    const last = pts[pts.length - 1], P = (zp) => ({ x: X, y: Y, z: zp });
    const iP = zs.reduce((b, zp, i) => (d3(last, P(zp)) < d3(last, P(zs[b])) ? i : b), 0);
    const portees = [...pts.slice(1).map((p, i) => d3(pts[i], p)), d3(last, P(zs[iP]))];
    console.log('relais'.padEnd(28), pts.map((p) => '(' + p.x / 100 + ' ; ' + p.y / 100 + ' ; ' + p.z / 100 + ')').join(' '), '; portees', portees.join(' / '), 'm');
    if (portees.some((d) => d > 95)) throw new Error('portee de cable de plus de 95 m dans la chaine : ' + portees.join(' / '));
    const src = await reseau(pts[0]);
    if (!src) throw new Error('aucun poteau alimente a moins de 100 m du premier relais');
    console.log('source'.padEnd(28), short(src.path), 'a', src.d, 'm ; prise', Math.round(zs[iP] / 100), 'm');
    etiquettes('circuit:observatoire-' + NOM, 'role:relais');
    const R = [];
    for (const [i, p] of pts.entries()) R.push(await build('relais ' + i, 'Recipe_PowerPoleMk3_C', p, 0, AIR));
    etiquettes('circuit:observatoire-' + NOM, 'role:cable');
    await cable('cable relais 0 > reseau', R[0], src.path);
    for (let i = 0; i + 1 < R.length; i++) await cable('cable relais ' + i + ' > ' + (i + 1), R[i], R[i + 1]);
    await cable('cable reseau', R[R.length - 1], prises[iP]);
  } else {
  // reseau : le couple prise / poteau alimente le plus proche (a moins de 100 m ; un cable a la limite peut etre refuse)
  let best = null;
  for (let i = prises.length - 1; i >= 0; i--) {
    const n = await reseau({ x: X, y: Y, z: zs[i] });
    if (n && (!best || n.d < best.n.d)) best = { i, n };
  }
  if (best) {
    console.log('reseau'.padEnd(28), 'prise', Math.round(zs[best.i] / 100), 'm par', short(best.n.path), 'a', best.n.d, 'm');
    await cable('cable reseau', prises[best.i], best.n.path);
  } else {
    // relais (balise ICI, 14/11/2026 : poteau le plus proche a 100 m a l'horizontale, 109 m et plus d'une prise) : poteau
    // alimente le plus proche a moins de 200 m, poteau Mk1 au sol a mi-chemin, cable vers lui et vers la prise la plus proche
    const mine = new Set(Object.values(st.actors));
    const items = (await rpc('scan', 'FGBuildablePowerPole', { x: X, y: Y, z: Z_SOL }, 2 * RESEAU_MAX, 80, {})).items.filter((i) => !mine.has(i.path));
    let src = null;
    for (const it of items) { const p = await rpc('power', it.path); if (p.circuitId >= 0 && p.wires < p.maxWires) { src = it; break; } }
    if (!src) throw new Error('aucun poteau alimente a moins de 200 m');
    const s = src.location, mx = Math.round((X + s.x) / 2), my = Math.round((Y + s.y) / 2);
    const zg = await require('./geo-agent').call('ground', mx, my, 100000, -60000);
    if (zg === null || zg === undefined) throw new Error('pas de sol sous le relais (' + mx / 100 + ' ; ' + my / 100 + ')');
    etiquettes('circuit:observatoire-' + NOM, 'role:relais');
    const R = await build('relais', 'Recipe_PowerPoleMk1_C', { x: mx, y: my, z: Math.round(zg) }, 0, AIR);
    const d3 = (zp) => Math.round(Math.hypot(X - mx, Y - my, zp - zg) / 100);
    const iP = zs.reduce((b, zp, i) => (d3(zp) < d3(zs[b]) ? i : b), 0);
    console.log('relais'.padEnd(28), '(' + mx / 100 + ' ; ' + my / 100 + ' ; ' + Math.round(zg / 100) + ' m) :', short(src.path), 'a', Math.round(Math.hypot(s.x - mx, s.y - my, s.z - zg) / 100), 'm, prise', Math.round(zs[iP] / 100), 'm a', d3(zs[iP]), 'm');
    etiquettes('circuit:observatoire-' + NOM, 'role:cable');
    await cable('cable relais > reseau', R, src.path);
    await cable('cable reseau', R, prises[iP]);
  }
  }
  if (!st.links['cable reseau'] && !DRY) throw new Error('aucun poteau alimente a moins de 100 m d\'une prise');
  if (!DRY) { const p = await rpc('power', prises[0]); console.log('prise du sommet'.padEnd(28), 'circuit', p.circuitId, p.circuitId >= 0 ? '(alimentee)' : 'NON ALIMENTEE'); }
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error('ECHEC :', e.message); process.exit(1); }).finally(() => etiquettes());
