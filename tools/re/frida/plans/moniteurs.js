// Fenetre de la moyenne des moniteurs de debit (utilisateur, 02/11/2026 : « 10 min, tous », puis « tu dois etre capable
// de le faire si je te decris quel monitor je veux regler »). Le jeu la fixe a 60 s (AFGBuildableConveyorMonitor, lu dans
// Ghidra) : SetupMonitorData decoupe le temps en tranches dont la duree vient de la vitesse du convoyeur (2 s sur un Mk6)
// et garde 60 s / duree + 1 tranches ; UpdatePassedTimeAndItems passe a la tranche suivante quand
// mTimePerAverageSectionFromBeltSpeed est atteinte ; CalculateItemsPerMinute moyenne les tranches completes (duree egale a
// celle-ci a 0,02 s pres). On allonge (ou raccourcit) donc la tranche sans toucher au nombre de tranches (aucun tableau a
// redimensionner) : fenetre = (mNumAverageSections - 1) x duree. Les tranches deja remplies ne comptent plus, la moyenne
// se refait sur la nouvelle fenetre (confiance a 100 % au bout de la fenetre).
// Le jeu remet 60 s au chargement de la partie, a la reconstruction de la chaine de convoyeurs (convoyeur pose ou demonte
// sur la ligne) et a la remise a zero du moniteur (PlayerResetMonitorData -> SetupMonitorData) : relancer ce script sans
// argument, il rend a chaque moniteur sa fenetre retenue dans plans/moniteurs-state.json.
// usage :
//   node moniteurs.js                          fenetres retenues (defaut + reglages par moniteur), a relancer apres un chargement
//   node moniteurs.js <minutes>                nouvelle fenetre par defaut (moniteurs sans reglage propre)
//   node moniteurs.js <minutes> --cible=a,b    fenetre de ces moniteurs (nom ou numero), retenue pour eux
//   node moniteurs.js --etat [--cible=a,b]     lecture seule : debit, fenetre, etiquettes, et ce qu'il y a en amont et en aval
//                                              de la ligne (machine et recette, gare, contenu d'un stockage) pour les reconnaitre
const fs = require('fs');
const path = require('path');
const { call } = require('./client');
const FILE = path.join(__dirname, 'moniteurs-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { defaut: 10, par: {} };
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const MIN = args[0] == null ? null : Number(args[0]), ETAT = process.argv.includes('--etat');
const CIBLES = ((process.argv.find((a) => a.startsWith('--cible=')) || '').split('=')[1] || '').split(',').filter(Boolean);
const CHAMPS = ['mTimePerAverageSectionFromBeltSpeed', 'mNumAverageSections', 'mCalculatedItemsPerMinute', 'mConfidence', 'mConveyorBase'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// l'hote ne traite qu'un appel a la fois (veilles en fond) : un appel refuse est repris
async function retry(...a) {
  for (let i = 0; ; i++) {
    try { return await call(...a); } catch (e) { if (i >= 5) throw e; await sleep(2000); }
  }
}
const pos = (l) => Math.round(l.x / 100) + ',' + Math.round(l.y / 100) + ',' + Math.round(l.z / 100);
const court = (p) => String(p).split('.').pop().replace(/^(Build_|Recipe_|Desc_)/, '').replace(/_C(_\d+)?$/, '$1');
// Bout de la ligne : de connecteur en connecteur, a travers convoyeurs et ascenseurs, et a travers un repartiteur (vers
// l'amont) ou un fusionneur (vers l'aval) qui n'a qu'un passage raccorde ; s'arrete au premier autre batiment
async function bout(conn, aval) {
  for (let k = 0; k < 400; k++) {
    const next = (await retry('dump', conn, 1, 1, ['mConnectedComponent'])).mConnectedComponent;
    if (!next) return 'bout libre';
    const owner = next.slice(0, next.lastIndexOf('.')), cls = owner.split('.').pop();
    if (/ConveyorBelt|ConveyorLift/.test(cls)) { conn = owner + '.' + (aval ? 'ConveyorAny1' : 'ConveyorAny0'); continue; }
    const suite = (await retry('connections', owner)).filter((c) => c.connected && c.direction === (aval ? 'output' : 'input') && c.name !== next.split('.').pop());
    if (/Splitter|Merger/.test(cls) && suite.length === 1) { conn = owner + '.' + suite[0].name; continue; }
    return decrire(owner, suite.length);
  }
  return 'ligne de plus de 400 pieces';
}
async function decrire(owner, branches) {
  const cls = owner.split('.').pop();
  const d = await retry('dump', owner, 1, 1, ['mCurrentRecipe', 'mStorageInventory', 'mStationDockingMaster']).catch(() => ({}));
  let s = court(cls).replace(/_\d+$/, '') + ' @' + pos((await retry('pose', owner)).location);
  if (d.mCurrentRecipe) s += ' (' + court(d.mCurrentRecipe) + ')';
  if (d.mStationDockingMaster) s += ' gare ' + (await retry('dump', d.mStationDockingMaster, 1, 1, ['mStationName'])).mStationName;
  if (d.mStorageInventory) {
    const inv = JSON.stringify(await retry('dump', d.mStorageInventory, 3, 60, ['mInventoryStacks']));
    s += ' [' + ([...new Set(inv.match(/Desc_\w+?_C/g) || [])].map(court).join(' ') || 'vide') + ']';
  }
  if (/Splitter|Merger/.test(cls)) s += ' ' + branches + ' branches';
  return s;
}
const tags = async (p) => { try { return (await retry('tags', p)).tags || []; } catch (e) { return []; } };
(async () => {
  let items = (await retry('scan', 'FGBuildableConveyorMonitor', null, 0, 10000, {})).items;
  if (CIBLES.length) {
    const vise = (m, c) => m.path.endsWith('.' + c) || m.path.endsWith('_' + c);
    const manquants = CIBLES.filter((c) => !items.some((m) => vise(m, c)));
    if (manquants.length) throw new Error('moniteur(s) introuvable(s) : ' + manquants.join(', '));
    items = items.filter((m) => CIBLES.some((c) => vise(m, c)));
  }
  if (!ETAT && MIN != null) {
    if (!(MIN > 0)) throw new Error('fenetre en minutes attendue, pas ' + args[0]);
    if (CIBLES.length) for (const m of items) st.par[m.path] = MIN;
    else st.defaut = MIN;
    fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n');
  }
  const bilan = { moniteurs: items.length, regles: 0, deja: 0, ignores: 0 };
  for (const m of items) {
    const d = await retry('dump', m.path, 0, 0, CHAMPS);
    const n = d.mNumAverageSections, t = d.mTimePerAverageSectionFromBeltSpeed;
    const ligne = m.path.split('.').pop() + ' @' + pos(m.location) + ' | ' + d.mCalculatedItemsPerMinute + '/min, confiance ' + Math.round(d.mConfidence) + ' %';
    // moins de 2 tranches : moniteur sans chaine de convoyeurs (SetupMonitorData sans mChainActor), rien a moyenner
    if (n < 2) { bilan.ignores++; console.log(ligne, '| pas de chaine de convoyeurs'); continue; }
    if (ETAT) {
      const tg = [...await tags(m.path), ...(d.mConveyorBase ? await tags(d.mConveyorBase) : [])];
      console.log(ligne, '| fenetre', Math.round((n - 1) * t), 's' + (st.par[m.path] ? ' (reglage propre)' : '') + (tg.length ? ' | ' + [...new Set(tg)].join(' ') : ''));
      if (d.mConveyorBase) {
        console.log('    amont :', await bout(d.mConveyorBase + '.ConveyorAny0', false));
        console.log('    aval  :', await bout(d.mConveyorBase + '.ConveyorAny1', true));
      }
      continue;
    }
    const voulu = ((st.par[m.path] || st.defaut) * 60) / (n - 1);
    if (Math.abs(t - voulu) < 0.01) { bilan.deja++; continue; }
    const r = await retry('setFields', m.path, { mTimePerAverageSectionFromBeltSpeed: voulu });
    bilan.regles++;
    console.log(ligne, '| tranche', t, '->', Math.round(r.mTimePerAverageSectionFromBeltSpeed * 100) / 100, 's, fenetre', Math.round((n - 1) * r.mTimePerAverageSectionFromBeltSpeed), 's');
  }
  console.log(JSON.stringify(bilan));
})().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
