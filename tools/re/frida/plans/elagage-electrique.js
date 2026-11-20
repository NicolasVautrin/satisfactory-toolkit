// Elagage du reseau electrique (utilisateur, 14/11/2026 : « pour l'elec j'en ai foutu partout pour me balader et decouvrir
// la carte, y'aurait moyen de reorganiser ca ? », « les voies ferrees sont electrifiees donc pas besoin, on fera des
// observatoires, qu'il faudra alimenter », « ok go »).
// Graphe : pieces a connecteur electrique (base), liaisons = cables et liaisons cachees (table cable). Un poteau (poteaux
// Mk1 a Mk3, prises murales simples et doubles, pylones) est un cul-de-sac s'il est relie a une seule autre piece ou a
// aucune : retire, puis on recommence de proche en proche. Gardes : tout ce qui n'est pas un poteau (generateurs,
// machines, gares et troisieme rail, radars, interrupteurs, batteries) ; tours de prises et observatoires du hoverpack
// (etiquettes circuit:hoverpack-*, circuit:observatoire-*). Les cables d'un poteau demonte partent avec lui.
// usage : node elagage-electrique.js [--dry] [--carte <fichier.json>] [--boite x0,y0,x1,y1]    (--dry : bilan sans rien
//         retirer ; --boite, en m : n'elague que les poteaux de la boite)
'use strict';
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { call, short } = require('./client');

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry');
const opt = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const db = new DatabaseSync(path.join(__dirname, 'cache', 'usine.sqlite'), { readOnly: true });
const owner = (c) => String(c).slice(0, String(c).lastIndexOf('.'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const POTEAU = /^Build_(PowerPole(Mk\d|Wall[A-Za-z0-9_]*)|PowerTower[A-Za-z0-9_]*)_C$/;
const PROTEGE = /circuit:(hoverpack-|observatoire-)/;

(async () => {
  const pieces = new Map(db.prepare('select path, classe, x, y, z, etiquettes from piece where retire_t is null').all().map((p) => [p.path, p]));
  // voisins par piece (une liaison vers un composant hors batiments, ex. troisieme rail, compte comme un voisin garde)
  const voisins = new Map();
  const ajoute = (a, b) => { if (!voisins.has(a)) voisins.set(a, new Set()); voisins.get(a).add(b); };
  for (const c of db.prepare('select de, vers from cable').all()) {
    const a = owner(c.de), b = owner(c.vers);
    if (a === b) continue;
    if (pieces.has(a)) ajoute(a, pieces.has(b) ? b : 'HORS:' + b);
    if (pieces.has(b)) ajoute(b, pieces.has(a) ? a : 'HORS:' + a);
  }
  // --boite x0,y0,x1,y1 (m) : seuls les poteaux de la boite sont elagables (utilisateur, 16/11/2026, demolition du
  // complexe stators / rotors : « t'as oublie le reseau elec aussi ») ; le reste du reseau sert de voisin garde
  const BOITE = opt('boite') ? opt('boite').split(',').map((v) => Number(v) * 100) : null;
  const dansBoite = (pc) => !BOITE || (pc.x >= Math.min(BOITE[0], BOITE[2]) && pc.x <= Math.max(BOITE[0], BOITE[2]) && pc.y >= Math.min(BOITE[1], BOITE[3]) && pc.y <= Math.max(BOITE[1], BOITE[3]));
  const elagable = (p) => { const pc = pieces.get(p); return pc && POTEAU.test(pc.classe) && !PROTEGE.test(pc.etiquettes || '') && dansBoite(pc); };
  // --gares n (utilisateur, 14/11/2026 : « toutes les gares doivent etre electrifiees ? », « go, garde 2 ou 3 gares ») : les
  // voies portent le courant d'une gare branchee a toutes les gares reliees ; seules les n gares les plus proches des
  // generateurs (en cables) gardent leur branchement, les autres liaisons gare - poteau sont coupees avant l'elagage. Garde :
  // toute piece non poteau doit rester reliee a un generateur, par les cables ou par les voies (gares, quais) ; sinon le
  // branchement des gares voisines de la partie isolee est remis, et on recommence.
  const NGARES = opt('gares') ? Number(opt('gares')) : null;
  const GARE = /^Build_Train(Station|DockingStation|DockingStationLiquid|PlatformEmpty)_C$/;
  const GEN = /^Build_Generator/;
  const coupe = new Set();                                   // gares dont la liaison aux poteaux est coupee
  const vois = (p) => [...(voisins.get(p) || [])].filter((q) => !(coupe.has(q) && elagable(p)) && !(coupe.has(p) && elagable(q)));
  let gardees = [];
  if (NGARES) {
    // distance en cables des generateurs a chaque gare (sans passer par les voies)
    const dist = new Map(), file = [];
    for (const [p, pc] of pieces) if (GEN.test(pc.classe)) { dist.set(p, 0); file.push(p); }
    while (file.length) { const q = file.shift(); for (const v of voisins.get(q) || []) if (pieces.has(v) && !dist.has(v)) { dist.set(v, dist.get(q) + 1); file.push(v); } }
    const gares = [...pieces.values()].filter((pc) => /^Build_TrainStation_C$/.test(pc.classe) && dist.has(pc.path)).sort((a, b) => dist.get(a.path) - dist.get(b.path));
    gardees = gares.slice(0, NGARES).map((g) => g.path);
    const nomGare = (p) => (db.prepare('select nom from gare where path = ?').get(p) || {}).nom || p.split('.').pop();
    console.log('gares gardees branchees :', gardees.map((g) => nomGare(g) + ' (' + dist.get(g) + ' cables)').join(' ; '));
    for (const [p, pc] of pieces) if (GARE.test(pc.classe) && !gardees.includes(p)) coupe.add(p);
  }
  let retire;
  for (let essai = 0; ; essai++) {
    retire = new Set();
    for (;;) {
      let n = 0;
      for (const [p] of pieces) {
        if (retire.has(p) || !elagable(p)) continue;
        if (vois(p).filter((q) => !retire.has(q)).length <= 1) { retire.add(p); n++; }
      }
      if (!n) break;
    }
    if (!NGARES) break;
    // controle : chaque piece non poteau reliee a un generateur (cables restants ; voies : toutes les gares et quais
    // relies entre eux, alimentes si une gare gardee l'est)
    const atteint = new Set(), file = [];
    for (const [p, pc] of pieces) if (GEN.test(pc.classe)) { atteint.add(p); file.push(p); }
    let rail = false;
    const pousse = (v) => { if (!atteint.has(v)) { atteint.add(v); file.push(v); } };
    while (file.length) {
      const q = file.pop();
      const pc = pieces.get(q);
      if (pc && GARE.test(pc.classe) && !rail) { rail = true; for (const [g, gc] of pieces) if (GARE.test(gc.classe)) pousse(g); }
      for (const v of vois(q)) if (pieces.has(v) && !retire.has(v)) pousse(v);
    }
    const isoles = [...pieces.values()].filter((pc) => !POTEAU.test(pc.classe) && voisins.has(pc.path) && !atteint.has(pc.path) && !/PowerLine/.test(pc.classe));
    if (!isoles.length) { console.log('controle : toutes les pieces restent reliees a un generateur', essai ? '(' + essai + ' reprise(s))' : ''); break; }
    // remettre le branchement des gares les plus proches des pieces isolees
    let remis = 0;
    const nomG = (p) => (db.prepare('select nom from gare where path = ?').get(p) || {}).nom || short(p);
    for (const iso of isoles.slice(0, 50)) {
      const g = [...coupe].sort((a, b) => Math.hypot(pieces.get(a).x - iso.x, pieces.get(a).y - iso.y) - Math.hypot(pieces.get(b).x - iso.x, pieces.get(b).y - iso.y))[0];
      if (g && coupe.delete(g)) { remis++; console.log('   ', short(iso.path), '@' + Math.round(iso.x / 100) + ',' + Math.round(iso.y / 100), ': branchement remis a', short(g), nomG(g), 'a', Math.round(Math.hypot(pieces.get(g).x - iso.x, pieces.get(g).y - iso.y) / 100), 'm'); }
    }
    console.log('controle :', isoles.length, 'pieces isolees (ex.', isoles.slice(0, 3).map((pc) => short(pc.path)).join(' '), ') ;', remis, 'branchement(s) de gare remis');
    if (!remis || essai > 30) throw new Error('pieces isolees sans gare a remettre : ' + isoles.slice(0, 5).map((pc) => short(pc.path)).join(' '));
  }
  if (NGARES) console.log('gares branchees au final :', pieces.size && [...pieces.values()].filter((pc) => GARE.test(pc.classe) && !coupe.has(pc.path)).length, '(dont les', gardees.length, 'gardees)');
  const poteaux = [...pieces.values()].filter((pc) => POTEAU.test(pc.classe));
  const cables = db.prepare('select piece, de, vers from cable where piece is not null').all().filter((c) => retire.has(owner(c.de)) || retire.has(owner(c.vers)));
  // cables des gares debranchees (gare - poteau garde) : retires a part, la gare reste alimentee par les voies
  const cablesGares = NGARES ? db.prepare('select piece, de, vers from cable where piece is not null').all().filter((c) => {
    const a = owner(c.de), b = owner(c.vers);
    return (coupe.has(a) && elagable(b) && !retire.has(b)) || (coupe.has(b) && elagable(a) && !retire.has(a));
  }).map((c) => c.piece) : [];
  if (NGARES) console.log('cables gare - poteau a retirer (gares debranchees) :', cablesGares.length);
  const parClasse = {};
  for (const p of retire) { const c = pieces.get(p).classe.replace(/^Build_|_C$/g, ''); parClasse[c] = (parClasse[c] || 0) + 1; }
  console.log('poteaux :', poteaux.length, '; a retirer (culs-de-sac, de proche en proche) :', retire.size, '; cables qui partent avec eux :', cables.length);
  console.log('   par classe :', Object.entries(parClasse).sort((a, b) => b[1] - a[1]).map(([c, n]) => c + ' ' + n).join(', '));
  console.log('poteaux gardes :', poteaux.length - retire.size, '(dont', poteaux.filter((pc) => PROTEGE.test(pc.etiquettes || '')).length, 'des tours et observatoires du hoverpack)');
  if (opt('carte')) fs.writeFileSync(opt('carte'), JSON.stringify({ retire: [...retire].map((p) => { const pc = pieces.get(p); return [Math.round(pc.x / 100), Math.round(pc.y / 100)]; }), garde: poteaux.filter((pc) => !retire.has(pc.path)).map((pc) => [Math.round(pc.x / 100), Math.round(pc.y / 100)]) }));
  if (DRY) return;
  let n = 0, echecs = 0; const t0 = Date.now();
  for (const p of retire) {
    const r = await call('dismantle', p, true).catch((e) => ({ err: e.message }));
    if (r.err && !/introuvable/.test(r.err)) { echecs++; if (echecs <= 20) console.log('  echec', short(p), r.err.slice(0, 100)); }
    if (++n % 500 === 0) console.log('  ', n, 'poteaux retires,', echecs, 'echecs,', Math.round((Date.now() - t0) / 1000), 's');
    if (n % 25 === 0) await sleep(1000);
  }
  console.log('fini :', n, 'poteaux retires (', echecs, 'echecs ) en', Math.round((Date.now() - t0) / 1000), 's');
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
