// Voie 1 (etage 1 de la voie basse : double voie a 7,5 m posee par layouts/hub.js --etage 1 --ouest 2160) recoupee aux
// raccords des futurs anneaux d'etage 1 (utilisateur, 11/11/2026 : « la voie 1 aussi prevois ou seront les anneaux et
// pose les signaux ou ils seront »). Un anneau d'etage 1 viendra au-dessus de chaque anneau de l'etage bas, comme
// vbd1-e1, vbd2-e1 et anneau-vb-e1 : vbd3 a vbd6 entre vbd2-e1 et le virage du bout (u 2160 du repere du hub).
// Ses raccords a la voie sont ceux de layouts/anneau-voie-basse.js --ecart 7.5 : SI / NO a l'est, SO / NI a l'ouest,
// a cx -/+ (W / 2 + R - (7,5 - VN) / 2) = 76,25 m du centre. La droite est refaite avec un joint a chaque raccord (et au
// centre de l'anneau : rails de 90 m au plus), et les signaux de l'anneau y sont poses des maintenant :
//  - voie sud (vers l'ouest) : entree eSi (chemin) au raccord est, sortie xSo (bloc) au raccord ouest ;
//  - voie nord (vers l'est) : entree eNi (chemin) au raccord ouest, sortie xNo (bloc) au raccord est.
// Centres des anneaux : origines des etats des anneaux de l'etage bas (anneau-vbd<k>-state.json), pas recopiees.
// Bouts gardes : MSw / MNw de vbd2-e1 a l'est, XSt1 / XNt1 de hub1 (virage du bout) a l'ouest.
// A la pose d'un de ces anneaux (anneau-ici.js) : la voie aboutit deja a ses raccords, et ses signaux de ligne y sont.
//
// Repere : celui de vbd2-e1 (origine 39716,-261512,2839, axe 180 : u ouest, v nord) ; voie sud v -0,5, voie nord v 7.
// node railplan.js layouts/voie1-anneaux.js check|build --origin 39716,-261512,2839 --axis 180 --nom voie1-anneaux
'use strict';
const fs = require('fs');
const path = require('path');

const R = 18, VN = 6.5, ECART = 7.5; // comme layouts/anneau-voie-basse.js (--ecart 7.5)
const HG = require('./hub-helices.js').geometry();
const W = HG.UW - HG.UE0; // 117,5 m
const RAC = W / 2 + R - (ECART - VN) / 2; // 76,25 m du centre de l'anneau a ses raccords
const VS = -(ECART - VN) / 2, VNN = VN + (ECART - VN) / 2; // -0,5 / 7
const ANNEAUX = [3, 4, 5, 6];
const PLANS = path.join(__dirname, '..') + '/';
const LEVEL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const state = (nom) => JSON.parse(fs.readFileSync(PLANS + nom + '-state.json', 'utf8'));

module.exports = (o) => {
  const [ox, oy] = String(o.origin || '').split(',').map(Number);
  if (!Number.isFinite(ox) || Number(o.axis) !== 180) throw new Error('--origin <cx de vbd2-e1>,-261512,2839 --axis 180');
  const U = (x) => (ox - x) / 100;
  const e1 = state('anneau-vbd2-e1').rails, hub1 = state('hub1').rails;
  const joints = {}, rails = [], signals = [];
  const J = (name, u, v) => { joints[name] = [u, v, 0]; return name; };
  const rail = (id, from, to, extra) => rails.push(Object.assign({ id, from, fromCap: 0, to, toCap: 0 }, extra || {}));
  const sig = (id, type, r, end) => signals.push({ id, type, rail: r, end });
  // Bouts gardes, releves en jeu le 11/11/2026 : MSw / MNw de vbd2-e1 finissent en x 30 817 (joint de la droite d'origine,
  // ex-XS8 / XN8) ; XSt1 / XNt1 partent de u 2160 du repere du hub (x -74 661) et tournent vers le sud (caps -50 / -50)
  const X0 = 30817, XEND = -74661;
  for (const [k, v] of [['S', VS], ['N', VNN]]) {
    J(k + 'R', U(ox - 100 * (W / 2 + R - (ECART - VN) / 2)), v); // raccord ouest de vbd2-e1 (SO / NI)
    J(k + '0', U(X0), v);
    rails.push({ id: 'M' + k + 'w', from: k + 'R', fromCap: 0, to: k + '0', toCap: 0, existing: e1['M' + k + 'w'] });
    let prev = k + '0';
    for (const a of ANNEAUX) {
      const cx = state('anneau-vbd' + a).frame.origin.x;
      J(k + 'E' + a, U(cx) - RAC, v); J(k + 'C' + a, U(cx), v); J(k + 'W' + a, U(cx) + RAC, v);
      rail(k + a + 'l', prev, k + 'E' + a); rail(k + a + 'e', k + 'E' + a, k + 'C' + a); rail(k + a + 'w', k + 'C' + a, k + 'W' + a);
      prev = k + 'W' + a;
    }
    J(k + 'END', U(XEND), v);
    J(k + 'm', (joints[prev][0] + joints[k + 'END'][0]) / 2, v);
    rail(k + 'f1', prev, k + 'm'); rail(k + 'f2', k + 'm', k + 'END');
    // virage du bout (hub1), garde : seul son debut compte ici
    // bout sud du rail XSt1 / XNt1, releve en jeu le 11/11/2026 : (-76 002 ; -260 837) / (-76 576 ; -261 319)
    const t1 = hub1['X' + k + 't1'], TM = { S: [-76002, -260837], N: [-76576, -261319] }[k];
    J(k + 'tm', U(TM[0]), (oy - TM[1]) / 100);
    rails.push({ id: 'X' + k + 't1', from: k + 'END', fromCap: 0, to: k + 'tm', toCap: -50, existing: t1.includes('/') ? t1 : LEVEL + t1 });
  }
  for (const a of ANNEAUX) {
    const next = ANNEAUX[ANNEAUX.indexOf(a) + 1];
    sig('eSi' + a, 'path', 'S' + a + 'l', 'to'); // entree de l'anneau depuis l'est (voie sud)
    sig('xSo' + a, 'block', 'S' + a + 'w', 'to'); // sortie vers l'ouest
    sig('eNi' + a, 'path', next ? 'N' + next + 'l' : 'Nf1', 'from'); // entree depuis l'ouest (voie nord)
    sig('xNo' + a, 'block', 'N' + a + 'e', 'from'); // sortie vers l'est
  }
  return { joints, rails, signals, signalsLeftHanded: true };
};
