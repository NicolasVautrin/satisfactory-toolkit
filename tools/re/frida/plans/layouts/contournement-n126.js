// Contournement de la gare N126 O39 dans le sens sud (utilisateur, 15/11/2026 : « cette gare la, ca va pas du tout,
// y'a pas de by pass », option 1 : reprendre le debut de la voie sud de la bauxite pour une convergence a plat).
// Les trains de g (S150 O169 -> N266 E53 h3) qui descendent a vide traversaient les 4 quais de N126 O39.
// Montage du modele valide (layouts/gare-contournement.js) adapte : la gare est sur l'axe de la ligne, le contournement
// passe dans cet axe 9 m sous la gare (103 m ; rien sous la gare et ses quais entre 88 et 112 m, releve de la base du
// 15/11/2026) :
//  - aiguillage nord D sur la voie d'entree (joint a plat r_2147044328 / r_2145612883), descente en S jusqu'a RB (signal
//    de bloc, entree du contournement), droite a 103 m sous les quais, la gare, sa sortie, la boucle de demi-tour et le
//    rail de la bauxite (9 m au-dessus) jusqu'a B0, remontee de 8,9 m (19 % au plus) en tournant de 60 deg (rayon 35 m)
//    jusqu'a T (signal de chemin, a plat, a 6,2 m au moins de la voie de la bauxite), courbe de 20 deg (rayon 103 m)
//    jusqu'a la convergence C ;
//  - voie sud de la bauxite refaite a plat (111,9 m) depuis son joint JS (fin de r_2142984602, signal de chemin a la
//    place du signal de bloc 2142979141 : la convergence est un bloc de chemin de niveau) : arc de 40 deg (rayon
//    107 m) jusqu'a la droite au cap 130 de la ligne, C, signal de bloc de sortie E 12 m plus loin, puis rampe (14,7 %
//    au plus, raccords de gare) jusqu'a R3 (-603,8 ; -876,4 ; 145,5 m), ou la ligne existante monte deja a 10,5 % ;
//    rails demontes avant : r_2143009184, 2143009229, 2143009278, 2143009342, 2143009391 et les signaux 2142979141,
//    2142978267 ; signal de bloc P3 a l'ancien joint R2.
// Raccords de loin (references/rails.md) : chaque joint existant est une arrivee (D, JS, C) ; R3, en pente, par railLink
// (pas de signal dessus). Chaines de rails neufs depuis deux points libres : E (voie de la bauxite) et B0 (contournement).
// Repere monde, metres : node railplan.js layouts/contournement-n126.js check|build --origin 0,0,0 --axis 0
//   --nom contournement-n126
'use strict';

const LEVEL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_RailroadTrack_C_';
const rad = (d) => (d * Math.PI) / 180;

