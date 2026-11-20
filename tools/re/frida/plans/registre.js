// Registre des reseaux de l'usine (utilisateur, 11/11/2026 : « passe au registre »). But : retrouver vite un reseau ou
// un ensemble par son nom (« acide du fuel », « couloir ouest »), et reconcilier le registre avec l'etat reel quand
// l'utilisateur retouche un reseau sans le dire (« il faut prevoir une procedure qui permet de reconcilier ta memoire
// avec l'etat reel »).
//  - reseau nomme : un reseau (fluide, convoyeurs, electricite, voies) accroche a quelques pieces temoins (ancres), pas a
//    un numero : les numeros du jeu changent aux fusions, les reseaux de convoyeurs n'en ont pas. Le reseau d'une entree
//    est celui de sa premiere ancre presente ; ses autres ancres disent s'il s'est coupe, celles d'autres entrees s'il a
//    fusionne ;
//  - ensemble : un nom pour les pieces portant une etiquette (motif ; « circuit:couloir-ouest* » = tout le couloir) ;
//  - empreinte : etat au dernier « valider » (pieces par sorte, feuilles) ; « verifier » compare et dit ce qui a change.
// Lu dans la base de l'usine (base.js, suivie par le journal) ; reseau.js affiche les noms du registre de chaque reseau.
//
//   node registre.js nommer <nom> [<piece>] [--genre fluide|convoyeurs|electricite|voies] [--par <connecteur>] [--note <texte>]
//   node registre.js ensemble <nom> --etiquette <motif> [--note <texte>]
//   node registre.js liste
//   node registre.js cherche <mot...>             noms, notes, etiquettes, gares
//   node registre.js voir <nom>                   note, ancres, puis le rapport de reseau.js
//   node registre.js verifier [--json]            reconciliation : ce qui a change depuis la derniere validation
//   node registre.js valider <nom...> | --tout    l'etat actuel devient la reference
//   node registre.js ancrer <nom> <piece> [--par <connecteur>] | noter <nom> <texte> | oublier <nom>
//   sans piece : la piece visee au pistolet (mode demontage)
'use strict';
const path = require('path');
const { spawnSync } = require('child_process');
const base = require('./usine-db');
const R = require('./reseau');

const argv = process.argv.slice(2);
const cmd = argv[0];
const AVEC_VALEUR = new Set(['--genre', '--par', '--note', '--etiquette']);
const opt = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const pos = argv.slice(1).filter((a, i, l) => !a.startsWith('--') && !(i > 0 && AVEC_VALEUR.has(l[i - 1])));
const db = base.open();
const short = (p) => (p ? String(p).split('.').pop() : p);
const GENRES = ['fluide', 'convoyeurs', 'electricite', 'voies'];
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const date = (t) => (t ? new Date(Number(t)).toLocaleString('fr-FR') : '-');

