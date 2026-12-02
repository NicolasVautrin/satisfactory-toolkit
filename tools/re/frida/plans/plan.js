// Plan de la carte en graphe dans la base de l'usine, et rapprochement avec le terrain (utilisateur, 29/11/2026 : « est ce
// qu'il y aurait une autre maniere de serialiser le plan afin que tu t'y retrouve plus facilement », « le stocker sous
// forme de graphe dans la base ? », « le plan c'est la theorie, et ensuite y'a la pratique, comment concilier les 2 »).
// Trois couches, comparees deux a deux :
//  - plan (theorie, figee par version) : carte_noeud (sites, gisements), carte_ligne (objet, debit, source -> destination),
//    carte_etape (noeuds parcourus) ; cle d'une ligne : <objet>:<de>><vers>, noms de carte sans espace
//    (Uranium:S52O76>S165O195), stable d'une reoptimisation a l'autre ;
//  - implantation (decisions) : etiquette de module -> site du plan, couloir ou ancien ; ecarts acceptes avec leur raison ;
//  - reel : pieces et raccords de la base (base.js suivre). Lien : etiquette ligne:<cle> sur les pieces d'une ligne
//    (posee par pile-convoyeurs.js depuis le champ « plan » des lignes d'un plan de pile, par etiqueter / propager ici).
// Commandes (lecture de la base, sans appel au jeu, sauf etiqueter / propager --appliquer) :
//   charger [<plan.json>]                 plan de la carte -> base (defaut : plan-carte/sites-s-site1-cop-rf.json)
//   site <noeud>                          types du plan, lignes entrantes / sortantes / de passage et leur etat
//   troncon <a> <b>                       lignes du plan sur le troncon (sens), etat
//   ligne <motif>                         lignes dont la cle correspond : chemin, pieces, morceaux, tetes et bouts libres
//   manque <site> [--profondeur n]        lignes d'entree non raccordees et sources absentes, en remontant (defaut 2)
//   libres [<noeud> [rayon m]]            tetes et bouts libres des lignes du plan (position, cap, connecteur)
//   ecarts [--tout]                       plan sans pratique, pratique sans plan, ecarts de valeur (hors ecarts acceptes)
//   accepter <cle|etiquette> <genre> <raison...>       ecart decide (debit, trace, implantation, fusion...)
//   implanter <etiquette> <site|couloir|ancien> [<noeud>] [note...]
//   etiqueter <layout.json...> [--ligne <id>=<cle>[,<cle>]] [--appliquer]   lignes d'une pile -> lignes du plan
//     DECLAREES : champ « plan » de chaque ligne du plan de pile (cles, [] = ligne interne), ecrit par le script du couloir
//     depuis plan.js troncon, ou --ligne ; une ligne non declaree n'est pas etiquetee (lignes du plan a proximite
//     affichees comme aide) ; --appliquer : etiquettes posees sur les troncons et les bouts
//   reseau <piece> [--jeu]                reseau d'une piece (ou reseaux d'entree / de sortie d'une machine) : entrees et
//                                         sorties branchees (machines) ou libres, lignes du plan portees ; --jeu : objets, productivite
//   reseaux <site> [--jeu]                un resume par reseau portant les lignes du plan du site
//   voisins <layout.json...> [--rayon m]  sites du plan pres de l'axe d'une pile, modelises ou non (avant de poser un couloir)
//   marquer <cle> <piece...>              declaration directe de pieces (tuyau d'un reseau de fluide, trajet), puis propager
//   propager [<motif>] [--appliquer]      etiquettes ligne: etendues le long des raccords (convoyeurs, relais, ascenseurs,
//     tuyaux) jusqu'aux machines, aux bouts libres et aux fusions ; un repartiteur ne passe que vers les branches qui ne
//     portent pas deja une autre ligne du meme objet
'use strict';
const fs = require('fs');
const path = require('path');
const U = require('./usine-db.js');

