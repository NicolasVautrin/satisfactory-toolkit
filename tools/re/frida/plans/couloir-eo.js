// Couloir est-ouest au sud des gares N266 (utilisateur, 17/11/2026 : « pour pas encombrer le couloir entre les gares nords
// et les complexe je propose de mettre en place le couloir stacke est/ouest du souffre », « on avait dit que l'axe serait
// celui de la ligne de souffre actuelle », « pour les lignes allant des quais de dechargement au couloir est-ouest , elles
// sont decorrelees des couloirs d'approvisionnement des complexe de raffinerie », « juste stack le cat & le cuivre pour y
// aller », « en dessous » ; « les belt du couloir est-ouest devront aller d'ouest en est » pour le cuivre et le caterium,
// qui vont au complexe cuivre, pas forcement pour les autres lignes ; « il faudra aussi prevoir des lignes d'appro depuis
// ce couloir vers le complexe cuivre »).
//  - Couloir : pile sur l'axe de la ligne de soufre du carburant (y -2 475, en l'air a 25 m, relais tous les 45 m), 30 m
//    sous elle : pied en l'air a -9 m, etages a -6, -4 ... m, au-dessus de la mer (-17 m).
//  - Pile du quai q2 de N266 E102 h0 (x 1 008, du nord au sud) : sous les trois gares d'E102 (h0 a 3,5 m, h3 a 28 m, h5 a
//    53 m, sans appui dessous), du trieur jusqu'au couloir. Departs : sortie basse (9,5 m, a l'est) des conteneurs de
//    cuivre et de caterium du trieur -> ascenseur jusqu'a l'etage de la ligne, bout libre a l'est.
//  - Pile d'approvisionnement du complexe cuivre (x 1 217, du sud au nord) : du couloir, sous les gares d'E126 et sous la
//    pile du couloir des complexes (pied a 8 m), entre les extracteurs du fer (jusqu'a x 1 214,5) et ceux du cuivre (des
//    x 1 227), jusqu'a la bande 3 (module-circuits-e126.js) : lignes d'appro en bas du couloir, droites (utilisateur,
//    17/11/2026 : « regarde comment les lifts de fer se greffent », « en gros les lignes du couloir doivent etre
//    rectiligne »). Greffe comme les montees du fer (module-fer-e126.js, piquages) : la ligne finit sur un piquage tourne
//    vers le nord sur l'axe, a son etage, au droit de la tete (cuivre y -2 791, caterium y -2 823 ; sortie avant libre pour
//    prolonger) ; ascenseur droit de sa sortie est, 3 m a l'est (x 1 221), jusqu'a 11 m ; convoyeur de tete jusqu'a
//    l'entree ouest de la tete de la bande 3.
//  - Cuivre a l'etage 1, caterium a l'etage 2 des trois piles ; d'ouest en est sur le couloir.
//  - Soufre du trieur (utilisateur, 17/11/2026 : « tu pourras ajouter la ligne de souffre aussi qui rejoindra en prio le
//    souffre est-> ouest », « tu te branche orthogonal au couloir sud ») : etage 3 de la pile du quai, droit vers le sud
//    jusqu'a un ascenseur droit (x 1 008, -2 a 25 m) ; entree nord d'un fusionneur prioritaire pose sur la ligne de soufre
//    du carburant (y -2 474,7, 25 m, d'est en ouest) au droit de la pile, priorite au nord (au soufre du quai : le tampon
//    se vide d'abord, la foreuse reflue).
//  - Convoyeur de tete : le jeu refuse un convoyeur qui finit en l'air au-dessus de l'eau ; fusionneur provisoire au bout,
//    convoyeur, fusionneur demonte (module-fer-e126.js, piquages). Ascenseur pose ensuite de connecteur a connecteur, du
//    piquage au bout du convoyeur, rotations du bras essayees tour a tour (garde face a face de client.js).
// usage : node couloir-eo.js departs | piquages | arrivees | soufre | plans [--dry]
//   repriseSoufre : une passe (17/11/2026), demonte la premiere jonction du soufre (dernier troncon de la pile du quai, en
//   biais, et ascenseur vers le relais de x 989, reste fusionneur prioritaire, entree nord libre)
//   repriseArrivees : une passe (17/11/2026), demonte les premieres arrivees (ascenseurs montant d'en dessous, convoyeurs de
//   tete a 1 m de trop, dernier troncon de chaque ligne de la pile d'appro, en biais vers eux)
//   puis, pour chaque pile (layouts/pile-e102-q2-sud.json, pile-couloir-eo.json, pile-appro-cuivre.json, dans cet ordre) :
//   TRACER_AGENT=geo node pile-convoyeurs.js <plan> axe, puis colonnes, convoyeurs, verifie
// Etat : couloir-eo-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const LOG = { debug: (...a) => { if (process.env.DEBUG) console.log(...a); } };
const DRY = process.argv.includes('--dry');
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const REC = { belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', merger: 'Recipe_ConveyorAttachmentMerger_C' };
const AIR = { ignore: ['FGCDInvalidFloor'] };
const SOFT = 'FGCDEncroachingSoftClearance';
const DIRV = { O: { x: -1, y: 0 }, E: { x: 1, y: 0 }, N: { x: 0, y: -1 }, S: { x: 0, y: 1 } };

// --- Geometrie --------------------------------------------------------------------------------------------
const BASE = -900, SNAP = 300, LEVEL = 200;                      // pied des piles ; accroche a 3 m ; 2 m par etage
const zEtage = (e) => BASE + SNAP + LEVEL * (e - 1);
const LIGNES = [
  // depart : conteneur du trieur du q2 d'E102 ; arrivee : tete de la bande 3 du module cuivre (cle de son etat)
  { id: 'cu-b3', etage: 1, conteneur: 'Build_StorageContainerMk2_C_2146879965', tete: 'b3 bas minerai 0', sortieC: 6 },
  { id: 'cat-b3', etage: 2, conteneur: 'Build_StorageContainerMk2_C_2146878673', tete: 'b3 bas minerai-cat 2', sortieC: 7 },
  // pile du quai seulement, vers la ligne de soufre du carburant
  { id: 'soufre-e102', etage: 3, conteneur: 'Build_StorageContainerMk2_C_2146877314', soufre: true },
  // rang 3 du fer (utilisateur, 17/11/2026 : « passe au rang 3 du fer depuis le q3 d'E102 ») : tampon du q3 de N266 E102
  // h0 (x 971), pile du quai q3, couloir (entree a sa colonne ouest), pile d'appro (etages 3 et 4) ; arrivee : piquage
  // de la montee (module-fer-e126.js). Sorties du tampon l'une au-dessus de l'autre : la haute (sud) part par un convoyeur
  // vers le nord avant son ascenseur, et sa ligne passe 2 m sous l'ascenseur de la basse.
  // sur la pile du quai, un etage plus bas (-4 m) : elle passe sous l'ascenseur de la sortie basse (bas a 0,5 m)
  { id: 'fer-r3-sud', etage: 3, etageQuai: 2, tampon: 'Build_StorageContainerMk2_C_2145788161', sortie: 'Output2', haute: true, montee: 'r3 montee sud', sortieC: 6 },
  { id: 'fer-r3-nord', etage: 4, tampon: 'Build_StorageContainerMk2_C_2145788161', sortie: 'Output1', montee: 'r3 montee nord', sortieC: 7 },
];
// piles parcourues par chaque ligne (dans l'ordre) ; colonne d'entree dans le couloir
const PARCOURS = (l) => (l.soufre ? ['e102-q2-sud'] : [l.tampon ? 'e102-q3-sud' : 'e102-q2-sud', 'couloir-eo', 'appro-cuivre']);
const ENTREE_COULOIR = (l) => (l.tampon ? 0 : 1);
// ligne de soufre du carburant (couloir sud : y -2 474,7, en l'air a 25 m, d'est en ouest), ou entre le soufre du quai
const Y_SOUFRE = -247468, Z_SOUFRE = 2500;
const XP = 121700;                                                // axe du couloir (piles, piquages)
const X_MONTEE = XP + 400;                                        // ascenseurs : 3 m a l'est de la sortie est du piquage
const ZT = 1100;                                                  // tetes de la bande 3 (minerai a +11 m de l'etage du bas)
const PILES = {
  'e102-q2-sud': { x: 100800, ys: [-266500, -261000, -255500, -250000] },
  'e102-q3-sud': { x: 97100, ys: [-266800, -261400, -256000, -250600] },
  // colonne ouest (x 995) ajoutee pour le fer du q3 (17/11/2026) : le cuivre et le caterium entrent a la suivante (x 1 035)
  'couloir-eo': { y: -247500, xs: [99500, 103500, 108800, 114100, 119400] },
  'appro-cuivre': { x: 121700, ys: [-250000, -255000, -260000, -265000, -269000, -273500, -277000, -280500] },
};

// --- Etat -------------------------------------------------------------------------------------------------
const FILE = path.join(__dirname, 'couloir-eo-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const circuits = JSON.parse(fs.readFileSync(path.join(__dirname, 'module-circuits-e126-state.json'), 'utf8')).actors;

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
  console.log(key.padEnd(30), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
// Ascenseur d'un connecteur vers un point libre a la hauteur z, bout libre tourne vers dir (module-fer-e126.js) ;
// degagement souple seul accepte apres verification a blanc
async function ascenseur(key, C, nom, z, dir) {
  if (st.links[key]) return st.links[key];
  for (const scroll of [180, 90, -90, 0]) {
    const c = (await call('connections', C)).find((x) => x.name === nom);
    const o = { endZ: z, snapTolerance: 400, endScroll: scroll };
    const cible = { x: Math.round(c.location.x), y: Math.round(c.location.y), z };
    if (DRY) { const t = await call('belt', REC.lift, C, nom, cible, Object.assign({ dryRun: true }, o)); report(key, t); return null; }
    let r = await call('belt', REC.lift, C, nom, cible, o);
    if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
      const t = await call('belt', REC.lift, C, nom, cible, Object.assign({ dryRun: true, ignore: [SOFT] }, o));
      if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(30), 'degagement souple seul en cause, accepte'); r = await call('belt', REC.lift, C, nom, cible, Object.assign({ ignore: [SOFT] }, o)); }
    }
    if (!r.built) { report(key, r); return null; }
    const cs = await call('connections', r.actor), libre = cs.find((x) => !x.connected);
    const ok = libre && Math.abs(libre.location.z - z) <= 50 && libre.normal.x * dir.x + libre.normal.y * dir.y > 0.9;
    console.log(key.padEnd(30), 'essai bras', scroll, ':', libre ? 'bout libre z ' + Math.round(libre.location.z) + ' n ' + [libre.normal.x, libre.normal.y].map((v) => Math.round(v * 10) / 10).join(',') : 'aucun');
    if (ok) { report(key, r); st.links[key] = r.actor; save(); return r.actor; }
    await call('dismantle', r.actor, true);
    await new Promise((res) => setTimeout(res, 1500));
  }
  throw new Error(key + ' : aucune rotation du bras ne tourne le bout libre vers ' + JSON.stringify(dir));
}
// Convoyeur d'un connecteur vers un point libre ; degagement souple seul accepte apres verification a blanc
async function convoyeur(key, C, nom, pt) {
  if (st.links[key]) return st.links[key];
  let r = await call('belt', REC.belt, C, nom, pt, { dryRun: true });
  const autres = (r.blocking || []).filter((b) => b !== SOFT);
  if (DRY || autres.length) { report(key, r); if (autres.length) throw new Error(key + ' : refuse ' + JSON.stringify(r.blocking)); return null; }
  r = await call('belt', REC.belt, C, nom, pt, (r.blocking || []).length ? { ignore: [SOFT] } : {});
  report(key, r);
  st.links[key] = r.actor; save();
  return r.actor;
}
const libreDe = async (a) => (await call('connections', a)).find((c) => !c.connected);

