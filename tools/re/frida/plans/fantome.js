// Fantome d'un plan de voies (utilisateur, 24/10/2026 : « un hologramme de la gare que je puisse manipuler, un peu comme
// un blueprint ») : blocs d'hologramme poses par l'agent (RPC ghost), qui suivent la visee du joueur. Le centre de la gare
// va au point vise ; a la creation, les trains traversent les quais dans le sens du regard. Ensuite, en jeu : molette =
// rotation de 1 deg autour du centre (Maj + molette : 10 deg), Ctrl + molette = altitude des rails de 1 m, H = fige /
// reprend le suivi (comme le verrou d'hologramme du jeu ; avant le 25/11/2026 : clics gauche / droit) ; fige : fleches =
// deplacement par rapport au regard (haut = vers l'avant), Page haut / bas = altitude, 1 m (10 m avec Maj), touche tenue :
// repetition. Blocs en collision (relief, rochers, batiments) en rouge. Puis on relit sa position pour construire au meme
// endroit avec railplan.js.
// --reprendre <fichier> : recree le fantome fige a la position enregistree (sortie JSON de ghostGet), ex. apres un
// redemarrage de l'hote (qui fait perdre la main sur les blocs : les retirer avant).
//
// node fantome.js gare [--quais 4] [--ecart 6.5] [--miroir oui] [--z 150] [--sortie 250] [--entree 60]
//      modele layouts/gare-contournement.js (memes options) : voies (courbes d'Hermite des rails du plan, en troncons de
//      10 m au plus), gare et quais (volume), couloirs de prolongement a la sortie (--sortie m) et a l'entree (--entree m),
//      mat au centre de la gare ; suivi de la visee
// node fantome.js tour [--modules 7] [--acide oui] [--z 100] [--abords oui] [--bouts 15] [--couloir 20] [--couloirs sud,nord]
//      tour de carburant pour fusees (utilisateur, 25/11/2026 : « fait moi un hologram de la taille de la tour que je
//      pourrais deplacer », « tu inclus les modules d'acides ») : un module = 500 m3/min. Volumes mesures sur la pile NE en
//      base (plan:fusee-ne) : etage de machines de 2 modules 215 x 152 m (lignes et collecteurs compris), 2 rangees a 0 et
//      +17 m, raffineries de 30 m -> 47 m de haut, un etage tous les 49 m ; dernier etage a 1 module : moitie est. Atelier
//      d'acide nitrique (melangeurs, plaques, lingots purs, comme a la pile NE) en bande de 35 m a l'ouest, sur la hauteur
//      des 2 premiers etages, longueur au prorata des modules (5 melangeurs sur 76 m pour 4 modules a la pile NE). Puis un
//      etage de 48 generateurs par module, 188 x 142 m, 26 m de haut, un tous les 32 m, le premier 32 m au-dessus de la
//      derniere rangee de machines. --z : altitude du bas du premier etage de machines (m). Centre = milieu des machines.
// node fantome.js nuke [--z 0] [--couloir 20] [--bouts 15] [--familles combustible,retraitement]
//      bloc combustible + retraitement d'un site nucleaire (2 + 2 modules), couloir des intrants entre les deux rangees
//      (volumes estimes, voir la commande)
// node fantome.js couloirs [fichier]    couloirs d'intrants d'un plan (plan-carte/couloirs-*.json), hologramme a part
// node fantome.js liste                 hologrammes en jeu (nom, blocs, actif, position, collisions)
// node fantome.js actif <nom>           hologramme que les touches deplacent
// node fantome.js fige | suis           arrete / reprend le suivi de la visee
// node fantome.js altitude <m>          altitude des rails (m)
// node fantome.js lire                  position du fantome et repere railplan equivalent (--origin, --axis)
// node fantome.js retire                retire le fantome (--nom '*' : tous)
// Plusieurs hologrammes (27/11/2026) : chaque commande pose le sien (--nom <nom>, sinon le nom de la commande), fige au point
// vise ; fige / suis / altitude / lire / retire visent --nom, sinon l'hologramme actif. En jeu : H + clic gauche sur un
// hologramme = le choisir (il passe en jaune, les autres restent bleus ; dans le vide : plus aucun choisi), H + Suppr =
// retirer l'hologramme choisi ; fleches, Page haut / bas, molette : deplacer l'hologramme choisi.
'use strict';
const path = require('path');
const { call } = require('./client');

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i < 0 ? def : argv[i + 1]; };
const rad = (d) => (d * Math.PI) / 180;
const CENTER = [40, 0]; // centre de la gare et des quais (u, v), en metres
// Hologramme nomme (utilisateur, 27/11/2026 : plusieurs hologrammes en jeu, chacun deplacable seul) : --nom, sinon le nom
// de la commande ; ne remplace que celui du meme nom. Pose figee (pas de suivi de la visee).
const poser = (parts, opts, nom) => call('ghost', parts, Object.assign({}, opts, { name: opt('nom', nom) }));
const etat = (r) => 'hologramme « ' + r.name + ' » fige' + (r.active ? ' (actif)' : '') + ' ; hologrammes en jeu : ' + r.ghosts.join(', ');

