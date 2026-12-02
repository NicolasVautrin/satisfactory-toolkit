// Pole de gares empilees desservi par deux helices (utilisateur, 22/11/2026 : « quand plusieurs gares , on les stacks avec
// helices », « ok et maintenant comment tu arrive et sort de la ? », « go ») ; premier pole : S157 E232 (3 gares sur la
// crete du bord du monde, tournees 0, 16 et 26 du plan up-ns1c).
//
// Les trains traversent leur gare dans un seul sens, sans boucle de demi-tour : ils entrent par le dernier quai et sortent
// par la gare.
//  - Entree, au-dela du dernier quai : la voie d'arrivee (cote v-) fait un demi-tour de niveau jusqu'a l'aiguillage de
//    l'etage du bas, sur l'axe des gares ; l'helice montante U part de la cote v+ (hors de la zone des tampons, qui
//    s'arrete au dernier quai), un aiguillage par etage ; chaque aiguillage envoie le train droit dans le dernier quai de
//    sa gare (17 m, signal de bloc d'entree, 12 m). Etage du haut : fin de l'helice, sans aiguillage.
//  - Helice de sortie D (descendante), au-dela de la sortie des gares, cote v+ : chaque gare la rejoint droit (12 m, signal,
//    17 m) par une convergence (palier de niveau avant le point de convergence) ; en bas, un arc de niveau la tourne vers la
//    voie de depart.
//  - Circulation a gauche : arrivee et depart en double voie a 7,5 m ; l'arrivee contourne la sortie cote v- (la ou la
//    voie de depart n'est pas) et longe les gares a 34 m de leur axe.
// Signaux (references/rails.md « Conventions de signalisation » et « Helices a etages ») : bloc a l'entree de U (une gare
// par tournee, un train par tournee : un train qui monte trouve toujours sa gare libre, U est un seul bloc) ; entree de
// chaque gare en bloc ; sortie en chemin quand elle donne sur une convergence, sinon bloc ; sur D, chemin en haut de
// chaque palier et bloc au point de convergence.
//
// Repere de railplan : origine = sortie de la gare du bas, u vers ses quais, v = u + 90 (cote des connecteurs des quais),
// z vertical ; etage k a 24,9 k m. Cap de u multiple de 10 deg (bouts libres arrondis au pas de 10 deg du jeu).
//   node railplan.js layouts/gares-empilees.js check --origin <x,y,z> --axis <cap> [--etages 3] [--depart 110]
//   node railplan.js layouts/gares-empilees.js build ... --gares <etat0>,<etat1>,<etat2> --nom <pole>-voies
// --depart : cap de la voie de depart dans le repere (oppose : arrivee) ; --gares : etats railplan des gares empilees
// (layouts/hub-gare.js), du bas vers le haut, pour accrocher les voies a leurs bouts (rails existants du plan).
'use strict';
const fs = require('fs');
const path = require('path');

const R = 17; // rayon des helices (minimum du jeu a bouts de niveau)
const G = Math.tan((25 * Math.PI) / 180);
const LQ = (Math.PI * R) / 2;
const ETAGE = 2 * LQ * G; // 24,9 m
const QUAIS = 80; // gare + 4 quais
// rail de 12 m entre une gare et son signal, puis 17 m jusqu'a l'helice : a 13 m, le palier de l'helice passait a 4,4 m du
// rail de la gare (blocs fusionnes par le jeu sous 6,2 m ; il faut 15,8 m au moins avec R = 17)
const ENT = 12, LIEN = 17;
const UD = -(ENT + LIEN), UU = QUAIS + ENT + LIEN; // points de tangence des helices sur l'axe des gares
const ECART = 7.5; // double voie
const RA = 25; // rayon du virage de l'arrivee
const LONG = 40; // bouts de la double voie, laisses libres pour la ligne
const TURN = [[0, 0], [0, G], [G, G], [G, 0]]; // un tour : palier, rampe, pleine pente, rampe
const rad = (d) => (d * Math.PI) / 180;

