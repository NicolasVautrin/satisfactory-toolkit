// Nettoyage des anciennes constructions (utilisateur, 14/11/2026 : « on va supprimer tout le reste », « les anciennes voies
// ferrees et tout ce qui s'y rattache, les fondations », « tu pourrais t'appuyer sur une ancienne sauvegarde, genre la
// sauvegarde TEST », « on supprime tout sauf elec et radar », « l'agent ne laisse pas de caisse »).
// Ancien = present dans une ancienne sauvegarde (TEST.sav, 06/04/2026, avant le travail avec l'agent) : noms des batiments,
// classe + position des pieces legeres, releves dans un fichier JSON (--anciens). Garde : electricite (poteaux, cables,
// prises, tours, interrupteurs, batteries, generateurs) et radars ; anciennes pieces reliees par convoyeurs / tuyaux a des
// pieces recentes (foreuses et extracteurs reutilises) ; pieces des zones des complexes (carburant + acier, nucleaire) ;
// pieces legeres anciennes a moins de 15 m d'une piece recente (supports). Tout le reste de l'ancien part, HUB compris :
// trains sur d'anciens rails, signaux, leviers, butoirs, gares et quais, rails, puis le reste ; enfin les pieces legeres.
// Rythme limite (le suivi de la base doit enregistrer chaque retrait ; le journal de l'agent garde 20 000 evenements).
// usage : node nettoyage-anciens.js --anciens <json> [--dry] [--limite n]
'use strict';
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { call, short } = require('./client');

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const DRY = argv.includes('--dry');
const LIMITE = Number(opt('limite') || Infinity);
// --pas-a-nous (14/11/2026, apres la premiere passe : « le boulot est a moitie fait », « meme foutoir ici ») : sans sauvegarde
// de reference, tout ce que l'agent n'a pas pose et qui n'est pas relie a ses pieces ; attrape les troncons que le jeu
// recree sous un nouveau nom pendant les demontages (poses vus par le suivi en plein nettoyage) et ce qui a ete construit
// entre la sauvegarde de reference et le debut du travail avec l'agent
const PAS_A_NOUS = argv.includes('--pas-a-nous');
if (!opt('anciens') && !opt('positions') && !PAS_A_NOUS) { console.error('usage : node nettoyage-anciens.js (--anciens <json> [--positions a.json,b.json] | --positions a.json,b.json | --pas-a-nous) [--dry] [--limite n]'); process.exit(2); }
const A = opt('anciens') ? JSON.parse(fs.readFileSync(opt('anciens'), 'utf8')) : { noms: [], legers: [] };
const noms = new Set(A.noms);
// --positions a.json,b.json (utilisateur, 14/11/2026 : « tu peux pas identifier ces pieces avec les vieilles sav ? ») :
// batiments d'anciennes sauvegardes [classe, x, y, z] ; une piece de meme classe a la meme place (5 uu) est ancienne, meme
// sous un autre nom (troncons que le jeu recree sur place pendant les demontages)
const POS = new Map();
for (const f of (opt('positions') || '').split(',').filter(Boolean)) for (const [c, x, y, z] of JSON.parse(fs.readFileSync(f, 'utf8'))) { const k = c + '|' + Math.floor(x / 1000) + '|' + Math.floor(y / 1000); if (!POS.has(k)) POS.set(k, []); POS.get(k).push([x, y, z]); }
const memePlace = (pc) => { const gx = Math.floor(pc.x / 1000), gy = Math.floor(pc.y / 1000); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const [x, y, z] of POS.get(pc.classe + '|' + (gx + dx) + '|' + (gy + dy)) || []) if (Math.hypot(x - pc.x, y - pc.y, z - pc.z) <= 5) return true; return false; };
const db = new DatabaseSync(path.join(__dirname, 'cache', 'usine.sqlite'), { readOnly: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const owner = (c) => String(c).slice(0, String(c).lastIndexOf('.'));
const RYTHME = 25;                                   // retraits par seconde au plus

const GARDE_CLASSE = /PowerPole|PowerLine|PowerTower|PowerSwitch|PowerStorage|Generator|RadarTower|ConveyorMonitor/;
const ZONE = (p) => (p.x > 45000 && p.x < 90000 && p.y > -352000 && p.y < -262000) || (p.x > -175000 && p.x < -70000 && p.y > -352000 && p.y < -205000);
const ORDRE = [/RailroadBlockSignal|RailroadPathSignal|RailroadSwitchControl|RailroadEndStop/, /TrainStation|TrainDocking|TrainPlatform/, /RailroadTrack/, /./];

(async () => {
  const pieces = new Map(db.prepare('select path, classe, x, y, z from piece where retire_t is null').all().map((p) => [p.path, p]));
  const citesA = new Set();
  for (const f of fs.readdirSync(__dirname).filter((f) => /-state\.json$/.test(f))) for (const x of fs.readFileSync(path.join(__dirname, f), 'utf8').match(/Build_[A-Za-z0-9_]+?_C_\d+/g) || []) citesA.add(x);
  const etiqA = new Map(db.prepare('select path, etiquettes from piece where retire_t is null').all().map((r) => [r.path, r.etiquettes || '']));
  // piece de l'agent : etiquette plan:, ou citee par un fichier d'etat ET absente des vieilles sauvegardes (les etats citent
  // aussi les pieces existantes auxquelles un plan s'est raccorde ; constructeur de la balise « look here », 14/11/2026)
  const deRef = (p) => noms.has(short(p)) || (POS.size > 0 && memePlace(pieces.get(p)));
  const deLAgent = (p) => /"plan:/.test(etiqA.get(p) || '') || (citesA.has(short(p)) && !deRef(p));
  const ancien = PAS_A_NOUS ? (p) => !deLAgent(p) : (p) => deRef(p) && !/"plan:/.test(etiqA.get(p) || '');
  // groupes convoyeurs / tuyaux relies a des pieces recentes
  const adj = new Map();
  const lien = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); adj.get(a).add(b); };
  for (const r of db.prepare("select piece, vers from raccord where genre in ('convoyeur', 'tuyau') and vers is not null").iterate()) {
    const a = r.piece, b = owner(r.vers);
    if (pieces.has(a) && pieces.has(b)) { lien(a, b); lien(b, a); }
  }
  const relie = new Set(), vu = new Set();
  for (const [p] of pieces) {
    if (vu.has(p) || !ancien(p)) continue;
    const comp = [], file = [p]; vu.add(p);
    while (file.length) { const q = file.pop(); comp.push(q); for (const v of adj.get(q) || []) if (!vu.has(v)) { vu.add(v); file.push(v); } }
    // groupe garde s'il touche une piece posee par l'agent (14/11/2026 : avant, une seule piece non reconnue comme ancienne,
    // ex. un troncon recree un peu decale, gardait tout un vieux groupe ; balise « look here »)
    if (comp.some((q) => deLAgent(q))) for (const q of comp) relie.add(q);
  }
  // posees par l'agent : voir deLAgent (etiquette, ou citee par un etat et absente des vieilles sauvegardes)
  // poteaux et supports cites par un plan, meme anciens : nos lignes s'y appuient ; demonter un poteau ou deux convoyeurs se
  // rejoignent fait recreer ces convoyeurs par le jeu (nouveau nom, sans etiquettes)
  const POTEAU_LIGNE = /ConveyorPole|PipeSupport|PipelineSupport/;
  const garde = (pc) => GARDE_CLASSE.test(pc.classe) || relie.has(pc.path) || ZONE(pc) || /SpaceElevator/.test(pc.classe) || deLAgent(pc.path)
    || (POTEAU_LIGNE.test(pc.classe) && citesA.has(short(pc.path)));
  // --pas-a-nous : logistique eparse seulement (le jeu cree lui-meme leviers d'aiguillage, rails coupes, signaux de notre
  // reseau, sans marque de l'agent ; extracteurs et machines a examiner a part)
  const LOGISTIQUE = /^Build_(ConveyorBelt|ConveyorLift|ConveyorPole|ConveyorAttachment|Pipeline(MK2)?_C|PipelineJunction|PipeSupport|PipelineSupport)/;
  const aRetirer = [...pieces.values()].filter((pc) => ancien(pc.path) && !garde(pc) && (!PAS_A_NOUS || LOGISTIQUE.test(pc.classe)));
  aRetirer.sort((a, b) => ORDRE.findIndex((re) => re.test(a.classe)) - ORDRE.findIndex((re) => re.test(b.classe)));
  // trains sur d'anciens rails : vehicules (RPC trains)
  const anciensTrains = db.prepare('select path, rail from train').all().filter((t) => t.rail && noms.has(short(t.rail))).map((t) => t.path);
  let vehicules = [];
  if (anciensTrains.length) {
    const r = await call('trains');
    const list = Array.isArray(r) ? r : (r.trains || []);
    vehicules = list.filter((t) => anciensTrains.includes(t.path)).flatMap((t) => (t.vehicles || []).map((v) => v.path));
  }
  // pieces legeres anciennes, hors supports de pieces recentes (15 m)
  const recent = [...pieces.values()].filter((p) => !ancien(p.path) && !GARDE_CLASSE.test(p.classe));
  const grille = new Map(), k = (x, y) => Math.floor(x / 2000) + ',' + Math.floor(y / 2000);
  for (const p of recent) { const key = k(p.x, p.y); if (!grille.has(key)) grille.set(key, []); grille.get(key).push(p); }
  const cle = (c, x, y, z) => c + '|' + Math.round(x) + '|' + Math.round(y) + '|' + Math.round(z);
  const ancL = new Set(A.legers.map((l) => cle(l[0], l[1], l[2], l[3])));
  const support = (l) => { const gx = Math.floor(l.x / 2000), gy = Math.floor(l.y / 2000); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const p of grille.get((gx + dx) + ',' + (gy + dy)) || []) if (Math.hypot(p.x - l.x, p.y - l.y) < 1500 && Math.abs(p.z - l.z) < 1500) return true; return false; };
  const legers = db.prepare('select classe, idx, x, y, z from leger').all().filter((l) => ancL.has(cle(l.classe, l.x, l.y, l.z)) && !support(l));
  // bilan
  const parGenre = {};
  for (const pc of aRetirer) { const c = pc.classe.replace(/^Build_|_C$/g, '').replace(/Mk\d+$/, ''); parGenre[c] = (parGenre[c] || 0) + 1; }
  console.log('a retirer :', vehicules.length, 'vehicules de', anciensTrains.length, 'anciens trains ;', aRetirer.length, 'batiments ;', legers.length, 'pieces legeres');
  console.log('gardes parmi l\'ancien :', [...pieces.values()].filter((pc) => ancien(pc.path) && garde(pc)).length, '(electricite, radars, relies a du recent, zones des complexes)');
  console.log('batiments par classe :', Object.entries(parGenre).sort((a, b) => b[1] - a[1]).map(([c, n]) => c + ' ' + n).join(', '));
  if (DRY) return;
  // retraits
  let n = 0, echecs = 0, t0 = Date.now();
  const cadence = async () => { n++; const attendu = (n / RYTHME) * 1000 - (Date.now() - t0); if (attendu > 0) await sleep(attendu); if (n % 500 === 0) console.log('  ', n, 'retraits,', echecs, 'echecs,', Math.round((Date.now() - t0) / 1000), 's'); };
  for (const v of vehicules) { if (n >= LIMITE) break; const r = await call('dismantle', v, true).catch((e) => ({ err: e.message })); if (r.err && !/introuvable/.test(r.err)) { echecs++; console.log('  echec', short(v), r.err.slice(0, 100)); } await cadence(); }
  for (const pc of aRetirer) {
    if (n >= LIMITE) break;
    const r = await call('dismantle', pc.path, true).catch((e) => ({ err: e.message }));
    if (r.err && !/introuvable/.test(r.err)) { echecs++; if (echecs <= 30) console.log('  echec', short(pc.path), r.err.slice(0, 100)); }
    await cadence();
  }
  // pieces legeres par classe, par paquets de 100
  const parClasse = {};
  for (const l of legers) (parClasse[l.classe] = parClasse[l.classe] || []).push(l);
  let nl = 0, nlok = 0;
  for (const [c, l] of Object.entries(parClasse)) {
    for (let i = 0; i < l.length && n + nl < LIMITE; i += 100) {
      const lot = l.slice(i, i + 100);
      const r = await call('lightweightRemove', c, lot.map((x) => x.idx), lot.map((x) => ({ x: x.x, y: x.y, z: x.z }))).catch((e) => ({ err: e.message }));
      if (r.err) { console.log('  echec pieces legeres', c, r.err.slice(0, 100)); continue; }
      nl += lot.length; nlok += r.filter((x) => x.removed).length;
      await sleep((lot.length / RYTHME) * 1000);
    }
  }
  console.log('fini :', n, 'batiments et vehicules (', echecs, 'echecs ),', nlok, 'pieces legeres retirees sur', nl, ', en', Math.round((Date.now() - t0) / 1000), 's');
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