// --- reseaux, lus dans la base -----------------------------------------------------------------------------------------
const qRetire = db.prepare('select retire_t from piece where path = ?');
const presente = (p) => { const r = qRetire.get(p); return !!r && r.retire_t === null; };
// raccords d'un genre (tuyau, convoyeur) d'une piece, completes par les raccords d'en face qui la citent
function liens(genre) {
  const own = db.prepare('select nom, vers from raccord where piece = ? and genre = ?');
  const face = db.prepare('select piece, nom, vers from raccord where vers >= ? and vers < ? and genre = ?');
  return (a) => {
    const out = own.all(a, genre).map((r) => ({ name: r.nom, to: r.vers }));
    for (const r of face.all(a + '.', a + '/', genre)) {
      if (!presente(r.piece)) continue;
      const nm = r.vers.slice(a.length + 1), c = out.find((x) => x.name === nm);
      if (!c) out.push({ name: nm, to: r.piece + '.' + r.nom }); else if (!c.to) c.to = r.piece + '.' + r.nom;
    }
    for (const c of out) if (c.to && !presente(R.actorOf(c.to))) c.to = null;
    return out;
  };
}
// parcours de raccord en raccord : les pieces traversees (passe) sont parcourues, les autres sont des feuilles ; une
// feuille ne garde que ses connecteurs du reseau
function parcours(seed, liensDe, passe) {
  const nodes = new Map(), queue = [seed];
  const node = (p) => { if (!nodes.has(p)) nodes.set(p, { path: p, cls: R.classOf(p), feuille: !passe(R.classOf(p)), conns: new Set() }); return nodes.get(p); };
  node(seed);
  while (queue.length) {
    const n = nodes.get(queue.shift());
    if (n.lu) continue;
    n.lu = true;
    for (const c of liensDe(n.path)) {
      if (!c.to) continue;
      const m = node(R.actorOf(c.to));
      if (m.feuille) m.conns.add(short(c.to)); else if (!m.lu) queue.push(m.path);
    }
  }
  return nodes;
}
const GENRE_RACCORD = { fluide: 'tuyau', convoyeurs: 'convoyeur' };
const passeDe = { fluide: (cls) => R.TRAVERSEES.test(cls), convoyeurs: (cls) => R.passant(cls) };
// reseau d'un genre depuis une piece (et son connecteur si c'est une feuille qui en touche plusieurs)
function reseauDe(genre, piece, connecteur) {
  if (genre === 'fluide' || genre === 'convoyeurs') {
    const L = liens(GENRE_RACCORD[genre]), passe = passeDe[genre];
    let seed = piece, nodes;
    if (!passe(R.classOf(piece))) {
      const cs = L(piece).filter((c) => c.to && (!connecteur || c.name === connecteur));
      if (!cs.length) return null;
      seed = R.actorOf(cs[0].to);
      if (!passe(R.classOf(seed))) { nodes = new Map([[piece, { path: piece, cls: R.classOf(piece), feuille: true, conns: new Set([cs[0].name]) }], [seed, { path: seed, cls: R.classOf(seed), feuille: true, conns: new Set([short(cs[0].to)]) }]]); }
    }
    nodes = nodes || parcours(seed, L, passe);
    const id = genre === 'fluide' ? majorite(db.prepare("select reseau from raccord where piece = ? and genre = 'tuyau' and reseau >= 0"), nodes) : null;
    return resume(genre, id, nodes, [...nodes.values()].filter((n) => n.feuille).map((n) => ({ path: n.path, connecteur: [...n.conns][0] || null })));
  }
  if (genre === 'electricite') {
    const r = db.prepare("select reseau from raccord where piece = ? and genre = 'electricite' and reseau is not null" + (connecteur ? ' and nom = ?' : '')).get(...(connecteur ? [piece, connecteur] : [piece]));
    if (!r) return null;
    const g = R.grapheElec(r.reseau);
    const feuilles = [...g.nodes.values()].filter((n) => R.feuilleElec(n)).map((n) => ({ path: n.path, connecteur: null, role: R.feuilleElec(n).role }));
    feuilles.sort((a, b) => (a.role === 'producteur' ? -1 : 0) - (b.role === 'producteur' ? -1 : 0));
    return resume(genre, r.reseau, g.nodes, feuilles);
  }
  if (genre === 'voies') {
    const seeds = R.railsDe(piece);
    if (!seeds.length) return null;
    const g = R.grapheVoies(seeds[0]);
    const gares = db.prepare("select piece, rail from attache where genre = 'gare'").all().filter((a) => g.nodes.has(a.rail) && presente(a.piece));
    const id = majorite(db.prepare("select reseau from raccord where piece = ? and genre = 'voie' and reseau is not null"), g.nodes);
    return resume(genre, id, g.nodes, gares.map((a) => ({ path: a.rail, gare: a.piece, connecteur: null })));
  }
  return null;
}
function majorite(stmt, nodes) {
  const f = {};
  let i = 0;
  for (const p of nodes.keys()) { if (i++ > 3000) break; for (const r of stmt.all(p)) f[r.reseau] = (f[r.reseau] || 0) + 1; }
  const best = Object.entries(f).sort((a, b) => b[1] - a[1])[0];
  return best ? Number(best[0]) : null;
}
function resume(genre, id, nodes, feuilles) {
  const classes = {};
  for (const n of nodes.values()) { const k = R.label(n.cls); classes[k] = (classes[k] || 0) + 1; }
  return { genre, id, nodes, classes, feuilles };
}
const empreinte = (r) => ({ id: r.id, noeuds: r.nodes.size, classes: r.classes, nbFeuilles: r.feuilles.length,
  feuilles: r.feuilles.length <= 400 ? r.feuilles.map((f) => f.gare || f.path).sort() : null });