module.exports = (o = {}) => {
  const N = Number(o.etages || 3);
  const DEP = Number(o.depart != null ? o.depart : 110);
  const joints = {}, rails = [], signals = [];
  const J = (n, u, v, z = 0) => { joints[n] = [u, v, z]; return n; };
  const rail = (id, from, fromCap, to, toCap, extra = {}) => rails.push(Object.assign({ id, from, fromCap, to, toCap }, extra));
  const sig = (id, type, r, end) => signals.push({ id, type, rail: r, end });
  const z = (k) => ETAGE * k;

  // gares : sortie O<k> (u 0), dernier quai F<k> (u 80) ; rails existants (voies integrees) si --gares
  const etats = o.gares ? String(o.gares).split(',') : [];
  for (let k = 0; k < N; k++) {
    J('O' + k, 0, 0, z(k)); J('F' + k, QUAIS, 0, z(k));
    if (etats[k]) {
      const st = JSON.parse(fs.readFileSync(path.join(__dirname, '..', etats[k] + '-state.json'), 'utf8'));
      const t = st.integrated;
      J('S' + k, 16, 0, z(k)); J('P' + k, QUAIS - 16, 0, z(k));
      rail('G' + k, 'S' + k, 180, 'O' + k, 180, { existing: t[0] }); // voie de la gare
      rail('M' + k, 'P' + k, 180, 'S' + k, 180, { existing: t[2] }); // quais du milieu (blocs : gare d'un seul tenant)
      rail('Q' + k, 'F' + k, 180, 'P' + k, 180, { existing: t[t.length - 1] }); // dernier quai
    }
  }

  // entree : demi-tour de niveau cote v- (centre (UU, -R)) qui prend l'arrivee par son point bas (cap +u) jusqu'au point
  // d'etage du bas U0 (UU, 0, cap -u) ; puis helice montante U cote v+ (centre (UU, +R), tangente en U0, parcourue phi
  // decroissant = sens de pose). Les deux cercles se touchent en U0 : au-dessus du point bas, rien (une helice d'un seul
  // cote passait a 6,2 m au-dessus de l'arrivee, le jeu en demande 7).
  const cUb = { u: UU, v: -R }, cU = { u: UU, v: R };
  const pt = (c, phi, zz) => [c.u + R * Math.cos(rad(phi)), c.v + R * Math.sin(rad(phi)), zz];
  joints.Ua = pt(cUb, 270, 0); joints.Ub = pt(cUb, 360, 0); joints.U0 = pt(cUb, 450, 0);
  rail('Ub1', 'Ua', 0, 'Ub', 90); rail('Ub2', 'Ub', 90, 'U0', 180);
  {
    let phi = 270, zz = 0, n = 0;
    for (let k = 1; k < N; k++) for (const [g0, g1] of TURN) {
      const next = phi - 90; zz += (LQ * (g0 + g1)) / 2; n++;
      const from = n === 1 ? 'U0' : 'U' + (n - 1), to = 'U' + n;
      joints[to] = pt(cU, next, Math.round(zz * 1000) / 1000);
      rail('Uq' + n, from, phi - 90, to, next - 90, { fromGrade: g0, toGrade: g1 });
      phi = next;
    }
  }
  // helice de sortie D : centre (UD, +R), point d'etage (UD, 0) ; posee du bas vers le haut (phi croissant), parcourue en
  // descendant (phi decroissant)
  const cD = { u: UD, v: R };
  const pD = (phi, zz) => [cD.u + R * Math.cos(rad(phi)), cD.v + R * Math.sin(rad(phi)), zz];
  joints.D0 = pD(270, 0);
  {
    let phi = 270, zz = 0, n = 0;
    for (let k = 1; k < N; k++) for (const [g0, g1] of TURN) {
      const next = phi + 90; zz += (LQ * (g0 + g1)) / 2; n++;
      joints['D' + n] = pD(next, Math.round(zz * 1000) / 1000);
      rail('Dq' + n, 'D' + (n - 1), phi + 90, 'D' + n, next + 90, { fromGrade: g0, toGrade: g1 });
      phi = next;
    }
  }
  const etageU = (k) => (k === 0 ? 'U0' : 'U' + 4 * k), etageD = (k) => 'D' + 4 * k;

  // depart : arc de niveau au bas de D (phi 270 -> 270 - (180 - DEP)), puis LONG m au cap DEP ; pose avant les branches
  // (ordre aux convergences : le rail qui repart d'un point de convergence d'abord ; sinon la sortie de l'etage du bas ne
  // trouve pas a quoi s'accrocher, « aucun connecteur de normale attendue », 22/11/2026)
  const phiX = 270 - (180 - DEP);
  joints.DX = pD(phiX, 0);
  rail('Dx', 'D0', 180, 'DX', DEP);
  const dDep = [Math.cos(rad(DEP)), Math.sin(rad(DEP))];
  J('DEP', joints.DX[0] + LONG * dDep[0], joints.DX[1] + LONG * dDep[1]);
  rail('Dep', 'DX', DEP, 'DEP', DEP);

  // branches d'etage
  for (let k = 0; k < N; k++) {
    J('EG' + k, QUAIS + ENT, 0, z(k)); J('XG' + k, -ENT, 0, z(k));
    rail('E' + k, etageU(k), 180, 'EG' + k, 180); rail('Ei' + k, 'EG' + k, 180, 'F' + k, 180);
    rail('Xg' + k, 'O' + k, 180, 'XG' + k, 180); rail('X' + k, 'XG' + k, 180, etageD(k), 180);
    sig('eE' + k, 'block', 'E' + k, 'to'); // entree de la gare, 12 m avant le dernier quai
    sig('sX' + k, k < N - 1 ? 'path' : 'block', 'Xg' + k, 'to'); // sortie, 12 m apres la gare
    if (k < N - 1) {
      sig('sD' + (4 * k + 1), 'path', 'Dq' + (4 * k + 2), 'from'); // haut du palier de la convergence de l'etage k
      sig('sD' + 4 * k, 'block', 'Dq' + (4 * k + 1), 'from'); // point de convergence
    }
  }


  // arrivee : voie parallele a ECART m cote v- de la voie de depart (circulation a gauche), cap DEP + 180, puis virage de
  // rayon RA jusqu'a la droite v = -2R (cap 0), qui longe les gares jusqu'au point bas de U
  const ARR = DEP + 180;
  const nrm = [Math.cos(rad(DEP + 90)), Math.sin(rad(DEP + 90))]; // normale a gauche du depart
  const side = nrm[1] > 0 ? -1 : 1; // decalage vers v-
  const p0 = [joints.DX[0] + side * ECART * nrm[0], joints.DX[1] + side * ECART * nrm[1]];
  const dA = [Math.cos(rad(ARR)), Math.sin(rad(ARR))];
  const tI = (-2 * R - p0[1]) / dA[1]; // intersection avec v = -2R
  const I = [p0[0] + tI * dA[0], -2 * R];
  const turn = ((360 - ARR) % 360 + 360) % 360; // virage de ARR a 0 (vers +v puis +u)
  const T = RA * Math.tan(rad(turn / 2));
  J('A1', I[0] - T * dA[0], I[1] - T * dA[1]);
  J('A2', I[0] + T, I[1]);
  J('AF', joints.DEP[0] + side * ECART * nrm[0], joints.DEP[1] + side * ECART * nrm[1]);
  const mid = (joints.A2[0] + joints.Ua[0]) / 2;
  J('A3', mid, -2 * R);
  rail('Ar', 'AF', ARR, 'A1', ARR); rail('Av', 'A1', ARR, 'A2', 0); rail('Al1', 'A2', 0, 'A3', 0); rail('Al2', 'A3', 0, 'Ua', 0);
  sig('eU', 'block', 'Al2', 'to'); // entree de l'helice U

  return { joints, rails, signals, signalsLeftHanded: true };
};
