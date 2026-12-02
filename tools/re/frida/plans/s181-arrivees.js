// Couloir des arrivees de S181 O168 (utilisateur, 29/11/2026, vue de dessus de l'ouest de S181 : « avant d'amener
// l'uranium j'aimerais que tu revois cette partie, c'est illisible », « on se fait chier a faire des couloirs, c'est pas
// pour que tu fasses ce genre de merde », « go » sur la proposition, « ok » sur l'hologramme) : les lignes qui longeaient
// le nord du site par des lignes volantes et des trajets a toutes les hauteurs passent dans UNE pile de convoyeurs le
// long des tetes d'arrivee, avec des branchements droits.
// Repere du bloc (s181.js : u vers le nord du bloc, v vers l'est ; hauteurs monde en m ; caps locaux N = +u, E = +v).
// Tetes d'arrivee des piles a u 133 / 136, v 245 a 429, a 86 m (arrivee 0) et 90 m (arrivee 1), entrees cote ouest.
//  - pile : axe u 152 (16 m au nord des tetes, 8 m au sud de la ligne d'or a u 160), v 230 -> 422, pied 83 m ; etages :
//    e1 86 m minerai de fer (-> acier arrivee 0), e3 90 m charbon compacte (-> acier arrivee 1), e5 94 m toles alclad
//    (-> dissipateurs arrivee 0), e7 98 m toles (chaine rotors-A -> rotors-B arrivee 0), e11 106 m poutres moulees
//    (collecteur des poutres -> tete poutres du tronc de S165, a contre-sens ; a 102 m, la ligne d'entree touchait le
//    haut de la pile des poutres) ;
//  - entrees : relais de tete a 3-7 m de la colonne d'entree, a l'etage de la ligne, quart de tour vers la pile ;
//    charbon compacte depuis le bout de la pile s181-s227 (u 155, v 205, 91 m) par un relais en (159, 205) et la tete en
//    (159, 230) ; alclad depuis le relais du tronc (u 159, v 232, 63 m), ascenseur en (155, 232) jusqu'a 94 m, tete en
//    (155, 236) ; toles depuis la sortie nord de la derniere tete des rotors A (137, 250, 86 m), ascenseur en (141, 250)
//    jusqu'a 98 m ; minerai depuis le relais du sol (119,5, 250, 17 m), ascenseur en (145, 250) jusqu'a 86 m ; tetes du
//    minerai et des toles l'une au-dessus de l'autre en (148, 250) ; poutres depuis leur collecteur (96, 422, 85 m),
//    colonne jusqu'a 106 m, au nord le long de v 422, tete en (148, 422) ;
//  - sorties : relais cote sud (u 148) 8 m avant la tete, ascenseur droit en u 145 si la hauteur differe, relais au droit
//    de la tete, entree par l'ouest ; poutres : relais cote nord (156, 240, 106 m), relais en (165, 240), ascenseur
//    jusqu'a 53 m, relais en (165, 252), entree ouest de la tete poutres du tronc.
// Restent hors du couloir les liaisons courtes et droites du sud vers les tetes (vis, fer, beton, acier, toles vers les
// rotors A, rotors vers le tronc).
// Phases : plan [--pose] | demontage [--dry] | relais | pile (plan de pile layouts/pile-s181-arrivees.json ; puis
// node pile-convoyeurs.js layouts/pile-s181-arrivees.json colonnes|convoyeurs|verifie) | entrees | sorties
// Etat : s181-arrivees-state.json (non versionne). Etiquettes : module:s181, circuit:s181-arrivees.
'use strict';
const fs = require('fs');
const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry');
const R = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, origine: { x: -86200, y: -254500 }, dz: 1700 });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 's181-arrivees-state.json'), dry: DRY, nom: 'arrivees S181', appel: call });
const TAG = 'module:s181', CIRC = 'circuit:s181-arrivees';
const L = (u, v, zm) => ({ x: Math.round(-86200 + 100 * v), y: Math.round(-254500 - 100 * u), z: Math.round(zm * 100 - 1700) });
const CAP = { E: 0, S: 90, O: 180, N: -90 };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const full = (a) => (String(a).includes('/') ? a : PRE + a);