const PHASES = {
  // sortie basse du conteneur -> ascenseur jusqu'a l'etage de la ligne, bout libre a l'est (vers la pile du quai)
  async departs() {
    for (const l of LIGNES) {
      etiquettes('plan:couloir-eo', 'circuit:' + l.id, 'role:depart');
      if (l.conteneur) { await ascenseur(l.id + ' depart', PREFIX + l.conteneur, 'Output1', zEtage(l.etage), DIRV.E); continue; }
      // tampon du q3 (sorties au nord) : sortie basse -> ascenseur, bout libre au sud
      if (!l.haute) { await ascenseur(l.id + ' depart', PREFIX + l.tampon, l.sortie, zEtage(l.etage), DIRV.S); continue; }
      // sortie haute -> convoyeur de 7,5 m vers le nord, au-dessus de l'ascenseur de la basse (fusionneur provisoire au
      // bout, demonte) -> ascenseur, bout libre au sud
      const k = l.id + ' depart convoyeur';
      if (!st.links[k]) {
        const o = (await call('connections', PREFIX + l.tampon)).find((c) => c.name === l.sortie);
        const P = { x: Math.round(o.location.x), y: Math.round(o.location.y) - 850, z: Math.round(o.location.z) };
        const M = await call('build', REC.merger, P, -90, Object.assign({ dryRun: DRY }, AIR));
        report(l.id + ' relais provisoire', M);
        if (DRY) continue;
        let b = await call('belt', REC.belt, PREFIX + l.tampon, l.sortie, { path: M.actor, name: 'Input1' }, { dryRun: true });
        const autres = (b.blocking || []).filter((x) => x !== SOFT);
        if (autres.length) { await call('dismantle', M.actor, true); throw new Error(k + ' : refuse ' + JSON.stringify(b.blocking)); }
        b = await call('belt', REC.belt, PREFIX + l.tampon, l.sortie, { path: M.actor, name: 'Input1' }, (b.blocking || []).length ? { ignore: [SOFT] } : {});
        report(k, b);
        st.links[k] = b.actor; save();
        await call('dismantle', M.actor, true);
        await new Promise((res) => setTimeout(res, 1500));
      }
      // ascenseur depuis le bout du convoyeur : pose vers un point libre, il sortait de travers et 1 m trop haut (garde de
      // client.js) ; pose de connecteur a connecteur vers un fusionneur provisoire en bas (4 m au sud de sa colonne, entree
      // au nord), rotations du bras essayees ; au demontage du fusionneur, le jeu refait l'ascenseur sous un autre nom et
      // sans etiquettes : retrouve a sa place et re-etiquete
      const ka = l.id + ' depart';
      if (st.links[ka]) continue;
      const b = st.links[k], fin = await libreDe(b), yc = Math.round(fin.location.y) - 300, xc = Math.round(fin.location.x);
      const M = await call('build', REC.merger, { x: xc, y: yc + 400, z: zEtage(l.etage) }, 90, AIR);
      report(l.id + ' relais provisoire bas', M);
      let lift = null;
      try {
        // pose depuis le fusionneur (la rotation essayee est celle du bras du haut, au bout du convoyeur), puis dans l'autre
        // sens
        for (const [a, an, z, zn] of [[M.actor, 'Input1', b, fin.name], [b, fin.name, M.actor, 'Input1']]) for (const scroll of [180, 90, -90, 0]) {
          if (lift) break;
          try {
            const r = await call('belt', REC.lift, a, an, { path: z, name: zn }, { snapTolerance: 400, endScroll: scroll });
            report(ka, r); lift = r.actor; break;
          } catch (e) {
            if (!/face a face|a distance/.test(e.message)) throw e;
            console.log(ka.padEnd(30), 'bras', scroll, ':', e.message.split(',')[0]);
            await new Promise((res) => setTimeout(res, 1500));
          }
        }
      } finally {
        await call('dismantle', M.actor, true);
        await new Promise((res) => setTimeout(res, 2000));
      }
      if (!lift) throw new Error(ka + ' : aucune rotation du bras ne raccorde face a face');
      const s = await call('scan', 'Build_ConveyorLiftMk6_C', { x: xc, y: yc, z: zEtage(l.etage) }, 200, 4, {});
      const refait = ((s.items || [])[0] || {}).path || lift;
      await call('tags', refait, ['plan:couloir-eo', 'circuit:' + l.id, 'role:depart']);
      st.links[ka] = refait; save();
      console.log(ka.padEnd(30), 'ascenseur', short(refait), refait === lift ? '' : '(refait par le jeu)');
    }
  },

  // piquage de chaque ligne de la pile d'appro : repartiteur tourne vers le nord, sur l'axe, a l'etage de la ligne, au
  // droit de la tete de la bande 3 (la ligne y finit ; plans : son arrivee)
  async piquages() {
    for (const l of LIGNES.filter((x) => x.tete)) {
      etiquettes('plan:couloir-eo', 'circuit:' + l.id, 'role:piquage');
      const key = l.id + ' piquage';
      if (st.actors[key]) continue;
      const e = (await call('connections', circuits[l.tete])).find((c) => c.name === 'Input1');
      const r = await call('build', 'Recipe_ConveyorAttachmentSplitter_C', { x: XP, y: Math.round(e.location.y), z: zEtage(l.etage) }, -90, Object.assign({ dryRun: DRY }, AIR));
      report(key, r);
      if (r.built) { st.actors[key] = r.actor; save(); }
    }
  },

  // entree ouest de la tete de la bande 3 <- convoyeur de tete a 11 m depuis un fusionneur provisoire (sortie a 3 m a l'est
  // de l'ascenseur, demonte) <- ascenseur droit (x 1 221) <- sortie est du piquage
  async arrivees() {
    for (const l of LIGNES.filter((x) => x.tete)) {
      etiquettes('plan:couloir-eo', 'circuit:' + l.id, 'role:arrivee');
      const tete = circuits[l.tete];
      if (!tete) throw new Error(l.tete + ' absente (module-circuits-e126.js, phase minerai de la bande 3)');
      const e = (await call('connections', tete)).find((c) => c.name === 'Input1');
      const k = l.id + ' arrivee convoyeur', P = { x: X_MONTEE + 200, y: Math.round(e.location.y), z: ZT };
      if (!st.links[k]) {
        const r = await call('build', REC.merger, P, 0, Object.assign({ dryRun: DRY }, AIR));
        report(l.id + ' relais provisoire', r);
        if (DRY) continue;
        let b = await call('belt', REC.belt, r.actor, 'Output1', { path: tete, name: 'Input1' }, { dryRun: true });
        const autres = (b.blocking || []).filter((x) => x !== SOFT);
        if (autres.length) { await call('dismantle', r.actor, true); throw new Error(k + ' : refuse ' + JSON.stringify(b.blocking)); }
        b = await call('belt', REC.belt, r.actor, 'Output1', { path: tete, name: 'Input1' }, (b.blocking || []).length ? { ignore: [SOFT] } : {});
        report(k, b);
        st.links[k] = b.actor; save();
        await call('dismantle', r.actor, true);
        await new Promise((res) => setTimeout(res, 1500));
      }
      // ascenseur de connecteur a connecteur : de la sortie est du piquage (bout du haut) au bout libre du convoyeur de
      // tete (bout du bas), rotations du bras essayees tour a tour, le garde face a face de client.js demonte les mauvaises
      const ka = l.id + ' arrivee ascenseur', pq = st.actors[l.id + ' piquage'];
      if (st.links[ka] || DRY) continue;
      if (!pq) throw new Error(l.id + ' : piquage pas encore pose (phase piquages)');
      const b = st.links[k], fin = await libreDe(b), est = (await call('connections', pq)).find((c) => !c.connected && c.normal && c.normal.x > 0.7);
      if (!est) throw new Error(l.id + ' : sortie est du piquage deja prise');
      for (const scroll of [180, 90, -90, 0]) {
        try {
          let r = await call('belt', REC.lift, pq, est.name, { path: b, name: fin.name }, { snapTolerance: 400, endScroll: scroll });
          if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await call('belt', REC.lift, pq, est.name, { path: b, name: fin.name }, { snapTolerance: 400, endScroll: scroll, ignore: [SOFT] });
          report(ka, r);
          st.links[ka] = r.actor; save();
          break;
        } catch (e) {
          if (!/face a face|a distance/.test(e.message)) throw e;
          console.log(ka.padEnd(30), 'bras', scroll, ':', e.message.split(',')[0]);
          await new Promise((res) => setTimeout(res, 1500));
        }
      }
      if (!st.links[ka]) throw new Error(ka + ' : aucune rotation du bras ne raccorde face a face');
    }
  },

  // Une passe (17/11/2026) : premieres arrivees demontees (ascenseurs qui montaient d'en dessous jusqu'a 11 m, convoyeurs de
  // tete qui finissaient a 3,5 m de leur colonne), et dernier troncon de chaque ligne de la pile d'appro (en biais vers ces
  // ascenseurs) : la phase convoyeurs de pile-convoyeurs.js le refait jusqu'au piquage
  async repriseArrivees() {
    if (st.repriseArrivees) throw new Error('reprise deja faite (st.repriseArrivees)');
    const PC = path.join(__dirname, 'pile-appro-cuivre-state.json'), pc = JSON.parse(fs.readFileSync(PC, 'utf8'));
    const list = [];
    for (const l of LIGNES.filter((x) => x.tete)) {
      for (const k of [l.id + ' arrivee ascenseur', l.id + ' arrivee convoyeur']) if (st.links[k]) list.push(st.links[k]);
      const segs = pc.lignes[l.id] || [];
      if (segs.length) list.push(segs[segs.length - 1]);
    }
    console.log(list.length, 'pieces a demonter :', list.map(short).join(', '));
    if (DRY) return;
    for (const a of list) { await call('dismantle', a.includes('/') ? a : PREFIX + a, true); await new Promise((res) => setTimeout(res, 800)); }
    for (const l of LIGNES.filter((x) => x.tete)) {
      delete st.links[l.id + ' arrivee ascenseur']; delete st.links[l.id + ' arrivee convoyeur'];
      if ((pc.lignes[l.id] || []).length) pc.lignes[l.id].pop();
    }
    st.repriseArrivees = true; save();
    fs.writeFileSync(PC, JSON.stringify(pc, null, 1));
  },

  // soufre du quai -> ligne de soufre du carburant, a angle droit : fusionneur prioritaire pose sur son convoyeur au droit de
  // la pile du quai (buildAim sur le convoyeur : le jeu le coupe et le raccorde, soufre-carburant.js), priorite 1 a
  // l'entree nord ; ascenseur droit de cette entree jusqu'a l'etage 3 de la pile (-2 m), bout du bas tourne vers le nord
  // (la ligne arrive du nord, droit le long de la pile)
  async soufre() {
    const X = PILES['e102-q2-sud'].x, at = { x: X, y: Y_SOUFRE, z: Z_SOUFRE };
    if (!st.actors['soufre jonction']) {
      etiquettes('plan:couloir-eo', 'circuit:soufre-e102', 'role:relais-prioritaire');
      // convoyeur de la ligne du carburant qui passe a x 1 008 (bouts de part et d'autre, a 25 m, sur l'axe)
      const s = await call('scan', 'Build_ConveyorBeltMk6_C', at, 3000, 20, {});
      let belt = null;
      for (const it of s.items || []) {
        const cs = await call('connections', it.path), a = cs.find((c) => c.name === 'ConveyorAny0'), b = cs.find((c) => c.name === 'ConveyorAny1');
        if (!a || !b) continue;
        const surAxe = [a, b].every((c) => Math.abs(c.location.y - Y_SOUFRE) < 100 && Math.abs(c.location.z - Z_SOUFRE) < 200);
        if (surAxe && (a.location.x - X) * (b.location.x - X) < 0) { belt = it.path; break; }
      }
      if (!belt) throw new Error('convoyeur de la ligne de soufre introuvable a x ' + X / 100);
      const r = await call('buildAim', 'Recipe_ConveyorAttachmentMergerPriority_C', { x: X, y: Y_SOUFRE + 300, z: Z_SOUFRE + 300 }, at, { onActor: belt, dryRun: DRY });
      report('soufre jonction', r);
      if (!r.built) return;
      st.actors['soufre jonction'] = r.actor; save();
      const ins = (await call('connections', r.actor)).filter((c) => c.direction === 'input');
      const prios = Object.fromEntries(ins.map((c) => [c.name, c.normal && c.normal.y < -0.7 ? 1 : 0]));
      console.log('priorites', JSON.stringify((await call('mergerPriorities', r.actor, prios)).priorities));
    }
    etiquettes('plan:couloir-eo', 'circuit:soufre-e102', 'role:arrivee');
    const J = st.actors['soufre jonction'], nord = (await call('connections', J)).find((c) => c.direction === 'input' && c.normal && c.normal.y < -0.7);
    if (!nord) throw new Error('pas d\'entree nord sur ' + short(J));
    if (nord.connected && !st.links['soufre-e102 arrivee ascenseur']) throw new Error('entree nord de ' + short(J) + ' deja prise');
    await ascenseur('soufre-e102 arrivee ascenseur', J, nord.name, zEtage(3), DIRV.N);
  },

  // Une passe (17/11/2026) : premiere jonction du soufre, en biais (dernier troncon de la pile du quai vers l'ascenseur du
  // relais de x 989), demontee ; le relais reste fusionneur prioritaire, entree nord libre. La phase soufre pose la
  // jonction a angle droit, puis plans et pile-convoyeurs.js refont le dernier troncon, droit.
  async repriseSoufre() {
    if (st.repriseSoufre) throw new Error('reprise deja faite (st.repriseSoufre)');
    const PA = path.join(__dirname, 'pile-e102-q2-sud-state.json'), pa = JSON.parse(fs.readFileSync(PA, 'utf8'));
    const segs = pa.lignes['soufre-e102'] || [], list = [st.links['soufre-e102 arrivee ascenseur'], segs[segs.length - 1]].filter(Boolean);
    console.log(list.length, 'pieces a demonter :', list.map(short).join(', '));
    if (DRY) return;
    for (const a of list) { await call('dismantle', a.includes('/') ? a : PREFIX + a, true); await new Promise((res) => setTimeout(res, 800)); }
    delete st.links['soufre-e102 arrivee ascenseur'];
    if (segs.length) segs.pop();
    st.repriseSoufre = true; save();
    fs.writeFileSync(PA, JSON.stringify(pa, null, 1));
  },

  // plans des piles (pile-convoyeurs.js), raccords pris dans l'etat ; chaque ligne parcourt ses piles (PARCOURS) et
  // passe de l'une a l'autre par « pile: »
  async plans() {
    const fichier = (nom) => 'pile-' + nom + '.json';
    // bout libre d'un ascenseur ; deja raccorde (pile posee) : le raccord deja inscrit dans le plan
    const ancien = (nom) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', fichier(nom)), 'utf8')).lignes; } catch (e) { return []; } };
    const avant = {};
    for (const nom of ['e102-q2-sud', 'e102-q3-sud']) for (const x of ancien(nom)) avant[x.id] = x;
    const bout = async (k, repli) => { const a = st.links[k]; if (!a) return null; const f = await libreDe(a); return f ? short(a) + '.' + f.name : repli || null; };
    const fer = JSON.parse(fs.readFileSync(path.join(__dirname, 'module-fer-e126-state.json'), 'utf8')).actors;
    // colonne ouest du couloir ajoutee : l'etat de la pile du couloir decale ses colonnes d'un cran (une passe)
    const BS = path.join(__dirname, 'pile-couloir-eo-state.json'), bp = ancien('couloir-eo').length && JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', fichier('couloir-eo')), 'utf8'));
    if (bp && bp.colonnes[0].x !== PILES['couloir-eo'].xs[0] && fs.existsSync(BS) && !DRY) {
      const bst = JSON.parse(fs.readFileSync(BS, 'utf8'));
      bst.colonnes.unshift([]);
      fs.writeFileSync(BS, JSON.stringify(bst, null, 1));
      console.log('pile du couloir : colonne ouest ajoutee en tete de son etat');
    }
    const NOTES = {
      'e102-q2-sud': 'Pile du quai q2 de N266 E102 h0 (couloir-eo.js) : du trieur, sous les gares d\'E102, jusqu\'au couloir est-ouest ; pied en l\'air a -9 m.',
      'e102-q3-sud': 'Pile du quai q3 de N266 E102 h0 (couloir-eo.js) : du tampon de x 971, sous les gares d\'E102, jusqu\'au couloir est-ouest ; pied en l\'air a -9 m. Fer du rang 3.',
      'couloir-eo': 'Couloir est-ouest au sud des gares N266 (couloir-eo.js), sur l\'axe de la ligne de soufre du carburant (y -2 475), 30 m sous elle ; pied en l\'air a -9 m. Cuivre, caterium et fer du rang 3 d\'ouest en est.',
      'appro-cuivre': 'Lignes d\'appro en bas du couloir des complexes (couloir-eo.js) : x 1 217, du couloir est-ouest, sous les gares d\'E126, jusqu\'aux piquages de la bande 3 du cuivre et des montees du rang 3 du fer ; pied en l\'air a -9 m.',
    };
    const plans = {};
    for (const [nom, p] of Object.entries(PILES)) {
      plans[nom] = { nom, note: NOTES[nom], colonnes: (p.ys ? p.ys.map((y) => ({ x: p.x, y, base: BASE })) : p.xs.map((x) => ({ x, y: p.y, base: BASE }))), lignes: [] };
    }
    for (const l of LIGNES) {
      const de = await bout(l.id + ' depart', (avant[l.id] || {}).de);
      const arrivee = l.soufre ? await bout(l.id + ' arrivee ascenseur', (avant[l.id] || {}).a)
        : l.montee ? (fer[l.montee + ' piquage'] ? short(fer[l.montee + ' piquage']) + '.Input1' : null)
          : st.actors[l.id + ' piquage'] ? short(st.actors[l.id + ' piquage']) + '.Input1' : null;
      if (!de || !arrivee) console.log(l.id, ': depart ou arrivee pas encore pose (phases departs, piquages, soufre ; module-fer-e126.js piquages --rang 3)');
      const piles = PARCOURS(l);
      piles.forEach((nom, i) => {
        const P = PILES[nom], n = (P.ys || P.xs).length;
        const entree = nom === 'couloir-eo' ? ENTREE_COULOIR(l) : 0, sortie = nom === 'appro-cuivre' ? l.sortieC : n - 1;
        plans[nom].lignes.push({
          id: l.id, etage: i === 0 && l.etageQuai ? l.etageQuai : l.etage,
          de: i === 0 ? de || 'depart' : 'pile:' + fichier(piles[i - 1]),
          entree, sortie,
          a: i === piles.length - 1 ? arrivee || 'arrivee' : 'pile:' + fichier(piles[i + 1]),
        });
      });
    }
    for (const [nom, p] of Object.entries(plans)) {
      const file = path.join(__dirname, 'layouts', fichier(nom));
      if (!DRY) fs.writeFileSync(file, JSON.stringify(p, null, 1) + '\n');
      console.log(DRY ? 'plan (essai) ' + fichier(nom) : 'plan ecrit : ' + file, JSON.stringify(p.lignes.map((x) => x.id + ' ' + x.etage + ' ' + x.entree + '>' + x.sortie)));
    }
  },
};

(async () => {
  const ph = PHASES[process.argv[2]];
  if (!ph) throw new Error('phases : ' + Object.keys(PHASES).join(' | '));
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; }).finally(() => etiquettes());