// ensemble : pieces dont une etiquette correspond au motif
const etiquetteVa = (regle, t) => (regle.endsWith('*') ? t.startsWith(regle.slice(0, -1)) : t === regle);
function piecesEnsemble(regle, retirees) {
  const prefixe = regle.replace(/\*$/, '');
  return db.prepare('select path, classe, etiquettes, retire_t, traite from piece where etiquettes like ?').all('%"' + prefixe + '%')
    .filter((r) => JSON.parse(r.etiquettes || '[]').some((t) => etiquetteVa(regle, t)) && (retirees ? r.retire_t !== null && r.traite === null : r.retire_t === null));
}
function resumeEnsemble(regle) {
  const ps = piecesEnsemble(regle, false), classes = {};
  for (const p of ps) { const k = R.label(p.classe); classes[k] = (classes[k] || 0) + 1; }
  return { noeuds: ps.length, classes };
}

// genres d'une piece, celui ou elle est traversee d'abord
function genresDe(piece) {
  const cls = R.classOf(piece), g = new Set(db.prepare("select distinct genre from raccord where piece = ? and genre in ('tuyau', 'convoyeur', 'electricite', 'voie')").all(piece).map((r) => r.genre));
  if (db.prepare('select 1 from attache where piece = ?').get(piece)) g.add('voie');
  const out = [...g].map((x) => ({ tuyau: 'fluide', convoyeur: 'convoyeurs', electricite: 'electricite', voie: 'voies' }[x]));
  const traverse = R.TRAVERSEES.test(cls) ? 'fluide' : R.passant(cls) ? 'convoyeurs' : R.traverseElec(cls) ? 'electricite' : /^Build_Railroad/.test(cls) ? 'voies' : null;
  return { tous: out, traverse };
}

// --- etat d'une entree -------------------------------------------------------------------------------------------------
// ancres dans l'ordre de pose : la piece nommee d'abord (traversee, elle ne touche qu'un reseau)
const qAncres = db.prepare('select piece, connecteur from ancre where nom = ? order by rowid');
function etat(e, ancresDe) {
  if (e.genre === 'ensemble') {
    const r = resumeEnsemble(e.regle), avant = e.empreinte ? JSON.parse(e.empreinte) : null;
    const retirees = piecesEnsemble(e.regle, true);
    const diff = avant ? diffClasses(avant.classes, r.classes) : [];
    return { statut: diff.length || (avant && avant.noeuds !== r.noeuds) ? 'CHANGE' : 'OK', resume: r, diff, retirees, avant };
  }
  const ancres = qAncres.all(e.nom), presentes = ancres.filter((a) => presente(a.piece));
  if (!presentes.length) return { statut: 'ORPHELIN', ancres };
  const r = reseauDe(e.genre, presentes[0].piece, presentes[0].connecteur);
  if (!r) return { statut: 'ORPHELIN', ancres, raison: 'premiere ancre sans reseau de ce genre' };
  const hors = presentes.filter((a) => !r.nodes.has(a.piece));
  const avec = [...new Set([...ancresDe].filter(([nom, ps]) => nom !== e.nom && ps.some((p) => r.nodes.has(p))).map(([nom]) => nom))];
  const avant = e.empreinte ? JSON.parse(e.empreinte) : null;
  const diff = avant ? diffClasses(avant.classes, r.classes) : [];
  let feuilles = null;
  if (avant && avant.feuilles) {
    const now = new Set(r.feuilles.map((f) => f.gare || f.path)), old = new Set(avant.feuilles);
    feuilles = { plus: [...now].filter((p) => !old.has(p)), moins: [...old].filter((p) => !now.has(p)) };
  }
  const change = diff.length || (feuilles && (feuilles.plus.length || feuilles.moins.length)) || (avant && avant.id !== r.id && r.id !== null);
  const statut = hors.length ? 'COUPURE' : avec.length ? 'FUSION' : change ? 'CHANGE' : 'OK';
  return { statut, r, hors, avec, diff, feuilles, avant, perdues: ancres.length - presentes.length };
}
function diffClasses(a, b) {
  const out = [];
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) { const d = (b[k] || 0) - ((a || {})[k] || 0); if (d) out.push((d > 0 ? '+' : '') + d + ' ' + k); }
  return out;
}
const toutesAncres = () => {
  const m = new Map();
  for (const a of db.prepare('select nom, piece from ancre').all()) { if (!m.has(a.nom)) m.set(a.nom, []); m.get(a.nom).push(a.piece); }
  return m;
};
const libelle = (p) => R.label(R.classOf(p)) + ' ' + short(p);