// LAYOUT FINAL (29/11, schema de la jonction valide : « go pas besoin d'hologram ») : couloir JUSTE AU-DESSUS des tetes
// (u 126-146 libre de 92 a 160 m), axe u 139,5, pied 94 m ; entrees par des relais de tete en u 143,5 (4 m au nord de la
// colonne) alimentes par un ascenseur droit en u 146,5 ; sorties par un relais en u 135,5 (4 m au sud), un relais en
// u 133, un ascenseur droit, et la tete par l'ouest (arrivee 0 : ascenseur 11 m avant la tete, sous l'arrivee 1).
const BASE = 94, ETAGE = { cc: 1, minerai: 3, alclad: 5, toles: 7, poutres: 9 };
const zE = (e) => BASE + 3 + 2 * (e - 1);
const U = 139.5;
// Colonnes communes, a intervalles reguliers (22 a 37 m) : une colonne par ligne entrante ou sortante donnait des poteaux a
// 4-6 m les uns des autres (utilisateur, 30/11/2026 : « pourquoi tu fais des pilones aussi rapproches »). Chaque ligne a
// son etage, donc plusieurs lignes entrent (ou sortent) par la meme colonne, leurs relais decales le long du couloir :
//  - 216 : entree du charbon compacte (tete sur l'axe), sortie des poutres (relais au nord, 8 m a l'ouest) ;
//  - 252 : entrees du minerai, de l'alclad et des toles (tetes au nord, a 20 / 14 / 8 m avant la colonne) ;
//  - 326 toles, 350 alclad, 372 minerai et charbon compacte (relais au sud, 8 et 12 m apres la colonne) ;
//  - 422 : entree des poutres. 289 et 397 : colonnes de portee.
// Relais jamais au droit d'une colonne : a 4 m droit sur le cote, le quart de tour etait refuse (« retour en arriere,
// detour 6,2 m pour 3,0 m », controle de forme de client.js, 29/11/2026).
const COLS = [216, 252, 289, 326, 350, 372, 397, 422];
const ci = (v) => COLS.indexOf(v);
// tetes (u, v, cap) et sorties (u, v, cap) ; tete du site visee ; jonction : lignes raccordees avec la jonction (cc, alclad,
// poutres)
const LIGNES = [
  { id: 'cc', plan: ['cc:S207E187>S181O168'], tete: [139.5, 208, 'E'], entree: 216, sortie: 372, out: [135.5, 384, 'S'], vise: { u: 133, v: 387, z: 90 }, jonction: true },
  { id: 'alclad', plan: ['alc:S90O198>S181O168'], tete: [143.5, 238, 'E'], entree: 252, sortie: 350, out: [135.5, 358, 'S'], vise: { u: 136, v: 369, z: 86 }, jonction: true },
  { id: 'minerai', plan: ['Iron:S180O168>S181O168'], tete: [143.5, 232, 'E'], entree: 252, sortie: 372, out: [135.5, 380, 'S'], vise: { u: 133, v: 391, z: 86 } },
  { id: 'toles', plan: [], tete: [143.5, 244, 'E'], entree: 252, sortie: 326, out: [135.5, 334, 'S'], vise: { u: 136, v: 345, z: 86 } },
  // poutres (contre-sens, vers l'ouest) : tete 8 m a l'est de la colonne 422, au sud ; sortie 8 m a l'ouest de 216, au nord
  { id: 'poutres', plan: ['pmo:S181O168>S165O195'], tete: [135.5, 430, 'O'], entree: 422, sortie: 216, out: [143.5, 208, 'N'], vise: null, jonction: true },
];
const st181 = () => JSON.parse(fs.readFileSync(path.join(__dirname, 's181-state.json'), 'utf8'));
const pileParts = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, 's181-' + n + '-pile-state.json'), 'utf8')).parts;
const couloir = () => require('./nuke-s165-couloir-state.json').actors;
const TETES = () => ({
  cc: pileParts('acier')['arrivee 1 pile 0'], minerai: pileParts('acier')['arrivee 0 pile 0'],
  alclad: pileParts('dissipateurs')['arrivee 0 pile 0'], toles: pileParts('rotors-B')['arrivee 0 pile 0'], poutres: couloir()['tete poutres'],
});

