// Base de l'usine (plans/usine-db.js) : chargement depuis une sauvegarde, puis suivi du journal des changements de
// l'agent (utilisateur, 11/11/2026 : « passe a la base » ; journal : game.js, journalStart, RPC changes).
//
//   node base.js charger [<sauvegarde.sav>]   releve complet (defaut : la derniere sauvegarde automatique) ; ~2 min
//   node base.js suivre [--periode s]          applique en continu le journal (defaut toutes les 5 s) ; a laisser tourner
//   node base.js etat                          contenu de la base, releve, retard du suivi
//   node base.js a-traiter [--json]            pieces retirees pas encore traitees : etiquettes, remplacement probable,
//                                              fichiers d'etat qui les citent encore
//   node base.js traite <piece...> | --tout [--par <agent>] [--purger]   les marque traitees (--purger : les efface)
//   node base.js joueur [--minutes n] [--classe motif] [--json]   pieces posees a la main (sans plan:) ou retirees
//                                              recemment : position, cap, etiquettes, raccords (ce que l'utilisateur a fait)
//   node base.js gisements                     extracteurs sans ressource connue : gisement et ressource lus en jeu
//                                              (base chargee agent arrete, ou d'avant le 14/11/2026) ; bilan par ressource
// Une piece retiree reste dans la base, marquee (retire_t), tant qu'un agent ne l'a pas traitee (utilisateur, 11/11/2026).
//
// Chargement : pieces (batiments Build_*, amplification comprise), raccords de tuyau et de convoyeur (reseau de fluide,
// connecteur d'en face), connecteurs electriques (circuit), reseaux de fluide (numero, fluide, nombre de pieces),
// circuits (numero, connecteurs, composants hors batiments), cables (deux connecteurs), gares. Le sens d'un raccord (consommateur / producteur, entree /
// sortie) n'est pas dans la sauvegarde : il est appris en jeu, une fois par classe (table role, gardee d'un chargement a
// l'autre). Suivi : seuls les evenements posterieurs a la sauvegarde sont appliques ; un ajout relit la piece en jeu
// (pose, etiquettes, raccords, circuit, machine) et ecrit le lien chez ses voisins, un retrait la marque retiree ; une
// fusion ou un retrait marque le reseau de fluide ou le circuit « a verifier » (reseau.js le relit alors en jeu), comme
// un cable pose ou retire (evenements cable+ / cable-) ; un retrait et un ajout simultanes aux memes raccords sont notes comme
// remplacement (montee de gamme : les etiquettes de l'ancienne piece sont perdues en jeu, constate le 11/11/2026).
// Chargement d'une partie (journal du jeu) : sa rafale d'evenements est ecartee, puis la base est rechargee depuis la
// sauvegarde chargee (voir « chargements de partie »).
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const argv = process.argv.slice(2);
const cmd = argv[0];
// la lecture d'une sauvegarde demande ~5 Go de tas : relance avec la memoire voulue
if (cmd === 'charger' && !process.execArgv.some((a) => a.startsWith('--max-old-space-size'))) {
  const r = spawnSync(process.execPath, ['--max-old-space-size=8192', __filename, ...argv], { stdio: 'inherit' });
  process.exit(r.status === null ? 1 : r.status);
}
const { open, exists, meta, tx, classeAutre, LV } = require('./usine-db');
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv[i + 1]; };
const short = (p) => (p ? String(p).split('.').pop() : p);
const classOf = (p) => short(p).replace(/_\d+$/, '');
const actorOf = (c) => String(c).split('.').slice(0, -1).join('.');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hhmm = (t) => new Date(t || Date.now()).toTimeString().slice(0, 8);
const SAVES = path.join(process.env.LOCALAPPDATA || '', 'FactoryGame', 'Saved', 'SaveGames');

function latestAutosave() {
  const found = [];
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/_autosave_\d+\.sav$/i.test(f.name)) found.push({ p, t: fs.statSync(p).mtimeMs }); } };
  walk(SAVES);
  if (!found.length) throw new Error('aucune sauvegarde automatique dans ' + SAVES);
  return found.sort((a, b) => b.t - a.t)[0];
}
// point d'une courbe (mSplineData) : [x, y, z, tangente d'arrivee, tangente de depart], repere de la piece ; depuis la
// sauvegarde (proprietes) ou depuis le jeu (dump : X, Y, Z en majuscules)
const arr2 = (n) => Math.round(Number(n) * 100) / 100;
function pointCourbe(q) { const g = (k) => (q[k] && q[k].value) || { x: 0, y: 0, z: 0 }; const a = g('Location'), b = g('ArriveTangent'), c = g('LeaveTangent'); return [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z].map(arr2); }
function pointJeu(v) { const g = (k) => v[k] || { X: 0, Y: 0, Z: 0 }; const a = g('Location'), b = g('ArriveTangent'), c = g('LeaveTangent'); return [a.X, a.Y, a.Z, b.X, b.Y, b.Z, c.X, c.Y, c.Z].map(arr2); }
const COURBE = /ConveyorBelt|Pipeline(?!Support|Pump|Junction)|RailroadTrack|PipeHyper(?!Start|Support)/;

// longueur d'un rail (m) : courbe d'Hermite de mSplineData (points et tangentes, repere du rail), 16 pas par troncon
function longueurSpline(sd) {
  const pts = ((sd && sd.values) || []).map((v) => {
    const p = (v.value || v).properties || {}, g = (k) => (p[k] && p[k].value) || { x: 0, y: 0, z: 0 };
    return { p: g('Location'), a: g('ArriveTangent'), l: g('LeaveTangent') };
  });
  let L = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const P0 = pts[i].p, P1 = pts[i + 1].p, T0 = pts[i].l, T1 = pts[i + 1].a;
    let prev = P0;
    for (let s = 1; s <= 16; s++) {
      const t = s / 16, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2;
      const q = { x: a * P0.x + b * T0.x + c * P1.x + d * T1.x, y: a * P0.y + b * T0.y + c * P1.y + d * T1.y, z: a * P0.z + b * T0.z + c * P1.z + d * T1.z };
      L += Math.hypot(q.x - prev.x, q.y - prev.y, q.z - prev.z);
      prev = q;
    }
  }
  return pts.length > 1 ? Math.round(L) / 100 : null;
}
const yaw = (q) => (q ? Math.round((Math.atan2(2 * (q.w * q.z + q.x * q.y), 1 - 2 * (q.y * q.y + q.z * q.z)) * 180) / Math.PI * 10) / 10 : null);

// sens d'un raccord sans le jeu (agent arrete) : d'apres son nom, et la classe pour les raccords « FGPipeConnectionFactory »
function guessSens(cls, nom, genre) {
  if (genre === 'convoyeur') return /^Input|Any0$/i.test(nom) ? 'entree' : /^Output|Any1$/i.test(nom) ? 'sortie' : 'any';
  if (/Input|Consumer/i.test(nom)) return 'consommateur';
  if (/Output|Producer/i.test(nom)) return 'producteur';
  if (/FGPipeConnectionFactory/.test(nom)) return /Generator/.test(cls) ? 'consommateur' : /WaterPump|Fracking|OilPump/.test(cls) ? 'producteur' : 'tuyau';
  return 'tuyau';
}
// ni chargees ni suivies : indicateurs de debit des tuyaux (le viewer les ecarte aussi) ; equipement du joueur (le
// hoverpack s'accroche et se decroche des batiments alimentes au fil du vol : paires cable- / cable+ toutes les quelques
// secondes, constate le 11/11/2026)
const SANS_SUIVI = /FlowIndicator|Equip_/;
const SENS = { 'tuyau-consommateur': 'consommateur', 'tuyau-producteur': 'producteur', tuyau: 'tuyau', input: 'entree', output: 'sortie', any: 'any', 'snap-only': 'snap-only' };
// extracteurs : leur gisement (mExtractableResource : gisement, satellite ou coeur de puits, plan d'eau) donne la
// ressource extraite ; ressource et purete lues en jeu une fois par gisement (table gisement, usine-db.js)
const EXTRACTEUR = /^Build_(Miner|OilPump|WaterPump|Fracking(Extractor|Smasher))/;
async function ressourceGisement(db, call, g) {
  const r = db.prepare('select ressource from gisement where path = ?').get(g);
  if (r) return r.ressource;
  if (!call) return null;
  let d;
  try { d = await call('dump', g, 1, 1, ['mResourceClass', 'mPurity']); } catch (e) { return null; }
  const res = d.mResourceClass && d.mResourceClass !== 'None' ? short(d.mResourceClass) : null;
  db.prepare('insert or replace into gisement(path, ressource, purete) values (?, ?, ?)').run(g, res, typeof d.mPurity === 'number' ? d.mPurity : null);
  return res;
}
// cadence d'une machine : celle demandee (pendingPotential) ; currentPotential garde l'ancienne jusqu'a la fin du cycle en
// cours (14/11/2026 : trois foreuses sur cinq encore a l'ancienne cadence juste apres setClock)
const cadenceDe = (m) => (typeof m.pendingPotential === 'number' ? m.pendingPotential : m.currentPotential);