// --- commandes -----------------------------------------------------------------------------------------------------------
async function nommer() {
  const nom = pos[0];
  if (!nom) throw new Error('usage : node registre.js nommer <nom> [<piece>] [--genre ...] [--par <connecteur>] [--note <texte>]');
  if (db.prepare('select 1 from registre where nom = ?').get(nom)) throw new Error('« ' + nom + ' » existe deja (registre.js voir / oublier)');
  const piece = R.full(pos[1] || (await R.pieceVisee()));
  if (!presente(piece)) throw new Error(short(piece) + ' : absente de la base (ou retiree)');
  const gs = genresDe(piece);
  const genre = opt('genre') || gs.traverse || (gs.tous.length === 1 ? gs.tous[0] : null);
  if (!genre || !GENRES.includes(genre)) throw new Error(short(piece) + ' touche plusieurs genres de reseau (' + gs.tous.join(', ') + ') : preciser --genre');
  let par = opt('par');
  if (!par && (genre === 'fluide' || genre === 'convoyeurs') && !passeDe[genre](R.classOf(piece))) {
    const cs = liens(GENRE_RACCORD[genre])(piece).filter((c) => c.to);
    const nets = [];
    for (const c of cs) { const r = reseauDe(genre, piece, c.name); if (r && !nets.some((n) => n.r.nodes.has(R.actorOf(c.to)))) nets.push({ c: c.name, r }); }
    if (nets.length > 1) throw new Error(short(piece) + ' touche ' + nets.length + ' reseaux ' + genre + ' : preciser --par ' + nets.map((n) => n.c + ' (' + n.r.nodes.size + ' pieces)').join(' | '));
    par = nets.length ? nets[0].c : null;
  }
  const r = reseauDe(genre, piece, par);
  if (!r) throw new Error(short(piece) + ' : aucun reseau ' + genre);
  // ancres : la piece, puis jusqu'a 4 feuilles (producteurs d'abord pour l'electricite ; rails des gares pour les voies)
  const ancres = [{ piece, connecteur: par }];
  for (const f of r.feuilles) { if (ancres.length >= 5) break; if (f.path !== piece) ancres.push({ piece: f.path, connecteur: f.connecteur }); }
  base.tx(db, () => {
    db.prepare('insert into registre(nom, genre, regle, note, cree, valide, empreinte) values (?, ?, null, ?, ?, ?, ?)').run(nom, genre, opt('note'), Date.now(), Date.now(), JSON.stringify(empreinte(r)));
    const ia = db.prepare('insert or ignore into ancre(nom, piece, connecteur) values (?, ?, ?)');
    for (const a of ancres) ia.run(nom, a.piece, a.connecteur || null);
  });
  console.log('« ' + nom + ' » : reseau ' + genre + (r.id !== null ? ' ' + r.id : '') + ', ' + r.nodes.size + ' pieces, ' + r.feuilles.length + ' feuilles ; ancres : ' + ancres.map((a) => libelle(a.piece) + (a.connecteur ? '.' + a.connecteur : '')).join(', '));
}

