// Gisements de la plaine cotiere du site nucleaire S165 O195 (plan s-site1-cop-rf ; utilisateur, 28/11/2026 : « go » pour les
// gisements fer S180, cuivre S186, calcaire S184 et fer S172) : foreuses Mk3 a 250 % (foreuses.js, sortie orientee), puis
// lignes en l'air sur relais (trajet-lib.js) jusqu'aux tetes qui attendent, dans le repere du bloc (x = 100 v - 86 200,
// y = -100 u - 254 500 ; hauteurs : monde - 17 m) :
//  - fer S180 O168 (BP_ResourceNode80, pur, 1 200) : 884 -> tete « fer » du tronc (u 165, v 250, 43 m, par le sud) ; 224 ->
//    tete du fer de la bande S181 (u 96, v 241, 21 m), contre la face du rocher de 46 m : ligne au ras du sol (17 m) sous la
//    bande le long de v 246, puis ascenseur de 4 m dans son entree nord (Input3) ; l'arrivee de minerai de l'acier de S181
//    (86,4) est posee avec le charbon compacte (liaison S227 -> S181) ;
//  - cuivre S186 O172, calcaire S184 O151, fer S172 O164 : phases suivantes.
// Usage : node gisements-s165.js <s180|...> [--dry]. Etat : gisements-s165-state.json (non versionne) ; foreuses :
//   foreuses-gisements-s165-state.json. Etiquettes : module:nuke-s165, circuit:gisements-s165.
'use strict';

const path = require('path');
const { etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const R = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, origine: { x: -86200, y: -254500 }, dz: 1700 });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 'gisements-s165-state.json'), dry: DRY, nom: 'gisements S165', appel: call });
const T = require('./trajet-lib')({ P, call, REC });
const TAG = 'module:nuke-s165', CIRC = 'circuit:gisements-s165';
// point (u, v, hauteur monde en m) -> repere du bloc ; spl : repartiteur a ce point
const L = (u, v, zm, spl) => Object.assign({ x: Math.round(-86200 + 100 * v), y: Math.round(-254500 - 100 * u), z: Math.round(zm * 100 - 1700) }, spl ? { spl: true } : {});
const foreuse = (g) => (require('./foreuses-gisements-s165-state.json')[g] || {}).foreuse;
const COULOIR = () => require('./nuke-s165-couloir-state.json').actors;
const S181 = () => require('./s181-state.json').actors;

