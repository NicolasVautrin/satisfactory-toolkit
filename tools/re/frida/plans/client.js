// Client de l'hote Frida (tools/re/frida/host.py) : un appel = une commande executee sur le thread du jeu.
'use strict';
const path = require('path');
const fs = require('fs');

const HOST = process.env.FRIDA_HOST || 'http://127.0.0.1:8766';

async function brut(fn, ...args) {
  const res = await fetch(HOST + '/call', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fn, args }),
  });
  const r = await res.json();
  if (!r.ok) throw new Error(fn + ': ' + String(r.error).split('\n')[0]);
  return r.result;
}

// Etiquettes posees sur toute construction (regle de l'utilisateur, 30/10/2026 : « taguer toute construction afin de
// pouvoir identifier facilement des circuits », plutot qu'une table de noms : le nom d'un ascenseur change au
// rechargement de la partie) : plan:<script> toujours, plus celles du contexte (etiquettes(), ex. circuit:<ligne>,
// role:<role>) et opts.tags de l'appel. AActor::Tags, sauvegardees avec la partie (drapeau pose par l'agent au
// demarrage, avant le chargement). Lecture : fg.js selection (piece visee), fg.js scan <classe> --tag <etiquette>.
// FG_ETIQUETTES=circuit:x,role:y (variable d'environnement) : etiquettes d'un chantier pour un outil generique
// (foreuses.js, beltline.js) qui n'en pose pas lui-meme.
const CONSTRUIT = new Set(['build', 'buildAim', 'buildInFront', 'belt', 'liftFree', 'rail', 'railLink', 'signal']);
const PLAN = 'plan:' + path.basename(process.argv[1] || 'inconnu').replace(/\.js$/, '');
const ENV = (process.env.FG_ETIQUETTES || '').split(',').map((s) => s.trim()).filter(Boolean);
let contexte = [];
const etiquettes = (...t) => { contexte = t.flat().filter(Boolean); };

// Garde-fou des cadences (regle de l'utilisateur, rappelee plusieurs fois, 06/11/2026 : « seules les generateur electrique
// et les foreuses sont a 250% » ; pressuriseurs de puits aussi) : setClock au-dela de 100 % refuse sur toute autre
// machine (constructeurs, raffineries, melangeurs, fonderies, assembleuses, fabricants... toujours a 100 %). Pompes a
// petrole sur gisement a 250 % comme les foreuses (utilisateur, 13/11/2026 : « 250 % comme les foreuses ») ; extracteurs
// d'eau a 250 % aussi depuis le 21/11/2026 (« on va aussi passer les exctracteurs d'eau a 250% ca sera plus simple »).
// Exceptions decidees par l'utilisateur, piece par piece : plans/cadence-250-exceptions.json ({ pieces: { chemin: raison } }),
// relu a chaque appel (15/11/2026 : assembleuses et fabricants de plutonium du module 4 du nucleaire a 250 %, comme aux
// modules 1 a 3).
const CADENCE_250 = /Miner|FrackingSmasher|Generator|OilPump|WaterPump/;
const EXCEPTIONS_250 = path.join(__dirname, 'cadence-250-exceptions.json');
const exception250 = (p) => {
  try { return Object.prototype.hasOwnProperty.call(JSON.parse(fs.readFileSync(EXCEPTIONS_250, 'utf8')).pieces || {}, String(p)); } catch (e) { return false; }
};
// Pieces de reseau : demontees avant les batiments ou elles s'accrochent (voir call)
const RESEAU = [/ConveyorLift/, /Build_ConveyorBelt/, /Build_Pipeline(MK2)?(_NoIndicator)?_C_/, /Build_PipeHyper_C_/, /Build_PowerLine_C_/];
const rangReseau = (p) => { const i = RESEAU.findIndex((re) => re.test(String(p))); return i < 0 ? RESEAU.length : i; };
const ordreDemontage = (paths) => [...paths].sort((a, b) => rangReseau(a) - rangReseau(b));