const db = U.open();
const argv = process.argv.slice(2);
const cmd = argv[0];
const AVEC_VALEUR = new Set(['--ligne', '--profondeur', '--rayon']);
const args = argv.slice(1).filter((a, i, all) => !a.startsWith('--') && !(i > 0 && AVEC_VALEUR.has(all[i - 1])));
const has = (f) => argv.includes(f);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv[i + 1]; };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const short = (p) => String(p).split('.').pop();
const full = (a) => (String(a).includes('/') ? a : PRE + a);
const actorOf = (c) => String(c).split('.').slice(0, -1).join('.');
const card = (p) => (p.y < 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + (p.x < 0 ? 'O' : 'E') + Math.round(Math.abs(p.x) / 1000);
const lisible = (n) => String(n).replace(/^([NS]\d+)([OE]\d+)/, '$1 $2');
const cleDe = (objet, de, vers) => objet + ':' + de + '>' + vers;
const m = (uu) => Math.round(uu / 100);
const r1 = (v) => Math.round(v * 10) / 10;

// noms des objets du plan (repris de plan-carte/juge-carte.js, OBJ)
const NOMS = {
  Iron: 'minerai de fer', Copper: 'minerai de cuivre', Gold: 'minerai de caterium', Stone: 'calcaire', Coal: 'charbon', SAM: 'SAM', Bauxite: 'bauxite', Sulfur: 'soufre', Oil: 'petrole', Nitrogen: 'azote', NitrogenGas: 'azote', RawQuartz: 'quartz brut', Uranium: 'uranium', Water: 'eau',
  lca: 'lingots de caterium', cqz: 'cristaux de quartz', tuy: 'tuyaux en fer', pla: 'plaques de fer', pou: 'poudre de cuivre', pmo: 'poutres moulees', cab: 'cables', sta: 'stators', rot: 'rotors', lia: 'limiteurs IA', pcb: 'cartes de circuits', pen: 'poutres enrobees', rip: 'plaques renforcees', can: 'canisters', em: 'barres EM', osc: 'oscillateurs', caw: 'cablage automatise', cmo: 'cadres modulaires', pin: 'plaquage intelligent', mot: 'moteurs', ord: 'ordinateurs', rsam: 'SAM reanimee', coke: 'coke de petrole', ptf: 'turbocarburant emballe', fuel: 'carburant', nit: 'acide nitrique', bat: 'batteries', hmf: 'cadres lourds', vfw: 'cadres polyvalents', men: 'moteurs modulaires', cool: 'systemes de refroidissement', tcr: 'cristaux temporels', sup: 'supercalculateurs', acu: 'unites de controle adaptatives', mfg: 'generateurs de champ magnetique', alu: "lingots d'aluminium", ads: "systemes directeurs d'assemblage", rcu: 'unites de controle radio', ffr: 'cadres fusionnes', pn2: 'azote emballe', fic: 'trigons de ficsite', pcc: 'cubes de conversion de pression', tmo: 'moteurs turbo', tpr: 'fusees a propulsion thermique', qua: 'pieces de projet', alc: 'toles alclad', ds: 'dissipateurs', rf: 'carburant pour fusees', cc: 'charbon compacte', cao: 'caoutchouc', plas: 'plastique',
};
const nomObj = (o) => NOMS[o] || o;
// ressource extraite d'un gisement du plan (piece.ressource de la base)
const RESSOURCE = { Iron: 'Desc_OreIron_C', Copper: 'Desc_OreCopper_C', Gold: 'Desc_OreGold_C', Stone: 'Desc_Stone_C', Coal: 'Desc_Coal_C', SAM: 'Desc_SAM_C', Bauxite: 'Desc_OreBauxite_C', Sulfur: 'Desc_Sulfur_C', Oil: 'Desc_LiquidOil_C', Nitrogen: 'Desc_NitrogenGas_C', NitrogenGas: 'Desc_NitrogenGas_C', RawQuartz: 'Desc_RawQuartz_C', Uranium: 'Desc_OreUranium_C', Water: 'Desc_Water_C' };
// objet d'une ligne de pile d'apres son nom (les plans de pile nomment leurs lignes en francais abrege)
const ALIAS = [
  [/^(rq|quartz|quartz-n80|quartz-transit)$/, 'RawQuartz'], [/^uranium/, 'Uranium'], [/^cuivre/, 'Copper'], [/^(sam|sam300)$/, 'SAM'],
  [/^(sta|stators)$/, 'sta'], [/^or$/, 'Gold'], [/^fer/, 'Iron'], [/^(calcaire|silice-calcaire)/, 'Stone'], [/^soufre/, 'Sulfur'],
  [/^alclad/, 'alc'], [/^(osc|oscillateurs)/, 'osc'], [/^limiteurs/, 'lia'], [/^caoutchouc/, 'cao'], [/^rotors/, 'rot'], [/^poutres/, 'pmo'],
  [/^(cristaux|cristaux-quartz)$/, 'cqz'], [/^cristaux-temporels/, 'tcr'], [/^ptf/, 'ptf'], [/^(charbon-compacte|cc)$/, 'cc'], [/^charbon$/, 'Coal'],
  [/^em$/, 'em'], [/^ds$/, 'ds'], [/^lca/, 'lca'], [/^bauxite/, 'Bauxite'], [/^petrole/, 'Oil'], [/^azote/, 'Nitrogen'], [/^(acide|nit)/, 'nit'],
];
const objetDeNom = (id) => { for (const [re, o] of ALIAS) if (re.test(id)) return o; return null; };

// --- charger -----------------------------------------------------------------------------------------------------------
function charger(fichier) {
  const P = JSON.parse(fs.readFileSync(fichier, 'utf8'));
  const D = P.detailLignes;
  const noeuds = new Map();
  const add = (n) => { if (!noeuds.has(n.id)) noeuds.set(n.id, { id: n.id, nom: card(n), x: n.x, y: n.y, genre: n.id[0] === 's' ? 'site' : 'gisement', modules: null, machines: null, types: null }); };
  D.noeuds.forEach(add);
  for (const l of D.unSaut) { add(l.a); add(l.b); }
  for (const s of P.sites) {
    const n = [...noeuds.values()].find((x) => x.genre === 'site' && Math.abs(x.x - s.x) < 2 && Math.abs(x.y - s.y) < 2);
    if (n) Object.assign(n, { modules: s.modules, machines: s.machines, types: JSON.stringify(s.types) });
  }
  const parNom = {};
  for (const n of noeuds.values()) (parNom[n.nom] = parNom[n.nom] || []).push(n);
  // homonymes au km pres : le site garde le nom, les gisements prennent leur id
  for (const L of Object.values(parNom)) if (L.length > 1) for (const n of L) if (!(n.genre === 'site' && L.filter((x) => x.genre === 'site').length === 1)) n.nom += '-' + n.id;
  const fluides = new Set(D.chemins.filter((c) => c.fluide).map((c) => c.i));
  for (const f of ['Oil', 'Nitrogen', 'NitrogenGas', 'Water', 'nit', 'fuel', 'rf']) fluides.add(f);
  const nom = (id) => noeuds.get(id).nom;
  const lignes = [];
  for (const c of D.chemins) {
    const N = c.noeuds.map((k) => D.noeuds[k]);
    let L = 0; for (let k = 1; k < N.length; k++) L += Math.hypot(N[k].x - N[k - 1].x, N[k].y - N[k - 1].y) / 100;
    lignes.push({ cle: cleDe(c.i, nom(N[0].id), nom(N[N.length - 1].id)), objet: c.i, debit: c.q, fluide: c.fluide ? 1 : 0, de: N[0].id, vers: N[N.length - 1].id, genre: 'chemin', famille: String(c.fam), longueur: Math.round(L), etapes: N.map((n) => n.id) });
  }
  for (const l of D.unSaut) for (const [i, q] of Object.entries(l.objets)) {
    lignes.push({ cle: cleDe(i, nom(l.a.id), nom(l.b.id)), objet: i, debit: q, fluide: fluides.has(i) ? 1 : 0, de: l.a.id, vers: l.b.id, genre: 'saut', famille: null, longueur: l.m, etapes: [l.a.id, l.b.id] });
  }
  const vus = new Set();
  for (const l of lignes) { let k = l.cle, j = 2; while (vus.has(k)) k = l.cle + '#' + j++; l.cle = k; vus.add(k); }
  U.tx(db, () => {
    for (const t of ['carte', 'carte_noeud', 'carte_ligne', 'carte_etape']) db.exec('delete from ' + t);
    const iN = db.prepare('insert into carte_noeud(id, nom, x, y, genre, modules, machines, types) values (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const n of noeuds.values()) iN.run(n.id, n.nom, n.x, n.y, n.genre, n.modules, n.machines, n.types);
    const iL = db.prepare('insert into carte_ligne(cle, objet, debit, fluide, de, vers, genre, famille, longueur) values (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    const iE = db.prepare('insert into carte_etape(ligne, rang, noeud) values (?, ?, ?)');
    for (const l of lignes) { iL.run(l.cle, l.objet, l.debit, l.fluide, l.de, l.vers, l.genre, l.famille, l.longueur); l.etapes.forEach((n, k) => iE.run(l.cle, k, n)); }
    const iC = db.prepare('insert into carte(cle, valeur) values (?, ?)');
    iC.run('nom', P.plan); iC.run('date', P.date); iC.run('fichier', path.relative(__dirname, fichier).replace(/\\/g, '/')); iC.run('charge_t', String(Date.now()));
  });
  console.log('plan', P.plan, '(' + P.date.slice(0, 10) + ') :', noeuds.size, 'noeuds (' + [...noeuds.values()].filter((n) => n.genre === 'site').length + ' sites),', lignes.length, 'lignes (' + D.chemins.length + ' chemins, ' + (lignes.length - D.chemins.length) + ' sauts)');
}

// --- lecture du plan ---------------------------------------------------------------------------------------------------
const NOEUDS = () => db.prepare('select * from carte_noeud').all();
let _nid = null;
const noeudId = (id) => { if (!_nid) _nid = new Map(NOEUDS().map((n) => [n.id, n])); return _nid.get(id); };
function noeud(q) {
  if (!q) throw new Error('noeud attendu (S165O195, "S165 O195" ou id du plan s165 / g300)');
  const k = String(q).replace(/\s+/g, '').toUpperCase();
  const n = db.prepare('select * from carte_noeud where upper(nom) = ? or upper(id) = ?').get(k, k);
  if (!n) throw new Error('noeud ' + q + ' absent du plan (plan.js charger ?)');
  return n;
}
const ligneDe = (cle) => db.prepare('select * from carte_ligne where cle = ?').get(cle);
const etapes = (cle) => db.prepare('select noeud from carte_etape where ligne = ? order by rang').all(cle).map((r) => noeudId(r.noeud));
const desc = (l) => lisible(noeudId(l.de).nom) + ' -> ' + lisible(noeudId(l.vers).nom);

// --- reel : pieces etiquetees et etat d'une ligne ------------------------------------------------------------------------
const LOGISTIQUE = /^Build_(ConveyorBelt|ConveyorLift|ConveyorAttachment|Pipeline|Valve)/;
const REPARTITEUR = /^Build_ConveyorAttachmentSplitter/;
const FUSIONNEUR = /^Build_ConveyorAttachmentMerger/;
const EXTRACTEUR = /^Build_(Miner|OilPump|WaterPump|Fracking)/;
const qPiece = db.prepare('select path, classe, x, y, z, cap, recette, etiquettes, retire_t, gisement, ressource, cadence from piece where path = ?');
const qRacc = db.prepare("select nom, genre, sens, vers from raccord where piece = ? and genre in ('convoyeur', 'tuyau') and sens != 'snap-only'");
const qSens = db.prepare('select sens from raccord where piece = ? and nom = ?');
const tagsOf = (row) => { try { return JSON.parse((row && row.etiquettes) || '[]'); } catch (e) { return []; } };
// cles du plan seulement (objet:noeud>noeud) : le prefixe ligne: sert aussi aux tours de carburant et aux traces de foreuses
const CLE = /^[^:>]+:[^:>]+>[^:>]+$/;
const lignesOf = (row) => tagsOf(row).filter((t) => t.startsWith('ligne:')).map((t) => t.slice(6)).filter((k) => CLE.test(k));
// gisement du jeu sous un gisement du plan (meme position, data/mapObjects.json) ; foreuses qui l'exploitent (piece.gisement)
let _gis = null;
function gisementJeu(n) {
  if (!_gis) {
    const data = require('../../../../data/mapObjects.json');
    const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
    _gis = find(data.options.find((t) => t.tabId === 'resource_nodes')).filter((m) => m.pathName);
  }
  let best = null, bd = 1000; // 10 m au plus
  for (const g of _gis) { const d = Math.hypot(g.x - n.x, g.y - n.y); if (d < bd) { bd = d; best = g; } }
  return best ? short(best.pathName) : null;
}
const extracteursDe = (n) => { const g = gisementJeu(n); return g ? db.prepare("select p.path, p.classe, p.cadence, p.ressource, g.purete from piece p left join gisement g on g.path = p.gisement where p.retire_t is null and p.gisement like ?").all('%.' + g) : []; };
let IDX = null;
function index() {
  if (IDX) return IDX;
  IDX = new Map();
  for (const r of db.prepare("select path, classe, x, y, z, cap, etiquettes from piece where retire_t is null and etiquettes like '%\"ligne:%'").all()) {
    for (const k of lignesOf(r)) { if (!IDX.has(k)) IDX.set(k, []); IDX.get(k).push(r); }
  }
  return IDX;
}
// sens d'un raccord vu de la piece : amont (le flux arrive) ou aval ; un tuyau n'a pas de sens, son voisin machine le donne
function versVoisin(r) {
  if (r.sens === 'entree') return 'amont';
  if (r.sens === 'sortie') return 'aval';
  const o = actorOf(r.vers), s = qSens.get(o, short(r.vers));
  if (s && (s.sens === 'producteur' || s.sens === 'sortie')) return 'amont';
  if (s && (s.sens === 'consommateur' || s.sens === 'entree')) return 'aval';
  return 'tuyau';
}
function etat(cle) {
  const P = index().get(cle) || [];
  const E = { cle, n: P.length, morceaux: 0, tetes: [], bouts: [], sources: {}, arrivees: {}, suiteAmont: 0, suiteAval: 0 };
  if (!P.length) return Object.assign(E, { resume: 'rien de pose' });
  const set = new Set(P.map((p) => p.path)), parent = new Map(P.map((p) => [p.path, p.path]));
  const find = (a) => { while (parent.get(a) !== a) { parent.set(a, parent.get(parent.get(a))); a = parent.get(a); } return a; };
  for (const p of P) {
    const R = qRacc.all(p.path);
    const ins = R.filter((r) => r.sens === 'entree'), outs = R.filter((r) => r.sens === 'sortie');
    for (const r of R) {
      if (!r.vers) continue;
      const o = actorOf(r.vers);
      if (set.has(o)) { parent.set(find(p.path), find(o)); continue; }
      const v = qPiece.get(o), sens = versVoisin(r);
      if (!v || v.retire_t) continue;
      if (LOGISTIQUE.test(v.classe)) { if (sens === 'amont') E.suiteAmont++; else E.suiteAval++; continue; }
      const c = v.classe.replace(/^Build_|_C$/g, '');
      if (sens === 'amont') E.sources[c] = (E.sources[c] || 0) + 1; else E.arrivees[c] = (E.arrivees[c] || 0) + 1;
    }
    // tete : toutes ses entrees libres ; bout : toutes ses sorties libres (un tuyau : un bout sans voisin)
    if (ins.length && ins.every((r) => !r.vers)) E.tetes.push({ p, nom: ins.map((r) => r.nom).join('/') });
    if (outs.length && outs.every((r) => !r.vers)) E.bouts.push({ p, nom: outs.map((r) => r.nom).join('/') });
    if (!ins.length && !outs.length) for (const r of R) if (!r.vers) E.bouts.push({ p, nom: r.nom });
  }
  E.morceaux = new Set(P.map((p) => find(p.path))).size;
  const s = Object.entries(E.sources).map(([c, n]) => c + (n > 1 ? ' x' + n : '')), a = Object.entries(E.arrivees).map(([c, n]) => c + (n > 1 ? ' x' + n : ''));
  const dep = [s.length ? s.join(', ') : null, E.tetes.length ? E.tetes.length + ' tete(s) libre(s)' : null, E.suiteAmont ? 'suite non etiquetee' : null].filter(Boolean).join(' + ') || '?';
  const arr = [a.length ? a.join(', ') : null, E.bouts.length ? E.bouts.length + ' bout(s) libre(s)' : null, E.suiteAval ? 'suite non etiquetee' : null].filter(Boolean).join(' + ') || '?';
  E.complet = E.morceaux === 1 && !E.tetes.length && !E.bouts.length && s.length > 0 && a.length > 0;
  E.resume = (E.complet ? 'RACCORDEE' : 'posee') + ' : ' + P.length + ' pieces, ' + E.morceaux + ' morceau' + (E.morceaux > 1 ? 'x' : '') + ' | depart ' + dep + ' | arrivee ' + arr;
  return E;
}
const pos = (p) => '(' + m(p.x) + ' ; ' + m(p.y) + ' ; ' + m(p.z) + ' m)';
function afficherLigne(l, detail) {
  const e = etat(l.cle);
  console.log('  ' + l.cle.padEnd(40), String(r1(l.debit)).padStart(8), (l.genre === 'saut' ? 'saut ' : '') + nomObj(l.objet).padEnd(22), e.resume);
  if (detail) {
    for (const t of e.tetes) console.log('      tete libre', short(t.p.path), t.nom, pos(t.p), 'cap', Math.round(t.p.cap || 0));
    for (const b of e.bouts) console.log('      bout libre', short(b.p.path), b.nom, pos(b.p), 'cap', Math.round(b.p.cap || 0));
  }
  return e;
}

// --- implantation ------------------------------------------------------------------------------------------------------
const IMPL = () => db.prepare('select * from implantation').all();
function centre(etiquette) {
  const r = db.prepare('select count(*) n, avg(x) x, avg(y) y from piece where retire_t is null and etiquettes like ?').get('%"' + etiquette + '"%');
  return r.n ? r : null;
}
function implanter(etiquette, genre, nq, note) {
  if (!etiquette || !/^(site|couloir|ancien)$/.test(genre || '')) throw new Error('usage : implanter <etiquette> <site|couloir|ancien> [<noeud>] [note...]');
  const n = nq ? noeud(nq) : null;
  if (genre === 'site' && !n) throw new Error('site : noeud du plan attendu');
  db.prepare('insert into implantation(etiquette, genre, noeud, note, t) values (?, ?, ?, ?, ?) on conflict(etiquette) do update set genre = excluded.genre, noeud = excluded.noeud, note = excluded.note, t = excluded.t')
    .run(etiquette, genre, n ? n.id : null, note || null, Date.now());
  const c = centre(etiquette);
  console.log(etiquette, '->', genre, n ? lisible(n.nom) : '', c ? '(' + c.n + ' pieces, centre ' + lisible(card(c)) + (n ? ', ' + Math.round(Math.hypot(c.x - n.x, c.y - n.y) / 100) + ' m du noeud' : '') + ')' : '(aucune piece)');
}
const accepte = (cle, genre) => db.prepare('select note from ecart_accepte where cle = ? and genre = ?').get(cle, genre);

// --- commandes de lecture ----------------------------------------------------------------------------------------------
function site(q) {
  const n = noeud(q);
  console.log(lisible(n.nom), '(' + n.id + ',', n.genre + ')', n.modules ? n.modules + ' modules, ' + n.machines + ' machines' : '');
  if (n.types) for (const t of JSON.parse(n.types)) console.log('  ' + t.nom, 'x' + t.modules, '(' + r1(t.production) + ')');
  for (const i of IMPL().filter((x) => x.noeud === n.id)) { const c = centre(i.etiquette); console.log('  implantation', i.etiquette, c ? c.n + ' pieces, centre a ' + Math.round(Math.hypot(c.x - n.x, c.y - n.y) / 100) + ' m' : 'aucune piece', i.note || ''); }
  const L = db.prepare('select * from carte_ligne').all();
  const passe = new Set(db.prepare('select ligne from carte_etape where noeud = ?').all(n.id).map((r) => r.ligne));
  console.log('entrees :'); for (const l of L.filter((x) => x.vers === n.id)) afficherLigne(l, has('--detail'));
  console.log('sorties :'); for (const l of L.filter((x) => x.de === n.id)) afficherLigne(l, has('--detail'));
  const T = L.filter((x) => passe.has(x.cle) && x.de !== n.id && x.vers !== n.id);
  if (T.length) { console.log('de passage :'); for (const l of T) afficherLigne(l, has('--detail')); }
}
function troncon(qa, qb) {
  const a = noeud(qa), b = noeud(qb);
  const R = db.prepare('select e1.ligne, e1.noeud n1 from carte_etape e1 join carte_etape e2 on e2.ligne = e1.ligne and e2.rang = e1.rang + 1 where (e1.noeud = ? and e2.noeud = ?) or (e1.noeud = ? and e2.noeud = ?)').all(a.id, b.id, b.id, a.id);
  console.log('troncon', lisible(a.nom), '-', lisible(b.nom), ':', R.length, 'lignes du plan');
  for (const r of R) { const l = ligneDe(r.ligne); process.stdout.write((r.n1 === a.id ? '  ->' : '  <-')); afficherLigne(l, has('--detail')); }
}
function ligne(motif) {
  const re = new RegExp(motif || '.', 'i');
  for (const l of db.prepare('select * from carte_ligne').all().filter((x) => re.test(x.cle))) {
    afficherLigne(l, true);
    console.log('      chemin', etapes(l.cle).map((n) => lisible(n.nom)).join(' -> '), '(' + l.longueur + ' m)');
  }
}
function manque(q, prof, vus) {
  const n = noeud(q);
  if (vus.has(n.id)) return; vus.add(n.id);
  const ind = '  '.repeat(Number(opt('profondeur', 2)) - prof);
  const L = db.prepare('select * from carte_ligne where vers = ?').all(n.id);
  console.log(ind + lisible(n.nom) + ' : ' + L.length + ' entrees');
  for (const l of L) {
    const e = etat(l.cle), src = noeudId(l.de);
    let s = '';
    if (src.genre === 'gisement' && RESSOURCE[l.objet]) {
      const g = gisementJeu(src), F = extracteursDe(src);
      s = !g ? ' | gisement ' + src.id + ' hors des gisements de la carte (puits ?)' : F.length ? ' | ' + F.length + ' extracteur(s) sur ' + g : ' | AUCUN EXTRACTEUR sur ' + g + ' (' + src.id + ')';
    }
    if (!e.complet || s.includes('AUCUN')) console.log(ind + '  ' + l.cle.padEnd(40), String(r1(l.debit)).padStart(7), nomObj(l.objet).padEnd(22), e.resume + s);
    if (src.genre === 'site' && prof > 0) manque(src.id, prof - 1, vus);
  }
}
function libres(q, rayon) {
  const n = q ? noeud(q) : null, R = (Number(rayon) || 2000) * 100;
  for (const [k] of index()) {
    const e = etat(k);
    for (const [g, L] of [['tete', e.tetes], ['bout', e.bouts]]) for (const t of L) {
      if (n && Math.hypot(t.p.x - n.x, t.p.y - n.y) > R) continue;
      console.log(g.padEnd(5), k.padEnd(40), short(t.p.path).padEnd(46), t.nom.padEnd(18), pos(t.p), 'cap', Math.round(t.p.cap || 0));
    }
  }
}
function ecarts() {
  const L = db.prepare('select * from carte_ligne').all();
  const impl = IMPL(), sites = new Set(impl.filter((i) => i.genre === 'site').map((i) => i.noeud));
  // 1. plan sans pratique
  const cpt = { rien: 0, posee: 0, raccordee: 0 }, liste = [];
  for (const l of L) {
    const e = etat(l.cle);
    if (!e.n) { cpt.rien++; if (has('--tout') || sites.has(l.de) || sites.has(l.vers)) liste.push([l, e]); continue; }
    if (e.complet) cpt.raccordee++; else { cpt.posee++; liste.push([l, e]); }
  }
  console.log('== plan sans pratique :', L.length, 'lignes du plan :', cpt.raccordee, 'raccordees de bout en bout,', cpt.posee, 'posees en partie,', cpt.rien, 'sans piece');
  console.log('   (lignes posees en partie, et lignes sans piece qui touchent un site implante' + (has('--tout') ? ', et toutes les autres' : '') + ')');
  for (const [l] of liste.sort((a, b) => b[1].n - a[1].n || a[0].cle.localeCompare(b[0].cle))) afficherLigne(l, false);
  // 2. pratique sans plan
  console.log('== pratique sans plan :');
  const cles = new Set(L.map((l) => l.cle));
  for (const [k, P] of index()) if (!cles.has(k)) console.log('  ligne:' + k, ':', P.length, 'pieces, absente du plan', db.prepare("select valeur from carte where cle = 'nom'").get().valeur);
  const mods = {};
  for (const r of db.prepare("select x, y, etiquettes from piece where retire_t is null and etiquettes like '%\"module:%'").all()) for (const t of tagsOf(r).filter((x) => x.startsWith('module:'))) { const e = (mods[t] = mods[t] || { n: 0, x: 0, y: 0 }); e.n++; e.x += r.x || 0; e.y += r.y || 0; }
  const known = new Map(impl.map((i) => [i.etiquette, i]));
  for (const [t, e] of Object.entries(mods).sort((a, b) => b[1].n - a[1].n)) {
    const i = known.get(t);
    if (i && i.genre !== 'ancien') continue;
    console.log('  ' + t.padEnd(34), String(e.n).padStart(6), 'pieces, centre', lisible(card({ x: e.x / e.n, y: e.y / e.n })), '|', i ? 'ANCIEN : ' + (i.note || 'a demolir ?') : 'non rattache au plan (implanter, ou demolir)');
  }
  // 3. ecarts de valeur
  console.log('== ecarts de valeur :');
  for (const i of impl.filter((x) => x.genre === 'site')) {
    const n = noeudId(i.noeud), c = centre(i.etiquette);
    if (!n || !c) continue;
    const d = Math.round(Math.hypot(c.x - n.x, c.y - n.y) / 100), a = accepte(i.etiquette, 'implantation');
    if (d > 300) console.log('  implantation', i.etiquette.padEnd(26), 'a', d, 'm du point du plan', lisible(n.nom), a ? '(accepte : ' + a.note + ')' : '');
  }
  // extracteurs : cadence theorique des foreuses posees au gisement contre les lignes du plan qui en partent
  const PURETE = [0.5, 1, 2], MK = { Build_MinerMk1_C: 60, Build_MinerMk2_C: 120, Build_MinerMk3_C: 240 };
  for (const g of NOEUDS().filter((x) => x.genre === 'gisement')) {
    const out = L.filter((l) => l.de === g.id && RESSOURCE[l.objet]);
    if (!out.length) continue;
    const F = extracteursDe(g).filter((f) => MK[f.classe]);
    if (!F.length) continue;
    const reel = F.reduce((s, f) => s + Math.min(1200, MK[f.classe] * (PURETE[f.purete] === undefined ? 1 : PURETE[f.purete]) * (f.cadence || 1)), 0), plan = out.reduce((s, l) => s + l.debit, 0);
    const a = accepte(g.id, 'debit') || accepte(out[0].cle, 'debit');
    if (Math.abs(reel - plan) > 0.05 * plan) console.log('  debit', (g.id + ' ' + lisible(g.nom)).padEnd(24), nomObj(out[0].objet).padEnd(18), F.length + ' foreuse(s)', r1(reel), '/min, plan', r1(plan), reel < plan ? 'MANQUE' : 'surplus', a ? '(accepte : ' + a.note + ')' : '');
  }
  const A = db.prepare('select * from ecart_accepte').all();
  if (A.length) { console.log('== ecarts acceptes :'); for (const a of A) console.log('  ' + a.cle.padEnd(40), a.genre.padEnd(14), a.note); }
}

// --- etiquettes en jeu -------------------------------------------------------------------------------------------------
// ajout des etiquettes ligne:<cle> a des pieces (jeu, puis base) ; renvoie le nombre de pieces modifiees
async function poser(ajouts) {
  const { call } = require('./client');
  const up = db.prepare('update piece set etiquettes = ? where path = ?');
  let n = 0;
  for (const [p, cles] of ajouts) {
    const cur = ((await call('tags', p)).tags) || [];
    const next = [...new Set([...cur, ...[...cles].map((k) => 'ligne:' + k)])];
    if (next.length === cur.length) continue;
    await call('tags', p, next);
    up.run(JSON.stringify(next), p);
    if (++n % 200 === 0) console.log('  ...', n, 'pieces etiquetees');
  }
  return n;
}

// --- etiqueter : lignes d'une pile -> lignes du plan --------------------------------------------------------------------
function distPoly(p, poly) {
  let best = Infinity, s = 0, sb = 0;
  for (let k = 1; k < poly.length; k++) {
    const a = poly[k - 1], b = poly[k], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
    const t = L2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)) : 0;
    const d = Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
    if (d < best) { best = d; sb = s + t * L; }
    s += L;
  }
  return { d: best, s: sb };
}
// etendue reelle d'un site implante : centre et rayon (95 % de ses pieces etiquetees module:)
const _etendue = new Map();
function etendue(etiquette) {
  if (_etendue.has(etiquette)) return _etendue.get(etiquette);
  const P = db.prepare('select x, y from piece where retire_t is null and etiquettes like ?').all('%"' + etiquette + '"%');
  let r = null;
  if (P.length) {
    const cx = P.reduce((s, p) => s + p.x, 0) / P.length, cy = P.reduce((s, p) => s + p.y, 0) / P.length;
    const d = P.map((p) => Math.hypot(p.x - cx, p.y - cy)).sort((a, b) => a - b);
    r = { x: cx, y: cy, rayon: d[Math.floor(0.95 * (d.length - 1))] };
  }
  _etendue.set(etiquette, r);
  return r;
}
// Lignes du plan candidates pour une ligne de pile (points dans le sens du flux) : meme objet, meme sens, ecart maximal au
// chemin du plan de 400 m au plus, et pas plus de 1,5 fois celui du meilleur candidat (150 m de tolerance)
function candidats(objet, pts, pile) {
  const L = db.prepare('select * from carte_ligne where objet = ?').all(objet);
  let out = [];
  for (const l of L) {
    const poly = etapes(l.cle);
    const D = pts.map((p) => distPoly(p, poly)), d = Math.max(...D.map((x) => x.d));
    const long = Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y);
    const sens = long < 5000 || D[D.length - 1].s >= D[0].s - 5000;
    if (d < 40000 && sens) out.push({ l, d });
  }
  out.sort((a, b) => a.d - b.d);
  if (out.length) out = out.filter((c) => c.d <= Math.max(15000, 1.5 * out[0].d));
  // pile dans un site implante (toutes ses colonnes dans l'etendue de ses pieces) : lignes qui y commencent ou y
  // finissent, sauf les lignes « transit » (de passage)
  const sites = IMPL().filter((i) => i.genre === 'site').map((i) => { const n = noeudId(i.noeud), e = etendue(i.etiquette); return n && e && Object.assign({}, n, e); }).filter(Boolean);
  const dans = sites.find((n) => pile.colonnes.every((c) => Math.hypot(c.x - n.x, c.y - n.y) < n.rayon + 5000));
  if (dans) {
    const bout = (c) => c.l.de === dans.id || c.l.vers === dans.id;
    const transit = /transit/.test(pts.id || '');
    const f = out.filter((c) => (transit ? !bout(c) : bout(c)));
    if (f.length || !transit) return f;
  }
  return out;
}
async function etiqueter(files) {
  const forces = {};
  for (let i = 0; i < argv.length; i++) if (argv[i] === '--ligne') { const [id, ks] = argv[i + 1].split('='); forces[id] = ks ? ks.split(',').filter(Boolean) : []; }
  const ajouts = new Map();
  const add = (p, ks) => { if (!p) return; const f = full(p); if (!ajouts.has(f)) ajouts.set(f, new Set()); for (const k of ks) ajouts.get(f).add(k); };
  for (const file of files) {
    const fp = path.resolve(__dirname, file), plan = JSON.parse(fs.readFileSync(fp, 'utf8'));
    const sf = path.join(__dirname, 'pile-' + plan.nom + '-state.json'), st = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : { lignes: {} };
    const vivant = (p) => { const r = qPiece.get(full(p)); return r && !r.retire_t; };
    console.log('pile', plan.nom, ':', plan.lignes.length, 'lignes');
    let modifie = false;
    for (const l of plan.lignes) {
      const segs = (st.lignes || {})[l.id] || [];
      const nv = segs.filter(vivant).length;
      if (!nv) { console.log('  ' + l.id.padEnd(20), 'aucun troncon en place'); continue; }
      const objet = objetDeNom(l.id.replace(/>\d+$/, ''));
      // lignes du plan DECLAREES (champ « plan » du plan de pile, ou --ligne) ; sans declaration, rien n'est pose : les
      // candidats par proximite ne sont qu'une aide (utilisateur, 29/11/2026 : « c'est un peu bancal ton fonctionnement
      // par bulle non ? » ; la proximite se trompait d'une ligne sur trois)
      let ks = forces[l.id] || forces[plan.nom + ':' + l.id] || l.plan;
      let pourquoi = ks ? (l.plan && !forces[l.id] ? 'declare' : 'impose') + (ks.length ? '' : ' : interne, pas une ligne du plan') : '';
      if (!ks) {
        const a = Math.min(l.entree, l.sortie), b = Math.max(l.entree, l.sortie);
        let pts = plan.colonnes.slice(a, b + 1).map((c) => ({ x: c.x, y: c.y }));
        if (l.entree > l.sortie) pts.reverse();
        const ext = (ref, debut) => { if (!ref || /^(pile|couloir):/.test(ref)) return; const r = qPiece.get(full(ref.slice(0, ref.lastIndexOf('.')))); if (r) (debut ? pts.unshift.bind(pts) : pts.push.bind(pts))({ x: r.x, y: r.y }); };
        ext(l.de, true); ext(l.a, false);
        pts.id = l.id;
        const C = objet ? candidats(objet, pts, plan) : [];
        console.log('  ' + l.id.padEnd(20), (objet ? nomObj(objet) : '?').padEnd(22), nv + ' troncons', '-> NON DECLAREE', objet && C.length ? '| a proximite : ' + C.slice(0, 4).map((c) => c.l.cle + ' ' + Math.round(c.d / 100) + ' m').join(', ') : '');
        continue;
      }
      console.log('  ' + l.id.padEnd(20), (objet ? nomObj(objet) : '?').padEnd(22), nv + ' troncons', '->', ks.length ? ks.join(' ') : '-', '| ' + pourquoi);
      const inconnues = ks.filter((k) => !ligneDe(k));
      if (inconnues.length) throw new Error(plan.nom + ' ' + l.id + ' : cle(s) absente(s) du plan : ' + inconnues.join(', '));
      if (!ks.length) { if (!l.plan) { l.plan = []; modifie = true; } continue; }
      for (const s of segs.filter(vivant)) add(s, ks);
      for (const ref of [l.de, l.a]) if (ref && !/^(pile|couloir):/.test(ref)) add(ref.slice(0, ref.lastIndexOf('.')), ks);
      if (JSON.stringify(l.plan || null) !== JSON.stringify(ks)) { l.plan = ks; modifie = true; }
    }
    if (has('--appliquer') && modifie) { fs.writeFileSync(fp, JSON.stringify(plan, null, 1) + '\n'); console.log('  champ « plan » ecrit dans', file); }
  }
  if (!has('--appliquer')) { console.log('(proposition : --appliquer pour etiqueter', ajouts.size, 'pieces)'); return; }
  console.log(await poser(ajouts), 'pieces etiquetees');
}

