// Ascenseur spatial deplace pres du centre geometrique de la carte (utilisateur, 14/11/2026 : « y'a moyen de deplacer
// l'ascenseur spatial ici ? », « place le a la place de cette beam [que je pointe] », cap 45 propose, « go »).
// Ancien : (-562 ; 2 409 ; -38 m), cap 50, aucun convoyeur raccorde, stock vide (lu en jeu). Nouveau : centre sur la poutre
// repere posee par l'utilisateur (544,5 ; -43,5 ; 131,9 m), cap 45 (essai a blanc : seule gene legere, hors batiment
// unique ; caps 0, 225, 270, 315 refuses par le relief). Le demontage de l'ascenseur passe outre l'interdiction du jeu
// (Execute_Dismantle direct de l'agent, force). Repli : si le nouveau ne se pose pas, l'ancien est repose a sa place.
// usage : node ascenseur-spatial-centre.js [--dry]     etat : ascenseur-spatial-centre-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const PR = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FILE = path.join(__dirname, 'ascenseur-spatial-centre-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const REC = 'Recipe_SpaceElevator_C', SOFT = 'FGCDEncroachingSoftClearance';
const ANCIEN = PR + 'Build_SpaceElevator_C_2146672542';
const ANCIEN_POSE = { at: { x: -56200, y: 240900, z: -3800 }, yaw: 50 };     // repli
const REPERE = PR + 'Build_Beam_Painted_C_2147468835';                       // poutre repere de l'utilisateur
const AT = { x: 54447, y: -4353, z: 13192 }, YAW = 45;

(async () => {
  etiquettes('circuit:ascenseur-spatial', 'role:ascenseur-spatial');
  try {
    // ancien : position exacte relue (repli), stock vide
    if (!st.ancien) {
      const p = await call('pose', ANCIEN);
      st.ancien = { at: p.location, yaw: p.rotation.yaw }; save();
      console.log('ancien'.padEnd(24), JSON.stringify(st.ancien));
    }
    const pre = await call('build', REC, AT, YAW, { dryRun: true, ignore: [SOFT] });
    console.log('essai (nouveau)'.padEnd(24), JSON.stringify(pre.blocking || []));
    const autres = (pre.blocking || []).filter((b) => b !== 'FGCDUniqueBuilding');
    if (autres.length) throw new Error('refus autre que le batiment unique : ' + JSON.stringify(autres));
    if (DRY) return;
    // poutre repere
    if (!st.repere) {
      const r = await call('dismantle', REPERE, true).catch((e) => ({ err: e.message }));
      console.log('poutre repere'.padEnd(24), r.err ? 'NON demontee : ' + r.err.slice(0, 120) : 'demontee');
      st.repere = r.err ? 'echec' : 'demontee'; save();
    }
    // ancien ascenseur
    if (!st.ancienDemonte) {
      const r = await call('dismantle', ANCIEN, true);
      console.log('ancien ascenseur'.padEnd(24), 'demonte', JSON.stringify(r).slice(0, 120));
      st.ancienDemonte = true; save();
    }
    // nouveau
    if (!st.nouveau) {
      const r = await call('build', REC, AT, YAW, { ignore: [SOFT] });
      console.log('nouvel ascenseur'.padEnd(24), r.built ? 'construit ' + short(r.actor) : 'NON construit ' + JSON.stringify(r.blocking || r).slice(0, 150));
      if (!r.built) {
        const a = st.ancien;
        const back = await call('build', REC, a.at, a.yaw, { ignore: [SOFT] });
        console.log('repli : ancien repose'.padEnd(24), back.built ? 'construit ' + short(back.actor) : 'NON construit ' + JSON.stringify(back.blocking || back).slice(0, 150));
        throw new Error('nouvel ascenseur non construit');
      }
      st.nouveau = r.actor; save();
    }
    const p = await call('pose', st.nouveau);
    console.log('nouvel ascenseur'.padEnd(24), '@' + [p.location.x, p.location.y, p.location.z].map((v) => Math.round(v / 10) / 10).join(' ; '), 'cap', Math.round(p.rotation.yaw));
  } finally { etiquettes(); }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
