// Base de l'usine (utilisateur, 11/11/2026 : « une petite base de donnees ? », « passe a la base ») : SQLite integre a
// Node (node:sqlite), fichier plans/cache/usine.sqlite (non versionne). Remplie depuis une sauvegarde (base.js charger),
// tenue a jour par le journal des changements de l'agent (base.js suivre), lue par reseau.js.
//  - piece : chaque batiment (chemin complet en jeu, classe, position, cap, recette, cadence, pause, etiquettes ; pour un
//    extracteur, son gisement et la ressource extraite) ; gisement : ressource et purete de chaque gisement ;
//  - raccord : chaque connecteur de tuyau, de convoyeur ou electrique (piece, nom, genre tuyau / convoyeur / electricite,
//    sens, reseau : numero du reseau de fluide pour un tuyau, du circuit pour l'electricite ; connecteur d'en face) ;
//  - role : sens d'un connecteur par classe et par nom, appris en jeu (la sauvegarde ne le garde pas) ;
//  - reseau : reseaux de fluide (numero, fluide, pieces ; « a_verifier » apres une fusion ou un retrait) ;
//  - circuit : circuits electriques (numero, connecteurs, composants hors batiments : locomotives, troisieme rail... ;
//    « a_verifier » apres un cable pose ou retire, un retrait) ; cable : liaisons electriques entre deux connecteurs (de <
//    vers), cable du jeu (piece) ou liaison cachee (piece nulle : prise murale double...) ;
//  - voies : raccord de genre « voie » par connecteur de rail (reseau = numero du reseau de voies, mTrackGraphID) ;
//    voie : liaisons entre deux connecteurs de rail (de < vers ; plusieurs depuis un meme connecteur a un aiguillage) ;
//    attache : gare, plateforme, signal, levier -> son rail ; train : trains de la sauvegarde (horaire = identifiants de
//    gare) ; rail_circuit : circuit du troisieme rail de chaque reseau de voies ;
//  - gare : gares (nom, batiment, position) ; recette : recettes lues en jeu (cache) ;
//  - memo : donnees fixes lues une fois (en jeu, ou documentation du jeu en francais « docs-fr:<date du fichier> ») ;
//  - formes, pour le traceur hors du jeu (geo-agent.js) : courbe = points d'une courbe de convoyeur / tuyau / rail
//    (mSplineData : [x, y, z, tangente d'arrivee, tangente de depart] dans le repere de la piece) ou sommet d'un
//    ascenseur (mTopTransform, relatif) ; leger = pieces legeres (fondations, murs, rampes : classe, numero d'instance,
//    position, cap) ;
//  - registre (registre.js) : noms donnes aux reseaux et aux ensembles de pieces, note, empreinte au dernier etat valide ;
//    ancre : pieces temoins d'un reseau nomme (et leur connecteur si elles en touchent plusieurs). Gardes d'un
//    chargement a l'autre, comme les retraits a traiter ;
//  - plan global de l'optimiseur (plan-global.js charger, garde d'un chargement a l'autre) : plan (source, objectif),
//    plan_objet, plan_recette (machines a 100 % par recette), plan_flux (debit par machine, < 0 consomme ; PowerUnit en
//    MW), plan_extraction, plan_sink (debit et points), plan_generateur ; vue plan_ecart : plan contre machines en place
//    (recette ramenee au nom court : la sauvegarde ecrit le chemin complet, le journal le nom court) ;
//  - eau (plan-carte/eau-base.js ; utilisateur, 21/11/2026 : « tu as conserve la data sur l'eau dans la base ? »), gardee
//    d'un chargement a l'autre : eau_volume = volumes d'eau du jeu (FGWaterVolume : position, lacet, boite locale lue en
//    jeu, plus petite que le vrai volume) ; eau_emplacement = emplacements d'extracteur d'eau (reseau de 20 m) juges en
//    jeu par une pose a blanc, terrain charge (ok, rotation acceptee, refus du jeu, essais tournes) ;
//  - plan de la carte en graphe (plan.js charger ; utilisateur, 29/11/2026 : « le stocker sous forme de graphe dans la
//    base ? »), garde d'un chargement a l'autre : carte (nom, date, fichier du plan), carte_noeud (sites et gisements :
//    id du plan, nom de carte S165O195, position, modules), carte_ligne (une ligne du plan : cle <objet>:<de>><vers>,
//    debit, chemin ou saut), carte_etape (noeuds parcourus, dans l'ordre) ; pratique : implantation (etiquette de
//    module -> site du plan, couloir, ou ancien), ecart_accepte (ecart decide entre le plan et le terrain, avec sa
//    raison). Le lien plan <-> pieces : etiquette ligne:<cle> sur les pieces (plan.js) ;
//  - journal : evenements appliques ; remplacement : retrait + ajout simultanes aux memes raccords (montee de gamme) ;
//  - meta : releve courant (sauvegarde, date), dernier evenement applique.
'use strict';
const fs = require('fs');
const path = require('path');

