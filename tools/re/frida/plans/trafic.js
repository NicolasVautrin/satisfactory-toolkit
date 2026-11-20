// Chantier de voie : plus d'arret du trafic (utilisateur, 15/11/2026 : « juste demonter les rails ca suffit, les signaux
// joueront leur role ») ; seuls les trains poses sur le lot sont releves et demontes (phase demonte). L'arret complet
// reste la procedure d'un incident (train deraille).
// Trafic pendant un incident ou un chantier de voie (regles de l'utilisateur) :
//  1. arret : TOUT le trafic en manuel avant de toucher a une voie ou a un train deraille (27 et 29/10/2026 : « t'as
//     oublie de foutre le trafic en manuel ») ; trains notes dans trafic-<chantier>-state.json.
//  2. demonte : un train sur les rails du lot (ou deraille) est releve dans trains-demontes-state.json (vehicules, horaire,
//     nom) puis demonte, jamais relance pour qu'il degage (28/10/2026).
//  3. chantier, puis les trains releves sont reposes EN MANUEL : trains.js tournee <gare> --manuel (--au-dechargement si
//     la gare de chargement est occupee par un train de la tournee).
//  4. reprise : refusee tant qu'un train releve pour ce chantier n'est pas repose (utilisateur, 01/11/2026 : « avant de
//     repasser les trains en auto, il faut reposer les trains que tu as sorti », « corrige la procedure ») ; remet en
//     automatique les trains notes a l'arret et ceux reposes pour le chantier.
// node trafic.js arret <chantier> | demonte <chantier> <train> | reprise <chantier> [--sans-attendre] | etat <chantier>
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short } = require('./client');

const [phase, chantier, trainRef] = process.argv.slice(2);
const FILE = path.join(__dirname, 'trafic-' + chantier + '-state.json');
const DEMONTES = path.join(__dirname, 'trains-demontes-state.json');
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const lire = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const ecrire = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 1) + '\n');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// trains releves pour ce chantier, et ceux de meme nom presents en jeu (reposes)
async function releves(all) {
  const d = lire(DEMONTES, { trains: [] }).trains.filter((x) => x.chantier === chantier);
  return d.map((x) => ({ nom: x.train.name, repose: all.find((t) => t.name === x.train.name && !d.some((y) => y.train.path === t.path)) }));
}

const PH = {
  async arret() {
    const st = lire(FILE, { manuel: [] });
    const all = await call('trains', {});
    const auto = all.filter((t) => t.selfDriving);
    for (const t of auto) if (!st.manuel.some((p) => p.path === t.path)) st.manuel.push({ path: t.path, name: t.name });
    ecrire(FILE, st);
    for (const t of auto) {
      await call('trainSelfDriving', t.path, false);
      console.log(t.name.padEnd(34), 'manuel |', t.status.replace('TS_', ''), t.error.replace('SDLE_', ''), Math.round(t.speed), 'km/h');
    }
    const left = (await call('trains', {})).filter((t) => t.selfDriving);
    console.log(auto.length, 'train(s) passe(s) en manuel ;', left.length ? 'ENCORE EN AUTO : ' + left.map((t) => t.name).join(', ') : 'plus aucun en automatique');
  },

  async demonte() {
    if (!trainRef) throw new Error('train a demonter manquant');
    const all = await call('trains', {});
    const t = all.find((x) => x.path === trainRef || x.path === PREFIX + trainRef || x.name === trainRef || x.vehicles.some((v) => v.path === trainRef || v.path === PREFIX + trainRef));
    if (!t) throw new Error('train introuvable : ' + trainRef);
    if (t.selfDriving) throw new Error(t.name + ' en automatique : node trafic.js arret ' + chantier + ' d\'abord');
    const d = lire(DEMONTES, { trains: [] });
    if (!d.trains.some((x) => x.train.path === t.path)) {
      d.trains.push({ date: new Date().toISOString(), chantier, train: t });
      ecrire(DEMONTES, d);
      console.log('releve', t.name, t.vehicles.length, 'vehicules, horaire', t.timetable ? t.timetable.stops.map((s) => s.station.name).join(' -> ') : 'aucun');
    }
    for (const v of t.vehicles) {
      try { await call('dismantle', v.path, true); console.log('demonte', short(v.path)); } catch (e) { console.log(short(v.path), ':', e.message.slice(0, 100)); }
    }
    await sleep(2500);
    const left = (await call('trains', {})).filter((x) => x.path === t.path || x.vehicles.some((v) => t.vehicles.some((w) => w.path === v.path)));
    console.log(left.length ? 'RESTE ' + left.map((x) => x.name + ' ' + x.vehicles.length).join(', ') : t.name + ' : plus aucun vehicule');
  },

  async etat() {
    const all = await call('trains', {});
    const st = lire(FILE, { manuel: [] });
    for (const r of await releves(all)) console.log('releve', r.nom.padEnd(30), r.repose ? 'repose (' + (r.repose.selfDriving ? 'auto' : 'manuel') + ')' : 'PAS ENCORE REPOSE');
    console.log(st.manuel.length, 'train(s) notes a l\'arret ;', all.filter((t) => t.selfDriving).length, 'en automatique');
  },

  async reprise() {
    const all = await call('trains', {});
    const r = await releves(all);
    const manque = r.filter((x) => !x.repose);
    // --sans-attendre : les gares de la tournee du train releve sont occupees par des trains a l'arret (utilisateur,
    // 15/11/2026 : « redemarre le trafic et attends que les gares soient libres ») ; le train est repose ensuite, en auto
    if (manque.length && process.argv.includes('--sans-attendre')) console.log('a reposer quand une gare de sa tournee sera libre :', manque.map((x) => x.nom).join(', '));
    else if (manque.length) throw new Error('reprise refusee : trains releves pas encore reposes (trains.js tournee <gare> --manuel) : ' + manque.map((x) => x.nom).join(', '));
    const st = lire(FILE, { manuel: [] });
    const cibles = st.manuel.map((p) => all.find((t) => t.path === p.path)).filter(Boolean).concat(r.map((x) => x.repose).filter(Boolean));
    const vus = new Set();
    for (const t of cibles) {
      if (vus.has(t.path)) continue;
      vus.add(t.path);
      if (!t.timetable) { console.log(t.name, ': sans horaire, laisse en manuel'); continue; }
      await call('trainSelfDriving', t.path, true);
      console.log(t.name.padEnd(34), 'auto');
    }
    for (const p of st.manuel) if (!all.some((t) => t.path === p.path)) console.log(p.name, ': absent (demonte et repose sous un autre chemin)');
    console.log(vus.size, 'train(s) remis en automatique');
  },
};

if (!chantier || !PH[phase]) { console.error('usage : node trafic.js <arret|demonte|reprise|etat> <chantier> [train]'); process.exit(2); }
PH[phase]().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