// Demontage suivi par le journal des changements de l'agent (utilisateur, 16/11/2026 : « y'a vraiment aucun moyen de
// capturer ca ? ») : une piece de reseau que le jeu reinscrit sous un nouveau numero pendant le lot (bati+ dans le
// journal), sans aucun raccord, est un orphelin ne du demontage : demontee a son tour, jusqu'a ce qu'il n'en naisse plus
// (3 passes au plus). Le resultat compte les orphelins rattrapes (reinscrits). Journal arrete : rien a relire.
async function demontageSuivi(fn, args) {
  let depuis = null;
  try { depuis = (await brut('changes', 1e12, 1)).seq; } catch (e) { /* journal indisponible */ }
  const result = await brut(fn, ...args);
  if (depuis === null) return result;
  let reinscrits = 0;
  for (let passe = 0; passe < 3; passe++) {
    const j = await brut('changes', depuis, 20000);
    depuis = j.seq;
    const nes = [...new Set(j.events.filter((e) => e.k === 'bati+' && e.p && rangReseau(e.p) < RESEAU.length).map((e) => e.p))];
    const orphelins = [];
    for (const p of nes) {
      const c = await brut('connections', p).catch(() => null);
      if (c && c.length && c.every((x) => !x.connected)) orphelins.push(p);
    }
    if (!orphelins.length) break;
    reinscrits += orphelins.length;
    await brut('dismantleMany', ordreDemontage(orphelins), true);
  }
  if (reinscrits && result && typeof result === 'object') result.reinscrits = reinscrits;
  return result;
}

async function call(fn, ...args) {
  if (fn === 'setClock' && Number(args[1]) > 1 && !CADENCE_250.test(String(args[0])) && !exception250(args[0])) {
    throw new Error('setClock ' + args[1] + ' refuse sur ' + String(args[0]).split('.').pop() + ' : seules les foreuses, les pressuriseurs, les pompes a petrole, les extracteurs d\'eau et les generateurs vont au-dela de 100 % (regle de l\'utilisateur)');
  }
  // Demontage en lot : ascenseurs d'abord. Un ascenseur dont le batiment accroche (relais, machine) est demonte avant
  // lui est reconstruit par le jeu (nouvel acteur, meme place, bouts libres) : le 15/11/2026, les 8 ascenseurs des
  // boucles de montee de l'usine de stators de N266 E126 sont restes orphelins apres un lot ou les relais passaient avant
  // eux (utilisateur : « pourquoi tu laisse les vieux lift c'est pas la premiere fois que tu me fais le coup »).
  // Meme chose pour tout le reseau (utilisateur, 16/11/2026 : « on avait pas decide de supprimer les reseaux avant les
  // machines ? ») : un tuyau demonte apres la jonction, la pompe ou l'extracteur qui le tient est reinscrit de meme sous un
  // nouveau numero (atelier de circuits de N266 E126, 16/11/2026 : tuyaux et ascenseurs orphelins sur l'eau apres deux
  // lots ou les pieces passaient avant leurs tuyaux ; journal : bati+ au milieu des retraits). Ordre : ascenseurs,
  // convoyeurs, tuyaux, hypertubes, cables, puis tout le reste ; voir ordreDemontage.
  if (fn === 'dismantleMany' && Array.isArray(args[0])) args[0] = ordreDemontage(args[0]);
  if (fn === 'dismantleMany' || fn === 'dismantle') return demontageSuivi(fn, args);
  let extra = [];
  const o = args[args.length - 1];
  if (CONSTRUIT.has(fn) && o && typeof o === 'object' && Array.isArray(o.tags)) {
    extra = o.tags;
    args[args.length - 1] = Object.assign({}, o);
    delete args[args.length - 1].tags;
  }
  const result = await brut(fn, ...args);
  if (CONSTRUIT.has(fn) && result && result.built && typeof result.actor === 'string') {
    // la piece est construite : une etiquette manquee se signale, sans faire passer la construction pour un echec
    try { await brut('tags', result.actor, [...new Set([PLAN, ...ENV, ...contexte, ...extra])]); } catch (e) { console.warn('ETIQUETTES NON POSEES sur ' + result.actor + ' : ' + e.message); }
    if (/ConveyorMonitor/.test(result.actor)) await fenetreMoniteur(result.actor);
    await faceAFace(result.actor);
    await formeConvoyeur(result.actor);
  }
  return result;
}