// --- propager : etiquettes etendues le long des raccords ----------------------------------------------------------------
async function propager(motif) {
  const re = new RegExp(motif || '.', 'i');
  const objetDe = new Map(db.prepare('select cle, objet from carte_ligne').all().map((r) => [r.cle, r.objet]));
  const tags = new Map(); // path -> Set(cles) (base + ajouts)
  const lire = (p) => { if (!tags.has(p)) { const r = qPiece.get(p); tags.set(p, r && !r.retire_t ? { row: r, s: new Set(lignesOf(r)) } : null); } return tags.get(p); };
  const ajouts = new Map(), add = (p, k) => { lire(p).s.add(k); if (!ajouts.has(p)) ajouts.set(p, new Set()); ajouts.get(p).add(k); };
  const MAX = 4000;
  const voisins = (p, dir) => qRacc.all(p).filter((r) => r.vers && (dir === 'aval' ? versVoisin(r) !== 'amont' : versVoisin(r) !== 'aval')).map((r) => actorOf(r.vers));
  const connectes = (p, sens) => qRacc.all(p).filter((r) => r.sens === sens && r.vers).length;
  // autre ligne du meme objet deja portee par la piece : branche deja attribuee
  const autre = (t, k) => [...t.s].some((x) => x !== k && objetDe.get(x) === objetDe.get(k));
  const cles = [...index().keys()].filter((k) => re.test(k) && objetDe.has(k));
  let total = 0;
  // amont d'abord (toutes les lignes), puis aval : les branches d'un repartiteur deja attribuees en amont a une autre ligne
  // du meme objet sont alors reconnues
  for (const dir of ['amont', 'aval']) for (const k of cles) {
    const depart = (index().get(k) || []).map((p) => p.path).concat([...ajouts].filter(([, s]) => s.has(k)).map(([p]) => p));
    const file = [...new Set(depart)].map((p) => [p, null]);
    const branche = new Map(), conflit = new Set();
    let n = 0;
    while (file.length && n < MAX) {
      const [p, br] = file.shift();
      const tp = lire(p), split = dir === 'aval' && tp && REPARTITEUR.test(tp.row.classe) && connectes(p, 'sortie') > 1;
      for (const q of voisins(p, dir)) {
        const t = lire(q);
        if (!t || t.s.has(k) || !LOGISTIQUE.test(t.row.classe)) continue;
        const bq = split ? q : br; // branche d'aval : premiere piece apres le dernier repartiteur a plusieurs sorties
        // une autre ligne du meme objet ne s'oppose qu'en aval d'un repartiteur (branche attribuee a cette autre ligne) ;
        // en amont, et en aval hors branche, tout le flux passe : les lignes d'un meme faisceau voyagent ensemble
        if (bq && autre(t, k)) { conflit.add(bq); continue; }
        add(q, k); n++;
        if (bq) branche.set(q, bq);
        // amont : une fusion (plusieurs entrees raccordees) porte la ligne mais on ne la remonte pas
        if (dir === 'amont' && FUSIONNEUR.test(t.row.classe) && connectes(q, 'entree') > 1) continue;
        file.push([q, bq]);
      }
    }
    // branches d'aval qui rejoignent une autre ligne du meme objet : un repartiteur y partage deux lignes du plan, la
    // branche n'est pas a celle-ci
    let retire = 0;
    for (const [q, bq] of branche) if (conflit.has(bq)) { ajouts.get(q).delete(k); lire(q).s.delete(k); retire++; }
    n -= retire;
    if (n) { console.log(dir.padEnd(6), k.padEnd(40), '+' + n, 'pieces' + (retire ? ' (' + retire + ' retirees : branches d\'une autre ligne)' : '') + (n >= MAX ? ' (ARRET a ' + MAX + ')' : '')); total += n; }
  }
  if (!has('--appliquer')) { console.log('(proposition :', total, 'ajouts ; --appliquer pour poser)'); return; }
  console.log(await poser([...ajouts].filter(([, s]) => s.size)), 'pieces etiquetees');
}