function ensemble() {
  const nom = pos[0], regle = opt('etiquette');
  if (!nom || !regle) throw new Error('usage : node registre.js ensemble <nom> --etiquette <motif> [--note <texte>]  (motif* = etiquettes qui commencent par motif)');
  if (db.prepare('select 1 from registre where nom = ?').get(nom)) throw new Error('« ' + nom + ' » existe deja');
  const r = resumeEnsemble(regle);
  if (!r.noeuds) throw new Error('aucune piece ne porte l\'etiquette ' + regle);
  db.prepare("insert into registre(nom, genre, regle, note, cree, valide, empreinte) values (?, 'ensemble', ?, ?, ?, ?, ?)").run(nom, regle, opt('note'), Date.now(), Date.now(), JSON.stringify(r));
  console.log('« ' + nom + ' » : ensemble ' + regle + ', ' + r.noeuds + ' pieces (' + Object.entries(r.classes).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => v + ' ' + k).join(', ') + ')');
}

function liste() {
  const rows = db.prepare('select * from registre order by nom').all();
  if (!rows.length) { console.log('registre vide : node registre.js nommer <nom> [<piece>] | ensemble <nom> --etiquette <motif>'); return; }
  for (const e of rows) {
    const emp = e.empreinte ? JSON.parse(e.empreinte) : {};
    console.log('« ' + e.nom + ' » : ' + (e.genre === 'ensemble' ? 'ensemble ' + e.regle : 'reseau ' + e.genre + (emp.id !== null && emp.id !== undefined ? ' ' + emp.id : '')) + ', ' + (emp.noeuds || '?') + ' pieces au '
      + date(e.valide) + (e.note ? ' ; ' + e.note : ''));
  }
}

function cherche() {
  const mots = pos.map(norm).filter(Boolean);
  if (!mots.length) throw new Error('usage : node registre.js cherche <mot...>');
  const va = (s) => mots.every((m) => norm(s).includes(m));
  let n = 0;
  for (const e of db.prepare('select * from registre').all()) if (va(e.nom + ' ' + (e.note || '') + ' ' + (e.regle || ''))) { n++; console.log('registre : « ' + e.nom + ' » (' + (e.genre === 'ensemble' ? 'ensemble ' + e.regle : e.genre) + ')' + (e.note ? ' ; ' + e.note : '')); }
  // etiquettes des pieces
  const tags = new Map();
  for (const r of db.prepare("select classe, etiquettes from piece where retire_t is null and etiquettes <> '[]'").all()) for (const t of JSON.parse(r.etiquettes)) {
    if (!va(t)) continue;
    if (!tags.has(t)) tags.set(t, {});
    const k = R.label(r.classe); tags.get(t)[k] = (tags.get(t)[k] || 0) + 1;
  }
  for (const [t, c] of [...tags].sort()) {
    n++;
    const tot = Object.values(c).reduce((s, v) => s + v, 0);
    console.log('etiquette ' + t + ' : ' + tot + ' pieces (' + Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => v + ' ' + k).join(', ') + ')');
  }
  for (const g of db.prepare('select path, nom from gare').all()) if (va(g.nom)) { n++; console.log('gare « ' + g.nom + ' » : ' + short(g.path)); }
  if (!n) console.log('rien pour « ' + pos.join(' ') + ' »');
}

