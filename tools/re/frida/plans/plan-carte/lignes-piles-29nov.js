// Declaration des lignes du plan s-site1-cop-rf portees par les piles posees avant plan.js (29/11/2026) : champ « plan »
// ecrit dans chaque ligne des plans de pile (layouts/pile-*.json), d'apres les en-tetes des scripts de couloir
// (n108-epine.js, n108-branches.js, n61-couloir.js, couloir-n80-s113.js, noeud-s113.js, s90.js, s181-couloirs.js,
// nuke-s165-couloir.js) et plan.js site / troncon. [] : ligne interne au site (pas une ligne du plan). Absente : laissee
// non declaree (lignes collectrices de calcaire de l'epine de N108 : attribuees a la pose de leurs gisements).
// Usage unique : node plan-carte/lignes-piles-29nov.js, puis node plan.js etiqueter <layouts...> --appliquer.
'use strict';
const fs = require('fs');
const path = require('path');

const Q165 = 'RawQuartz:N144O172>S165O195', Q222 = 'RawQuartz:N144O172>S222O139';
const SAM142 = 'SAM:N142O182>S25E16', STA = 'sta:N108O195>S8O1', U = 'Uranium:S52O76>S165O195';
const CU62 = ['Copper:S109O157>S62O101', 'Copper:S113O160>S62O101'];
const OSC = ['osc:S90O198>S165O195', 'osc:S90O198>S222O139'], ALC = ['alc:S90O198>S165O195', 'alc:S90O198>S181O168'];
const LIA90 = ['lia:S165O195>S90O198', 'lia:S222O139>S90O198'], CAO = ['cao:S207E187>S90O198', 'cao:S207E187>S10O219'];
const FER165 = ['Iron:S180O168>S165O195', 'Iron:S172O164>S165O195'];
const D = {
  'n108-epine': {
    'cristaux-temporels': ['tcr:N108O195>N68E62'], quartz: ['RawQuartz:N140O194>N61O195', 'RawQuartz:N140O194>N108O195'],
    'quartz-n80': [Q165, Q222], limiteurs: ['lia:N151O243>S10O219'], alclad: ['alc:S10O219>N151O243'],
    oscillateurs: ['osc:S10O219>N200O254'], ptf: ['ptf:N177O8>N151O243'], fer: ['Iron:N45O259>N200O254'],
    or: ['Gold:N80O178>N151O243'], 'charbon-compacte': ['cc:S207E187>N151O243'], sam: [SAM142],
    'cristaux-quartz': ['cqz:N108O195>S90O198', 'cqz:N108O195>S10O219'],
  },
  'n108-nordest': { sam: [SAM142], ptf: ['ptf:N177O8>N151O243', 'ptf:N177O8>N108O195'] },
  'n108-sudest': { 'quartz-n80': [Q165, Q222], sam: [SAM142], or: ['Gold:N80O178>N151O243'], fer: ['Iron:N45O259>N200O254'], 'charbon-compacte': ['cc:S207E187>N151O243'] },
  'n61-s90': {
    cristaux: ['cqz:N61O195>S90O198'], cuivre: ['Copper:N51O267>S10O219'], limiteurs: ['lia:N151O243>S10O219'],
    calcaire: ['Stone:N26O195>N108O195'], alclad: ['alc:S10O219>N151O243'], oscillateurs: ['osc:S10O219>N200O254'], caoutchouc: ['cao:S207E187>S10O219'],
  },
  'n80-s113-a': { rq: [Q165, Q222], sam: [SAM142], sta: [STA] },
  'n80-s113-b': { rq: [Q165, Q222], sta: [STA], sam: [SAM142], sam300: ['SAM:S21O144>S25E16'], uranium: [U], cuivre: CU62 },
  s113: { osc: OSC, uranium: [U], alclad: ALC, quartz: [Q165, Q222], limiteurs: LIA90, cuivre: CU62, caoutchouc: CAO },
  's90-s113': { osc: OSC, alclad: ALC, limiteurs: LIA90, caoutchouc: CAO },
  's181-s113': { limiteurs: LIA90, caoutchouc: CAO },
  's181-s227': { osc: ['osc:S90O198>S222O139'], quartz: [Q222], or: ['Gold:S227O132>S165O195'], limiteurs: ['lia:S222O139>S90O198'], caoutchouc: CAO, calcaire: ['Stone:S153O89>S165O195'], cc: ['cc:S207E187>S181O168'] },
  's165-tronc': {
    'cuivre-ouest': ['Copper:S186O172>S165O195'], 'cuivre-est': ['Copper:S186O172>S165O195'], 'soufre-bande': ['Sulfur:S166O145>S165O195'],
    calcaire: ['Stone:S184O151>S165O195'], 'cuivre-plaine': ['Copper:S186O172>S165O195'], fer: FER165, or: ['Gold:S227O132>S165O195'],
    alclad: ['alc:S90O198>S165O195'], ds: [], poutres: ['pmo:S181O168>S165O195'], limiteurs: ['lia:S165O195>S90O198'],
    'soufre-cellules': ['Sulfur:S166O145>S165O195'], rotors: ['rot:S181O168>S165O195'], 'quartz-transit': [Q222], 'alclad-transit': ['alc:S90O198>S181O168'],
    osc: ['osc:S90O198>S165O195'], em: [], 'osc-transit': ['osc:S90O198>S222O139'], 'lca-1': [], 'lca-2': [], quartz: [Q165],
    'silice-calcaire': ['Stone:S184O151>S165O195'], 'calcaire-B': ['Stone:S153O89>S165O195'],
  },
  's165-plaine': { 'cuivre-plaine': ['Copper:S186O172>S165O195'], fer: FER165, or: ['Gold:S227O132>S165O195'], alclad: ['alc:S90O198>S165O195'], ds: [], limiteurs: ['lia:S165O195>S90O198'], em: [], 'lca-1': [], 'lca-2': [] },
  's165-entree': { ds: [], poutres: ['pmo:S181O168>S165O195'], 'soufre-cellules': ['Sulfur:S166O145>S165O195'], rotors: ['rot:S181O168>S165O195'], osc: ['osc:S90O198>S165O195'], em: [] },
};
for (const [nom, L] of Object.entries(D)) {
  const f = path.join(__dirname, '..', 'layouts', 'pile-' + nom + '.json'), p = JSON.parse(fs.readFileSync(f, 'utf8'));
  let n = 0;
  for (const l of p.lignes) if (L[l.id]) { l.plan = L[l.id]; n++; }
  const absentes = Object.keys(L).filter((id) => !p.lignes.some((l) => l.id === id));
  if (absentes.length) throw new Error(nom + ' : lignes inconnues ' + absentes.join(', '));
  fs.writeFileSync(f, JSON.stringify(p, null, 1) + '\n');
  console.log(nom.padEnd(14), n + '/' + p.lignes.length, 'lignes declarees');
}