// --- hologramme (repere du bloc tourne au monde ; u_holo = v, v_holo = -u) -------------------------------------------------
const FRAME = { x: -186319.6251195969, y: 201332.79810252093, z: 0, axis: 338 };
const boite = (nom, u0, u1, v0, v1, z0, z1) => ({ nom, u: (v0 + v1) / 2, v: -(u0 + u1) / 2, z: (z0 + z1) / 2, lu: Math.max(0.5, (v1 - v0) / 2), lv: Math.max(0.5, (u1 - u0) / 2), lz: (z1 - z0) / 2, yaw: 0 });
function blocs() {
  const B = [], zTop = zE(Math.max(...Object.values(ETAGE))) + 1;
  B.push(boite('pile (axe u 152)', U - 1, U + 1, COLS[0], COLS[COLS.length - 1], BASE, zTop));
  for (const v of COLS) B.push(boite('colonne v ' + v, U - 0.7, U + 0.7, v - 0.7, v + 0.7, BASE, zTop));
  for (const Lg of LIGNES) {
    const z = zE(ETAGE[Lg.id]), t = Lg.vise, [ou, ov] = Lg.out;
    if (Lg.id === 'poutres') {
      B.push(boite('poutres : sortie nord', U, 165, ov - 1, ov + 1, z - 1, z + 1), boite('poutres : ascenseur 106 -> 53 m', 164, 166, ov - 1, ov + 1, 52, z + 1), boite('poutres : vers la tete du tronc', 164, 166, ov, 258, 52, 54));
      B.push(boite('poutres : depuis le collecteur (v 422)', 96, 148, 421, 423, z - 1, z + 1), boite('poutres : colonne 85 -> 106 m', 95, 97, 421, 423, 84, z + 1));
      continue;
    }
    B.push(boite(Lg.id + ' : sortie sud', t.u, U, ov - 1, ov + 1, Math.min(z, t.z) - 1, Math.max(z, t.z) + 1));
    if (Math.abs(z - t.z) >= 4) B.push(boite(Lg.id + ' : ascenseur ' + z + ' -> ' + t.z + ' m', 144, 146, ov - 1, ov + 1, Math.min(z, t.z) - 1, Math.max(z, t.z) + 1));
    B.push(boite(Lg.id + ' : vers la tete', t.u - 1, t.u + 1, ov, t.v - 1, t.z - 1, t.z + 1));
  }
  B.push(boite('cc : depuis le bout de s181-s227', 155, 160, 204, 230, 89, 92));
  B.push(boite('alclad : ascenseur 63 -> 94 m', 154, 156, 231, 233, 62, 95));
  B.push(boite('toles : ascenseur 86 -> 98 m', 140, 142, 249, 251, 85, 99));
  B.push(boite('minerai : sol a 17 m', 119, 146, 249, 251, 16, 18), boite('minerai : ascenseur 17 -> 86 m', 144, 146, 249, 251, 16, 87));
  return B;
}

// --- demontage des lignes remplacees ---------------------------------------------------------------------------------------
// raccord du charbon compacte (role:raccord-s181), minerai au-dela du relais 0, trajets alclad / toles chaine B / poutres
function aDemonter() {
  const s = st181(), out = new Map();
  const garder = new Set(['minerai acier 0', 'minerai acier > 0']);
  const vise = (k) => !garder.has(k) && (/^minerai acier/.test(k) || /^alclad( |$)/.test(k) || /^toles chaine B( |$)/.test(k) || /^poutres( |$)/.test(k));
  for (const [k, v] of [...Object.entries(s.actors || {}), ...Object.entries(s.links || {})]) if (vise(k) && v && v !== true) out.set(String(v), k);
  const db = require('./usine-db').open();
  for (const r of db.prepare('select path from piece where retire_t is null and etiquettes like ?').all('%"role:raccord-s181"%')) out.set(full(r.path), 'raccord cc');
  return out;
}