// --- reseaux : entrees / sorties, rattaches au plan ---------------------------------------------------------------------
// Utilisateur, 29/11/2026 : « tu dois modeliser les reseaux avec in/out et pouvoir les rattacher au plan », « savoir ce que
// porte un belt c'est bien, mais savoir rapidement si ses entrees/sorties sont branchees c'est mieux ». Reseau = pieces de
// convoyage ou de tuyauterie reliees entre elles (convoyeurs, ascenseurs, relais, repartiteurs, tuyaux, pompes) ; ses
// bords : entrees (une machine le nourrit, ou tete libre) et sorties (il nourrit une machine, ou bout libre) ; ses lignes
// du plan : etiquettes ligne: de ses pieces. --jeu : objets portes (chaine du premier convoyeur) et productivite des
// machines des bords.
function reseauDe(start) {
  const seen = new Set([start]), file = [start], bords = { in: [], out: [] }, cles = {};
  while (file.length && seen.size < 20000) {
    const p = file.shift(), row = qPiece.get(p);
    for (const k of lignesOf(row)) cles[k] = (cles[k] || 0) + 1;
    const R = qRacc.all(p), ins = R.filter((r) => r.sens === 'entree'), outs = R.filter((r) => r.sens === 'sortie');
    if (ins.length && ins.every((r) => !r.vers)) bords.in.push({ libre: true, p: row, nom: ins.map((r) => r.nom).join('/') });
    if (outs.length && outs.every((r) => !r.vers)) bords.out.push({ libre: true, p: row, nom: outs.map((r) => r.nom).join('/') });
    if (!ins.length && !outs.length) for (const r of R) if (!r.vers) bords.out.push({ libre: true, p: row, nom: r.nom });
    for (const r of R) {
      if (!r.vers) continue;
      const o = actorOf(r.vers), v = qPiece.get(o);
      if (!v || v.retire_t) continue;
      if (LOGISTIQUE.test(v.classe)) { if (!seen.has(o)) { seen.add(o); file.push(o); } continue; }
      const sens = versVoisin(r), m = { libre: false, p: row, machine: v, nom: short(r.vers) };
      (sens === 'amont' ? bords.in : bords.out).push(m);
    }
  }
  return { pieces: [...seen], bords, cles, tronque: seen.size >= 20000 };
}
const nomMachine = (v) => v.classe.replace(/^Build_|_C$/g, '') + (v.recette ? ' ' + String(v.recette).split('.').pop().replace(/^Recipe_(Alternate_)?|_C$/g, '') : '');
async function objetsChaine(p) {
  const { call } = require('./client');
  const d = await call('dump', p, 1, 1, ['mConveyorChainActor']);
  if (!d.mConveyorChainActor || typeof d.mConveyorChainActor !== 'string') return null;
  const c = await call('dump', d.mConveyorChainActor, 1, 1, ['mNumItems', 'mLeadItemIndex', 'mTailItemIndex']); // mNumItems : capacite
  if (c.mLeadItemIndex < 0 || c.mTailItemIndex < 0) return 0;
  return c.mTailItemIndex >= c.mLeadItemIndex ? c.mTailItemIndex - c.mLeadItemIndex + 1 : c.mNumItems - c.mLeadItemIndex + c.mTailItemIndex + 1;
}
async function afficherReseau(Rz, jeu) {
  const { bords, pieces, cles } = Rz;
  const groupe = (L) => { const g = {}; for (const b of L) { const k = b.libre ? 'LIBRE' : nomMachine(b.machine); g[k] = (g[k] || 0) + 1; } return Object.entries(g).map(([k, n]) => k + (n > 1 ? ' x' + n : '')).join(', ') || '-'; };
  const nIn = bords.in.filter((b) => !b.libre).length, nOut = bords.out.filter((b) => !b.libre).length;
  const lib = (L) => L.filter((b) => b.libre).length;
  let objets = '';
  if (jeu) {
    const belt = pieces.find((p) => /ConveyorBelt/.test(p));
    const n = belt ? await objetsChaine(belt) : null;
    objets = n === null ? '' : ' | objets : ' + (n ? n + ' sur ' + short(belt) : 'VIDE');
    const { call } = require('./client');
    const prod = async (L) => { const r = []; for (const b of L.filter((x) => !x.libre).slice(0, 6)) { try { const m = await call('machine', b.machine.path); r.push(Math.round((m.productivity || 0) * 100) + '%'); } catch (e) { r.push('?'); } } return r.join(' '); };
    objets += ' | productivite entrees ' + (await prod(bords.in)) + ' / sorties ' + (await prod(bords.out));
  }
  console.log('reseau de', pieces.length, 'pieces' + (Rz.tronque ? ' (TRONQUE)' : ''), '| lignes du plan :', (Object.keys(cles).join(' ') || 'aucune') + objets);
  console.log('  entrees :', nIn, 'branchees,', lib(bords.in), 'libres :', groupe(bords.in));
  console.log('  sorties :', nOut, 'branchees,', lib(bords.out), 'libres :', groupe(bords.out));
  for (const b of [...bords.in.filter((x) => x.libre).map((x) => ['tete', x]), ...bords.out.filter((x) => x.libre).map((x) => ['bout', x])]) console.log('    ' + b[0] + ' libre', short(b[1].p.path), b[1].nom, pos(b[1].p));
  if (has('--pieces')) {
    const g = {};
    for (const p of pieces) { const c = short(p).replace(/^Build_|_C_\d+$/g, ''); (g[c] = g[c] || []).push(short(p)); }
    for (const [c, L] of Object.entries(g)) console.log('    ' + c.padEnd(28), L.length, L.length <= 3 ? L.join(' ') : '');
  }
}
async function reseau(q) {
  const p = full(q), row = qPiece.get(p);
  if (!row) throw new Error('piece ' + q + ' absente de la base');
  if (!LOGISTIQUE.test(row.classe)) {
    // machine : ses reseaux d'entree et de sortie
    for (const r of qRacc.all(p).filter((x) => x.vers)) { const o = actorOf(r.vers), v = qPiece.get(o); if (v && LOGISTIQUE.test(v.classe)) { console.log('--', r.nom, '(' + r.sens + ')'); await afficherReseau(reseauDe(o), has('--jeu')); } }
    return;
  }
  await afficherReseau(reseauDe(p), has('--jeu'));
}
// reseaux qui portent les lignes du plan d'un site (entrees, sorties, passages) : un par reseau, avec ses bords
async function reseauxSite(q) {
  const n = noeud(q), vus = new Set();
  const L = db.prepare('select distinct l.cle from carte_ligne l join carte_etape e on e.ligne = l.cle where e.noeud = ?').all(n.id).map((r) => r.cle);
  for (const k of L) {
    const P = (index().get(k) || []).filter((p) => !vus.has(p.path));
    while (P.length) {
      const R = reseauDe(P[0].path);
      R.pieces.forEach((x) => vus.add(x));
      for (let i = P.length - 1; i >= 0; i--) if (vus.has(P[i].path)) P.splice(i, 1);
      await afficherReseau(R, has('--jeu'));
    }
  }
}