// Forme des convoyeurs (utilisateur, 28/11/2026, capture de deux boucles en haut de colonnes d'ascenseurs : « tu check pas
// la spline des belt que tu pose ? ») : le jeu accepte un convoyeur qui fait demi-tour ou une boucle quand ses deux bouts
// regardent mal (bras d'ascenseur tourne de travers, poteau de pile oriente a l'envers). Apres chaque convoyeur construit,
// sa spline (mSplineData) est relue et echantillonnee (forme-spline.js) : retour en arriere ou detour de plus de 1,5 fois
// la corde -> convoyeur demonte, construction en echec.
const { forme: formeSpline, defaut: defautSpline, depuisDump } = require('./forme-spline');
async function formeConvoyeur(actor) {
  if (!/Build_ConveyorBelt/.test(actor)) return;
  let pts;
  try { pts = depuisDump((await brut('dump', actor, 4, 50, ['mSplineData'])).mSplineData); } catch (e) { console.warn('FORME NON CONTROLEE sur ' + short(actor) + ' : ' + e.message); return; }
  if (pts.length < 2) { console.warn('FORME NON CONTROLEE sur ' + short(actor) + ' : spline illisible'); return; }
  const why = defautSpline(formeSpline(pts));
  if (!why.length) return;
  try { await brut('dismantle', actor, true); } catch (e) { /* signale ci-dessous */ }
  throw new Error('convoyeur mal forme, ' + short(actor) + ' demonte : ' + why.join(', '));
}