module.exports = () => {
  const joints = {}, rails = [], signals = [];
  const J = (n, x, y, z) => { joints[n] = [x, y, z]; return n; };
  // --- existant (bouts lus en jeu le 15/11/2026) ---
  J('DN', -387.10, -1420.50, 108.77); J('D', -391.86, -1390.66, 111.90); J('ENT', -391.86, -1344.86, 111.90);
  J('DIV', -382.50, -1222.69, 111.90); J('JS', -398.65, -1160.00, 111.90);
  const R1 = { x: -500.97, y: -999.01 }, DIR = { x: Math.cos(rad(130)), y: Math.sin(rad(130)) };
  const L = (t) => [R1.x - DIR.x * t, R1.y - DIR.y * t]; // droite au cap 130 de la ligne, t > 0 vers le nord-est
  const R3 = L(-160); J('R3', R3[0], R3[1], 145.50); J('R3b', -654.40, -815.40, 153.90);
  rails.push({ id: 'kD', from: 'DN', fromCap: 90, to: 'D', toCap: 90, fromGrade: 0.10, toGrade: 0, existing: LEVEL + '2147044328' });
  rails.push({ id: 'kE', from: 'D', fromCap: 90, to: 'ENT', toCap: 90, existing: LEVEL + '2145612883' });
  rails.push({ id: 'kS', from: 'DIV', fromCap: 100, to: 'JS', toCap: 90, existing: LEVEL + '2142984602' });
  rails.push({ id: 'kR', from: 'R3', fromCap: 130, to: 'R3b', toCap: 130, fromGrade: 0.105, toGrade: 0.105, existing: LEVEL + '2143009440' });

  // --- voie sud de la bauxite, a plat de JS a E, puis rampe jusqu'a R3 ---
  const Z0 = 111.90, RS = 107.4, cS = { x: joints.JS[0] - RS, y: joints.JS[1] }; // centre de l'arc (a l'ouest)
  const arcS = (h) => [cS.x - RS * Math.cos(rad(h + 90)), cS.y - RS * Math.sin(rad(h + 90))];
  J('M', ...arcS(110), Z0); J('C0', ...arcS(130), Z0); J('C', ...L(100), Z0); J('E', ...L(88), Z0);
  const G = 0.1469; // pente de la rampe ; transitions de 30 m depuis le plat (E) et vers la pente de la ligne (R3)
  J('P1', ...L(58), Z0 + 15 * G); J('P2', ...L(-11), Z0 + 15 * G + 69 * G); J('P3', ...L(-80), Z0 + 15 * G + 138 * G);
  J('P4', ...L(-130), Z0 + 15 * G + 188 * G);
  // chaine depuis le point libre E : vers JS (arrivee sur le joint existant), puis vers R3
  rails.push({ id: 's2', from: 'E', fromCap: 310, to: 'C', toCap: 310 });
  rails.push({ id: 's1c', from: 'C', fromCap: 310, to: 'C0', toCap: 310 });
  rails.push({ id: 's1b', from: 'C0', fromCap: 310, to: 'M', toCap: 290 });
  rails.push({ id: 's1a', from: 'M', fromCap: 290, to: 'JS', toCap: 270 });
  rails.push({ id: 'e1', from: 'E', fromCap: 130, to: 'P1', toCap: 130, fromGrade: 0, toGrade: G });
  rails.push({ id: 'e2', from: 'P1', fromCap: 130, to: 'P2', toCap: 130, fromGrade: G, toGrade: G });
  rails.push({ id: 'e3', from: 'P2', fromCap: 130, to: 'P3', toCap: 130, fromGrade: G, toGrade: G });
  rails.push({ id: 'e4', from: 'P3', fromCap: 130, to: 'P4', toCap: 130, fromGrade: G, toGrade: G });
  rails.push({ id: 'e5', from: 'P4', fromCap: 130, to: 'R3', toCap: 130, fromGrade: G, toGrade: 0.105 });

  // --- contournement : chaine depuis le point libre B0 (sous la sortie de la gare), vers D puis vers C ---
  const ZB = 103.0, XB = -391.86;
  J('B0', XB, -1162.0, ZB); J('Bm', XB, -1246.0, ZB); J('RB', XB, -1330.0, ZB); J('bN1', XB, -1360.33, (Z0 + ZB) / 2);
  const R2c = 103, cC = { x: joints.C[0] + R2c * Math.cos(rad(40)), y: joints.C[1] + R2c * Math.sin(rad(40)) };
  const T = [cC.x - R2c * Math.cos(rad(60)), cC.y - R2c * Math.sin(rad(60))];
  const R1c = 2 * (XB - T[0]); // arc de 60 deg depuis B1 (cap 90) jusqu'a T (cap 150) : T.x = XB - R1c / 2
  const yB1 = T[1] - R1c * Math.sin(rad(60));
  const c1 = { x: XB - R1c, y: yB1 }, arcB = (h) => [c1.x - R1c * Math.cos(rad(h + 90)), c1.y - R1c * Math.sin(rad(h + 90))];
  // profil de la remontee : S de B0 a T (8,9 m)
  const sB1 = yB1 - joints.B0[1], la = (R1c * Math.PI) / 9, S = sB1 + 3 * la;
  const zS = (s) => ZB + (Z0 - ZB) * (3 * (s / S) ** 2 - 2 * (s / S) ** 3);
  const gS = (s) => ((Z0 - ZB) * 6 * (s / S) * (1 - s / S)) / S;
  J('B1', XB, yB1, zS(sB1)); J('B2', ...arcB(110), zS(sB1 + la)); J('B3', ...arcB(130), zS(sB1 + 2 * la)); J('T', ...T, Z0);
  rails.push({ id: 'm2', from: 'B0', fromCap: 270, to: 'Bm', toCap: 270 });
  rails.push({ id: 'm1', from: 'Bm', fromCap: 270, to: 'RB', toCap: 270 });
  rails.push({ id: 'bN2', from: 'RB', fromCap: 270, to: 'bN1', toCap: 270, fromGrade: 0, toGrade: (2 * (Z0 - ZB)) / 60.66 * 0.75 });
  rails.push({ id: 'bN1', from: 'bN1', fromCap: 270, to: 'D', toCap: 270, fromGrade: (2 * (Z0 - ZB)) / 60.66 * 0.75, toGrade: 0 });
  rails.push({ id: 'c0', from: 'B0', fromCap: 90, to: 'B1', toCap: 90, fromGrade: 0, toGrade: gS(sB1) });
  rails.push({ id: 'c1', from: 'B1', fromCap: 90, to: 'B2', toCap: 110, fromGrade: gS(sB1), toGrade: gS(sB1 + la) });
  rails.push({ id: 'c2', from: 'B2', fromCap: 110, to: 'B3', toCap: 130, fromGrade: gS(sB1 + la), toGrade: gS(sB1 + 2 * la) });
  rails.push({ id: 'c3', from: 'B3', fromCap: 130, to: 'T', toCap: 150, fromGrade: gS(sB1 + 2 * la), toGrade: 0 });
  rails.push({ id: 'cT', from: 'T', fromCap: 150, to: 'C', toCap: 130 });

  // --- signaux (garde le bout `end` du rail `rail`) ---
  signals.push({ id: 'xRB', type: 'block', rail: 'bN2', end: 'from' }); // entree du contournement (trains vers le sud)
  signals.push({ id: 'xT', type: 'path', rail: 'c3', end: 'to' });      // convergence C, cote contournement
  signals.push({ id: 'xJS', type: 'path', rail: 'kS', end: 'to' });     // convergence C, cote gare
  signals.push({ id: 'xE', type: 'block', rail: 's2', end: 'from' });   // sortie de la convergence
  signals.push({ id: 'xP3', type: 'block', rail: 'e3', end: 'to' });    // ligne de la bauxite (ancien joint R2)
  return { joints, rails, signals, signalsLeftHanded: true, info: { R1c, yB1, S, T } };
};