// --- accepter ----------------------------------------------------------------------------------------------------------
function accepter(cle, genre, note) {
  if (!cle || !genre || !note) throw new Error('usage : accepter <cle|etiquette|gisement> <genre> <raison...>');
  db.prepare('insert into ecart_accepte(cle, genre, note, t) values (?, ?, ?, ?) on conflict(cle, genre) do update set note = excluded.note, t = excluded.t').run(cle, genre, note, Date.now());
  console.log('ecart accepte :', cle, genre, '-', note);
}

(async () => {
  const rest = args;
  if (cmd === 'charger') charger(path.resolve(__dirname, rest[0] || 'plan-carte/sites-s-site1-cop-rf.json'));
  else if (cmd === 'site') site(rest.join(' '));
  else if (cmd === 'troncon') troncon(rest[0], rest[1]);
  else if (cmd === 'ligne') ligne(rest[0]);
  else if (cmd === 'manque') manque(rest.join(' '), Number(opt('profondeur', 2)), new Set());
  else if (cmd === 'libres') libres(rest[0], rest[1]);
  else if (cmd === 'ecarts') ecarts();
  else if (cmd === 'accepter') accepter(rest[0], rest[1], rest.slice(2).join(' '));
  else if (cmd === 'implanter') {
    // 3e argument : noeud du plan s'il en est un, sinon debut de la note
    let n = rest[2];
    try { if (n) noeud(n); } catch (e) { n = null; }
    implanter(rest[0], rest[1], n, rest.slice(n ? 3 : 2).join(' '));
  }
  else if (cmd === 'etiqueter') await etiqueter(rest);
  else if (cmd === 'propager') await propager(rest[0]);
  else if (cmd === 'reseau') await reseau(rest[0]);
  else if (cmd === 'reseaux') await reseauxSite(rest.join(' '));
  else if (cmd === 'voisins') {
    // voisins <layout.json...> [--rayon m] : sites du plan proches de l'axe d'une pile, modelises ou non (utilisateur,
    // 29/11/2026 : « quand les lignes passent sur des troncs proches de gros sites non modelises, il faut modeliser les
    // sites pour correctement placer le tronc/couloir ») ; a lancer AVANT de poser un couloir
    const R = Number(opt('rayon', 600)) * 100, impl = new Map(IMPL().filter((i) => i.genre === 'site').map((i) => [i.noeud, i.etiquette]));
    const S = NOEUDS().filter((n) => n.genre === 'site');
    for (const f of rest) {
      const p = JSON.parse(fs.readFileSync(path.resolve(__dirname, f), 'utf8'));
      const near = S.map((s) => ({ s, d: distPoly(s, p.colonnes).d })).filter((x) => x.d < R).sort((a, b) => a.d - b.d);
      console.log(p.nom + ' :', near.length ? '' : 'aucun site a moins de ' + R / 100 + ' m');
      for (const { s, d } of near) console.log('  ' + lisible(s.nom).padEnd(12), String(Math.round(d / 100)).padStart(5), 'm', String(s.modules).padStart(4), 'modules', impl.has(s.id) ? 'modelise (' + impl.get(s.id) + ')' : 'NON MODELISE : le modeliser avant de fixer le couloir');
    }
  }
  else if (cmd === 'marquer') {
    // marquer <cle> <piece...> : declaration directe (tuyau d'un reseau, trajet), avant propager
    if (!ligneDe(rest[0]) || rest.length < 2) throw new Error('usage : marquer <cle du plan> <piece...>');
    console.log(await poser(rest.slice(1).map((p) => [full(p), new Set([rest[0]])])), 'pieces etiquetees', rest[0]);
  }
  else { console.log(fs.readFileSync(__filename, 'utf8').split('\n').filter((l) => l.startsWith('//')).slice(0, 24).map((l) => l.slice(3)).join('\n')); process.exitCode = 2; }
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