// Blocs d'un rail du plan : courbe d'Hermite de from (cap fromCap) a to (cap toCap), troncons de 10 m au plus
function railBlocks(J, r) {
  const a = J[r.from], b = J[r.to];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t0 = [L * Math.cos(rad(r.fromCap)), L * Math.sin(rad(r.fromCap))], t1 = [L * Math.cos(rad(r.toCap)), L * Math.sin(rad(r.toCap))];
  const at = (t) => {
    const h00 = 2 * t ** 3 - 3 * t ** 2 + 1, h10 = t ** 3 - 2 * t ** 2 + t, h01 = -2 * t ** 3 + 3 * t ** 2, h11 = t ** 3 - t ** 2;
    return [h00 * a[0] + h10 * t0[0] + h01 * b[0] + h11 * t1[0], h00 * a[1] + h10 * t0[1] + h01 * b[1] + h11 * t1[1], a[2] + (b[2] - a[2]) * (3 * t ** 2 - 2 * t ** 3)];
  };
  const n = Math.max(1, Math.ceil(L / 10)), out = [];
  for (let k = 0; k < n; k++) {
    const p = at(k / n), q = at((k + 1) / n);
    const du = q[0] - p[0], dv = q[1] - p[1], dz = q[2] - p[2], len = Math.hypot(du, dv);
    out.push({ u: (p[0] + q[0]) / 2, v: (p[1] + q[1]) / 2, z: (p[2] + q[2]) / 2, lu: len / 2 + 0.3, lv: 1.5, lz: 0.4, yaw: (Math.atan2(dv, du) * 180) / Math.PI, pitch: (Math.atan2(dz, len) * 180) / Math.PI });
  }
  return out;
}

