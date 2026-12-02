// Prises pour le hoverpack le long du couloir principal (utilisateur, 30/10/2026 : « installe la structure selectionnee
// tout le long du couloir afin que je puisse inspecter facilement les convoyeurs en vol, n'en installe pas trop j'ai
// juste besoin de ne pas perdre le vol entre 2. n'oublie pas de brancher les outlets »).
// Modele : la tour de l'utilisateur a (-95 775 ; -228 572) : poutres peintes verticales de 40 m empilees du fond
// (-54,5 m) jusqu'a 145,5 m, prise murale a 56,5 m branchee au reseau, prise murale au sommet (145,5 m) reliee a la
// premiere par un cable vertical ; prises 20 cm a l'ouest de l'axe des poutres, tournees a l'ouest.
// Le hoverpack se raccroche a une prise (ou a un rail alimente) a moins de 62 m (mPowerConnectionSearchRadius = 6 200,
// lu en jeu ; AFGHoverPack::ConnectToPowerConnection ne prend pas les cables) : une tour tous les 100 m vers le nord,
// la prise basse couvre les convoyeurs (48 a 92 m), celle du sommet le vol plus haut.
// node prises-couloir.js [--dry]   etat : prises-couloir-state.json ; etiquettes circuit:hoverpack-couloir (client.js)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const FILE = path.join(__dirname, 'prises-couloir-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable/.test(e.message)) throw e; await sleep(1500); } } }

const BEAM = 'Recipe_Beam_Painted_C', OUTLET = 'Recipe_PowerPoleWall_C';
const XB = -95775;                       // axe des poutres (tour de l'utilisateur)
// 7 tours jusqu'au module 3 (30/10/2026) ; 10 depuis le prolongement du tronc au demi-module 4 (utilisateur, 12/11/2026 :
// « ajoute un pilier du type pointe », « ils doivent me permettre le vol avec le hoverpack »)
const Y_MODELE = -228572, PAS = 10000, N = 10;
const Z_HAUT = 14548, Z_BAS = 5648;      // prises : sommet et 56,5 m
const L = 4000;                          // poutre de 40 m
const AIR = { ignore: ['FGCDInvalidFloor'] };
// prise contre la face ouest de la poutre (20 cm de son axe, comme celles de l'utilisateur) : l'accroche au mur ne se fait
// pas loin du joueur (les poutres, pieces legeres, n'y ont pas de collision) ; seul ce refus est leve
const PRISE = { ignore: ['FGCDInvalidFloor', 'FGCDMustSnapWall'] };
const SOFT = 'FGCDEncroachingSoftClearance';
const reseauMax = 10000;                 // cable vers le reseau : poteau ou prise alimente a 100 m au plus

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
  return st.actors[key];
}
async function cable(key, a, b) {
  if (st.links[key]) return st.links[key];
  if (!a || !b) { console.log(key.padEnd(28), 'a construire'); return null; }
  const r = await rpc('wire', a, b, { dryRun: DRY });
  console.log(key.padEnd(28), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai ' + JSON.stringify(r.blocking || []) : 'NON construit ' + JSON.stringify(r.blocking || []));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
  if (r.built) { st.links[key] = r.actor; save(); }
  return st.links[key];
}
// poteau ou prise alimente le plus proche (fils libres), hors prises de ce script
async function reseau(at) {
  const mine = new Set(Object.values(st.actors));
  const items = (await rpc('scan', 'FGBuildablePowerPole', at, reseauMax, 60, {})).items.filter((i) => !mine.has(i.path));
  for (const it of items) {
    const p = await rpc('power', it.path);
    if (p.circuitId >= 0 && p.wires < p.maxWires) return { path: it.path, d: Math.round(it.distance / 100) };
  }
  return null;
}

(async () => {
  const sol = async (x, y) => (await rpc('relief', x, y, 1, 1, 100, 30000, -9000)).z[0];
  for (let k = 1; k <= N; k++) {
    const y = Y_MODELE - PAS * k, t = 'tour ' + k;
    etiquettes('circuit:hoverpack-couloir', 'role:tour', 'tour:' + k);
    // poutres du sommet vers le bas : bases a 105,5 m, 65,5 m... ; la derniere part du sol (plus courte)
    const g = await sol(XB, y);
    const bases = [];
    for (let z = Z_HAUT - L; z + L > g; z -= L) bases.push(z);
    console.log(t, 'y', y, '| sol a', Math.round(g / 100), 'm |', bases.length, 'poutre(s)');
    for (const [i, zb] of bases.slice().reverse().entries()) {
      const base = Math.max(zb, g), len = zb + L - base;
      await build(t + ' poutre ' + i, BEAM, { x: XB, y, z: base }, 180, Object.assign({ pitch: 90, holoFields: { mCurrentLength: len } }, AIR));
    }
    etiquettes('circuit:hoverpack-couloir', 'role:prise', 'tour:' + k);
    const bas = await build(t + ' prise basse', OUTLET, { x: XB - 20, y, z: Z_BAS }, 180, PRISE);
    const haut = await build(t + ' prise haute', OUTLET, { x: XB - 20, y, z: Z_HAUT }, 180, PRISE);
    etiquettes('circuit:hoverpack-couloir', 'role:cable', 'tour:' + k);
    await cable(t + ' cable vertical', bas, haut);
    const n = await reseau({ x: XB, y, z: Z_BAS });
    if (!n) { console.log(t, ': AUCUN poteau alimente a moins de 100 m de la prise basse'); continue; }
    console.log(t, ': reseau par', short(n.path), 'a', n.d, 'm');
    await cable(t + ' cable reseau', bas, n.path);
  }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