const PHASES = {
  async plan() {
    const B = blocs();
    for (const Lg of LIGNES) console.log(Lg.id.padEnd(8), 'etage', ETAGE[Lg.id], zE(ETAGE[Lg.id]) + ' m', '| entree v', Lg.entree, '| sortie v', Lg.sortie, '-> (' + Lg.vise.u + ' ; ' + Lg.vise.v + ' ; ' + Lg.vise.z + ' m)');
    fs.writeFileSync(path.join(__dirname, 's181-arrivees-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, base: BASE, etages: ETAGE, colonnes: COLS, lignes: LIGNES, blocs: B }, null, 1));
    const I = require('./implantation-lib');
    const S = I.site('s181-arrivees', FRAME);
    S.blocs = B.map((b) => Object.assign({}, b, { groupe: 'couloir', machines: 0 }));
    await I.lancer([S], { pose: argv.includes('--pose'), force: argv.includes('--force') });
  },
  async demontage() {
    const m = aDemonter(), classe = (p) => (/(Build_[A-Za-z0-9_]+?_C)_\d+$/.exec(p) || [])[1] || '?';
    const actors = [...m.keys()].map((p) => ({ path: full(p), class: classe(p) }));
    const par = {}; for (const [p, k] of m) { const g = k.split(' ').slice(0, k.startsWith('toles chaine') ? 3 : 1).join(' '); par[g] = (par[g] || 0) + 1; }
    console.log(actors.length, 'pieces a demonter :', JSON.stringify(par));
    const f = path.join(__dirname, 'bulle-s181-arrivees.json');
    fs.writeFileSync(f, JSON.stringify({ center: null, radius: null, date: new Date().toISOString(), source: 's181-arrivees demontage', actors, lightweight: [] }, null, 1));
    if (DRY) return;
    const { execFileSync } = require('child_process');
    console.log(execFileSync(process.execPath, [path.join(__dirname, 'bulle.js'), 'demolir', f], { encoding: 'utf8', maxBuffer: 64 << 20 }).split('\n').filter((l) => /phase|demontes|echecs|deja/.test(l)).join('\n'));
    // cles retirees de l'etat de s181.js (les raccords n'y sont plus, s181.js raccords ne les repose pas : voir RACCORDS)
    const s = st181();
    for (const sec of ['actors', 'links']) for (const k of Object.keys(s[sec] || {})) if (m.has(String(s[sec][k])) || [...m.values()].includes(k)) delete s[sec][k];
    fs.writeFileSync(path.join(__dirname, 's181-state.json'), JSON.stringify(s, null, 1) + '\n');
  },
  async relais() {
    etiquettes(TAG, CIRC, 'role:relais');
    for (const Lg of LIGNES) {
      const z = zE(ETAGE[Lg.id]);
      await P.build('tete ' + Lg.id, REC.merger, L(Lg.tete[0], Lg.tete[1], z), CAP[Lg.tete[2]]);
      await P.build('sortie ' + Lg.id, REC.merger, L(Lg.out[0], Lg.out[1], z), CAP[Lg.out[2]]);
    }
  },
  // plan de pile (coordonnees monde) avec les vrais relais
  async pile() {
    const cols = COLS.map((v) => { const w = R.monde(L(U, v, 0)); return { x: Math.round(w.x), y: Math.round(w.y), base: BASE * 100 }; });
    const pl = { nom: 's181-arrivees', colonnes: cols, lignes: LIGNES.map((Lg) => ({ id: Lg.id, etage: ETAGE[Lg.id], de: short(String(P.A('tete ' + Lg.id))) + '.Output1', entree: ci(Lg.entree), sortie: ci(Lg.sortie), a: short(String(P.A('sortie ' + Lg.id))) + '.Input1', plan: Lg.plan })) };
    if (pl.lignes.some((l) => /undefined/.test(l.de + l.a))) throw new Error('relais pas encore poses (phase relais)');
    fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-s181-arrivees.json'), JSON.stringify(pl, null, 1) + '\n');
    console.log('plan de pile : layouts/pile-s181-arrivees.json,', cols.length, 'colonnes,', pl.lignes.length, 'lignes');
  },
  // retire les relais poses pour rien (utilisateur, 30/11/2026, capture de deux relais cote a cote en sortie de pile :
  // « arrete de poser des relais pour rien ») : relais au pied des colonnes des sorties et de l'entree des poutres (la
  // colonne s'accroche directement a la piece d'avant), relais d'angle et de pied des entrees du minerai et des toles (un
  // seul convoyeur de la source au pied de la colonne, gardee) ; puis entrees et sorties reposent ce qui manque
  async allege() {
    const S = P.st, cles = [];
    for (const id of ['cc', 'alclad', 'minerai', 'toles']) cles.push(['links', id + ' sortie > fin'], ['links', id + ' sortie 1 ascenseur 1/1'], ['links', id + ' sortie > 0'], ['actors', id + ' sortie 0']);
    cles.push(['links', 'poutres entree > fin'], ['links', 'poutres entree 1 ascenseur 1/1'], ['links', 'poutres entree > 0'], ['actors', 'poutres entree 0']);
    for (const id of ['toles', 'minerai']) cles.push(['links', id + ' entree > 1'], ['links', id + ' entree > 0'], ['actors', id + ' entree 1'], ['actors', id + ' entree 0']);
    let n = 0;
    for (const [sec, k] of cles) {
      const a = S[sec] && S[sec][k];
      if (!a) continue;
      console.log(k.padEnd(36), DRY ? 'a demonter' : 'demonte', short(String(a)));
      if (DRY) continue;
      try { await call('dismantle', a, true); } catch (e) { if (!/introuvable|not found|absent/i.test(e.message)) throw e; }
      delete S[sec][k]; P.save(); n++;
    }
    console.log(n, 'pieces demontees');
  },
  // Sorties sans relais, sur le montage refait par l'utilisateur pour le charbon compacte (30/11/2026, « j'ai refait un
  // montage regarde ») : convoyeur du bout de la ligne a la colonne de sortie (bout du convoyeur de pile precedent) en
  // quart de tour jusqu'au haut d'un ascenseur droit dont le bras du bas entre directement dans la tete (l'ascenseur se
  // pose 3 m devant l'entree de la tete). Deux pieces par sortie, ni relais de sortie ni convoyeur final. Ne vaut que pour
  // une arrivee 1 (voir plus bas) : cette phase consigne le montage de l'utilisateur dans les etats.
  async directes() {
    const fp = path.join(__dirname, 'pile-s181-arrivees-state.json'), fl = path.join(__dirname, 'layouts', 'pile-s181-arrivees.json');
    const pst = JSON.parse(fs.readFileSync(fp, 'utf8')), lay = JSON.parse(fs.readFileSync(fl, 'utf8'));
    const S = P.st;
    const sauve = () => { fs.writeFileSync(fp, JSON.stringify(pst, null, 1)); fs.writeFileSync(fl, JSON.stringify(lay, null, 1) + '\n'); P.save(); };
    // charbon compacte : montage de l'utilisateur, consigne dans les etats
    const ccLift = 'Build_ConveyorLiftMk6_C_2147175678', ccBelt = 'Build_ConveyorBeltMk6_C_2147172027';
    if (!S.links['cc sortie ascenseur'] && !DRY) {
      delete S.actors['sortie cc']; delete S.links['cc sortie 0 ascenseur 1/1']; delete S.links['cc sortie > fin'];
      S.links['cc sortie ascenseur'] = full(ccLift); S.links['cc sortie > ascenseur'] = full(ccBelt);
      pst.lignes.cc[pst.lignes.cc.length - 1] = full(ccBelt);
      lay.lignes.find((l) => l.id === 'cc').a = ccLift + '.ConveyorAny0';
      sauve();
    }
    // alclad, minerai, toles : arrivees 0 (86 m) ; l'arrivee 1 de la meme pile (90 m) occupe les 3 m devant leur entree,
    // l'ascenseur ne peut pas s'y brancher (degagement de la tete des dissipateurs en (136 ; 366), 30/11/2026). Leur montage
    // reste : relais de sortie de la pile, ascenseur pendu a sa sortie sud, convoyeur sous l'arrivee 1 jusqu'a la tete.
  },
  async entrees() {
    const T = require('./trajet-lib')({ P, call, REC });
    etiquettes(TAG, CIRC, 'role:entree');
    const only = argv.slice(1).filter((a) => !a.startsWith('--'));
    const go = (id) => !only.length || only.includes(id);
    const s = st181();
    // cc et alclad : avec la jonction (couloirs paralleles vers la pile s181-s227 et le tronc)
    // toles et minerai : leurs colonnes d'ascenseurs (pied en (150,5 ; 244) a 86 m et (150,5 ; 232) a 17 m) ont ete posees
    // par des relais ; ces relais retires (phase allege, 30/11/2026 : « arrete de poser des relais pour rien »), UN
    // convoyeur va de la source au pied de la colonne. (Pose initiale : relais d'angle en (146,5 ; 250), relais au pied en
    // (146,5 ; 244 / 232), colonne cote nord ; a ne pas refaire telle quelle.)
    // toles : le convoyeur direct (courbe en S de 6 m sur 13,5 m) est refuse (FGCDInvalidPlacement) : relais d'angle sur
    // la ligne de la source (146,5 ; 250 ; 86 m), sortie ouest, quart de tour jusqu'au pied de la colonne. Minerai : direct.
    // Convoyeurs refuses pour le seul degagement souple : poses en l'acceptant apres un essai a blanc
    // (scratchpad entrees-retablir.js / minerai-direct.js, 30/11/2026 ; T.lien ne le fait pas).
    if (go('toles')) {
      const lift = P.st.links['toles entree 2 ascenseur 1/1'];
      if (!lift || !P.st.links['toles entree > colonne']) throw new Error('toles : entree a reposer (relais d\'angle, voir commentaire)');
    }
    if (go('minerai')) {
      const lift = P.st.links['minerai entree 2 ascenseur 1/2'];
      if (!lift) throw new Error('minerai : colonne d\'entree absente');
      await T.lien('minerai entree > colonne', s.actors['minerai acier 0'], 'N', lift, 'S');
    }
    if (go('poutres')) {
      // sortie libre du collecteur des poutres (comme s181.js sortie())
      const ps = JSON.parse(fs.readFileSync(path.join(__dirname, 's181-poutres-pile-state.json'), 'utf8')).parts;
      let col = null;
      for (const k of Object.keys(ps).filter((x) => x.startsWith('collecteur'))) if ((await call('connections', ps[k])).some((c) => c.direction === 'output' && !c.connected)) { col = ps[k]; break; }
      if (!col && !P.st.links['poutres entree > fin']) throw new Error('poutres : aucune sortie libre au collecteur');
      // ascenseur accroche a la sortie ouest du collecteur, jusqu'a l'etage des poutres, bras au nord ; convoyeur jusqu'au
      // cote sud de la tete (135,5 ; 430)
      await T.trajet('poutres entree', col, 'O', [{ x: 0, y: 0, z: L(0, 0, zE(ETAGE.poutres)).z, col: true }], P.A('tete poutres'), 'S');
    }
  },
  async sorties() {
    const T = require('./trajet-lib')({ P, call, REC });
    etiquettes(TAG, CIRC, 'role:sortie');
    const only = argv.slice(1).filter((a) => !a.startsWith('--'));
    const go = (id) => !only.length || only.includes(id);
    const H = TETES();
    // ascenseur accroche directement a la sortie sud du relais de sortie de la pile (sans relais au pied, 30/11/2026 :
    // « arrete de poser des relais pour rien »), jusqu'a la hauteur de la tete, bras a l'est ; convoyeur dans la tete par
    // l'ouest
    for (const Lg of LIGNES.filter((x) => x.vise && go(x.id))) {
      await T.trajet(Lg.id + ' sortie', P.A('sortie ' + Lg.id), 'S', [{ x: 0, y: 0, z: L(0, 0, Lg.vise.z).z, col: true }], H[Lg.id], 'O');
    }
    // poutres : avec la jonction (couloir v 240 vers le tronc)
  },
};

(async () => {
  const ph = argv[0];
  if (!PHASES[ph]) throw new Error('phase : ' + Object.keys(PHASES).join(' | '));
  await PHASES[ph]();
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); }).finally(() => etiquettes());