// ---------------------------------------------------------------------------------------------------------------------
async function charger() {
  const src = argv[1] ? { p: argv[1], t: fs.statSync(argv[1]).mtimeMs } : latestAutosave();
  const { Parser } = require('../../../../lib/shared/parser');
  const { tagsOf, boolValue } = require('../../../../lib/shared/saveFormat');
  const { readFileAsArrayBuffer } = require('../../../../satisfactoryLib');
  console.log(hhmm(), 'lecture de', path.basename(src.p), '(' + new Date(src.t).toLocaleString('fr-FR') + ')');
  const warn = console.warn; console.warn = () => {};
  let t0 = Date.now();
  const save = Parser.ParseSave(path.basename(src.p), readFileAsArrayBuffer(src.p));
  console.warn = warn;
  const all = Object.values(save.levels).flatMap((l) => l.objects || []);
  console.log(hhmm(), all.length, 'objets lus en', Math.round((Date.now() - t0) / 1000), 's');

  const pieces = [], raccords = [], reseaux = [], gares = [], circuits = [], cables = [];
  const voies = new Set(), attaches = [], trains = [], horaires = new Map(), vehicules = new Map(), graphe = new Map(), courbes = [], legers = [];
  const ref = (p) => (p && p.value && p.value.pathName ? LV + p.value.pathName : null);
  const refs = (p) => ((p && p.values) || []).map((r) => r.pathName || (r.value && r.value.pathName)).filter(Boolean).map((x) => LV + x);
  const entity = new Map();
  for (const o of all) {
    const tp = String(o.typePath || ''), cls = tp.split('.').pop();
    if (o.transform && /^Build_/.test(cls) && !SANS_SUIVI.test(cls)) {
      const pr = o.properties || {}, tr = o.transform.translation || {};
      const pause = pr.mIsProductionPaused ? (boolValue(pr.mIsProductionPaused) ? 1 : 0) : null;
      const e = { path: LV + o.instanceName, classe: cls, x: tr.x, y: tr.y, z: tr.z, cap: yaw(o.transform.rotation),
        recette: pr.mCurrentRecipe && pr.mCurrentRecipe.value ? pr.mCurrentRecipe.value.pathName || null : null,
        cadence: pr.mCurrentPotential ? pr.mCurrentPotential.value : null, pause, etiquettes: JSON.stringify(tagsOf(o)),
        boost: pr.mCurrentProductionBoost ? pr.mCurrentProductionBoost.value : null, longueur: null, chargement: null,
        gisement: EXTRACTEUR.test(cls) ? ref(pr.mExtractableResource) : null, ressource: null };
      pieces.push(e); entity.set(o.instanceName, e);
      // cable : ses deux connecteurs (PowerLineSpecialProperties)
      const sp = o.specialProperties || {};
      if (sp.source && sp.target && sp.source.pathName && sp.target.pathName) {
        const [de, vers] = [LV + sp.source.pathName, LV + sp.target.pathName].sort();
        cables.push({ de, vers, piece: e.path });
      }
      // voies : numero de reseau et longueur d'un rail ; rail d'une gare, d'une plateforme, d'un signal, d'un levier
      if (/^Build_RailroadTrack/.test(cls)) { graphe.set(o.instanceName, pr.mTrackGraphID ? pr.mTrackGraphID.value : null); e.longueur = longueurSpline(pr.mSplineData); }
      if (/^Build_Train(Station|DockingStation|DockingStationLiquid|PlatformEmpty)_C$/.test(cls)) {
        if (ref(pr.mRailroadTrack)) attaches.push({ piece: e.path, rail: ref(pr.mRailroadTrack), genre: /TrainStation_C$/.test(cls) ? 'gare' : 'quai' });
        // mode : la sauvegarde n'ecrit que les valeurs differentes de celle de la classe, ici chargement
        // (Default__Build_TrainDockingStation[Liquid]_C.mIsInLoadMode = true, lu en jeu le 11/11/2026) : seules les
        // plateformes en dechargement portent mIsInLoadMode (false) ; absent = chargement (78 sur 111 en jeu ce jour-la)
        if (/DockingStation/.test(cls)) e.chargement = pr.mIsInLoadMode ? (boolValue(pr.mIsInLoadMode) ? 1 : 0) : 1;
      }
      if (/^Build_Railroad(Block|Path)Signal_C$/.test(cls) && refs(pr.mGuardedConnections)[0]) attaches.push({ piece: e.path, rail: actorOf(refs(pr.mGuardedConnections)[0]), genre: 'signal' });
      if (/^Build_RailroadSwitchControl_C$/.test(cls) && refs(pr.mControlledConnections)[0]) attaches.push({ piece: e.path, rail: actorOf(refs(pr.mControlledConnections)[0]), genre: 'levier' });
      // formes pour le traceur hors du jeu : courbe d'un convoyeur / tuyau / rail, sommet d'un ascenseur
      const sd = pr.mSplineData && pr.mSplineData.values;
      if (sd && sd.length) courbes.push({ piece: e.path, points: JSON.stringify(sd.map((v) => pointCourbe((v.value || v).properties || {}))), haut: null });
      const tt = pr.mTopTransform && pr.mTopTransform.value && pr.mTopTransform.value.properties;
      if (tt && tt.Translation && tt.Translation.value) { const t = tt.Translation.value; courbes.push({ piece: e.path, points: null, haut: JSON.stringify([t.x, t.y, t.z].map(arr2)) }); }
    } else if (/LightweightBuildableSubsystem/.test(tp)) {
      // pieces legeres : par classe, dans l'ordre des instances (numero = position dans la liste, comme en jeu)
      for (const b of (o.specialProperties && o.specialProperties.buildables) || []) {
        const lc = String((b.typeReference && b.typeReference.pathName) || '').split('.').pop();
        (b.instances || []).forEach((inst, idx) => {
          const t = inst.transform || {}, tr = t.translation || {};
          if (tr.x !== undefined) legers.push({ classe: lc, idx, x: tr.x, y: tr.y, z: tr.z, cap: yaw(t.rotation) });
        });
      }
    } else if (/FGRailroadTrackConnectionComponent$/.test(tp)) {
      // connecteur de rail : un raccord de genre voie ; ses liaisons (plusieurs a un aiguillage)
      const de = LV + o.instanceName, lies = refs((o.properties || {}).mConnectedComponents);
      raccords.push({ piece: LV + o.parentEntityName, nom: o.instanceName.split('.').pop(), genre: 'voie', reseau: null, vers: lies[0] || null, owner: o.parentEntityName });
      for (const v of lies) voies.add([de, v].sort().join('|'));
    } else if (/BP_Train\.BP_Train_C$/.test(tp)) {
      const pr = o.properties || {}, nm = pr.mTrainName && pr.mTrainName.value;
      trains.push({ path: LV + o.instanceName, nom: nm ? (nm.value || (nm.sourceFmt && nm.sourceFmt.value) || null) : null, premier: ref(pr.FirstVehicle), horaire: ref(pr.TimeTable),
        autonome: pr.mIsSelfDriving ? (boolValue(pr.mIsSelfDriving) ? 1 : 0) : 0 });
    } else if (/FGRailroadTimeTable$/.test(tp)) {
      horaires.set(LV + o.instanceName, (((o.properties || {}).mStops || {}).values || []).map((s) => ref(((s.value || s).properties || {}).Station)).filter(Boolean));
    } else if (/BP_(Locomotive|FreightWagon)\./.test(tp)) {
      const pos = o.properties && o.properties.mTrackPosition && o.properties.mTrackPosition.value;
      const sp = o.specialProperties || {}, voisin = (r) => (r && r.pathName ? LV + r.pathName : null);
      vehicules.set(LV + o.instanceName, { loco: /Locomotive/.test(tp), derriere: voisin(sp.vehicleBehind), devant: voisin(sp.vehicleInFront),
        rail: pos && pos.instanceName ? LV + pos.instanceName : null });
    } else if (/FG(Power|Circuit)ConnectionComponent$/.test(tp)) {
      // connecteur electrique : son circuit vient de la liste des connecteurs de chaque circuit (FGPowerCircuit)
      raccords.push({ piece: LV + o.parentEntityName, nom: o.instanceName.split('.').pop(), genre: 'electricite', reseau: null, vers: null,
        owner: o.parentEntityName, comp: o.instanceName });
    } else if (/FGPowerCircuit$/.test(tp)) {
      const pr = o.properties || {};
      circuits.push({ id: pr.mCircuitID ? pr.mCircuitID.value : null, comps: ((pr.mComponents && pr.mComponents.values) || []).map((r) => r.pathName || (r.value && r.value.pathName)).filter(Boolean) });
    } else if (/FGPipeConnection(Component|Factory)$/.test(tp) || /FGFactoryConnectionComponent$/.test(tp)) {
      const pr = o.properties || {};
      const genre = /FGFactoryConnection/.test(tp) ? 'convoyeur' : 'tuyau';
      const vers = pr.mConnectedComponent && pr.mConnectedComponent.value && pr.mConnectedComponent.value.pathName;
      raccords.push({ piece: LV + o.parentEntityName, nom: o.instanceName.split('.').pop(), genre,
        reseau: genre === 'tuyau' && pr.mPipeNetworkID ? pr.mPipeNetworkID.value : null, vers: vers ? LV + vers : null, owner: o.parentEntityName });
    } else if (/FGPipeNetwork$/.test(tp)) {
      const pr = o.properties || {};
      reseaux.push({ id: pr.mPipeNetworkID ? pr.mPipeNetworkID.value : null, fluide: pr.mFluidDescriptor && pr.mFluidDescriptor.value ? pr.mFluidDescriptor.value.pathName : null,
        pieces: pr.mFluidIntegrantScriptInterfaces && pr.mFluidIntegrantScriptInterfaces.values ? pr.mFluidIntegrantScriptInterfaces.values.length : null });
    } else if (/FGTrainStationIdentifier$/.test(tp)) {
      const pr = o.properties || {};
      const st = pr.mStation && pr.mStation.value && pr.mStation.value.pathName;
      const v = pr.mStationName && pr.mStationName.value;
      gares.push({ path: st ? LV + st : null, nom: v ? (v.value || (v.sourceFmt && v.sourceFmt.value) || null) : null, st, identifiant: LV + o.instanceName });
    }
  }
  // trains : vehicules de proche en proche depuis le premier, par le voisin pas encore vu (devant ou derriere : un
  // vehicule retourne a ses voisins inverses ; le 11/11/2026, suivre « derriere » seul tournait en rond) ; rail du premier
  // vehicule ; arrets = identifiants de gare
  for (const t of trains) {
    const vus = new Set();
    let v = t.premier;
    t.locomotives = 0; t.wagons = 0; t.rail = v && vehicules.get(v) ? vehicules.get(v).rail : null;
    while (v && vehicules.has(v) && !vus.has(v)) {
      vus.add(v);
      const x = vehicules.get(v);
      if (x.loco) t.locomotives++; else t.wagons++;
      v = [x.derriere, x.devant].find((w) => w && !vus.has(w)) || null;
    }
    t.arrets = horaires.get(t.horaire) || [];
  }
  // circuit du troisieme rail de chaque reseau de voies (composant RailroadSubsystem.ThirdRail<numero>)
  const railCircuit = new Map();
  for (const c of circuits) for (const comp of c.comps) { const m = /RailroadSubsystem\.ThirdRail(\d+)$/.exec(comp); if (m) railCircuit.set(Number(m[1]), c.id); }
  // raccords des seuls batiments releves (les vehicules et objets de la carte en ont aussi)
  const kept = raccords.filter((r) => entity.has(r.owner));
  for (const r of kept) r.classe = entity.get(r.owner).classe;
  // circuits : numero de chaque connecteur ; composants hors batiments releves comptes par classe (locomotives,
  // troisieme rail des voies, capsules, equipement du joueur)
  const circuitOf = new Map(), autres = new Map();
  for (const c of circuits) {
    const a = {};
    for (const comp of c.comps) {
      circuitOf.set(comp, c.id);
      const owner = comp.split('.').slice(0, -1).join('.');
      if (!entity.has(owner)) { const k = classeAutre(owner); a[k] = (a[k] || 0) + 1; }
    }
    autres.set(c.id, a);
  }
  for (const r of kept) if (r.genre === 'electricite') { r.reseau = circuitOf.has(r.comp) ? circuitOf.get(r.comp) : null; r.sens = 'electricite'; }
  // connecteurs de rail : numero du reseau de voies de leur rail (butoir : aucun)
  for (const r of kept) if (r.genre === 'voie') { r.reseau = graphe.has(r.owner) ? graphe.get(r.owner) : null; r.sens = 'voie'; }

  // sens des raccords : appris en jeu par classe (une piece de chaque classe), a defaut devine ; les connecteurs
  // electriques n'ont pas de sens (le role par classe garde leurs noms)
  const db = open();
  const known = new Map(db.prepare('select classe, nom, sens from role').all().map((r) => [r.classe + '|' + r.nom, r.sens]));
  for (const r of kept) if (r.genre === 'electricite' || r.genre === 'voie') known.set(r.classe + '|' + r.nom, r.genre);
  const todo = new Map();
  for (const r of kept) if (!known.has(r.classe + '|' + r.nom) && !todo.has(r.classe)) todo.set(r.classe, r.piece);
  let learned = 0, guessed = 0;
  if (todo.size) {
    let call = null;
    try { call = require('./client').call; await call('ping'); } catch (e) { call = null; console.log(hhmm(), 'agent injoignable : sens des raccords devines d\'apres leurs noms'); }
    if (call) console.log(hhmm(), 'sens des raccords : ' + todo.size + ' classes a apprendre en jeu');
    const ins = db.prepare('insert into role(classe, nom, sens) values (?, ?, ?) on conflict(classe, nom) do update set sens = excluded.sens');
    for (const [cls, p] of todo) {
      let conns = null;
      if (call) { try { conns = await call('connections', p); } catch (e) { conns = null; } }
      if (conns) { for (const c of conns) { ins.run(cls, c.name, SENS[c.direction] || c.direction); known.set(cls + '|' + c.name, SENS[c.direction] || c.direction); } learned++; }
    }
  }
  for (const r of kept) { const k = r.classe + '|' + r.nom; r.sens = known.get(k) || (guessed++, guessSens(r.classe, r.nom, r.genre)); }
  // ressource extraite : gisements pas encore connus lus en jeu ; agent injoignable : laisses a « node base.js gisements »
  const inconnus = [...new Set(pieces.filter((e) => e.gisement).map((e) => e.gisement))].filter((g) => !db.prepare('select 1 from gisement where path = ?').get(g));
  let callG = null;
  if (inconnus.length) {
    try { callG = require('./client').call; await callG('ping'); } catch (e) { callG = null; }
    console.log(hhmm(), inconnus.length + ' gisements inconnus' + (callG ? ' : lus en jeu' : ' : agent injoignable, a lire par node base.js gisements'));
  }
  for (const e of pieces) if (e.gisement) e.ressource = await ressourceGisement(db, callG, e.gisement);
  const roleSans = db.prepare('insert into role(classe, nom, sens) values (?, ?, ?) on conflict(classe, nom) do update set sens = excluded.sens');
  for (const k of new Set(kept.filter((r) => r.genre === 'electricite' || r.genre === 'voie').map((r) => r.classe + '|' + r.nom + '|' + r.genre))) roleSans.run(...k.split('|'));

  t0 = Date.now();
  // retraits pas encore traites par un agent : gardes d'un chargement a l'autre (ils ne sont plus dans la sauvegarde)
  const pending = db.prepare('select * from piece where retire_t is not null and traite is null').all();
  const pendingR = pending.length ? db.prepare('select r.* from raccord r join piece p on p.path = r.piece where p.retire_t is not null and p.traite is null').all() : [];
  const pendingM = db.prepare('select * from remplacement where traite is null').all();
  tx(db, () => {
    for (const t of ['piece', 'raccord', 'reseau', 'gare', 'journal', 'remplacement', 'circuit', 'cable', 'voie', 'attache', 'train', 'rail_circuit', 'courbe', 'leger']) db.exec('delete from ' + t);
    const ico = db.prepare('insert into courbe(piece, points, haut) values (?, ?, ?) on conflict(piece) do update set points = coalesce(excluded.points, points), haut = coalesce(excluded.haut, haut)');
    for (const c of courbes) ico.run(c.piece, c.points, c.haut);
    const ile = db.prepare('insert or replace into leger(classe, idx, x, y, z, cap) values (?, ?, ?, ?, ?, ?)');
    for (const l of legers) ile.run(l.classe, l.idx, l.x, l.y, l.z, l.cap);
    const ip = db.prepare('insert into piece(path, classe, x, y, z, cap, recette, cadence, pause, etiquettes, maj, boost, longueur, chargement, gisement, ressource) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const e of pieces) ip.run(e.path, e.classe, e.x, e.y, e.z, e.cap, e.recette, e.cadence, e.pause, e.etiquettes, 'sauvegarde', e.boost, e.longueur, e.chargement, e.gisement, e.ressource);
    const iv = db.prepare('insert or ignore into voie(de, vers) values (?, ?)');
    for (const k of voies) iv.run(...k.split('|'));
    const ia = db.prepare('insert or replace into attache(piece, rail, genre) values (?, ?, ?)');
    for (const a of attaches) ia.run(a.piece, a.rail, a.genre);
    const it = db.prepare('insert or replace into train(path, nom, arrets, rail, locomotives, wagons, autonome) values (?, ?, ?, ?, ?, ?, ?)');
    for (const t of trains) it.run(t.path, t.nom, JSON.stringify(t.arrets), t.rail, t.locomotives, t.wagons, t.autonome);
    const irc = db.prepare('insert or replace into rail_circuit(graphe, circuit) values (?, ?)');
    for (const [g, c] of railCircuit) irc.run(g, c);
    const ir = db.prepare('insert or replace into raccord(piece, nom, genre, sens, reseau, vers) values (?, ?, ?, ?, ?, ?)');
    for (const r of kept) ir.run(r.piece, r.nom, r.genre, r.sens, r.reseau, r.vers);
    const in_ = db.prepare('insert or replace into reseau(id, fluide, pieces, a_verifier) values (?, ?, ?, 0)');
    for (const n of reseaux) if (n.id !== null) in_.run(n.id, n.fluide, n.pieces);
    const ic = db.prepare('insert or replace into circuit(id, composants, autres, a_verifier) values (?, ?, ?, 0)');
    for (const c of circuits) if (c.id !== null) ic.run(c.id, c.comps.length, JSON.stringify(autres.get(c.id) || {}));
    const ik = db.prepare('insert or replace into cable(de, vers, piece) values (?, ?, ?)');
    for (const c of cables) ik.run(c.de, c.vers, c.piece);
    const ig = db.prepare('insert or replace into gare(path, nom, x, y, z, identifiant) values (?, ?, ?, ?, ?, ?)');
    for (const g of gares) { if (!g.path) continue; const e = entity.get(g.st); ig.run(g.path, g.nom, e ? e.x : null, e ? e.y : null, e ? e.z : null, g.identifiant); }
    const present = new Set(pieces.map((e) => e.path));
    const kp = db.prepare('insert or ignore into piece(path, classe, x, y, z, cap, recette, cadence, pause, etiquettes, maj, retire_t, traite, boost, longueur, chargement, gisement, ressource) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, null, ?, ?, ?, ?, ?)');
    const nul = (v) => (v === undefined ? null : v);
    for (const e of pending) if (!present.has(e.path)) kp.run(e.path, e.classe, e.x, e.y, e.z, e.cap, e.recette, e.cadence, e.pause, e.etiquettes, e.maj, e.retire_t, nul(e.boost), nul(e.longueur), nul(e.chargement), nul(e.gisement), nul(e.ressource));
    const kr = db.prepare('insert or ignore into raccord(piece, nom, genre, sens, reseau, vers) values (?, ?, ?, ?, ?, ?)');
    for (const r of pendingR) if (!present.has(r.piece)) kr.run(r.piece, r.nom, r.genre, r.sens, r.reseau, r.vers);
    const km = db.prepare('insert into remplacement(t, ancien, nouveau, etiquettes, traite) values (?, ?, ?, ?, null)');
    for (const m of pendingM) km.run(m.t, m.ancien, m.nouveau, m.etiquettes);
    if (pending.length) console.log(hhmm(), pending.length, 'pieces retirees a traiter gardees');
    // releve : date de la sauvegarde, ou celle donnee (--releve : fin du chargement de cette sauvegarde en jeu, le suivi
    // ne rejouant que les evenements d'apres)
    meta(db, 'releve_source', path.basename(src.p)); meta(db, 'releve_t', Math.round(opt('releve') ? Number(opt('releve')) : src.t)); meta(db, 'releve_objets', all.length);
    meta(db, 'charge_t', Date.now()); meta(db, 'journal_seq', 0); meta(db, 'base_perimee', ''); meta(db, 'leger_sans_position', 0);
  });
  console.log(hhmm(), 'base : ' + pieces.length + ' pieces, ' + kept.length + ' raccords, ' + reseaux.length + ' reseaux de fluide, ' + circuits.length
    + ' circuits, ' + cables.length + ' cables, ' + voies.size + ' liaisons de voie, ' + attaches.length + ' rattachements aux rails, ' + trains.length + ' trains, '
    + courbes.length + ' courbes et sommets, ' + legers.length + ' pieces legeres, '
    + gares.length + ' gares ; sens appris pour ' + learned + ' classes' + (guessed ? ', ' + guessed + ' raccords devines' : '') + ' ; ecrite en ' + Math.round((Date.now() - t0) / 1000) + ' s');
}

// ---------------------------------------------------------------------------------------------------------------------
async function relirePiece(db, call, p) {
  const pose = await call('pose', p);
  const tags = ((await call('tags', p)).tags) || [];
  const conns = await call('connections', p);
  let m = null, boost = null;
  try { m = await call('machine', p); } catch (e) { m = null; }
  if (m) { try { boost = (await call('dump', p, 1, 1, ['mCurrentProductionBoost'])).mCurrentProductionBoost; } catch (e) { boost = null; } }
  const cls = classOf(p), l = pose.location || {};
  // extracteur : gisement et ressource extraite
  let gisement = null, ressource = null;
  if (EXTRACTEUR.test(cls)) {
    try { const d = await call('dump', p, 1, 1, ['mExtractableResource']); if (d.mExtractableResource && d.mExtractableResource !== 'None') gisement = d.mExtractableResource; } catch (e) { gisement = null; }
    if (gisement) ressource = await ressourceGisement(db, call, gisement);
  }
  // connecteurs electriques et leur circuit : le premier par power, les autres connus de la classe (role) par mCircuitID
  const elec = [];
  try {
    const st = await call('power', p);
    if (st.connector) {
      const noms = new Set([st.connector, ...db.prepare("select nom from role where classe = ? and sens = 'electricite'").all(cls).map((r) => r.nom)]);
      for (const nm of noms) {
        let id = nm === st.connector ? st.circuitId : null;
        if (id === null) { try { id = (await call('dump', p + '.' + nm, 1, 1, ['mCircuitID'])).mCircuitID; } catch (e) { continue; } }
        elec.push({ nom: nm, id });
      }
    }
  } catch (e) { /* sans connecteur electrique */ }
  // voies : connecteurs et liaisons d'un rail ou d'un butoir (rails) ; rail d'une gare, d'une plateforme, d'un signal,
  // d'un levier ; mode d'une plateforme
  let voie = null, chargement = null;
  const att = [];
  try {
    if (/^Build_Railroad(Track|EndStop)/.test(cls)) voie = await call('rails', p);
    if (/^Build_Train(Station|DockingStation|DockingStationLiquid|PlatformEmpty)_C$/.test(cls)) {
      const d = await call('dump', p, 1, 2, ['mRailroadTrack', 'mIsInLoadMode']);
      if (d.mRailroadTrack && d.mRailroadTrack !== 'None') att.push({ rail: d.mRailroadTrack, genre: /TrainStation_C$/.test(cls) ? 'gare' : 'quai' });
      if (/DockingStation/.test(cls)) chargement = d.mIsInLoadMode ? 1 : 0;
    }
    if (/^Build_Railroad(Block|Path)Signal_C$/.test(cls)) { const g = (await call('dump', p, 1, 4, ['mGuardedConnections'])).mGuardedConnections; if (Array.isArray(g) && g[0]) att.push({ rail: actorOf(g[0]), genre: 'signal' }); }
    if (/^Build_RailroadSwitchControl_C$/.test(cls)) { const g = (await call('dump', p, 1, 4, ['mControlledConnections'])).mControlledConnections; if (Array.isArray(g) && g[0]) att.push({ rail: actorOf(g[0]), genre: 'levier' }); }
  } catch (e) { /* relu au prochain chargement */ }
  // formes pour le traceur hors du jeu : courbe, sommet d'un ascenseur
  let points = null, haut = null;
  try {
    if (COURBE.test(cls)) { const d = await call('dump', p, 3, 50, ['mSplineData']); if (Array.isArray(d.mSplineData) && d.mSplineData.length) points = JSON.stringify(d.mSplineData.map(pointJeu)); }
    if (/ConveyorLift/.test(cls)) { const d = await call('dump', p, 3, 50, ['mTopTransform']); const t = d.mTopTransform && (d.mTopTransform.Translation || d.mTopTransform.translation); if (t) haut = JSON.stringify([t.X, t.Y, t.Z].map(arr2)); }
  } catch (e) { /* relu au prochain chargement */ }
  if (points || haut) db.prepare('insert or replace into courbe(piece, points, haut) values (?, ?, ?)').run(p, points, haut);
  db.prepare('insert into piece(path, classe, x, y, z, cap, recette, cadence, pause, etiquettes, maj, boost, longueur, chargement, gisement, ressource) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) '
    + 'on conflict(path) do update set classe = excluded.classe, x = excluded.x, y = excluded.y, z = excluded.z, cap = excluded.cap, recette = excluded.recette, '
    + 'cadence = excluded.cadence, pause = excluded.pause, etiquettes = excluded.etiquettes, maj = excluded.maj, boost = excluded.boost, '
    + 'longueur = excluded.longueur, chargement = excluded.chargement, gisement = excluded.gisement, ressource = excluded.ressource')
    .run(p, cls, l.x, l.y, l.z, pose.rotation ? pose.rotation.yaw : null, m && m.recipe ? m.recipe : null, m ? cadenceDe(m) : null,
      m ? (m.paused ? 1 : 0) : null, JSON.stringify(tags), 'journal ' + hhmm(), typeof boost === 'number' ? boost : null,
      voie && voie.length ? voie.length / 100 : null, chargement, gisement, ressource);
  db.prepare('delete from raccord where piece = ?').run(p);
  const ir = db.prepare('insert or replace into raccord(piece, nom, genre, sens, reseau, vers) values (?, ?, ?, ?, ?, ?)');
  const role = db.prepare('insert into role(classe, nom, sens) values (?, ?, ?) on conflict(classe, nom) do update set sens = excluded.sens');
  // lien ecrit aussi chez le voisin (sa ligne n'est pas relue) : les convoyeurs se parcourent de raccord en raccord
  const voisin = db.prepare('update raccord set vers = ? where piece = ? and nom = ?');
  for (const c of conns) {
    const genre = /tuyau/.test(c.direction) ? 'tuyau' : 'convoyeur', sens = SENS[c.direction] || c.direction;
    ir.run(p, c.name, genre, sens, c.network !== undefined ? c.network : null, c.to || null);
    role.run(cls, c.name, sens);
    if (c.to) voisin.run(p + '.' + c.name, actorOf(c.to), short(c.to));
  }
  for (const c of elec) {
    ir.run(p, c.nom, 'electricite', 'electricite', c.id, null);
    role.run(cls, c.nom, 'electricite');
    db.prepare('insert or ignore into circuit(id, composants, autres, a_verifier) values (?, null, null, 1)').run(c.id);
  }
  const rails = [];
  if (voie) {
    const iv = db.prepare('insert or ignore into voie(de, vers) values (?, ?)');
    for (const c of voie.connections || []) {
      const lies = (c.connections || []).map((x) => x.track + '.' + x.name);
      ir.run(p, c.name, 'voie', 'voie', voie.graph !== undefined ? voie.graph : null, lies[0] || null);
      role.run(cls, c.name, 'voie');
      for (const v of lies) { iv.run(...[p + '.' + c.name, v].sort()); rails.push({ name: c.name, direction: 'voie', to: v }); }
    }
  }
  for (const a of att) db.prepare('insert or replace into attache(piece, rail, genre) values (?, ?, ?)').run(p, a.rail, a.genre);
  return conns.concat(elec.map((c) => ({ name: c.nom, direction: 'electricite' })), rails);
}

// --- chargements de partie (journal du jeu) ------------------------------------------------------------------------------
// Utilisateur, 11/11/2026 : « passe a la rafale du chargement ». Au chargement d'une partie, le jeu repasse tous les
// batiments par AddBuildable (et le demontage de l'ancien monde par RemoveBuildable) : des dizaines de milliers
// d'evenements que le journal de l'agent capte (il s'installe au menu, avant le chargement) et deborde. Le journal du jeu
// (Saved/Logs/FactoryGame.log, heures en temps universel) note le chargement : « LogLoad: LoadMap:
// .../Persistent_Level?...loadgame=<sauvegarde>? » au debut, « Load map complete .../Persistent_Level » a la fin ; le retour
// au menu, « LoadMap: /Game/FactoryGame/Map/MenuScenes/ ». Le suivi ecarte les evenements de cette zone, puis recharge la
// base depuis la sauvegarde chargee, releve a la fin du chargement.
// ESSAI : FG_LOG designe un faux journal du jeu (essai sur une rafale simulee) ; sinon celui du jeu
const LOG_JEU = process.env.FG_LOG || path.join(process.env.LOCALAPPDATA || '', 'FactoryGame', 'Saved', 'Logs', 'FactoryGame.log');
const tLog = (s) => { const m = /^\[(\d{4})\.(\d\d)\.(\d\d)-(\d\d)\.(\d\d)\.(\d\d):(\d{3})\]/.exec(s); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6], +m[7]) : null; };
// lignes de chargement ajoutees au journal du jeu depuis la derniere lecture (position gardee dans la base ; nouveau
// journal a chaque lancement du jeu, reconnu a sa premiere date)
function lireLog(db) {
  let st;
  try { st = fs.statSync(LOG_JEU); } catch (e) { return []; }
  const fd = fs.openSync(LOG_JEU, 'r'), out = [];
  try {
    const tete = Buffer.alloc(4096), n0 = fs.readSync(fd, tete, 0, 4096, 0);
    // premiere ligne « Log file open, 11/10/26 21:54:09 » (la date de creation du fichier ne vaut rien : Windows la garde
    // quand un fichier est renomme puis recree sous le meme nom, ce que fait le jeu a chaque lancement)
    const m = /^﻿?Log file open, ([^\r\n]+)/.exec(tete.toString('utf8', 0, n0)); // le fichier commence par une marque d'ordre des octets
    const debut = m ? m[1].trim() : 'taille ' + Math.min(st.size, 4096);
    let off = Number(meta(db, 'log_offset') || 0);
    if (meta(db, 'log_debut') !== debut || off > st.size) { off = 0; meta(db, 'log_debut', debut); }
    while (off < st.size) {
      const buf = Buffer.alloc(Math.min(16 << 20, st.size - off)), n = fs.readSync(fd, buf, 0, buf.length, off);
      const cut = buf.lastIndexOf(0x0a, n - 1);
      if (cut < 0) break;
      for (const line of buf.toString('utf8', 0, cut).split('\n')) {
        if (line.indexOf('LoadMap') < 0) continue;
        const t = tLog(line);
        let x;
        if ((x = /LogLoad: LoadMap: \/Game\/FactoryGame\/Map\/GameLevel01\/Persistent_Level\?.*?loadgame=([^?\s"]+)/.exec(line))) out.push({ k: 'partie', t, nom: x[1] });
        else if (/LogLoad: LoadMap: \/Game\/FactoryGame\/Map\/MenuScenes\//.test(line)) out.push({ k: 'menu', t });
        else if (/Load map complete \/Game\/FactoryGame\/Map\/GameLevel01\/Persistent_Level/.test(line)) out.push({ k: 'fin', t });
      }
      off += cut + 1;
    }
    meta(db, 'log_offset', off);
  } finally { fs.closeSync(fd); }
  return out;
}
function trouverSauvegarde(nom) {
  const found = [];
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.toLowerCase() === (nom + '.sav').toLowerCase()) found.push({ p, t: fs.statSync(p).mtimeMs }); } };
  try { walk(SAVES); } catch (e) { return null; }
  return found.sort((a, b) => b.t - a.t)[0] || null;
}
const MARGE_CHARGEMENT = 20000; // ms apres « Load map complete » : fin de la rafale (au-dela, tant que les evenements se suivent a moins de 2 s)
const RAFALE = 300; // evenements de pose / retrait dans un seul releve du journal de l'agent : chargement probable

async function suivre() {
  // ESSAI : FG_AGENT designe un faux agent (module qui exporte call) ; sinon l'agent du jeu
  const { call } = require(process.env.FG_AGENT || './client');
  const db = open();
  let releveT = Number(meta(db, 'releve_t') || 0);
  if (!releveT) throw new Error('base vide : lancer d\'abord node base.js charger');
  const periode = 1000 * Number(opt('periode', 5));
  let seq = Number(meta(db, 'journal_seq') || 0);
  // Remplacements (utilisateur, 11/11/2026 : « des fois c'est pas aussi direct le rapprochement, je supprime 2 ou 3 pieces
  // que je remplace par 1 seule ») : retraits a traiter lus dans la base sans limite de temps, ajouts gardes FENETRE ms en
// memoire (montee de gamme : ajout juste avant le retrait), avec leurs voisins (pieces d'en face) ; une
  // piece ajoutee remplace les pieces retirees qui touchaient ses voisins, et de proche en proche les pieces retirees qui
  // leur etaient raccordees (chaine de 3 troncons remplacee par 1). Dans les deux ordres (montee de gamme : ajout avant
  // retrait). Deduit des raccords : note « probable ».
  const FENETRE = 10 * 60 * 1000;
  const added = new Map(); // path -> { t, voisins:Set(pieces) } ; ajouts recents, en memoire
  const purge = (now) => { for (const [k, v] of added) if (now - v.t > FENETRE) added.delete(k); };
  // retraits a traiter, lus dans la base, sans limite de temps (le 11/11/2026, la repose de l'acide de h3 est venue pres
  // d'une heure apres les retraits) : le delai est indique ; le suivi peut etre relance entre le retrait et la repose
  function removedRecent() {
    const m = new Map();
    for (const r of db.prepare('select path, etiquettes, retire_t from piece where retire_t is not null and traite is null').all()) {
      m.set(r.path, { t: r.retire_t, etiquettes: r.etiquettes || '[]', voisins: new Set(db.prepare('select vers from raccord where piece = ? and vers is not null').all(r.path).map((x) => actorOf(x.vers))) });
    }
    return m;
  }
  // Retraits a traiter gardes en memoire, mis a jour a chaque retrait du journal, relus dans la base au demarrage, apres
  // un rechargement et toutes les 5 min (traites a la main entre-temps). Relus a chaque appel jusqu'au 16/11/2026 : avec
  // 6 483 retraits en attente (une requete de raccords chacun), un chantier de 1 100 retraits croises avec 500 poses a mis
  // le suivi a plus de 20 min de retard (utilisateur : « comment ca se fait que la base a autant de retard ? »).
  let removed = removedRecent(), removedT = Date.now();
  function groupFor(newPath) {
    const a = added.get(newPath);
    if (!a) return [];
    if (Date.now() - removedT > 5 * 60000) { removed = removedRecent(); removedT = Date.now(); }
    const group = new Set(), queue = [];
    for (const [r, v] of removed) if ([...v.voisins].some((x) => a.voisins.has(x))) { group.add(r); queue.push(r); }
    while (queue.length) {
      const r = queue.shift();
      for (const x of removed.get(r).voisins) if (removed.has(x) && !group.has(x)) { group.add(x); queue.push(x); }
    }
    return [...group];
  }
  function noteReplacement(newPath, t) {
    const group = groupFor(newPath);
    const known = new Set(db.prepare('select ancien from remplacement where nouveau = ?').all(newPath).map((r) => r.ancien));
    const fresh = group.filter((r) => !known.has(r));
    if (!fresh.length) return;
    for (const r of fresh) db.prepare('insert into remplacement(t, ancien, nouveau, etiquettes) values (?, ?, ?, ?)').run(t, r, newPath, removed.get(r).etiquettes);
    const all = [...known, ...fresh], tags = [...new Set(all.flatMap((r) => { const v = removed.get(r); return v ? JSON.parse(v.etiquettes || '[]') : []; }))];
    const delai = Math.round((t - Math.min(...all.map((r) => (removed.get(r) || { t }).t))) / 60000);
    console.log(hhmm(t), 'remplacement probable :', all.length, 'piece' + (all.length > 1 ? 's' : ''), '(' + all.map(short).join(', ') + ') ->', short(newPath)
      + (delai > 0 ? ' ; retrait il y a ' + delai + ' min' : '')
      + (tags.length ? ' ; etiquettes perdues en jeu : ' + JSON.stringify(tags) : ''));
  }
  // zone d'un chargement de partie : evenements ecartes de debut - 1 s a fin + MARGE (et tant qu'ils se suivent a moins de
  // 2 s) ; bloque : base d'un autre monde (sauvegarde chargee introuvable), plus rien n'est applique jusqu'a un rechargement
  let zone = null, bloque = false, tenues = 0;
  const dansZone = (t) => zone && t >= zone.debut - 1000 && (zone.fin === null || t <= zone.fin + MARGE_CHARGEMENT || (zone.dernier && t - zone.dernier < 2000));
  function noterChargement(ev) {
    if (!ev.t || ev.t <= releveT) return; // deja dans le releve
    if (ev.k === 'menu') {
      if (!zone) zone = { debut: ev.t, fin: null, nom: null, ecartes: 0 };
      meta(db, 'base_perimee', 'partie quittee pour le menu a ' + hhmm(ev.t));
      console.log(hhmm(ev.t), 'retour au menu du jeu : evenements ecartes jusqu\'au prochain chargement');
    } else if (ev.k === 'partie') {
      if (!zone) zone = { debut: ev.t, fin: null, nom: ev.nom, ecartes: 0 }; else { zone.nom = ev.nom; zone.fin = null; }
      meta(db, 'base_perimee', 'chargement de ' + ev.nom + ' a ' + hhmm(ev.t));
      console.log(hhmm(ev.t), 'chargement de la partie', ev.nom, ': rafale du jeu ecartee');
    } else if (ev.k === 'fin' && zone && zone.nom) { zone.fin = ev.t; console.log(hhmm(ev.t), 'partie chargee'); }
  }
  // fin de la rafale : base rechargee depuis la sauvegarde chargee, releve a la fin du chargement
  function recharger() {
    const fin = Math.max(zone.fin + MARGE_CHARGEMENT, (zone.dernier || 0) + 1);
    const f = trouverSauvegarde(zone.nom);
    console.log(hhmm(), zone.ecartes, 'evenements du chargement ecartes');
    if (!f) {
      meta(db, 'base_perimee', 'sauvegarde chargee ' + zone.nom + ' introuvable : node base.js charger <fichier> --releve ' + fin);
      console.log(hhmm(), 'ATTENTION : sauvegarde', zone.nom, 'introuvable dans', SAVES, ': base perimee, suivi bloque jusqu\'a node base.js charger <fichier> --releve', fin);
      bloque = true; zone = null; return;
    }
    console.log(hhmm(), 'rechargement de la base depuis', path.basename(f.p), '(releve a la fin du chargement,', hhmm(fin) + ')');
    const r = spawnSync(process.execPath, [__filename, 'charger', f.p, '--releve', String(fin)], { stdio: 'inherit' });
    if (r.status !== 0) { meta(db, 'base_perimee', 'rechargement depuis ' + path.basename(f.p) + ' en echec'); bloque = true; zone = null; return; }
    releveT = Number(meta(db, 'releve_t')); seq = 0; added.clear(); zone = null;
    removed = removedRecent(); removedT = Date.now();
  }
  console.log(hhmm(), 'suivi du journal depuis l\'evenement', seq, '; releve du', new Date(releveT).toLocaleString('fr-FR'));
  for (;;) {
    // base rechargee a la main pendant le suivi (base.js charger) : on repart de son releve
    const rt = Number(meta(db, 'releve_t') || 0);
    if (rt !== releveT) { releveT = rt; seq = Number(meta(db, 'journal_seq') || 0); bloque = false; zone = null; added.clear(); removed = removedRecent(); removedT = Date.now(); console.log(hhmm(), 'base rechargee : releve du', new Date(releveT).toLocaleString('fr-FR')); }
    for (const ev of lireLog(db)) noterChargement(ev);
    let j;
    try { j = await call('changes', seq, 2000); } catch (e) { console.log(hhmm(), 'agent injoignable :', e.message.slice(0, 80)); await sleep(periode * 2); continue; }
    if (j.seq < seq) { console.log(hhmm(), 'ATTENTION : journal de l\'agent remis a zero (agent relance) : changements faits entre-temps perdus ; recharger depuis une sauvegarde plus recente'); seq = 0; meta(db, 'journal_seq', 0); continue; }
    if (seq > 0 && j.first !== null && j.first > seq + 1 && !zone) console.log(hhmm(), 'ATTENTION :', j.first - seq - 1, 'evenements perdus (journal plein) : recharger depuis une sauvegarde');
    // rafale sans ligne de chargement (journal du jeu ecrit en retard) : retenue quelques releves avant d'etre appliquee
    const poses = j.events.filter((e) => e.t >= releveT && /^(bati|rail)[+-]$/.test(e.k) && !dansZone(e.t)).length;
    if (!zone && !bloque && poses >= RAFALE && tenues < 6) {
      if (!tenues) console.log(hhmm(), poses, 'poses ou retraits d\'un coup : chargement de partie ? evenements retenus en attendant le journal du jeu');
      tenues++; await sleep(periode); continue;
    }
    if (tenues && !zone) console.log(hhmm(), 'aucun chargement note par le jeu : evenements appliques');
    tenues = 0;
    const relues = new Set(); // pieces relues en jeu dans ce lot
    for (const e of j.events) {
      seq = e.s;
      if (e.t < releveT) continue; // deja dans la sauvegarde
      if (bloque) continue;
      if (dansZone(e.t)) { zone.dernier = Math.max(zone.dernier || 0, e.t); zone.ecartes++; continue; }
      db.prepare('insert or replace into journal(seq, t, genre, piece, x, i) values (?, ?, ?, ?, ?, ?)')
        .run(e.s, e.t, e.k, e.p || null, e.x === undefined ? null : JSON.stringify(e.x), e.i === undefined ? null : e.i);
      // indicateurs de debit : poses et retires par le jeu avec leurs tuyaux, pas des pieces
      if ((e.p && SANS_SUIVI.test(e.p)) || (typeof e.x === 'string' && SANS_SUIVI.test(e.x))) continue;
      try {
        purge(e.t);
        if ((e.k === 'bati+' || e.k === 'rail+') && e.p) {
          const conns = await relirePiece(db, call, e.p);
          relues.add(e.p);
          added.set(e.p, { t: e.t, voisins: new Set(conns.map((c) => c.to).filter(Boolean).map(actorOf)) });
          console.log(hhmm(e.t), 'ajout :', short(e.p), '(' + conns.length + ' raccords)');
          noteReplacement(e.p, e.t);
        } else if ((e.k === 'bati-' || e.k === 'rail-') && e.p) {
          // etiquettes lues par l'accroche au moment du retrait, a defaut celles de la base
          const row = db.prepare('select etiquettes from piece where path = ?').get(e.p);
          const etiquettes = Array.isArray(e.x) ? JSON.stringify(e.x) : row ? row.etiquettes : '[]';
          const voisins = new Set(db.prepare('select vers from raccord where piece = ? and vers is not null').all(e.p).map((x) => actorOf(x.vers)));
          added.delete(e.p);
          // gardee, marquee retiree (a traiter par un agent) ; ses raccords restent (voisins au moment du retrait), ceux
          // des voisins sont liberes comme en jeu
          tx(db, () => {
            // son reseau de fluide ou son circuit peut etre coupe en deux : a verifier
            for (const n of db.prepare("select distinct genre, reseau from raccord where piece = ? and reseau is not null and genre in ('tuyau', 'electricite')").all(e.p)) {
              db.prepare(n.genre === 'tuyau' ? 'update reseau set a_verifier = 1 where id = ?' : 'update circuit set a_verifier = 1 where id = ?').run(n.reseau);
            }
            // intervalle sur l'index raccord_vers (« like ? || '.%' » le parcourait en entier : 4,3 s par retrait sur
            // 141 752 raccords, 16/11/2026) : connecteurs de la piece = chemins de e.p + '.' a e.p + '/' exclu
            db.prepare('update raccord set vers = null where vers >= ? and vers < ?').run(e.p + '.', e.p + '/');
            // voies : ses liaisons de rail et son rattachement disparaissent avec elle
            db.prepare('delete from voie where (de >= ? and de < ?) or (vers >= ? and vers < ?)').run(e.p + '.', e.p + '/', e.p + '.', e.p + '/');
            db.prepare('delete from attache where piece = ?').run(e.p);
            const known = db.prepare('select 1 from piece where path = ?').get(e.p);
            if (known) db.prepare('update piece set retire_t = ?, traite = null, etiquettes = ?, maj = ? where path = ?').run(e.t, etiquettes, 'journal ' + hhmm(), e.p);
            else db.prepare('insert into piece(path, classe, etiquettes, retire_t, maj) values (?, ?, ?, ?, ?)').run(e.p, classOf(e.p), etiquettes, e.t, 'journal ' + hhmm());
          });
          removed.set(e.p, { t: e.t, etiquettes, voisins });
          console.log(hhmm(e.t), 'retrait :', short(e.p), etiquettes !== '[]' ? '(etiquettes ' + etiquettes + ')' : '');
          // ajout deja vu qui touche les memes voisins (montee de gamme : le jeu pose la nouvelle piece d'abord)
          for (const [a, v] of added) if ([...voisins].some((x) => v.voisins.has(x)) || v.voisins.has(e.p)) noteReplacement(a, e.t);
        } else if ((e.k === 'recette' || e.k === 'cadence') && e.p) {
          const m = await call('machine', e.p);
          db.prepare('update piece set recette = ?, cadence = ?, pause = ?, maj = ? where path = ?').run(m.recipe || null, cadenceDe(m), m.paused ? 1 : 0, 'journal ' + hhmm(), e.p);
          console.log(hhmm(e.t), e.k + ' :', short(e.p), '->', e.k === 'recette' ? short(m.recipe) : Math.round(cadenceDe(m) * 100) + ' %');
        } else if (e.k === 'fluide+' && e.p) {
          // tuyau pose : deja relu a son bati+ du meme lot
          if (!relues.has(e.p)) await relirePiece(db, call, e.p);
        } else if (e.k === 'fusion-fluide' && Array.isArray(e.x)) {
          for (const id of e.x) db.prepare('update reseau set a_verifier = 1 where id = ?').run(id);
          console.log(hhmm(e.t), 'fusion des reseaux de fluide', e.x.join(' et '), '(a verifier)');
        } else if (e.k === 'leger-' && typeof e.x === 'string' && e.i !== undefined) {
          // piece legere retiree : classe et numero d'instance
          db.prepare('delete from leger where classe = ? and idx = ?').run(short(e.x), e.i);
        } else if (e.k === 'leger+' && typeof e.x === 'string' && e.i !== undefined) {
          // piece legere posee : position notee par l'accroche (agent d'apres le 11/11/2026), sinon inconnue jusqu'au
          // prochain chargement de la base
          if (e.l && e.l.x !== undefined) db.prepare('insert or replace into leger(classe, idx, x, y, z, cap) values (?, ?, ?, ?, ?, ?)').run(short(e.x), e.i, e.l.x, e.l.y, e.l.z, e.l.yaw || 0);
          else meta(db, 'leger_sans_position', Number(meta(db, 'leger_sans_position') || 0) + 1);
        } else if (e.k === 'quai-mode' && e.p) {
          db.prepare('update piece set chargement = ?, maj = ? where path = ?').run(e.x ? 1 : 0, 'journal ' + hhmm(), e.p);
          console.log(hhmm(e.t), 'plateforme', short(e.p), '->', e.x ? 'chargement' : 'dechargement');
        } else if (e.k === 'etiquettes' && e.p && Array.isArray(e.x)) {
          // etiquettes remplacees apres la pose (agent tags : lignes du plan, modules) ; sans bruit dans le suivi
          db.prepare('update piece set etiquettes = ?, maj = ? where path = ?').run(JSON.stringify(e.x), 'journal ' + hhmm(), e.p);
        } else if ((e.k === 'cable+' || e.k === 'cable-') && e.p && typeof e.x === 'string') {
          // liaison electrique entre deux connecteurs : cable (AFGBuildableWire::Connect appelle ConnectComponents, lu dans
          // le code du jeu le 11/11/2026) ou liaison cachee ; les circuits des deux bouts peuvent fusionner ou se couper
          const [de, vers] = [e.p, e.x].sort();
          if (e.k === 'cable+') db.prepare('insert or ignore into cable(de, vers, piece) values (?, ?, null)').run(de, vers);
          else db.prepare('delete from cable where de = ? and vers = ?').run(de, vers);
          const ids = [];
          for (const c of [de, vers]) {
            const r = db.prepare("select reseau from raccord where piece = ? and nom = ? and genre = 'electricite'").get(actorOf(c), short(c));
            if (r && r.reseau !== null) { ids.push(r.reseau); db.prepare('update circuit set a_verifier = 1 where id = ?').run(r.reseau); }
          }
          console.log(hhmm(e.t), e.k === 'cable+' ? 'liaison electrique :' : 'liaison electrique retiree :', short(actorOf(de)), '-', short(actorOf(vers)),
            ids.length ? '(circuit' + (new Set(ids).size > 1 ? 's ' : ' ') + [...new Set(ids)].join(' et ') + ' a verifier)' : '');
        }
      } catch (err) { console.log(hhmm(e.t), e.k, short(e.p), ': non applique (' + err.message.slice(0, 80) + ')'); }
    }
    try { meta(db, 'journal_seq', seq); meta(db, 'suivi_t', Date.now()); } catch (err) { console.log(hhmm(), 'base occupee :', err.message.slice(0, 80)); }
    if (zone && zone.fin && Date.now() > Math.max(zone.fin + MARGE_CHARGEMENT, (zone.dernier || 0) + 5000)) { recharger(); continue; }
    if (j.events.length < 2000) await sleep(periode); // journal plein a lire : sans attendre
  }
}

// Pieces retirees a traiter : heure, etiquettes, remplacement probable, fichiers d'etat qui les citent encore (ce qu'un
// agent doit mettre a jour : etats des plans, etiquettes a reporter sur la nouvelle piece)
function aTraiter() {
  const db = open();
  const rows = db.prepare('select path, classe, etiquettes, retire_t from piece where retire_t is not null and traite is null order by retire_t').all();
  if (!rows.length) { console.log('aucune piece retiree a traiter'); return []; }
  const states = fs.readdirSync(__dirname).filter((f) => /-state\.json$/.test(f)).map((f) => ({ f, txt: fs.readFileSync(path.join(__dirname, f), 'utf8') }));
  const out = rows.map((r) => {
    const nouveaux = db.prepare('select nouveau from remplacement where ancien = ? and traite is null').all(r.path).map((x) => x.nouveau);
    const encore = nouveaux.filter((n) => db.prepare('select 1 from piece where path = ? and retire_t is null').get(n));
    return { piece: r.path, classe: r.classe, retire: new Date(r.retire_t).toLocaleString('fr-FR'), etiquettes: JSON.parse(r.etiquettes || '[]'),
      remplacee_par: encore, etats: states.filter((s) => s.txt.includes(short(r.path))).map((s) => s.f) };
  });
  if (argv.includes('--json')) { console.log(JSON.stringify(out, null, 1)); return out; }
  console.log(out.length, 'piece' + (out.length > 1 ? 's' : ''), 'retiree' + (out.length > 1 ? 's' : ''), 'a traiter :');
  for (const o of out) {
    console.log('  ' + o.retire + '  ' + short(o.piece) + (o.etiquettes.length ? '  etiquettes ' + JSON.stringify(o.etiquettes) : '  sans etiquette'));
    if (o.remplacee_par.length) console.log('      remplacement probable par ' + o.remplacee_par.map(short).join(', '));
    if (o.etats.length) console.log('      citee dans ' + o.etats.join(', '));
  }
  return out;
}
// Marque des pieces retirees comme traitees (--par <agent>), ou toutes (--tout) ; --purger : les efface de la base
function traite() {
  const db = open();
  const par = opt('par', 'agent') + ' ' + new Date().toLocaleString('fr-FR');
  const ids = argv.slice(1).filter((a, i, l) => !a.startsWith('--') && l[i - 1] !== '--par');
  const targets = argv.includes('--tout') ? db.prepare('select path from piece where retire_t is not null and traite is null').all().map((r) => r.path)
    : ids.map((a) => (a.includes('/') ? a : LV + 'Persistent_Level:PersistentLevel.' + a.replace(/^Persistent_Level:PersistentLevel\./, '')));
  let n = 0;
  tx(db, () => {
    for (const p of targets) {
      n += db.prepare('update piece set traite = ? where path = ? and retire_t is not null').run(par, p).changes;
      db.prepare('update remplacement set traite = ? where ancien = ?').run(par, p);
      if (argv.includes('--purger')) {
        db.prepare('delete from raccord where piece = ?').run(p);
        db.prepare('delete from piece where path = ? and retire_t is not null').run(p);
        db.prepare("delete from memo where cle like '%:' || ?").run(p);
      }
    }
  });
  console.log(n, 'piece' + (n > 1 ? 's' : ''), 'marquee' + (n > 1 ? 's' : ''), 'traitee' + (n > 1 ? 's' : ''), '(' + par + ')' + (argv.includes('--purger') ? ', effacees de la base' : ''));
}

// Pieces posees ou retirees recemment (utilisateur, 12/11/2026 : « regarde comment j'ai fait » apres un repartiteur 2/3 -
// 1/3 pose a la main ; « c'est pas la procedure, normalement ces pieces sont en base ») : journal des changements des
// --minutes dernieres minutes (60), pieces posees sans etiquette plan: (posees a la main) et pieces retirees (par le
// joueur ou par un agent : le journal ne le dit pas), avec position et raccords (piece d'en face) ; --classe <motif> :
// filtre sur la classe ; --json
function joueur() {
  const db = open();
  const minutes = Number(opt('minutes', '60')), re = opt('classe') ? new RegExp(opt('classe'), 'i') : null;
  const tmax = db.prepare('select max(t) m from journal').get().m || Date.now();
  const ev = db.prepare("select t, genre, piece from journal where t >= ? and genre in ('bati+', 'bati-') order by seq").all(tmax - minutes * 60000);
  const out = [], vus = new Set();
  for (const e of ev) {
    if (!e.piece || vus.has(e.genre + e.piece)) continue;
    vus.add(e.genre + e.piece);
    const p = db.prepare('select classe, x, y, z, cap, etiquettes, retire_t from piece where path = ?').get(e.piece);
    const et = p && p.etiquettes ? JSON.parse(p.etiquettes) : [];
    if (e.genre === 'bati+' && et.some((t) => /^plan:/.test(t))) continue; // pose par un script de l'agent
    if (re && !re.test(short(e.piece))) continue;
    const r = db.prepare('select nom, vers from raccord where piece = ?').all(e.piece);
    out.push({ t: new Date(e.t).toLocaleTimeString('fr-FR'), genre: e.genre === 'bati+' ? 'pose' : 'retrait', piece: e.piece,
      pos: p ? [p.x, p.y, p.z].map(Math.round) : null, cap: p ? Math.round(p.cap) : null, retiree: !!(p && p.retire_t), etiquettes: et,
      raccords: r.map((x) => x.nom + (x.vers ? '>' + short(actorOf(x.vers)) + '.' + short(x.vers) : '(libre)')) });
  }
  if (argv.includes('--json')) { console.log(JSON.stringify(out, null, 1)); return out; }
  console.log(out.length, 'piece(s) posee(s) a la main ou retiree(s) depuis', minutes, 'min (dernier evenement', new Date(tmax).toLocaleTimeString('fr-FR') + ')');
  for (const o of out) {
    console.log('  ' + o.t, o.genre.padEnd(7), short(o.piece).padEnd(50), o.pos ? o.pos.join(',') : '', o.cap != null ? 'cap ' + o.cap : '', o.retiree && o.genre === 'pose' ? '(retiree depuis)' : '',
      o.etiquettes.length ? JSON.stringify(o.etiquettes) : '');
    if (o.raccords.length) console.log('      ' + o.raccords.join(' '));
  }
  return out;
}

function etat() {
  if (!exists()) { console.log('base absente : node base.js charger'); return; }
  const db = open();
  const n = (t) => db.prepare('select count(*) c from ' + t).get().c;
  console.log('releve :', meta(db, 'releve_source'), 'du', new Date(Number(meta(db, 'releve_t'))).toLocaleString('fr-FR'), '(' + meta(db, 'releve_objets') + ' objets)');
  console.log('pieces', n('piece'), '; raccords', n('raccord'), '; reseaux de fluide', n('reseau'), '(' + db.prepare('select count(*) c from reseau where a_verifier = 1').get().c + ' a verifier) ; gares', n('gare'));
  console.log('circuits', n('circuit'), '(' + db.prepare('select count(*) c from circuit where a_verifier = 1').get().c + ' a verifier) ; liaisons electriques', n('cable'));
  console.log('liaisons de voie', n('voie'), '; rattachements aux rails', n('attache'), '; trains (sauvegarde)', n('train'));
  console.log('roles appris', n('role'), '; recettes', n('recette'), '; evenements appliques', n('journal'), '; remplacements', n('remplacement'));
  console.log('pieces retirees a traiter :', db.prepare('select count(*) c from piece where retire_t is not null and traite is null').get().c,
    '; traitees gardees :', db.prepare('select count(*) c from piece where retire_t is not null and traite is not null').get().c);
  if (meta(db, 'base_perimee')) console.log('ATTENTION : base perimee :', meta(db, 'base_perimee'));
  const s = meta(db, 'suivi_t');
  console.log('suivi :', s ? 'dernier passage ' + new Date(Number(s)).toLocaleTimeString('fr-FR') + ', evenement ' + meta(db, 'journal_seq') : 'jamais lance');
}

// extracteurs sans ressource connue (base chargee agent arrete, ou d'avant le 14/11/2026) : gisement et ressource lus en jeu
async function gisements() {
  const db = open();
  const { call } = require('./client');
  await call('ping');
  const rows = db.prepare('select path, classe from piece where retire_t is null and ressource is null').all().filter((r) => EXTRACTEUR.test(r.classe));
  console.log(hhmm(), rows.length, 'extracteurs sans ressource connue');
  let n = 0;
  for (const r of rows) {
    let g = null;
    try { const d = await call('dump', r.path, 1, 1, ['mExtractableResource']); if (d.mExtractableResource && d.mExtractableResource !== 'None') g = d.mExtractableResource; } catch (e) { g = null; }
    if (!g) continue;
    const res = await ressourceGisement(db, call, g);
    db.prepare('update piece set gisement = ?, ressource = ? where path = ?').run(g, res, r.path);
    if (res) n++;
  }
  console.log(hhmm(), n, 'ressources ecrites ;', db.prepare('select count(*) c from gisement').get().c, 'gisements connus');
  for (const b of db.prepare("select ressource, count(*) n from piece where retire_t is null and gisement is not null group by ressource order by n desc").all()) console.log('  ', String(b.ressource).padEnd(28), b.n);
}

// module (essais) : lecture du journal du jeu
module.exports = { lireLog, tLog, trouverSauvegarde, LOG_JEU };

if (require.main === module) (async () => {
  if (cmd === 'charger') await charger();
  else if (cmd === 'suivre') await suivre();
  else if (cmd === 'etat') etat();
  else if (cmd === 'a-traiter') aTraiter();
  else if (cmd === 'traite') traite();
  else if (cmd === 'joueur') joueur();
  else if (cmd === 'gisements') await gisements();
  else throw new Error('usage : node base.js charger [<sauvegarde>] | suivre [--periode s] | etat | a-traiter [--json] | traite <piece...>|--tout [--par <agent>] [--purger] | joueur [--minutes n] [--classe motif] [--json] | gisements');
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