function voir() {
  const e = db.prepare('select * from registre where nom = ?').get(pos[0]);
  if (!e) throw new Error('« ' + pos[0] + ' » absent du registre (registre.js cherche ' + (pos[0] || '<mot>') + ')');
  console.log('« ' + e.nom + ' » : ' + (e.genre === 'ensemble' ? 'ensemble ' + e.regle : 'reseau ' + e.genre) + ', cree le ' + date(e.cree) + ', valide le ' + date(e.valide) + (e.note ? '\nnote : ' + e.note : ''));
  if (e.genre === 'ensemble') {
    const r = resumeEnsemble(e.regle);
    console.log(r.noeuds + ' pieces : ' + Object.entries(r.classes).sort((a, b) => b[1] - a[1]).map(([k, v]) => v + ' ' + k).join(', '));
    // reseaux touches par les pieces traversees de l'ensemble (un par genre et par reseau)
    const vus = [];
    for (const p of piecesEnsemble(e.regle, false)) {
      const genre = R.TRAVERSEES.test(p.classe) ? 'fluide' : R.passant(p.classe) ? 'convoyeurs' : /^Build_RailroadTrack/.test(p.classe) ? 'voies' : null;
      if (!genre || vus.some((v) => v.genre === genre && v.r.nodes.has(p.path)) || vus.length >= 30) continue;
      const r2 = reseauDe(genre, p.path, null);
      if (r2) vus.push({ genre, r: r2, depuis: p.path });
    }
    for (const v of vus) console.log('  reseau ' + v.genre + (v.r.id !== null ? ' ' + v.r.id : '') + ' : ' + v.r.nodes.size + ' pieces, ' + v.r.feuilles.length + ' feuilles (node reseau.js ' + short(v.depuis) + ')');
    return;
  }
  const ancres = qAncres.all(e.nom);
  console.log('ancres : ' + ancres.map((a) => libelle(a.piece) + (a.connecteur ? '.' + a.connecteur : '') + (presente(a.piece) ? '' : ' (RETIREE)')).join(', '));
  const a = ancres.find((x) => presente(x.piece));
  if (!a) { console.log('aucune ancre presente : node registre.js verifier'); return; }
  const flag = { electricite: ['--electricite'], voies: ['--voies'] }[e.genre] || [];
  console.log('');
  spawnSync(process.execPath, [path.join(__dirname, 'reseau.js'), a.piece, ...flag], { stdio: 'inherit' });
}

function verifier() {
  const rows = db.prepare('select * from registre order by nom').all();
  const ancresDe = toutesAncres(), out = [];
  for (const e of rows) out.push(Object.assign({ nom: e.nom, genre: e.genre, valide: e.valide }, etat(e, ancresDe)));
  if (argv.includes('--json')) { console.log(JSON.stringify(out.map((o) => Object.assign({}, o, { r: o.r ? { id: o.r.id, noeuds: o.r.nodes.size } : undefined })), null, 1)); return; }
  console.log('Registre : ' + rows.length + ' entree' + (rows.length > 1 ? 's' : '') + ' ; base : releve ' + base.meta(db, 'releve_source') + ' + journal');
  for (const o of out) {
    const tete = '  ' + o.statut.padEnd(9) + ' « ' + o.nom + ' » (' + o.genre + ')';
    if (o.statut === 'ORPHELIN') {
      console.log(tete + ' : aucune ancre presente' + (o.raison ? ' (' + o.raison + ')' : ''));
      for (const a of o.ancres || []) { const r = qRetire.get(a.piece); console.log('              ' + libelle(a.piece) + (r && r.retire_t ? ' retiree le ' + date(r.retire_t) : ' absente de la base')); }
      console.log('              question : reseau demonte, ou refait autrement ? (registre.js ancrer ' + o.nom + ' <piece> | oublier ' + o.nom + ')');
      continue;
    }
    if (o.genre === 'ensemble') {
      console.log(tete + ' : ' + o.resume.noeuds + ' pieces' + (o.avant ? ' (au ' + date(o.valide) + ' : ' + o.avant.noeuds + ')' : '') + (o.diff.length ? ' ; ' + o.diff.join(', ') : '')
        + (o.retirees.length ? ' ; ' + o.retirees.length + ' retirees a traiter (base.js a-traiter)' : ''));
      continue;
    }
    const av = o.avant || {};
    console.log(tete + ' : ' + (o.r.id !== null ? 'reseau ' + o.r.id + (av.id !== undefined && av.id !== o.r.id && av.id !== null ? ' (etait ' + av.id + ')' : '') + ', ' : '') + o.r.nodes.size + ' pieces'
      + (av.noeuds !== undefined && av.noeuds !== o.r.nodes.size ? ' (au ' + date(o.valide) + ' : ' + av.noeuds + ')' : '') + (o.diff.length ? ' ; ' + o.diff.join(', ') : '')
      + (o.perdues ? ' ; ' + o.perdues + ' ancre' + (o.perdues > 1 ? 's' : '') + ' retiree' + (o.perdues > 1 ? 's' : '') : ''));
    if (o.feuilles && (o.feuilles.plus.length || o.feuilles.moins.length)) {
      const l = (ps) => ps.slice(0, 8).map(libelle).join(', ') + (ps.length > 8 ? ', ...' : '');
      if (o.feuilles.plus.length) console.log('              feuilles ajoutees : ' + l(o.feuilles.plus));
      if (o.feuilles.moins.length) console.log('              feuilles parties : ' + l(o.feuilles.moins));
    }
    if (o.statut === 'COUPURE') console.log('              ancres hors du reseau : ' + o.hors.map((a) => libelle(a.piece)).join(', ') + ' ; question : le reseau a ete coupe en deux ? (ancrer / nommer l\'autre partie)');
    if (o.statut === 'FUSION') console.log('              meme reseau que ' + o.avec.map((n) => '« ' + n + ' »').join(', ') + ' ; question : reunis volontairement ?');
  }
  const ret = db.prepare('select count(*) n from piece where retire_t is not null and traite is null').get().n;
  if (ret) console.log('Pieces retirees a traiter : ' + ret + ' (node base.js a-traiter)');
  console.log('Apres examen : node registre.js valider <nom...> | --tout (l\'etat actuel devient la reference)');
}