const COMMANDS = {
  async gare() {
    const model = require(path.join(__dirname, 'layouts', 'gare-contournement.js'));
    const o = { quais: opt('quais', '4'), chargement: 'oui', ecart: opt('ecart', '6.5'), miroir: opt('miroir', 'oui') };
    const plan = model(o);
    const J = plan.joints, parts = [];
    for (const r of plan.rails) parts.push(...railBlocks(J, r));
    // gare puis quais : boites englobantes mesurees en jeu sur G15 (layouts/gare-boites.json, repere du plan : u, v, z en
    // metres ; 17,4 x 33,9 x 20,7 m pour la gare, 16 x 34,1 x 20,1 m par quai), un quai de plus par 16 m au-dela de 4
    const quais = Number(o.quais);
    const boxes = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'layouts', 'gare-boites.json'), 'utf8'));
    for (let k = 0; k <= quais; k++) {
      const bx = boxes[Math.min(k, boxes.length - 1)], du = k < boxes.length ? 0 : 16 * (k - boxes.length + 1);
      parts.push({ u: (bx.u[0] + bx.u[1]) / 2 + du, v: (bx.v[0] + bx.v[1]) / 2, z: (bx.z[0] + bx.z[1]) / 2, lu: (bx.u[1] - bx.u[0]) / 2, lv: (bx.v[1] - bx.v[0]) / 2, lz: (bx.z[1] - bx.z[0]) / 2 });
    }
    const axisV = (J.ES[1] + J.WS[1]) / 2, sortie = Number(opt('sortie', '250')), entree = Number(opt('entree', '60'));
    if (sortie > 0) parts.push({ u: J.ES[0] - sortie / 2, v: axisV, z: 0, lu: sortie / 2, lv: 6.5, lz: 0.15 });
    if (entree > 0) parts.push({ u: J.EN[0] + entree / 2, v: (J.EN[1] + J.WN[1]) / 2, z: 0, lu: entree / 2, lv: 6.5, lz: 0.15 });
    parts.push({ u: CENTER[0], v: CENTER[1], z: 40, lu: 1, lv: 1, lz: 40 }); // mat de 80 m au centre
    const back = opt('reprendre');
    const prev = back ? JSON.parse(require('fs').readFileSync(back, 'utf8').replace(/^﻿/, '')) : null;
    const opts = { center: CENTER, z: prev ? prev.z : Number(opt('z', '150')) * 100 };
    if (prev && prev.frame) opts.frame = Object.assign({}, prev.frame, { z: prev.z, axis: prev.axis != null ? prev.axis : prev.frame.axis });
    const r = await poser(parts, opts, 'gare');
    console.log(r.blocks, 'blocs ; ' + etat(r));
  },
  async tour() {
    const n = Number(opt('modules', '7')), acide = opt('acide', 'oui') !== 'non';
    if (!(n >= 1)) throw new Error('--modules : nombre de modules de 500 m3/min');
    // emprise reelle mesuree sur le plan a blanc de la tour de 7 (fusee-tour7.js, controle du 26/11/2026 : lignes, colonnes
    // et rangees de generateurs comprises), autour du centre de l'hologramme : u -113,5 .. +119,5 m, v -86 .. +76,4 m (cote
    // nord, v < 0, la rangee nord des generateurs et les lignes des B3). Avant le 26/11 : 215 x 152 m centres, mesures de la
    // pile NE, 10 m trop courts au nord (tour de 8 posee en recouvrement de la tour de 7 sans passer au rouge).
    const U0 = -113.5, U1 = 119.5, V0 = -86, V1 = 76.4, PAS_M = 49, H_M = 47, RANG2 = 17, PAS_G = 32, H_G = 26;
    const LU = U1 - U0, LV = V1 - V0, UC = (U0 + U1) / 2, VC = (V0 + V1) / 2;
    const parts = [], etages = Math.ceil(n / 2);
    for (let k = 0; k < etages; k++) {
      const seul = k === etages - 1 && n % 2 === 1; // etage d'un seul module : moitie est
      parts.push({ u: seul ? UC + LU / 4 : UC, v: VC, z: k * PAS_M + H_M / 2, lu: seul ? LU / 4 : LU / 2, lv: LV / 2, lz: H_M / 2 });
    }
    if (acide) {
      const long = Math.min(LV, 16 + 76 * Math.ceil((n * 35) / 30) / 5); // melangeurs d'acide : 35 /min par module, 30 par machine
      const haut = Math.min(etages, 2) * PAS_M - (PAS_M - H_M);
      parts.push({ u: U0 - 5 - 17.5, v: VC, z: haut / 2, lu: 17.5, lv: long / 2, lz: haut / 2 });
    }
    // abords des intrants (utilisateur, 26/11/2026 : « tu fais bien entrer les tuyaux externes dans l'holograme ? », « go ») :
    // bandes de --bouts m aux deux bouts de l'axe (montees vers les tetes : petrole, soufre, charbon, azote, eau a l'est ;
    // acide nitrique a l'ouest) et couloirs de --couloir m le long des cotes demandes (--couloirs sud,nord : lignes qui
    // longent la tour, sources a l'ouest et tetes a l'est), sur la hauteur des etages de machines. --abords non : sans.
    if (opt('abords', 'oui') !== 'non') {
      const B = Number(opt('bouts', '15')), C = Number(opt('couloir', '20')), HM = etages * PAS_M - (PAS_M - H_M);
      parts.push({ u: U1 + B / 2, v: VC, z: HM / 2, lu: B / 2, lv: LV / 2, lz: HM / 2 });
      if (!acide) parts.push({ u: U0 - B / 2, v: VC, z: HM / 2, lu: B / 2, lv: LV / 2, lz: HM / 2 });
      for (const c of String(opt('couloirs', 'sud')).split(',').filter(Boolean)) {
        if (!/^(sud|nord)$/.test(c)) throw new Error('--couloirs : sud et/ou nord');
        const v = c === 'sud' ? V1 + C / 2 : V0 - C / 2;
        parts.push({ u: UC, v, z: HM / 2, lu: LU / 2 + B, lv: C / 2, lz: HM / 2 });
      }
    }
    const z0 = (etages - 1) * PAS_M + RANG2 + 30 + PAS_G - 30; // premier etage de generateurs : 32 m au-dessus de la derniere rangee
    for (let j = 0; j < n; j++) parts.push({ u: UC, v: VC, z: z0 + j * PAS_G + H_G / 2, lu: LU / 2, lv: LV / 2, lz: H_G / 2 });
    const haut = z0 + (n - 1) * PAS_G + H_G;
    parts.push({ u: 0, v: 0, z: haut / 2, lu: 1.5, lv: 1.5, lz: haut / 2 }); // mat au centre, du bas au sommet
    const back = opt('reprendre');
    const prev = back ? JSON.parse(require('fs').readFileSync(back, 'utf8').replace(/^﻿/, '')) : null;
    const opts = { center: [0, 0], z: prev ? prev.z : Number(opt('z', '100')) * 100 };
    if (prev && prev.frame) opts.frame = Object.assign({}, prev.frame, { z: prev.z, axis: prev.axis != null ? prev.axis : prev.frame.axis });
    const r = await poser(parts, opts, 'tour');
    console.log('tour de ' + n + ' modules : ' + etages + ' etages de machines' + (acide ? ' + atelier d\'acide' : '') + ', ' + n + ' etages de generateurs, ' + Math.round(haut) + ' m de haut, emprise ' + Math.round(LU + (acide ? 40 : 0)) + ' x ' + Math.round(LV) + ' m');
    console.log(r.blocks, 'blocs ; ' + etat(r));
  },
  // bloc nucleaire d'un site du plan s-site1-prises (utilisateur, 27/11/2026 : « on commence par placer les modules
  // combustible & retraitement, on placera les centrales en dernier », « il va falloir prevoir les couloirs par ou
  // arriveront les intrants ») : 2 modules de combustible (barres d'uranium, 7,2 /min chacun) et 2 de retraitement
  // (barres de plutonium, 1,8 /min), d'apres les machines des types du plan (une-passe-ns-fer.json).
  // TEMP : volumes ESTIMES (empreintes du wiki, pas de montage ecrit) -- a remplacer par l'emprise mesuree a blanc du
  // montage quand il sera ecrit, comme pour la tour (fusee-tour7.js). Par module, le long de u :
  //  - combustible (48 machines) : etage des fluides 0..30 m = 10 raffineries de cuivre pur en rangee (pas de 12 m :
  //    120 x 30 m) ; piles 32..97 m au-dessus = 24 faconneuses (6 piles de 4, 13 m par niveau) + 14 assembleuses (quickwire,
  //    silice) sur un niveau de plus ;
  //  - retraitement (42 machines) : fluides 0..30 m = 8 melangeurs + 3 raffineries d'acide sulfurique + 3 de beton
  //    (120 x 45 m) ; 32..64 m les 4 accelerateurs (24 x 38 m, 32 m de haut) ; piles jusqu'a 90 m = 8 faconneuses et 16
  //    assembleuses (cellules de plutonium, silice).
  // Rangee des 2 combustibles et rangee des 2 retraitements de part et d'autre d'un couloir d'intrants de --couloir m (lignes
  // empilees), ouvert par une bande d'abord de --bouts m au bout u+ (cote des gisements). --z : base de l'etage des fluides
  // (m ; la mer est a -17 m : le niveau au ras de l'eau reste aux extracteurs). Centre = milieu du bloc.
  //   node fantome.js nuke [--z 0] [--couloir 20] [--bouts 15] [--familles combustible,retraitement] [--reprendre f]
  async nuke() {
    const fam = String(opt('familles', 'combustible,retraitement')).split(',');
    const C = Number(opt('couloir', '20')), B = Number(opt('bouts', '15'));
    const MOD = 120, VC = 30, VR = 45, H = 97;
    const avecC = fam.includes('combustible'), avecR = fam.includes('retraitement');
    if (!avecC && !avecR) throw new Error('--familles : combustible et / ou retraitement');
    const LV = (avecC ? VC : 0) + C + (avecR ? VR : 0), v0 = -LV / 2;
    const parts = [];
    const box = (u0, u1, va, vb, z0, z1) => parts.push({ u: (u0 + u1) / 2, v: (va + vb) / 2, z: (z0 + z1) / 2, lu: (u1 - u0) / 2, lv: (vb - va) / 2, lz: (z1 - z0) / 2 });
    let v = v0;
    if (avecC) { for (const u0 of [-MOD, 0]) { box(u0 + 1, u0 + MOD - 1, v, v + VC, 0, 30); box(u0 + 1, u0 + MOD - 1, v, v + VC, 32, 97); } v += VC; }
    box(-MOD, MOD, v, v + C, 0, H); v += C; // couloir des intrants
    if (avecR) { for (const u0 of [-MOD, 0]) { box(u0 + 1, u0 + MOD - 1, v, v + VR, 0, 30); box(u0 + 1, u0 + MOD - 1, v + 3.5, v + VR - 3.5, 32, 64); box(u0 + 1, u0 + MOD - 1, v, v + VR, 66, 90); } }
    box(MOD, MOD + B, v0, -v0, 0, H); // abord du cote des gisements
    parts.push({ u: 0, v: 0, z: (H + 20) / 2, lu: 1.5, lv: 1.5, lz: (H + 20) / 2 }); // mat au centre
    const back = opt('reprendre');
    const prev = back ? JSON.parse(require('fs').readFileSync(back, 'utf8').replace(/^﻿/, '')) : null;
    const opts = { center: [0, 0], z: prev ? prev.z : Number(opt('z', '0')) * 100 };
    if (prev && prev.frame) opts.frame = Object.assign({}, prev.frame, { z: prev.z, axis: prev.axis != null ? prev.axis : prev.frame.axis });
    const r = await poser(parts, opts, 'nuke');
    console.log('bloc nucleaire : ' + [avecC && '2 combustibles', avecR && '2 retraitements'].filter(Boolean).join(' + ') + ', couloir de ' + C + ' m, abord de ' + B + ' m au bout est, emprise ' + Math.round(2 * MOD + B) + ' x ' + Math.round(LV) + ' m, ' + H + ' m de haut (volumes estimes)');
    console.log(r.blocks, 'blocs ; ' + etat(r));
  },
  // couloirs d'intrants d'un plan (plan-carte/couloirs-*.json, ex. couloirs-nuke-s165.js), hologramme a part (« couloirs ») :
  // pile de convoyeurs de 2 m par ligne sur des poteaux empilables, au-dessus de --z m (30 par defaut ; 5 m au-dessus du sol la
  // ou il est plus haut : plateau, ascenseurs au pied), ligne d'uranium seule 3 m dessous, piquages d'un etage ; dans le
  // repere du plan (centre, axe du JSON), base a 0 m.
  //   node fantome.js couloirs <fichier.json> [--z 30] [--nom couloirs]
  async couloirs(fichier) {
    const J = JSON.parse(require('fs').readFileSync(fichier || path.join(__dirname, 'plan-carte', 'couloirs-nuke-s165.json'), 'utf8'));
    const Z0 = Number(opt('z', '30')), W = 1.2, parts = [];
    const seg = (a, b, z, lz) => {
      const du = (b.x - a.x) / 100, dv = (b.y - a.y) / 100, L = Math.hypot(du, dv);
      if (L > 0.5) parts.push({ u: (a.x + b.x) / 200, v: (a.y + b.y) / 200, z, lu: L / 2 + W, lv: W, lz, yaw: (Math.atan2(dv, du) * 180) / Math.PI });
    };
    for (const C of J.couloirs) {
      const ur = C.lignes.some((l) => l[0] === 'Uranium'), nPile = C.lignes.filter((l) => l[0] !== 'Uranium').length;
      let k = 0;
      [C.pts, ...(C.branches || [])].forEach((pts, j) => {
        for (let i = 0; i + 1 < pts.length; i++, k++) {
          const r = C.relief[k], base = r && r.mer < 0.5 ? Math.max(Z0, Math.ceil(r.sol + 5)) : Z0;
          const n = j > 0 ? 1 : (C.etages && C.etages[i] != null ? C.etages[i] : nPile);
          seg(pts[i], pts[i + 1], base + n, n);
          if (j === 0 && (C.uranium ? C.uranium[i] : ur && !(C.etages && C.etages[i] != null))) seg(pts[i], pts[i + 1], base - 3, 0.5);
        }
      });
    }
    const R = J.repere, opts = { center: [0, 0], frame: { x: R.centre.x, y: R.centre.y, z: 0, axis: R.axe } };
    const r = await poser(parts, opts, 'couloirs');
    console.log('couloirs : ' + J.couloirs.map((C) => C.nom + ' (' + C.lignes.length + ' lignes)').join(', ') + ' ; piles a ' + Z0 + ' m au moins');
    console.log(r.blocks, 'blocs ; ' + etat(r));
  },
  async fige() { console.log(JSON.stringify(await call('ghostSet', { name: opt('nom'), follow: false }))); },
  async suis() { console.log(JSON.stringify(await call('ghostSet', { name: opt('nom'), follow: true }))); },
  async altitude(m) { console.log(JSON.stringify(await call('ghostSet', { name: opt('nom'), z: Number(m) * 100 }))); },
  async actif(nom) { console.log(etat(await call('ghostSet', { name: nom, active: true }))); },
  async liste() {
    const g0 = await call('ghostGet');
    for (const n of g0.ghosts) { const g = await call('ghostGet', n); console.log(n.padEnd(12), String(g.blocks).padStart(4), 'blocs |', g.active ? 'actif' : '     ', '| centre', g.frame ? Math.round(g.frame.x) + ' ; ' + Math.round(g.frame.y) : '-', '| base', (g.z / 100).toFixed(1), 'm | axe', Math.round(g.axis * 10) / 10, '| collisions', g.collisions.length); }
    if (!g0.ghosts.length) console.log('aucun hologramme');
  },
  async lire() {
    const g = await call('ghostGet', opt('nom'));
    if (!g.frame) throw new Error('aucun fantome');
    const f = g.frame, a = rad(f.axis);
    // origine du plan (sortie de la gare, u = 0) : centre moins CENTER le long de u et v
    const b = rad(f.axis + 90);
    const ox = f.x - g.center[0] * 100 * Math.cos(a) - g.center[1] * 100 * Math.cos(b);
    const oy = f.y - g.center[0] * 100 * Math.sin(a) - g.center[1] * 100 * Math.sin(b);
    console.log('hologramme « ' + g.name + ' » : centre (' + Math.round(f.x) + ' ; ' + Math.round(f.y) + '), rails a ' + (f.z / 100).toFixed(1) + ' m, sens de marche dans les quais ' + Math.round((f.axis + 180) % 360) + ' deg, suivi ' + (g.follow ? 'oui' : 'non'));
    console.log('railplan : --origin ' + Math.round(ox) + ',' + Math.round(oy) + ',' + Math.round(f.z) + ' --axis ' + Math.round(f.axis * 10) / 10);
  },
  async retire() { console.log(JSON.stringify(await call('ghostRemove', opt('nom')))); },
};

const cmd = argv[0];
if (!COMMANDS[cmd]) {
  console.error('usage : node fantome.js gare [options] | tour [options] | nuke [options] | couloirs [fichier] | liste | actif <nom> | fige | suis | altitude <m> | lire | retire [--nom n]');
  process.exit(2);
}
COMMANDS[cmd](...argv.slice(1).filter((a) => !a.startsWith('--'))).catch((e) => { console.error('ERR', e.message); process.exit(1); });