// node:sqlite est marque experimental (Node 24) : avertissement tu, une seule fois
const emit = process.emitWarning;
process.emitWarning = function (w, ...rest) { if (/SQLite/.test(String(w && w.message || w))) return; return emit.call(process, w, ...rest); };
const { DatabaseSync } = require('node:sqlite');
process.emitWarning = emit;

// ESSAI : USINE_DB designe une copie de la base (essai du suivi sur une rafale simulee, 11/11/2026) ; sinon la vraie base
const FILE = process.env.USINE_DB || path.join(__dirname, 'cache', 'usine.sqlite');
const LV = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.';

const SCHEMA = `
create table if not exists meta(cle text primary key, valeur text);
create table if not exists piece(path text primary key, classe text, x real, y real, z real, cap real, recette text, cadence real,
  pause integer, etiquettes text, maj text);
create index if not exists piece_classe on piece(classe);
create table if not exists raccord(piece text, nom text, genre text, sens text, reseau integer, vers text, primary key(piece, nom));
create index if not exists raccord_reseau on raccord(reseau);
create index if not exists raccord_vers on raccord(vers);
create table if not exists role(classe text, nom text, sens text, primary key(classe, nom));
create table if not exists reseau(id integer primary key, fluide text, pieces integer, a_verifier integer default 0);
create table if not exists gare(path text primary key, nom text, x real, y real, z real);
create table if not exists recette(nom text primary key, json text);
create table if not exists journal(seq integer primary key, t integer, genre text, piece text, x text, i integer);
create table if not exists remplacement(t integer, ancien text, nouveau text, etiquettes text);
create table if not exists memo(cle text primary key, json text, t integer);
create table if not exists circuit(id integer primary key, composants integer, autres text, a_verifier integer default 0);
create table if not exists cable(de text, vers text, piece text, primary key(de, vers));
create index if not exists cable_vers on cable(vers);
create index if not exists cable_piece on cable(piece);
create table if not exists voie(de text, vers text, primary key(de, vers));
create index if not exists voie_vers on voie(vers);
create table if not exists attache(piece text, rail text, genre text, primary key(piece, rail));
create index if not exists attache_rail on attache(rail);
create table if not exists train(path text primary key, nom text, arrets text, rail text, locomotives integer, wagons integer, autonome integer);
create table if not exists rail_circuit(graphe integer primary key, circuit integer);
create table if not exists courbe(piece text primary key, points text, haut text);
create table if not exists leger(classe text, idx integer, x real, y real, z real, cap real, primary key(classe, idx));
create table if not exists eau_volume(path text primary key, x real, y real, z real, yaw real, min_x real, min_y real, min_z real, max_x real, max_y real, max_z real, releve integer);
create table if not exists eau_emplacement(x real, y real, sorte text, niveau real, ok integer, rot real, refus text, essais text, releve integer, primary key(x, y));
create index if not exists leger_x on leger(classe, x);
create index if not exists piece_x on piece(x);
create table if not exists registre(nom text primary key, genre text, regle text, note text, cree integer, valide integer, empreinte text);
create table if not exists ancre(nom text, piece text, connecteur text, primary key(nom, piece));
create index if not exists ancre_piece on ancre(piece);
create table if not exists gisement(path text primary key, ressource text, purete integer);
create table if not exists plan(cle text primary key, valeur text);
create table if not exists plan_objet(objet text primary key, nom text, radioactif integer, fluide integer);
create table if not exists plan_recette(recette text primary key, nom text, machine text, alternative integer, produit text, machines real);
create table if not exists plan_flux(recette text, objet text, par_machine real, primary key(recette, objet));
create table if not exists plan_extraction(objet text primary key, debit real);
create table if not exists plan_sink(objet text primary key, debit real, points real);
create table if not exists plan_generateur(genre text primary key, nombre real, flux text);
create table if not exists carte(cle text primary key, valeur text);
create table if not exists carte_noeud(id text primary key, nom text, x real, y real, genre text, modules integer, machines integer, types text);
create index if not exists carte_noeud_nom on carte_noeud(nom);
create table if not exists carte_ligne(cle text primary key, objet text, debit real, fluide integer, de text, vers text, genre text, famille text, longueur real);
create table if not exists carte_etape(ligne text, rang integer, noeud text, primary key(ligne, rang));
create index if not exists carte_etape_noeud on carte_etape(noeud);
create table if not exists implantation(etiquette text primary key, genre text, noeud text, note text, t integer);
create table if not exists ecart_accepte(cle text, genre text, note text, t integer, primary key(cle, genre));
create table if not exists emprise(noeud text primary key, x real, y real, demi_u real, demi_v real, cap real, sol text, acces text, source text, t integer);
create view if not exists plan_ecart as
  select r.recette, r.nom, r.machine, r.machines as plan, coalesce(b.n, 0) as en_place, coalesce(b.eq, 0) as equivalent,
    case when r.machines > 0 then coalesce(b.eq, 0) / r.machines end as couvert
  from plan_recette r left join (
    select substr(recette, instr(recette, '.') + 1) as recette, count(*) as n,
      sum(case when pause = 1 then 0 else coalesce(cadence, 1) end) as eq
    from piece where retire_t is null and recette is not null group by 1) b on b.recette = r.recette;
`;

