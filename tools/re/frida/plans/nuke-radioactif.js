// Controle d'un site nucleaire (utilisateur, 02/12/2026 : « pour controler les sites nukes la premiere chose a faire c'est
// de regarder les concentrations des matieres radioactives en in/out des machines », « juste regarder les tampons des
// machines ca suffit, s'ils sont plein c'est pas normal ») : tampons d'entree / de sortie de chaque machine des etats
// nuke-<site>-*.json (centrales comprises : barres en entree, dechets en sortie) ; signale les tampons d'une matiere
// radioactive pleins (pile complete, taille lue en jeu), groupes par pile.
//   node nuke-radioactif.js <s165|s222|...> [--tout]   (--tout : liste aussi les tampons radioactifs non pleins)
//   node nuke-radioactif.js <site> --vider             vide TOUS les tampons radioactifs des machines du site (combustible
//     des centrales compris), en remontant la filiere : uranium (U1c, U2c, U1b, U2b) -> centrales -> plutonium (melangeurs,
//     accelerateurs, PuC, PuB). Utilisateur, 02/12/2026 : « tu peux vider tous les tampons radioactifs en remontant la
//     filiere uranium -> centrales -> plutonium ? », « non tu vides les combustibles aussi ». Les convoyeurs ne sont pas
//     vides : ils re-remplissent les tampons tant qu'ils portent des objets.
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short } = require('./client');

const site = process.argv[2];
const TOUT = process.argv.includes('--tout');
const VIDER = process.argv.includes('--vider');
// rang dans la filiere (vidage) : etiquette de pile, sinon classe de la machine
const RANG = [['U1c', /^U1c/], ['U2c', /^U2c/], ['U1b', /^U1b/], ['U2b', /^U2b/], ['centrales', /GeneratorNuclear/], ['melangeurs', /Blender/],
  ['accelerateurs', /HadronCollider/], ['PuC', /^PuC/], ['PuB', /^PuB/]];
const rang = (m) => { const i = RANG.findIndex(([, re]) => re.test(m.groupe) || re.test(m.a)); return i < 0 ? RANG.length : i; };
if (!site || site.startsWith('--')) { console.error('usage : node nuke-radioactif.js <site> [--tout]'); process.exit(2); }
const RADIOACTIF = /OreUranium|UraniumCell|NuclearFuelRod|NuclearWaste|NonFissibleUranium|PlutoniumPellet|PlutoniumCell|PlutoniumFuelRod|PlutoniumWaste|Ficsonium/;
const MACHINE = /Build_(GeneratorNuclear|HadronCollider|Blender|Manufacturer|Assembler|Converter|Constructor|Foundry|OilRefinery|Packager|Smelter|QuantumEncoder)/;
const nom = (c) => (c || '').split('.').pop().replace(/^Desc_/, '').replace(/_C$/, '');

// machines du site : etat principal + etats des piles (machines) ; groupe = fichier (pile) ou cle sans son numero
function machines() {
  const out = [];
  for (const f of fs.readdirSync(__dirname).filter((x) => x.startsWith('nuke-' + site + '-') && x.endsWith('-state.json'))) {
    const st = JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
    const tag = f.replace('nuke-' + site + '-', '').replace(/(-pile)?-state\.json$/, '');
    const src = st.machines || st.actors || {};
    for (const [k, a] of Object.entries(src)) if (typeof a === 'string' && MACHINE.test(a)) out.push({ groupe: st.machines ? tag : (tag === 'state' ? '' : tag + ' ') + k.replace(/\s+\d+(\s.*)?$/, '').replace(/^([A-Z]\d)\s.*$/, '$1'), cle: k, a });
  }
  return out;
}

(async () => {
  const taille = {};
  const pleine = async (item) => { if (!(item in taille)) taille[item] = ((await call('stackSize', [item]))[0] || {}).stackSize || null; return taille[item]; };
  const liste = machines();
  if (VIDER) {
    const total = {};
    for (const m of liste.slice().sort((a, b) => rang(a) - rang(b))) {
      const g = (RANG[rang(m)] || ['autres'])[0];
      const props = await call('dump', m.a, 1, 30, ['mInputInventory', 'mOutputInventory', 'mFuelInventory']);
      for (const inv of [props.mInputInventory, props.mFuelInventory, props.mOutputInventory].filter(Boolean)) {
        const d = await call('dump', inv, 4, 60, ['mInventoryStacks']);
        const classes = [...new Set((d.mInventoryStacks || []).map((s) => s.Item && s.Item.ItemClass).filter((c) => c && RADIOACTIF.test(c)))];
        for (const cls of classes) {
          const r = await call('removeItems', inv, 1000000, cls);
          const t = (total[g] = total[g] || {});
          t[nom(cls)] = (t[nom(cls)] || 0) + (r.before - r.now);
        }
      }
    }
    console.log('site', site, ': tampons radioactifs vides (' + liste.length + ' machines)');
    for (const [g] of RANG.concat([['autres']])) if (total[g]) console.log('  ' + g.padEnd(14), Object.entries(total[g]).map(([k, n]) => k + ' ' + n).join(', '));
    return;
  }
  const groupes = {};
  let pleins = 0;
  for (const m of liste) {
    const props = await call('dump', m.a, 1, 30, ['mInputInventory', 'mOutputInventory', 'mFuelInventory']);
    for (const [sens, prop] of [['entree', props.mInputInventory || props.mFuelInventory], ['sortie', props.mOutputInventory]]) {
      if (!prop) continue;
      const inv = await call('dump', prop, 4, 60, ['mInventoryStacks']);
      for (const s of inv.mInventoryStacks || []) {
        const cls = s.Item && s.Item.ItemClass;
        if (!cls || !RADIOACTIF.test(cls)) continue;
        // plein : 95 % de la pile (une sortie a 198 / 200 bloque deja la machine : le lot suivant n'y tient plus)
        const max = await pleine(cls), plein = max && s.NumItems >= 0.95 * max;
        const g = (groupes[m.groupe] = groupes[m.groupe] || { machines: new Set(), pleins: [], autres: [] });
        g.machines.add(m.cle);
        (plein ? g.pleins : g.autres).push(m.cle + ' ' + sens + ' ' + nom(cls) + ' ' + s.NumItems + (max ? '/' + max : ''));
        if (plein) pleins++;
      }
    }
  }
  console.log('site', site, ':', liste.length, 'machines,', pleins, 'tampon(s) radioactif(s) plein(s)');
  for (const [g, v] of Object.entries(groupes).sort()) {
    if (!v.pleins.length && !TOUT) continue;
    console.log((g || '(bloc)').padEnd(16), v.pleins.length, 'plein(s)');
    for (const l of v.pleins) console.log('   PLEIN', l);
    if (TOUT) for (const l of v.autres) console.log('         ', l);
  }
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
