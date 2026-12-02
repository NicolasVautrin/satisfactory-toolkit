// Tournees de trains entre poles de gare (utilisateur, 18/11/2026 : « on aurait moyen de modeliser avec mode de
// chargement mixte, voire de tournees multi poles / gares ? », « on etait sur une optique differente (centraliser la
// production via maxi hub), la j'ai l'impression qu'on y gagnerait a etre plus souple »).
// Etape apres les passes : les flux de pole de gare a pole de gare sont connus (registre gares-plan-R.json : quais purs
// par objet). On choisit des LIGNES : une ligne = un cycle de poles de gare (2 a K arrets), une gare de 4 quais a chaque
// arret, des trains de 4 wagons. Regle de maitrise des quais : un rang de wagon porte toujours le meme troncon de flux
// (objet, origine -> destination) ; un rang peut porter plusieurs troncons sur une ligne s'ils ne se touchent pas (aucun
// arret en commun, origine et destination comprises : un quai ne peut pas decharger puis recharger le meme wagon).
// CORRESPONDANCES (utilisateur, meme jour : « y'aurait moyen de modeliser les flux entre gares du meme pole ? ca
// permettrait de cloisonner les tournees ») : un flux peut passer par un pole de correspondance h (detour <= DETOUR x le
// trajet direct) : il arrive par une ligne a une gare de h, rejoint par convoyeur une autre gare de h et repart par une
// autre ligne ; cout RELAIS par wagon transborde (un quai de dechargement + un quai de chargement + le convoyeur).
// Regles comparees : (a) couples a sens unique (regle actuelle), (b) couples en mode mixte (retour charge), (c) tournees
// de 3 poles au plus, (d) de 4 poles au plus, (e) et (f) : les memes avec correspondances. Cout : GARE par gare + KM par
// km de ligne (cycle) + RELAIS ; HiGHS natif.
//   node tournees.js <R> [--gare 3000000] [--km 100000] [--relais 1000000] [--detour 1.5] [--temps 120] [--sans-relais]
//                        [--cpsat <s>] [--depart <nom>]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const R = process.argv[2] || '1200';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
// correspondance gratuite (utilisateur, 18/11/2026 : « les correspondances c'est cout 0 on est d'accord ? sauf le temps de
// dechargement / rechargement bien sur ») : ses quais sont ceux des gares des deux lignes, deja comptes
const GARE = arg('gare', 3000000), KM = arg('km', 100000), TEMPS = arg('temps', 120), RELAIS = arg('relais', 0), DETOUR = arg('detour', 1.5);
// --scen def : ne resoudre que ces regles (lettres a a f)
const SCEN = (() => { const i = process.argv.indexOf('--scen'); return i < 0 ? 'abcdef' : process.argv[i + 1]; })();
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const PILES = J('piles.json');
const DESC = { 'lingots de caterium': 'Desc_GoldIngot_C', 'poutres moulees': 'Desc_SteelPlate_C', 'toles a la vapeur': 'Desc_CopperSheet_C', 'tuyaux en fer': 'Desc_SteelPipe_C', 'plaques de fer': 'Desc_IronPlate_C', 'silice bon marche': 'Desc_Silica_C', caoutchouc: 'Desc_Rubber_C', 'cristaux de quartz': 'Desc_QuartzCrystal_C', 'cartes de circuits': 'Desc_CircuitBoard_C', 'plaques renforcees': 'Desc_IronPlateReinforced_C', rotors: 'Desc_Rotor_C', stators: 'Desc_Stator_C', 'limiteurs IA': 'Desc_CircuitBoardHighSpeed_C', 'barres EM': 'Desc_ElectromagneticControlRod_C', oscillateurs: 'Desc_CrystalOscillator_C', coke: 'Desc_PetroleumCoke_C', 'lingots de cuivre': 'Desc_CopperIngot_C', dissipateurs: 'Desc_AluminumPlateReinforced_C', 'charbon compacte': 'Desc_CompactedCoal_C', cables: 'Desc_Cable_C' };
// HARDCODE (estimation) : pile 100 pour un objet absent de piles.json (charbon compacte), a relire en jeu par stackSize
const pile = (item) => PILES[DESC[item.replace(/ \(nucleaire\)$/, '')]] || 100;
const { paires } = J('gares-plan-' + R + '.json');
// FLUIDES (utilisateur, 21/11/2026 : « les wagons fluid peuvent pas etre partages », « et meme un wagon fluid ne peut
// transporter qu'un seul type de fluid sur une tournee ») : un wagon de fluide est un autre vehicule qu'un wagon de
// marchandises ; il ne se partage jamais avec d'autres objets, et son rang dans le train ne porte qu'un fluide sur toute la
// tournee. Fluide = marque « fluide » du registre (juge-tournees.js), sinon nom connu.
const NOMS_FLUIDES = new Set(['azote', 'petrole', 'pétrole', 'carburant', 'acide nitrique', 'acide sulfurique', 'eau', 'carburant pour fusees', 'carburant ionise', 'gaz azote']);
// poles de gare actifs et flux (objet, origine -> destination, quais, debit)
// --depart <nom> (22/11/2026) : solution de depart prise dans tournees-<nom>.json (meme regle), pour reprendre une solution
// apres un changement du modele (rangs exacts : la tournee qui ne tient plus est reparee par le solveur)
const DEPART = (() => { const i = process.argv.indexOf('--depart'); return i < 0 ? null : J('tournees-' + process.argv[i + 1] + '.json'); })();
// Point representatif d'un pole = la premiere zone rencontree dans le registre : il depend de l'ordre des paires, donc des
// flux. Sur up-ns1c-cj (23/11/2026, memes zones que up-ns1c), trois poles avaient ainsi bouge de ~400 m, et le reseau
// (reseau-voie.js) en tirait de faux changements aux noeuds deja construits. Avec --depart, les poles du depart qui ont encore
// une zone a moins de 500 m sont crees d'abord, a leur point et dans leur ordre : memes poles, memes numeros.
const hubs = [];
if (DEPART) { const pts = paires.flatMap((p) => [p.a, p.b]); for (const q of DEPART.hubs) if (pts.some((p) => Math.hypot(q.x - p.x, q.y - p.y) < 50000)) hubs.push({ x: q.x, y: q.y }); }
const hub = (p) => { let h = hubs.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) < 50000); if (h < 0) { hubs.push({ x: p.x, y: p.y }); h = hubs.length - 1; } return h; };
const flux = [];
let internes = 0;
for (const p of paires) for (const it of p.items) {
  const o = hub(p.a), d = hub(p.b); const item = it.item.replace(/ \(nucleaire\)$/, '');
  if (o === d) { internes += it.q; continue; } // deux zones a moins de 500 m : meme pole, l'echange se fait par convoyeur
  const f = flux.find((x) => x.o === o && x.d === d && x.item === item);
  if (f) { f.quais += it.quais; f.q += it.q; } else flux.push({ k: flux.length, o, d, item, quais: it.quais, q: it.q, fluide: !!it.fluide || NOMS_FLUIDES.has(item) });
}
if (internes) console.log('flux entre zones d un meme pole (moins de 500 m, par convoyeur) :', Math.round(internes), '/min');
// 1 600 /min au plus par quai, pur ou partage (utilisateur, 20/11/2026 : « caoutchouc 1755 /min, c'est trop, on a dit
// 1600/min max ») : un flux pur recoit au moins ceil(debit / 1 600) wagons, meme si sa passe lui en comptait moins
const QUAI_MAX = arg('quai-max', 1600);
for (const f of flux) f.quais = Math.max(f.quais, Math.ceil(f.q / QUAI_MAX - 1e-9));
// remplissage d'un wagon en piles par minute (pour les trains par minute de la ligne) : flux pur = debit par wagon / pile
for (const f of flux) f.sw = f.q / f.quais / pile(f.item);
// WAGONS PARTAGES (utilisateur, 19/11/2026 : « quais ressources mixtes ? », « les trieurs s'assurent de tout consommer
// quitte a envoyer au broyeur ») : les objets d'un meme trajet (meme pole de depart, meme pole d'arrivee) se partagent
// un wagon, dans la limite posee le 18/11 (« a condition que ca ne depasse pas 1 600/min ») ; au dechargement, le trieur
// envoie chaque objet vers sa ligne et le surplus au broyeur. Rangement : par debit decroissant, chaque objet dans le
// premier wagon partage ou il tient (--objets-max : objets par wagon, sans limite par defaut). Un objet qui depasse
// le plafond garde ses wagons purs. --mixte 0 : quais purs (regle precedente).
// Regle par defaut depuis le 19/11 (utilisateur : « on generalise les wagons partages ») : essai sur le plan du 19/11,
// 49 gares / 13 lignes au lieu de 70 / 19 pour le meme trafic (53 wagons au lieu de 92).
const MIX = arg('mixte', QUAI_MAX), OBJMAX = arg('objets-max', Infinity);
if (MIX > 0) {
  const groupes = new Map();
  for (const f of flux) { const k = f.o + '>' + f.d; if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(f); }
  const garde = [], mixtes = [];
  for (const fs_ of groupes.values()) {
    const bins = [];
    for (const f of [...fs_].sort((a, b) => b.q - a.q)) {
      if (f.q > MIX || f.fluide) { garde.push(f); continue; } // fluide : wagon a lui seul
      const b = bins.find((x) => x.q + f.q <= MIX && x.m.length < OBJMAX);
      if (b) { b.q += f.q; b.m.push(f); } else bins.push({ q: f.q, m: [f] });
    }
    for (const b of bins) {
      if (b.m.length === 1) { garde.push(b.m[0]); continue; }
      const purs = b.m.reduce((s, f) => s + f.quais, 0);
      mixtes.push({ o: b.m[0].o, d: b.m[0].d, item: 'mixte (' + b.m.map((f) => f.item + ' ' + Math.round(f.q)).join(' + ') + ')', quais: 1, q: b.q, sw: b.m.reduce((s, f) => s + f.q / pile(f.item), 0), purs, objets: b.m.map((f) => ({ item: f.item, q: Math.round(f.q * 10) / 10 })) });
    }
  }
  const eco = mixtes.reduce((s, m) => s + m.purs - 1, 0);
  console.log('wagons partages (<= ' + MIX + ' /min) :', mixtes.length, 'wagons pour', mixtes.reduce((s, m) => s + m.purs, 0), 'wagons purs (', eco, 'de moins ) | objets par wagon :', JSON.stringify(mixtes.reduce((c, m) => { const n = m.item.split(' + ').length; c[n] = (c[n] || 0) + 1; return c; }, {})));
  flux.length = 0; for (const f of [...garde, ...mixtes]) flux.push({ ...f, k: flux.length });
}
const dist = (a, b) => Math.hypot(hubs[a].x - hubs[b].x, hubs[a].y - hubs[b].y) / 100000; // km
const nm = (h) => card(hubs[h].x, hubs[h].y);
console.log('R', R, 'm :', hubs.length, 'poles de gare actifs,', flux.length, 'flux,', flux.reduce((s, f) => s + f.quais, 0), 'quais (wagons) a placer | reference (paires actuelles) :', paires.length, 'paires,', 2 * paires.reduce((s, p) => s + p.gares, 0), 'gares');
// troncons (jambes) et routes : sans correspondance, une jambe par flux ; avec, aussi o -> h -> d par un pole h
function routes(relais) {
  const jambes = [], jk = new Map();
  // q : debit du flux direct de la jambe (affiche sur la carte pour chaque wagon)
  const jambe = (o, d, item, sw, q = 0, fluide = false, objets = null) => { const k = o + '>' + d + '|' + item; let j = jk.get(k); if (!j) { j = { k: jambes.length, o, d, item, sw: 0, q: 0, fluide, objets }; jambes.push(j); jk.set(k, j); } j.sw = Math.max(j.sw, sw); j.q += q; return j; };
  const RT = flux.map((f) => {
    const qw = f.sw; const rs = [{ i: 0, via: null, j: [jambe(f.o, f.d, f.item, qw, f.q, f.fluide, f.objets || null)] }];
    if (relais) for (let h = 0; h < hubs.length; h++) if (h !== f.o && h !== f.d && dist(f.o, h) + dist(h, f.d) <= DETOUR * dist(f.o, f.d)) rs.push({ i: rs.length, via: h, j: [jambe(f.o, h, f.item, qw, 0, f.fluide), jambe(h, f.d, f.item, qw, 0, f.fluide)] });
    return { f, rs };
  });
  return { jambes, RT };
}
const permutations = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
// --elague (utilisateur, 20/11/2026 : « y'a trop de lignes ou seul le premier wagon sert ») : une boucle de 3 ou 4 arrets
// dont les flux ne se touchent a aucun arret coute autant de gares que des navettes separees, avec autant de trajets a
// vide : ces candidates sont retirees, navettes et vraies boucles (flux qui partagent un arret) restent. Effet mesure le
// 20/11 : 126 candidates sur 17 688 seulement ; les 59 lignes a un wagon venaient de boucles qui auraient pu porter plus
// de flux mais n'en chargeaient que deux disjoints (solveur arrete a 66 % d'ecart). Option gardee, pas dans la chaine.
const ELAGUE = process.argv.includes('--elague'); let elagues = 0;
// lignes candidates : cycles de K arrets au plus, chaque arret origine ou destination d'une jambe interne a la ligne
function candidats(K, mixte, jambes) {
  const out = [];
  const actifs = [...new Set(jambes.flatMap((f) => [f.o, f.d]))].sort((a, b) => a - b);
  const combis = (arr, k) => (k === 0 ? [[]] : arr.flatMap((x, i) => combis(arr.slice(i + 1), k - 1).map((c) => [x, ...c])));
  for (let k = 2; k <= K; k++) for (const set of combis(actifs, k)) {
    for (const rest of permutations(set.slice(1))) {
      const cyc = [set[0], ...rest];
      if (k === 2 && rest[0] < set[0]) continue;
      const pos = new Map(cyc.map((h, i) => [h, i]));
      // jambes servies : origine et destination sur la ligne ; arrets occupes de l'origine a la destination (inclus)
      const servis = jambes.filter((f) => pos.has(f.o) && pos.has(f.d)).map((f) => { const i = pos.get(f.o), j = pos.get(f.d); const occ = []; for (let t = i; ; t = (t + 1) % k) { occ.push(t); if (t === j) break; } return { j: f, occ }; });
      if (!servis.length) continue;
      if (!cyc.every((h, i) => servis.some((s) => s.occ[0] === i || s.occ[s.occ.length - 1] === i))) continue; // arret inutile
      if (ELAGUE && k >= 3) { const charge = new Array(k).fill(0); for (const s of servis) for (const i of s.occ) charge[i]++; if (Math.max(...charge) <= 1) { elagues++; continue; } }
      if (k === 2 && !mixte) { // couples a sens unique : une ligne par sens
        for (const [a, b] of [[cyc[0], cyc[1]], [cyc[1], cyc[0]]]) { const sv = servis.filter((s) => s.j.o === a && s.j.d === b); if (sv.length) out.push({ cyc: [a, b], servis: sv, km: 2 * dist(a, b) }); }
        continue;
      }
      out.push({ cyc, servis, km: cyc.reduce((s, h, i) => s + dist(h, cyc[(i + 1) % k]), 0) });
    }
  }
  return out;
}
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const cle = (c) => c.cyc.join('-'), cleJ = (j) => j.o + '>' + j.d + '|' + j.item;
function resoudre(nom, K, mixte, relais, depart) {
  const { jambes, RT } = routes(relais);
  const C = candidats(K, mixte, jambes);
  if (ELAGUE) console.log('candidates elaguees (boucles de flux disjoints, equivalentes a des navettes) :', elagues, '| restent', C.length);
  const rv = (r, i) => 'r_' + r.f.k + '_' + i;
  // solution de depart (regle sans correspondances, meme K) : memes lignes, flux en direct
  let fichierDepart = null, cols = null;
  if (depart) {
    cols = {};
    const repris = new Set();
    C.forEach((c, t) => { const x = depart.x.get(cle(c)); if (x) cols['x_' + t] = x; for (const s of c.servis) { const w = depart.w.get(cle(c) + '#' + cleJ(s.j)); if (w) { cols['w_' + t + '_' + s.j.k] = w; repris.add(cle(c) + '#' + cleJ(s.j)); } } });
    for (const r of RT) cols[rv(r, 0)] = r.f.quais;
    // repli par trajet (23/11/2026, plan up-ns1c-cj : memes trajets et memes wagons que up-ns1c, mais le contenu des wagons
    // partages a change, donc leur nom) : un wagon de solides du depart dont le nom n'existe plus est repris, sur sa ligne,
    // par un wagon de solides du meme trajet encore sans ligne (partages avec partages d'abord, pour garder les trieurs)
    if (depart.t) {
      const ligne = new Map(C.map((c, t) => [cle(c), t])), quais = new Map();
      for (const r of RT) quais.set(r.rs[0].j[0], (quais.get(r.rs[0].j[0]) || 0) + r.f.quais);
      const poses = new Map(); for (const [v, w] of Object.entries(cols)) if (v[0] === 'w') { const k = +v.split('_')[2]; poses.set(k, (poses.get(k) || 0) + w); }
      const trajets = new Map(); for (const u of depart.t) { if (u.fluide || repris.has(u.ligne + '#' + u.trajet + '|' + u.item)) continue; if (!trajets.has(u.trajet)) trajets.set(u.trajet, []); for (let n = 0; n < u.w; n++) trajets.get(u.trajet).push(u); }
      let n = 0, perdus = 0;
      for (const [trajet, us] of trajets) {
        const besoin = []; for (const j of jambes) if (!j.fluide && j.o + '>' + j.d === trajet) for (let q = poses.get(j.k) || 0; q < (quais.get(j) || 0); q++) besoin.push(j);
        us.sort((a, b) => b.mixte - a.mixte); besoin.sort((a, b) => (b.objets ? 1 : 0) - (a.objets ? 1 : 0));
        us.forEach((u, i) => { const t = ligne.get(u.ligne), j = besoin[i]; if (t == null || !j) { perdus++; return; } const v = 'w_' + t + '_' + j.k; cols[v] = (cols[v] || 0) + 1; n++; });
      }
      console.log('depart : wagons repris par leur trajet (contenu change) :', n, perdus ? '| sans equivalent : ' + perdus : '');
    }
  }
  const L = ['Minimize', ' obj:' + C.map((c, t) => T(GARE * c.cyc.length + KM * c.km, 'x_' + t)).join('') + (relais ? RT.flatMap((r) => r.rs.filter((x) => x.via != null).map((x) => T(RELAIS, rv(r, x.i)))).join('') : ''), 'Subject To'];
  // RANGS (utilisateur, 22/11/2026 : « plafonne a 4 wagons et cherche l'ordre des wagons ») : 4 rangs par train, compte
  // exact. Deux troncons ne partagent un rang que s'ils sont de la meme sorte (solides, ou le meme fluide) et n'ont aucun
  // arret en commun (depart et arrivee compris). Un troncon couvre au moins 2 arrets : un rang en porte 2 au plus, et
  // seulement sur une tournee de 4 arrets (deux troncons d'un arret au suivant, sur les deux moities du cycle). Rangs d'une
  // ligne = wagons - partages (paires p, chaque wagon dans une paire au plus). L'ancienne borne (wagons presents a chaque
  // arret <= 4 par train) laissait passer des troncons qui se chevauchent deux a deux en cercle : la tournee 2 du plan
  // up-ns1c (acide nitrique, moteurs, cristaux, generateurs, fusees) demandait 5 rangs.
  const sorte = (j) => (j.fluide ? 'f' + j.item : 's'), partages = [];
  C.forEach((c, t) => {
    const pp = [];
    if (c.cyc.length === 4) for (const a of c.servis) for (const b of c.servis) if (a.j.k < b.j.k && a.occ.length === 2 && b.occ.length === 2 && sorte(a.j) === sorte(b.j) && !a.occ.some((i) => b.occ.includes(i))) pp.push([a, b]);
    const pv = (p) => 'p_' + t + '_' + p[0].j.k + '_' + p[1].j.k;
    L.push(' r_' + t + ':' + c.servis.map((s) => T(1, 'w_' + t + '_' + s.j.k)).join('') + pp.map((p) => T(-1, pv(p))).join('') + T(-4, 'x_' + t) + ' <= 0');
    for (const s of c.servis) { const q = pp.filter((p) => p.includes(s)); if (q.length) L.push(' m_' + t + '_' + s.j.k + ':' + q.map((p) => T(1, pv(p))).join('') + T(-1, 'w_' + t + '_' + s.j.k) + ' <= 0'); }
    for (const p of pp) partages.push(pv(p));
    // TRIEURS (utilisateur, 22/11/2026 : « je crois que 2 trieurs tiennent pas sur 2 quais voisins ») : un trieur (quai qui
    // decharge un wagon partage) remplit la voie de son quai (broyeur de 16 m sous les conteneurs, sur 16 m de voie ; tetes
    // de ligne en colonnes jusqu'a 24 m et plus) : jamais deux trieurs sur des quais voisins, donc 2 au plus par gare de 4
    // quais (quais 1 et 3, 1 et 4, 2 et 4). L'ordre des wagons qui les separe a chaque gare : ordre-wagons.js.
    for (let i = 0; i < c.cyc.length; i++) {
      const sv = c.servis.filter((s) => s.j.objets && s.j.objets.length >= 2 && s.occ[s.occ.length - 1] === i);
      if (sv.length) L.push(' tr_' + t + '_' + i + ':' + sv.map((s) => T(1, 'w_' + t + '_' + s.j.k)).join('') + T(-2, 'x_' + t) + ' <= 0');
    }
    // depart : partages pris dans l'ordre parmi les wagons de la solution de depart (wagons pas encore apparies)
    if (cols) { const reste = new Map(c.servis.map((s) => [s, cols['w_' + t + '_' + s.j.k] || 0])); for (const p of pp) { const n = Math.min(reste.get(p[0]), reste.get(p[1])); if (n > 0) { cols[pv(p)] = n; reste.set(p[0], reste.get(p[0]) - n); reste.set(p[1], reste.get(p[1]) - n); } } }
  });
  if (cols) { fichierDepart = S + 'tournees-depart.json'; fs.writeFileSync(fichierDepart, JSON.stringify(cols)); }
  // chaque jambe : wagons des lignes >= wagons des routes qui l'empruntent ; chaque flux : ses quais repartis sur ses routes
  for (const j of jambes) {
    const ws = C.flatMap((c, t) => (c.servis.some((s) => s.j === j) ? ['w_' + t + '_' + j.k] : []));
    const us = RT.flatMap((r) => r.rs.filter((x) => x.j.includes(j)).map((x) => rv(r, x.i)));
    L.push(' cov_' + j.k + ':' + ws.map((w) => T(1, w)).join('') + us.map((u) => T(-1, u)).join('') + ' >= 0');
  }
  for (const r of RT) L.push(' fl_' + r.f.k + ':' + r.rs.map((x) => T(1, rv(r, x.i))).join('') + ' = ' + r.f.quais);
  // ajout ligne a ligne : L.push(...tableau) depasse la pile d'appel a 105 000 candidates (tournees de 5 arrets, 19/11)
  const ajoute = (...tabs) => { for (const tab of tabs) for (const x of tab) L.push(x); };
  L.push('Bounds');
  ajoute(C.map((c, t) => ' 0 <= x_' + t + ' <= 10'), C.flatMap((c, t) => c.servis.map((s) => ' 0 <= w_' + t + '_' + s.j.k + ' <= 16')), RT.flatMap((r) => r.rs.map((x) => ' 0 <= ' + rv(r, x.i) + ' <= 16')), partages.map((p) => ' 0 <= ' + p + ' <= 16'));
  L.push('General');
  ajoute(C.map((c, t) => ' x_' + t), C.flatMap((c, t) => c.servis.map((s) => ' w_' + t + '_' + s.j.k)), RT.flatMap((r) => r.rs.map((x) => ' ' + rv(r, x.i))), partages.map((p) => ' ' + p));
  L.push('End');
  fs.writeFileSync(S + 'tournees.lp', L.join('\n'));
  // --cpsat <s> (utilisateur, 20/11/2026 : « est ce que CP-SAT serait meilleur sur ce genre de pb ? ») : CP-SAT au lieu de
  // HiGHS ; sur le modele du haut du plan (17 660 candidates), HiGHS restait 15 min sur sa premiere solution (246 gares,
  // 55 lignes a un wagon), CP-SAT en 10 min : 103 gares, 33 lignes de 2 a 4 wagons, et 5 min de HiGHS ensuite n'ont rien
  // gagne. cpsat_tournees.py ecrit tournees-sol.json au meme format ; lance sans -I (dateutil dans le site utilisateur)
  const CPSAT = arg('cpsat', 0);
  const run = CPSAT > 0
    ? spawnSync('python', [S + 'cpsat_tournees.py', S + 'tournees.lp', S + 'tournees-sol.json', String(CPSAT), '16', ...(fichierDepart ? [fichierDepart] : [])], { encoding: 'utf8', maxBuffer: 1 << 28 })
    : spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'tournees.lp', S + 'tournees-sol.json', String(TEMPS), '0.01', ...(fichierDepart ? [fichierDepart] : [])], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (CPSAT > 0) fs.writeFileSync(S + 'tournees-cpsat.log', (run.stdout || '') + (run.stderr || ''));
  if (run.status !== 0) throw new Error(run.stderr);
  const sol = J('tournees-sol.json'); const val = (v) => sol.columns[v] || 0;
  // ligne retenue sans aucun wagon (solveur arrete au plafond de temps, 20/11/2026 : « -Infinity trains/min ») : elle ne
  // sert rien, la retirer garde la solution valable et moins chere
  const lignes = C.map((c, t) => ({ ...c, x: Math.round(val('x_' + t)), w: c.servis.map((s) => ({ j: s.j, w: Math.round(val('w_' + t + '_' + s.j.k)) })).filter((x) => x.w > 0) })).filter((l) => l.x > 0 && l.w.length);
  // trains par minute d'une ligne : celui de la jambe la plus exigeante (piles par minute d'un wagon / 32 piles par wagon)
  for (const l of lignes) l.tpm = Math.max(...l.w.map((x) => x.j.sw / 32));
  const corresp = RT.flatMap((r) => r.rs.filter((x) => x.via != null && Math.round(val(rv(r, x.i))) > 0).map((x) => ({ f: r.f, via: x.via, w: Math.round(val(rv(r, x.i))) })));
  const gares = lignes.reduce((s, l) => s + l.x * l.cyc.length, 0);
  const trainKm = lignes.reduce((s, l) => s + l.x * l.tpm * l.km, 0);
  const pour = { x: new Map(lignes.map((l) => [cle(l), l.x])), w: new Map(lignes.flatMap((l) => l.w.map((x) => [cle(l) + '#' + cleJ(x.j), x.w]))) };
  return { nom, statut: sol.status, candidats: C.length, lignes, corresp, gares, nLignes: lignes.reduce((s, l) => s + l.x, 0), trainKm, departs: lignes.reduce((s, l) => s + l.x * l.tpm, 0), pour };
}
const sansRelais = process.argv.includes('--sans-relais');
const REGLES = { a: ['(a) couples a sens unique', 2, false, false], b: ['(b) couples en mode mixte', 2, true, false], c: ['(c) tournees de 3 poles au plus', 3, true, false], d: ['(d) tournees de 4 poles au plus', 4, true, false], e: ['(e) 3 poles + correspondances', 3, true, true], f: ['(f) 4 poles + correspondances', 4, true, true], g: ['(g) navettes + correspondances', 2, true, true] };
// (e) part de (c), (f) part de (d) : memes tournees, flux en direct ; le solveur ne peut que faire mieux
const res = []; const par = {};
// --depart <nom> : voir plus haut (DEPART)
const departDe = (nom) => {
  const r = DEPART && DEPART.res.find((x) => x.nom === nom);
  if (!r) return null;
  // poles du depart reconnus a leur position (leur numero suit l'ordre des paires du registre, qui peut changer d'un plan a
  // l'autre) ; cycle ecrit comme les candidates : plus petit numero en tete, meme sens
  const H = DEPART.hubs.map((p) => hubs.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) < 50000));
  const cyc = (c) => { const m = c.map((h) => H[h]), i = m.indexOf(Math.min(...m)); return [...m.slice(i), ...m.slice(0, i)].join('-'); };
  const L = r.lignes.filter((l) => l.cyc.every((h) => H[h] >= 0));
  if (L.length < r.lignes.length) console.log('depart :', r.lignes.length - L.length, 'tournees ecartees (pole absent de ce plan)');
  return {
    x: new Map(L.map((l) => [cyc(l.cyc), l.x])), w: new Map(L.flatMap((l) => l.w.map((x) => [cyc(l.cyc) + '#' + H[x.o] + '>' + H[x.d] + '|' + x.item, x.w]))),
    t: L.flatMap((l) => l.w.map((x) => ({ ligne: cyc(l.cyc), trajet: H[x.o] + '>' + H[x.d], item: x.item, w: x.w, fluide: !!x.fluide, mixte: x.objets ? 1 : 0 }))),
  };
};
// --compter : nombre de tournees candidates par regle, sans resoudre (taille du modele avant de lancer)
if (process.argv.includes('--compter')) { for (const c of SCEN) if (REGLES[c]) { const { jambes } = routes(REGLES[c][3]); console.log(REGLES[c][0], ':', candidats(REGLES[c][1], REGLES[c][2], jambes).length, 'candidates'); } process.exit(0); }
for (const c of SCEN) {
  if (!REGLES[c] || (sansRelais && 'efg'.includes(c))) continue;
  // tournees de 5 arrets essayees le 19/11 (105 000 candidates, 558 000 variables : HiGHS ne finit pas la relaxation en
  // 15 min) puis abandonnees (utilisateur : « on laisse tomber les tournees a 5 arrets »)
  const base = { e: 'c', f: 'd', g: 'b' }[c];
  if (base && !par[base]) par[base] = resoudre(...REGLES[base]);
  const r = resoudre(...REGLES[c], base ? par[base].pour : departDe(REGLES[c][0])); par[c] = r; res.push(r);
}
for (const r of res) console.log(r.nom.padEnd(34), '|', String(r.gares).padStart(3), 'gares |', String(r.nLignes).padStart(2), 'lignes |', String(r.corresp.reduce((s, c) => s + c.w, 0)).padStart(2), 'wagons en correspondance |', r.departs.toFixed(1), 'trains/min |', r.trainKm.toFixed(1), 'train-km/min |', r.candidats, 'candidates,', r.statut);
const best = res.reduce((a, b) => (b.gares < a.gares ? b : a));
console.log('== lignes de', best.nom);
for (const l of best.lignes.sort((a, b) => b.cyc.length - a.cyc.length)) console.log('  ', (l.x > 1 ? l.x + ' x ' : '') + l.cyc.map(nm).join(' -> ') + ' -> (retour)', '|', l.km.toFixed(1), 'km |', l.tpm.toFixed(2), 'trains/min |', l.w.map((x) => x.j.item + ' ' + nm(x.j.o) + '>' + nm(x.j.d) + (x.w > 1 ? ' (' + x.w + ' wagons)' : '')).join(', '));
if (best.corresp.length) console.log('== correspondances :', best.corresp.map((c) => c.f.item + ' ' + nm(c.f.o) + ' > ' + nm(c.via) + ' > ' + nm(c.f.d) + (c.w > 1 ? ' (' + c.w + ' wagons)' : '')).join(' | '));
fs.writeFileSync(S + 'tournees-' + R + '.json', JSON.stringify({ hubs, res: res.map((r) => ({ nom: r.nom, gares: r.gares, corresp: r.corresp.map((c) => ({ item: c.f.item, o: c.f.o, via: c.via, d: c.f.d, w: c.w })), lignes: r.lignes.map((l) => ({ cyc: l.cyc, x: l.x, km: l.km, tpm: l.tpm, w: l.w.map((x) => ({ item: x.j.item, o: x.j.o, d: x.j.d, w: x.w, q: Math.round(x.j.q), ...(x.j.fluide ? { fluide: true } : {}), ...(x.j.objets ? { objets: x.j.objets } : {}) })) })) })) }));