function valider() {
  const noms = argv.includes('--tout') ? db.prepare('select nom from registre').all().map((r) => r.nom) : pos;
  const ancresDe = toutesAncres();
  for (const nom of noms) {
    const e = db.prepare('select * from registre where nom = ?').get(nom);
    if (!e) { console.log('« ' + nom + ' » absent'); continue; }
    if (e.genre === 'ensemble') { db.prepare('update registre set empreinte = ?, valide = ? where nom = ?').run(JSON.stringify(resumeEnsemble(e.regle)), Date.now(), nom); console.log('« ' + nom + ' » valide'); continue; }
    const s = etat(e, ancresDe);
    if (!s.r) { console.log('« ' + nom + ' » : ' + s.statut + ', non valide (ancrer ou oublier)'); continue; }
    db.prepare('update registre set empreinte = ?, valide = ? where nom = ?').run(JSON.stringify(empreinte(s.r)), Date.now(), nom);
    console.log('« ' + nom + ' » valide : ' + s.r.nodes.size + ' pieces');
  }
}

async function ancrer() {
  const [nom, p] = pos;
  if (!db.prepare('select 1 from registre where nom = ?').get(nom || '')) throw new Error('usage : node registre.js ancrer <nom> [<piece>] [--par <connecteur>]');
  const piece = R.full(p || (await R.pieceVisee()));
  if (!presente(piece)) throw new Error(short(piece) + ' : absente de la base (ou retiree)');
  db.prepare('insert or replace into ancre(nom, piece, connecteur) values (?, ?, ?)').run(nom, piece, opt('par'));
  console.log('« ' + nom + ' » : ancre ' + libelle(piece) + ' ajoutee ; node registre.js verifier, puis valider ' + nom);
}
function noter() {
  const [nom, ...t] = pos;
  if (!db.prepare('update registre set note = ? where nom = ?').run(t.join(' '), nom || '').changes) throw new Error('« ' + nom + ' » absent du registre');
  console.log('« ' + nom + ' » : note enregistree');
}
function oublier() {
  const nom = pos[0];
  const n = db.prepare('delete from registre where nom = ?').run(nom || '').changes;
  db.prepare('delete from ancre where nom = ?').run(nom || '');
  console.log(n ? '« ' + nom + ' » retire du registre' : '« ' + nom + ' » absent du registre');
}

(async () => {
  await R.init();
  if (base.meta(db, 'base_perimee')) console.log('ATTENTION : base perimee (' + base.meta(db, 'base_perimee') + ')');
  const C = { nommer, ensemble, liste, cherche, voir, verifier, valider, ancrer, noter, oublier };
  if (!C[cmd]) throw new Error('usage : node registre.js nommer | ensemble | liste | cherche | voir | verifier | valider | ancrer | noter | oublier (detail en tete du script)');
  await C[cmd]();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