const PHASES = {
  // fer S180 : sortie (u 139,8, v 255,1, 17,3 m) vers le nord -> repartiteur SF (143, 255) : tout droit vers la tete du
  // tronc (montee de 26 m en (147, 255), arrivee par le sud) ; cote ouest -> S181
  async s180() {
    const F = foreuse('80');
    if (!F && !DRY) throw new Error('foreuse 80 non posee (node foreuses.js 80@248 --nom gisements-s165)');
    await T.trajet('fer tronc', F, 'N', [L(143, 255, 17.3, true), L(147, 255, 17.3), L(147, 255, 43), L(147, 250, 43), L(155, 250, 43)], COULOIR()['tete fer'], 'S');
    await T.trajet('fer S181', A('fer tronc 0'), 'O', [L(143, 246, 17), L(96, 246, 17), L(96, 241, 17)], S181()['bas minerai fer tete'], 'N', { finLift: true });
  },
  // cuivre S186 (BP_ResourceNode83, pur) : foreuse au cap 225 (plein nord refuse, FGCDInvalidFloor au pied du rocher de 45 m),
  // sortie (97,4, 189, 12,9 m) -> repartiteur SC (101, 187) :
  //  - tout droit : montee a 27 m, ligne le long de v 165 (les rochers de 54 m couvrent v 172..200 au nord), puis le long de
  //    u 165 SOUS les trois tetes du tronc (cuivre-ouest v 170 / 33 m, cuivre-est v 175 / 35 m, cuivre-plaine v 180 / 41 m :
  //    arrivee par le sud impossible, rocher) : repartiteur sous les deux premieres, ascenseur vertical de son cote sud vers
  //    l'entree sud de la tete ; la ligne finit sous cuivre-plaine (finLift) ; 791 /min ;
  //  - cote ouest : S181 (120) : au ras du sol vers u 82, montee a 35 m (au-dessus de la conduite d'eau de la bande, 30 m),
  //    le long de u 82, descente en (86, 337) vers l'entree sud (Input2) de la tete du cuivre de la bande (k7).
  async s186() {
    const F = foreuse('83');
    if (!F && !DRY) throw new Error('foreuse 83 non posee (node foreuses.js 83@225 --nom gisements-s165)');
    await T.trajet('cuivre tronc', F, 'N', [L(101, 187, 13, true), L(106, 187, 13), L(106, 187, 27), L(106, 165, 27), L(160, 165, 27), L(165, 165, 27),
      L(165, 170, 27, true), L(165, 175, 27, true), L(165, 180, 27)], COULOIR()['tete cuivre-plaine'], 'S', { finLift: true });
    await T.lien('cuivre tronc > ouest', A('cuivre tronc 6'), 'S', COULOIR()['tete cuivre-ouest'], 'S', true);
    await T.lien('cuivre tronc > est', A('cuivre tronc 7'), 'S', COULOIR()['tete cuivre-est'], 'S', true);
    await T.trajet('cuivre S181', A('cuivre tronc 0'), 'O', [L(101, 182, 13), L(82, 182, 13), L(82, 182, 35), L(82, 337, 35), L(86, 337, 35), L(86, 337, 21)],
      S181()['bas minerai cuivre tete'], 'S');
  },
  // calcaire S184 (BP_ResourceNode85, pur) : sortie (33,4, 389,6, 12,2 m) vers le nord ; ligne au ras du sol (18 m) le long de
  // v 390 (le replat de 50 m commence a v 395 entre u 60 et 84), SOUS la bande de S181 (fond des raffineries du bas a 20 m) :
  //  - repartiteur SK (120, 390) sous la bande, cote est -> S181 (173) : le long de u 120 sous la bande, montee de 35 m en
  //    (120, 452) (creux entre la falaise de u 130 et celle de u 108), arrivee par l'est a la tete du beton (124, 445, 53 m) ;
  //  - tout droit -> montee a 30 m en (160, 390), ligne SOUS les tetes du tronc le long de u 165 : repartiteur sous « calcaire »
  //    (v 400, 39 m ; ascenseur de 9 m), fin sous « silice-calcaire » (v 405, 77 m ; ascenseur de 47 m) ; 1 027 /min.
  async s184() {
    const F = foreuse('85');
    if (!F && !DRY) throw new Error('foreuse 85 non posee (node foreuses.js 85@248 --nom gisements-s165)');
    await T.trajet('calcaire tronc', F, 'N', [L(37, 390, 12.5), L(60, 390, 18), L(120, 390, 18, true), L(160, 390, 18), L(160, 390, 30), L(165, 390, 30),
      L(165, 400, 30, true), L(165, 405, 30)], COULOIR()['tete silice-calcaire'], 'S', { finLift: true });
    await T.lien('calcaire tronc > calcaire', A('calcaire tronc 6'), 'S', COULOIR()['tete calcaire'], 'S', true);
    await T.trajet('calcaire S181', A('calcaire tronc 2'), 'E', [L(120, 395, 18), L(120, 452, 18), L(120, 452, 53), L(124, 452, 53)], S181()['haut calcaire tete'], 'E');
  },
  // fer S172 (BP_ResourceNode81, pur) : sortie (184,1, 313,6, 17,4 m) vers le sud -> repartiteur SG (180, 314) : cotes libres
  // pour S126 O146 (116, liaison a venir) ; tout droit -> sous le tronc a v 300 (20 m ; poteaux du tronc poses en l'air a
  // 30 m), montee a 37 m en (160, 300), le long de u 160 (sous les arrivees des tetes du tronc : or 45, poutres 53, fer 43),
  // montee a 43 m en (160, 244), entree ouest de la tete « fer » du tronc (44 pour la plaine, avec les 884 de S180).
  async s172() {
    const F = foreuse('81');
    if (!F && !DRY) throw new Error('foreuse 81 non posee (node foreuses.js 81@68 --nom gisements-s165)');
    await T.trajet('fer S172', F, 'S', [L(180, 314, 17.4, true), L(180, 300, 20), L(160, 300, 20), L(160, 300, 37), L(160, 244, 37), L(160, 244, 43), L(165, 244, 43)],
      COULOIR()['tete fer'], 'O');
  },
  // fer S172 -> S126 O146 (116 /min, cellule de toles ; tete « minerai S0 » (330, 472, 177 m), entree tournee vers +u / -v) :
  // sortie est du repartiteur SG, sous le tuyau d'acide (u 181, 25 m), le long de v 320 (18-22 m), de u 240 (plaine basse),
  // de v 420 (pied de la falaise, 30 m, 5 m au sud du tuyau d'acide a 45 m), colonne de quatre ascenseurs en quinconce dans
  // la vallee (342, 440..455) jusqu'a 177 m, arrivee par le nord de la tete
  async s172s126() {
    const S0 = require('./s126-state.json').actors['minerai S0'];
    if (!S0) throw new Error('tete minerai S0 de S126 absente (s126.js tolesMinerai)');
    await T.trajet('fer S126', A('fer S172 0'), 'E', [L(180, 320, 17.4), L(190, 320, 18), L(240, 320, 22), L(240, 420, 22), L(342, 420, 30), L(342, 440, 30),
      L(342, 440, 68), L(342, 445, 68), L(342, 445, 106), L(342, 450, 106), L(342, 450, 144), L(342, 455, 144), L(342, 455, 177), L(342, 466, 177)], S0, 'N');
  },
  // soufre S166 O145 (BP_ResourceNode71_UAID_..., pur, sur l'axe du couloir, plateau a 127 m) : sortie (173,3, 507,2, 129,3 m)
  // vers l'ouest -> repartiteur SS (173, 503). Les tetes est du tronc sont en escalier le long de u 175 (v 410 a 445, 37 a
  // 75 m, devant la falaise) : arrivee par leur entree NORD, depuis deux colonnes d'ascenseurs en l'air 20 m avant la falaise ;
  //  - tout droit -> soufre des cellules (tete v 420, 57 m) : ligne a 133 m le long de u 183, descente en (183, 423 / 420) ;
  //  - cote nord -> soufre de la bande (tete v 410, 37 m) : ligne a 133 m le long de u 186, descente en (186, 413 / 410).
  async s166() {
    const F = foreuse('71_UAID_40B076DF2F797CDB01_1695622247');
    if (!F && !DRY) throw new Error('foreuse 71 non posee');
    await T.trajet('soufre cellules', F, 'O', [L(173, 503, 130, true), L(173, 498, 130), L(183, 498, 130), L(183, 425, 133), L(183, 425, 95), L(183, 420, 95),
      L(183, 420, 57), L(179, 420, 57)], COULOIR()['tete soufre-cellules'], 'N');
    await T.trajet('soufre bande', A('soufre cellules 0'), 'N', [L(180, 503, 130), L(191, 503, 130), L(191, 415, 133), L(191, 415, 85), L(191, 410, 85), L(191, 410, 37), L(179, 410, 37)],
      COULOIR()['tete soufre-bande'], 'N');
  },
  // courant des foreuses (foreuses.js ne les cable pas) : un poteau Mk3 au sol a cote de chacune, cable a la foreuse et au
  // poteau alimente le plus proche (fils libres, 90 m au plus)
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    // poteau(x) de chaque foreuse ; soufre S166 (plateau, aucun poteau alimente a 90 m) : chaine pied de foreuse -> bord
    // de la falaise -> poteau en l'air devant la falaise (cables de 60 m au plus), puis le reseau de S181
    const POTEAUX = { 80: [[137, 264, 16]], 83: [[86, 182, 12]], 85: [[22, 381, 10]], 81: [[195, 323, 17]],
      '71_UAID_40B076DF2F797CDB01_1695622247': [[166, 512, 128], [166, 456, 120], [158, 432, 70]] };
    for (const [g, pts] of Object.entries(POTEAUX)) {
      const Qs = [];
      for (const [i, [u, v, zm]] of pts.entries()) Qs.push(await P.build('poteau foreuse ' + g.split('_')[0] + (i ? ' ' + i : ''), REC.pole, L(u, v, zm), 0));
      await P.cables([[Qs[0], foreuse(g)]], () => 'poteau foreuse ' + g.split('_')[0]);
      await P.cables(Qs.slice(1).map((q, i) => [Qs[i], q]), (a) => 'chaine foreuse ' + g.split('_')[0] + ' ' + String(a).split('_').pop());
      if (DRY) continue;
      const Q = Qs[Qs.length - 1], r = await reseauProche(Q);
      await P.cables([[Q, r]], () => 'reseau foreuse ' + g.split('_')[0]);
    }
  },
};
const A = (k) => P.A(k);
// poteau alimente le plus proche (fils libres) a moins de 90 m, hors pieces de ce script
async function reseauProche(a) {
  const client = require('./client');
  const mine = new Set(Object.values(P.st.actors));
  const at = (await client.call('pose', a)).location;
  const items = (await client.call('scan', 'FGBuildablePowerPole', at, 9000, 60, {})).items.filter((i) => !mine.has(i.path));
  for (const it of items) {
    const p = await client.call('power', it.path);
    if (p.circuitId >= 0 && p.wires < p.maxWires) { console.log('reseau'.padEnd(44), it.path.split('.').pop(), 'a', Math.round(it.distance / 100), 'm, circuit', p.circuitId); return it.path; }
  }
  throw new Error('aucun poteau alimente a moins de 90 m de ' + a.split('.').pop());
}

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node gisements-s165.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
etiquettes(TAG, CIRC, 'role:ligne');
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