// Pieces retirees (utilisateur, 11/11/2026 : « les pieces retirees peuvent etre gardees en base et marquees comme telles
// tant qu'elles n'ont pas ete traitees par un agent ») : piece.retire_t = heure du retrait (null : en place), traite =
// qui l'a traitee et quand (null : a traiter) ; leurs raccords restent (voisins au moment du retrait). Les requetes sur
// les reseaux ignorent les pieces retirees.
// piece.boost : amplification de production (mCurrentProductionBoost, somersloops ; absente = 1) ; piece.longueur : rail
// (m) ; piece.chargement : plateforme de gare (1 chargement, 0 dechargement) ; gare.identifiant : FGTrainStationIdentifier
// (les horaires des trains le citent)
// Ressource extraite (utilisateur, 14/11/2026 : « corrige la base », la base ne disait pas quelles foreuses sont sur
// l'uranium) : piece.gisement = mExtractableResource d'un extracteur (gisement, satellite ou coeur de puits, plan d'eau) ;
// piece.ressource = sa ressource (Desc_OreUranium_C...) ; gisement = ressource et purete de chaque gisement (mPurity :
// 0 impur, 1 normal, 2 pur ; nulle pour un plan d'eau ou un coeur de puits), lues en jeu une fois, gardees d'un
// chargement a l'autre (un gisement ne change pas)
const COLONNES = { piece: { retire_t: 'integer', traite: 'text', boost: 'real', longueur: 'real', chargement: 'integer', gisement: 'text', ressource: 'text' },
  remplacement: { traite: 'text' }, gare: { identifiant: 'text' } };
function open(opts) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  if (opts && opts.neuve && fs.existsSync(FILE)) fs.unlinkSync(FILE);
  const db = new DatabaseSync(FILE);
  // busy_timeout : le suivi (base.js suivre) et reseau.js ecrivent en meme temps ; sans attente, SQLite refuse
  // (« database is locked », le suivi s'est arrete le 11/11/2026)
  db.exec('pragma journal_mode = wal; pragma synchronous = normal; pragma busy_timeout = 15000;');
  db.exec(SCHEMA);
  for (const [t, cols] of Object.entries(COLONNES)) {
    const have = new Set(db.prepare('pragma table_info(' + t + ')').all().map((c) => c.name));
    for (const [c, type] of Object.entries(cols)) if (!have.has(c)) db.exec('alter table ' + t + ' add column ' + c + ' ' + type);
  }
  db.exec('create index if not exists piece_retire on piece(retire_t)');
  return db;
}
const exists = () => fs.existsSync(FILE);
const meta = (db, k, v) => {
  if (v === undefined) { const r = db.prepare('select valeur from meta where cle = ?').get(k); return r ? r.valeur : null; }
  db.prepare('insert into meta(cle, valeur) values (?, ?) on conflict(cle) do update set valeur = excluded.valeur').run(k, String(v));
  return v;
};
// memo : donnees fixes lues une fois en jeu (valeurs par defaut d'une classe, purete d'un gisement, gare et rang d'un
// quai, energie d'un carburant) ; une piece retiree perd les siennes (base.js suivre)
async function memo(db, key, compute) {
  const row = db.prepare('select json from memo where cle = ?').get(key);
  if (row) return JSON.parse(row.json);
  const v = await compute();
  if (v !== undefined && v !== null) db.prepare('insert or replace into memo(cle, json, t) values (?, ?, ?)').run(key, JSON.stringify(v), Date.now());
  return v;
}
function tx(db, fn) {
  db.exec('begin');
  try { const r = fn(); db.exec('commit'); return r; } catch (e) { db.exec('rollback'); throw e; }
}

// classe d'un acteur hors batiments releves, pour les compter : nom sans numero ni identifiant de carte
// (BP_Locomotive_C_2147.. -> BP_Locomotive_C ; BP_DropPod_C_UAID_.. -> BP_DropPod_C ; RailroadSubsystem, porteur du
// troisieme rail des voies)
const classeAutre = (owner) => { const s = String(owner).split('.').pop(); return s.replace(/_UAID_.*$/, '').replace(/_?\d+$/, '') || s; };

module.exports = { open, exists, meta, tx, memo, classeAutre, FILE, LV };