// Raccords face a face (utilisateur, 14/11/2026 : « c'est pas la premiere fois que tu crees ce genre de glitch, comment
// l'eviter ? ») : le jeu accepte un raccord entre deux connecteurs tournes du meme cote quand la tolerance d'accrochage
// le permet (sortie d'un ascenseur et entree d'un fusionneur toutes deux vers l'ouest, raccordees quand meme). Apres
// chaque piece de convoyage ou de tuyauterie construite, chaque connecteur raccorde est compare a celui d'en face :
// normales opposees exigees (produit scalaire < -0,5, comme le controle du dot product de CLAUDE.md). Sinon la piece est
// demontee et la construction echoue. Les accroches de poteau ou de support (SnapOnly) ne sont pas des raccords.
// Raccords a distance (17/11/2026) : quand le jeu n'accroche pas le bout, l'agent inscrit lui-meme le connecteur vise
// (belt, mSnappedConnectionComponents) et le jeu raccorde quel que soit l'ecart : un ascenseur pose du haut vers une
// entree 4 m plus bas est monte de 4 m et s'est raccorde a 8 m de son bout, sens pourtant opposes. Positions controlees
// aussi : connecteurs confondus (60 uu au plus), ou a la meme hauteur (60 uu) et a 4,2 m au plus a plat (un ascenseur
// porte ses connecteurs en son centre, a 3 m du connecteur d'un batiment et a 4 m de celui d'un autre ascenseur).
// Pompes (17/11/2026) : les deux moities du tuyau coupe par une pompe finissent au centre de la pompe, ses connecteurs
// sont a 2 m de part et d'autre dans son axe (releve sur les pompes Mk2 du cuivre de N266 E126, en service) ; pour une
// pompe, le bout d'en face est donc compare au centre de la pompe (sans quoi toute pompe etait refusee a 200 uu).
const RACCORD_CONFONDU = 60, RACCORD_DZ = 60, RACCORD_PLAT = 420;
const RACCORDABLE = /Conveyor|Pipeline|Pipe(Hyper|Pump)|Merger|Splitter|Junction/;
async function faceAFace(actor) {
  if (!RACCORDABLE.test(actor)) return;
  let cs, centre = null;
  try { cs = await brut('connections', actor); } catch (e) { console.warn('SENS DES RACCORDS NON CONTROLE sur ' + short(actor) + ' : ' + e.message); return; }
  if (/PipelinePump/.test(actor)) {
    try { centre = (await brut('pose', actor)).location; } catch (e) { console.warn('CENTRE DE POMPE NON LU sur ' + short(actor) + ' : ' + e.message); }
  }
  const faux = [], distants = [];
  for (const c of cs) {
    if (!c.connected || !c.to || !c.normal || /SnapOnly|Power/.test(c.name)) continue;
    const to = String(c.to), voisin = to.slice(0, to.lastIndexOf('.')), nom = to.slice(to.lastIndexOf('.') + 1);
    let d;
    try { d = (await brut('connections', voisin)).find((x) => x.name === nom); } catch (e) { continue; }
    if (!d || !d.normal) continue;
    const dot = c.normal.x * d.normal.x + c.normal.y * d.normal.y + (c.normal.z || 0) * (d.normal.z || 0);
    if (dot > -0.5) faux.push(c.name + ' -> ' + short(voisin) + '.' + nom + ' (produit scalaire ' + dot.toFixed(2) + ')');
    if (c.location && d.location) {
      const ref = centre || c.location;
      const dz = Math.abs(ref.z - d.location.z), plat = Math.hypot(ref.x - d.location.x, ref.y - d.location.y);
      if (Math.hypot(plat, dz) > RACCORD_CONFONDU && (dz > RACCORD_DZ || plat > RACCORD_PLAT)) {
        distants.push(c.name + ' -> ' + short(voisin) + '.' + nom + ' (' + Math.round(plat) + ' uu a plat, ' + Math.round(dz) + ' uu en hauteur)');
      }
    }
  }
  if (!faux.length && !distants.length) return;
  try { await brut('dismantle', actor, true); } catch (e) { /* signale ci-dessous */ }
  if (faux.length) throw new Error('raccord pas face a face, ' + short(actor) + ' demonte : ' + faux.concat(distants).join(' ; '));
  throw new Error('raccord a distance, ' + short(actor) + ' demonte : ' + distants.join(' ; '));
}

// Fenetre de moyenne d'un moniteur pose (utilisateur, 02/11/2026 : « 10 min, tous » ; 13/11/2026 : « passe la moyenne a
// 10 min je devrais pas a avoir a te le dire ») : le jeu la met a 60 s ; on allonge la tranche sans toucher a leur nombre
// (voir moniteurs.js). Fenetre par defaut de plans/moniteurs-state.json (10 min). Echec signale, la pose reste valide.
const MONITEURS_ETAT = path.join(__dirname, 'moniteurs-state.json');
async function fenetreMoniteur(actor) {
  try {
    const fs = require('fs');
    const st = fs.existsSync(MONITEURS_ETAT) ? JSON.parse(fs.readFileSync(MONITEURS_ETAT, 'utf8')) : { defaut: 10, par: {} };
    const min = (st.par && st.par[actor]) || st.defaut || 10;
    const d = await brut('dump', actor, 0, 0, ['mNumAverageSections']);
    if (!(d.mNumAverageSections >= 2)) { console.warn('MONITEUR ' + short(actor) + ' : pas de chaine de convoyeurs, fenetre non reglee'); return; }
    await brut('setFields', actor, { mTimePerAverageSectionFromBeltSpeed: (min * 60) / (d.mNumAverageSections - 1) });
  } catch (e) { console.warn('FENETRE DU MONITEUR NON REGLEE sur ' + actor + ' : ' + e.message); }
}

// Nom court d'un chemin d'acteur (Build_ConstructorMk1_C_2147401583)
const short = (p) => (typeof p === 'string' ? p.split('.').pop() : p);

module.exports = { call, short, etiquettes, ordreDemontage };
