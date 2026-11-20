// Document des modules : passe 5 (haut du plan, 20/11/2026 : « tu as mis a jour le doc des modules ») — ordre des passes,
// section du catalogue (haut-modules.js, besoins-haut.json), hypotheses, annexe, sommaire. Rejouable : remplace la section
// si elle existe deja.
const fs = require('fs');
const S = __dirname + '/';
const f = 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/carte/modules-plan.html';
let s = fs.readFileSync(f, 'utf8');
const { MODULES } = require(S + 'haut-modules.js');
const BES = Object.fromEntries(JSON.parse(fs.readFileSync(S + 'besoins-haut.json', 'utf8')).map((b) => [b.id, b.besoin]));
const B = JSON.parse(fs.readFileSync(S + 'bilan-haut.json', 'utf8'));
const n = (x, d = 0) => Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d });
// libelles du document (accents), recettes par machine et intrants par unite, dans l'ordre du catalogue
const D = {
  rsam: ['SAM réanimée', '6 constructeurs', 'Reanimated SAM : 120 SAM → 30', '4 SAM'],
  coke: ['Coke de pétrole', '3 raffineries de résidu lourd + 3 de coke', 'Heavy Oil Residue : 30 pétrole → 40 résidu + 20 résine ; Petroleum Coke : 40 résidu → 120 coke', '0,25 pétrole (résine au broyeur)'],
  ptf: ['Turbocarburant emballé', '6 emballeuses + 3 mélangeurs turbo + 1 de carburant dilué + 3 raffineries de résidu + 1 de coke', 'Packaged Turbofuel : 20 turbocarburant + 20 canisters → 20 ; Turbo Blend Fuel : 15 carburant + 30 résidu + 22,5 soufre + 22,5 coke → 45 ; Diluted Fuel : 50 résidu + 100 eau → 100 ; Heavy Oil Residue ; Petroleum Coke', '0,75 pétrole + 0,5 soufre + 1 canister'],
  fuel: ['Carburant', '1 mélangeur de carburant dilué + 2 raffineries de résidu', 'Diluted Fuel : 50 résidu + 100 eau → 100 ; Heavy Oil Residue', '0,375 pétrole (m³)'],
  nit: ['Acide nitrique', '3 mélangeurs', 'Nitric Acid : 120 azote + 30 eau + 10 plaques → 30', '4 azote + 0,33 plaque (m³)'],
  mel: ['Moteurs électriques', '6 assembleuses', 'Electric Motor : 3,75 barres EM + 7,5 rotors → 7,5', '0,5 barre EM + 1 rotor'],
  orc: ['Ordinateurs à cristaux', '6 assembleuses', 'Crystal Computer : 5 cartes + 1,67 oscillateur → 3,33', '1,5 carte + 0,5 oscillateur'],
  bat: ['Batteries', '6 façonneuses + 24 constructeurs de fil + 5 raffineries de lingots purs', 'Classic Battery : 45 soufre + 52,5 alclad + 60 plastique + 90 fil → 30 ; Iron Wire : 12,5 lingots → 22,5 fil ; Pure Iron Ingot : 35 minerai + 20 eau → 65', '1,5 soufre + 1,75 alclad + 2 plastique + 0,9 minerai de fer'],
  hmf: ['Cadres lourds', '6 façonneuses + 2 raffineries de béton', 'Heavy Encased Frame : 7,5 cadres modulaires + 9,375 poutres enrobées + 33,75 tuyaux + 20,625 béton → 2,8125 ; Wet Concrete : 120 calcaire + 100 eau → 80', '2,67 cadres modulaires + 3,33 poutres enrobées + 12 tuyaux + 11 calcaire'],
  vfw: ['Cadres polyvalents', '6 façonneuses', 'Flexible Framework : 3,75 cadres modulaires + 22,5 poutres moulées + 30 caoutchouc → 7,5', '0,5 cadre modulaire + 3 poutres moulées + 4 caoutchouc'],
  men: ['Moteurs modulaires', '6 façonneuses', 'Modular Engine : 2 moteurs + 15 caoutchouc + 2 plaquages → 1', '2 moteurs + 15 caoutchouc + 2 plaquages intelligents'],
  cool: ['Systèmes de refroidissement', '6 mélangeurs', 'Cooling Device : 10 dissipateurs + 2,5 moteurs + 60 azote → 5', '2 dissipateurs + 0,5 moteur + 12 azote'],
  tcr: ['Cristaux temporels', '1 collisionneur de diamants + 5 convertisseurs', 'Turbo Diamonds : 600 charbon + 40 turbocarburant emballé → 60 diamants ; Time Crystal : 12 diamants → 6', '20 charbon + 1,33 turbocarburant emballé'],
  tcrc: ['Cristaux temporels (charbon converti du calcaire)', '5 convertisseurs de charbon + 1 collisionneur de diamants + 5 convertisseurs', 'Coal (Limestone) : 360 calcaire + 10 SAM réanimée → 120 charbon ; puis Turbo Diamonds et Time Crystal comme ci-dessus', '60 calcaire + 1,67 SAM réanimée + 1,33 turbocarburant emballé'],
  sup: ['Supercalculateurs', '6 façonneuses + 16 constructeurs de fil + 4 raffineries de lingots purs', 'Super-State Computer : 7,2 ordinateurs + 2,4 barres EM + 24 batteries + 60 fil → 2,4 ; Iron Wire ; Pure Iron Ingot', '3 ordinateurs + 1 barre EM + 10 batteries + 7,5 minerai de fer'],
  acu: ['Unités de contrôle adaptatives', '6 façonneuses', 'Adaptive Control Unit : 5 câblages + 5 cartes + 1 cadre lourd + 2 ordinateurs → 1', '5 câblages + 5 cartes + 1 cadre lourd + 2 ordinateurs'],
  mfg: ['Générateurs de champ magnétique', '6 assembleuses', 'Magnetic Field Generator : 2,5 cadres polyvalents + 1 barre EM → 1', '2,5 cadres polyvalents + 1 barre EM'],
  alu: ['Lingots d\'aluminium', '3 raffineries d\'alumine + 4 de chutes + 20 fonderies', 'Sloppy Alumina : 200 bauxite + 200 eau → 240 alumine ; Electrode Aluminum Scrap : 180 alumine + 60 coke → 300 chutes + 105 eau ; Pure Aluminum Ingot : 60 chutes → 30', '1 bauxite + 0,4 coke'],
  aluc: ['Lingots d\'aluminium (bauxite convertie)', '5 convertisseurs + 3 raffineries d\'alumine + 4 de chutes + 20 fonderies', 'Bauxite (Caterium) : 150 minerai de caterium + 10 SAM réanimée → 120 bauxite ; puis comme ci-dessus', '1,25 minerai de caterium + 0,083 SAM réanimée + 0,4 coke'],
  ads: ['Systèmes directeurs d\'assemblage (pièce de projet)', '6 assembleuses + broyeur', 'Assembly Director System : 1,5 UCA + 0,75 supercalculateur → 0,75', '2 UCA + 1 supercalculateur'],
  rcu: ['Unités de contrôle radio', '6 façonneuses + 3 assembleuses de boîtiers + 5 raffineries de lingots de cuivre', 'Radio Control Unit : 40 boîtiers + 1,25 oscillateur + 2,5 ordinateurs → 2,5 ; Alclad Casing : 150 lingots d\'aluminium + 75 lingots de cuivre → 112,5 ; Pure Copper Ingot : 15 minerai + 10 eau → 37,5', '21,3 lingots d\'aluminium + 4,3 minerai de cuivre + 0,5 oscillateur + 1 ordinateur'],
  ffr: ['Cadres fusionnés', '6 mélangeurs', 'Heat-Fused Frame : 3 cadres lourds + 150 lingots d\'aluminium + 24 acide nitrique + 30 carburant → 3', '1 cadre lourd + 50 lingots d\'aluminium + 8 acide nitrique + 10 carburant'],
  pn2: ['Azote emballé', '1 constructeur de réservoirs + 1 emballeuse', 'Empty Fluid Tank : 60 lingots d\'aluminium → 60 ; Packaged Nitrogen Gas : 240 azote + 60 réservoirs → 60', '1 lingot d\'aluminium + 4 azote'],
  fic: ['Trigons de ficsite', '1 convertisseur + 3 constructeurs', 'Ficsite Ingot (Aluminum) : 120 lingots d\'aluminium + 60 SAM réanimée → 30 ; Ficsite Trigon : 10 lingots → 30', '1,33 lingot d\'aluminium + 0,67 SAM réanimée'],
  pcc: ['Cubes de conversion de pression', '6 assembleuses', 'Pressure Conversion Cube : 1 cadre fusionné + 2 UCR → 1', '1 cadre fusionné + 2 UCR'],
  tme: ['Moteurs turbo (électriques)', '6 façonneuses', 'Turbo Electric Motor : 6,5625 moteurs + 8,4375 UCR + 4,6875 barres EM + 6,5625 rotors → 2,8125', '2,33 moteurs + 3 UCR + 1,67 barre EM + 2,33 rotors'],
  tmp: ['Moteurs turbo (à pression)', '3 façonneuses', 'Turbo Pressure Motor : 7,5 moteurs + 1,875 cube + 45 azote emballé + 15 stators → 3,75', '2 moteurs + 0,5 cube + 12 azote emballé + 4 stators'],
  tpr: ['Fusées à propulsion thermique', '6 façonneuses', 'Thermal Propulsion Rocket : 2,5 moteurs modulaires + 1 moteur turbo + 3 refroidissements + 1 cadre fusionné → 1', '2,5 moteurs modulaires + 1 moteur turbo + 3 refroidissements + 1 cadre fusionné'],
  qua: ['Bloc quantique : propulseurs balistiques + serveurs IA (pièces de projet)', '4 façonneuses de propulseurs + 2 encodeurs de serveurs + 3 de processeurs + 3 d\'oscillateurs de superposition + 5 collisionneurs de matière noire + 4 de pâte nucléaire + 4 convertisseurs de matière photonique + 2 façonneuses de cellules de singularité + 5 raffineries de béton + broyeur',
    'Ballistic Warp Drive : 1 fusée + 5 cellules de singularité + 2 oscillateurs de superposition + 40 matière noire → 1 ; AI Expansion Server : 4 générateurs de champ + 4 processeurs + 4 oscillateurs de superposition + 100 matière photonique → 4 (+ 100 résidu) ; Neural-Quantum Processor : 15 cristaux temporels + 3 supercalculateurs + 45 trigons + 75 matière photonique → 3 (+ 75 résidu) ; Superposition Oscillator : 30 matière noire + 5 oscillateurs + 45 alclad + 125 matière photonique → 5 (+ 125 résidu) ; Dark Matter Trap : 30 cristaux temporels + 150 résidu → 60 matière noire ; Excited Photonic Matter : → 200 ; Singularity Cell : 1 pâte + 20 matière noire + 100 plaques + 200 béton → 10 ; Nuclear Pasta : 100 poudre de cuivre + 0,5 cube → 0,5 ; Wet Concrete',
    'par propulseur (avec 1,75 serveur IA) : 45 cristaux temporels + 1,75 supercalculateur + 26,25 trigons + 1,75 générateur de champ + 3,75 oscillateurs + 33,75 alclad + 50 plaques + 150 calcaire + 100 poudre de cuivre + 0,5 cube + 1 fusée'],
};
const unite = { fuel: ' m³', nit: ' m³' };
const niveaux = [...new Set(MODULES.map((m) => m.niveau))].sort((a, b) => a - b);
const lignes = niveaux.map((nv) => `<tr class="niv"><td colspan="6"><b>Niveau ${nv}</b></td></tr>` + MODULES.filter((m) => m.niveau === nv).map((m) => { const d = D[m.id]; if (!d) throw new Error('libelle manquant ' + m.id); return `<tr><td>${d[0]}</td><td>${d[1]}</td><td class="rec">${d[2]}</td><td class="n">${n(m.module, 3)}${unite[m.id] || ''}</td><td>${d[3]}</td><td class="n">${n(BES[m.id] || 0)}</td></tr>`; }).join('')).join('\n');
const fin = B.final;
const section = `<h2 id="p5">Passe 5 : haut du plan</h2>
<p>Le haut du plan fabrique les pièces de projet, qui partent au broyeur : systèmes directeurs d'assemblage, serveurs d'extension IA, propulseurs balistiques. Elles portent 99,3 % des points du plan de l'optimiseur ; les passes 1 à 4 et les modules n'en apportent que 0,7 % (barres de plutonium du nucléaire).</p>
<p><b>Cibles</b> : il ne reste presque plus de ressources libres après les passes 1 à 4. Un bilan global, sans géographie, choisit donc combien de chaque pièce fabriquer pour un maximum de points, avec les ressources libres et les réserves déjà faites par les passes 1 à 4, l'aluminium et la pétrochimie : <b>${n(B.points / 1e6, 1)} M points/min</b>, soit ${n(100 * B.points / 293.1e6, 1)} % du haut du plan (systèmes directeurs ${n(fin['Assembly Director System'], 1)} /min, serveurs IA ${n(fin['AI Expansion Server'], 1)} /min, propulseurs ${n(fin['Ballistic Warp Drive'], 1)} /min). Ce qui limite : charbon, bauxite, minerai de fer, plaques de fer, et les réserves de cartes de circuits, de câblage et d'ordinateurs.</p>
<p><b>Placement</b> : 7 niveaux, placés l'un après l'autre comme les passes 2 à 4 ; chaque niveau reçoit ce que les précédents ont laissé. Les modules d'assemblage se posent dans des <b>pôles industriels du haut</b> : ouvrir un nouveau pôle de gare pour le haut coûte cher, ceux déjà ouverts par un niveau précédent sont gratuits ; les échanges dans un même pôle de gare passent par convoyeur, et les chaînes se regroupent au lieu de semer de petits flux par train. Les modules liés à un gisement (SAM réanimée, coke, turbocarburant, carburant, acide nitrique, refroidissement, azote emballé, cristaux temporels, aluminium) restent sur leur gisement. Ne voyagent pas : fil, béton, lingots, boîtiers, résidu lourd, matière photonique, matière noire. Le <b>bloc quantique</b> fabrique ensemble propulseurs et serveurs IA, 1,75 serveur par propulseur : le résidu de matière noire des encodeurs nourrit les pièges à matière noire, et la boucle ne se ferme qu'à ce rapport, celui du plan.</p>
<div class="tab"><table>
<tr><th>Produit</th><th>Module</th><th>Recettes (par machine)</th><th>Débit du module</th><th>Intrants par unité (ce qui voyage)</th><th>Besoin</th></tr>
${lignes}
</table></div>
<p>Les deux moteurs turbo et les deux aluminiums suivent la part choisie par le bilan. Le minerai de fer du fil et le calcaire du béton arrivent des gisements libres.</p>

`;
// section : remplacee si deja la, sinon avant les hypotheses
const i0 = s.indexOf('<h2 id="p5">'), j0 = s.indexOf('<h2 id="hyp">');
if (j0 < 0) throw new Error('section hypotheses absente');
s = i0 >= 0 ? s.slice(0, i0) + section + s.slice(j0) : s.slice(0, j0) + section + s.slice(j0);
// ordre des passes : bilan et passe 5 avant la synthese
if (!s.includes('<td>Bilan du haut</td>')) {
  const syn = '<tr><td class="n">11</td><td>Synthèse</td>';
  if (!s.includes(syn)) throw new Error('ligne de synthese absente');
  s = s.replace(syn, '<tr><td class="n">11</td><td>Bilan du haut</td><td>cibles des pièces de projet (maximum de points)</td><td>ressources libres, réserves des passes 1 à 4, aluminium, pétrochimie</td><td>besoins de chaque module du haut</td></tr>\n'
    + '<tr><td class="n">12</td><td><b>Passe 5</b> (7 niveaux)</td><td>batteries, cadres lourds, aluminium, cristaux temporels, supercalculateurs, unités de contrôle, cadres fusionnés, moteurs turbo, fusées, bloc quantique</td><td>réserves des passes 1 à 4, ressources libres</td><td>pièces de projet au broyeur</td></tr>\n'
    + '<tr><td class="n">13</td><td>Synthèse</td>');
}
// hypotheses
if (!s.includes('Piles des objets du haut')) {
  const h = '<tr><td>Module nucléaire</td>';
  if (!s.includes(h)) throw new Error('ligne d\'hypothese absente');
  s = s.replace(h, '<tr><td>Piles des objets du haut</td><td>50 pour les pièces lourdes (cadres, calculateurs, unités de contrôle, moteurs turbo, fusées), 100 sinon, 500 pour les trigons</td><td>relire la taille de pile en jeu</td></tr>\n'
    + '<tr><td>Coût d\'ouverture d\'un pôle industriel du haut</td><td>20 M (unités du modèle : trois paires de gares)</td><td>réglage du plan</td></tr>\n'
    + '<tr><td>Résine du résidu lourd (coke, carburant, turbocarburant du haut)</td><td>au broyeur</td><td>—</td></tr>\n' + h);
}
// charbon converti remis dans le catalogue (20/11) : l'ancienne hypothese laisse la place au cout d'ouverture
s = s.replace('<tr><td>Charbon converti du calcaire</td><td>non placé (≈ 900 /min dans le premier bilan, ≈ 2 % des cristaux temporels)</td><td>—</td></tr>', '<tr><td>Coût d\'ouverture d\'un pôle industriel du haut</td><td>20 M (unités du modèle : trois paires de gares)</td><td>réglage du plan</td></tr>');
// annexe
if (!s.includes('passe-haut.js')) s = s.replace('<li>Chaîne complète : ', '<li>Haut du plan : <code>appro-haut.js</code> (ressources libres), <code>bilan-haut.py</code> (cibles, maximum de points ; <code>--global</code> : tout le plan sous les modules), <code>haut-modules.js</code> (catalogue), <code>inventaire-haut.js</code>, <code>passe-haut.js --niveau 1..7</code> ; chaîne <code>essai-haut.ps1</code>.</li>\n<li>Chaîne complète : ');
// lignes de niveau du tableau
if (!s.includes('tr.niv td')) s = s.replace('.rec{color:var(--doux);font-size:12.5px}', '.rec{color:var(--doux);font-size:12.5px}\ntr.niv td{background:var(--entete);color:var(--accent)}');
// sommaire qui passe a la ligne sur un ecran etroit (les liens debordaient a 576 px)
if (!s.includes('nav{display:flex')) s = s.replace('nav a{color:var(--accent);text-decoration:none;margin-right:14px;white-space:nowrap}', 'nav{display:flex;flex-wrap:wrap;gap:4px 14px}nav a{color:var(--accent);text-decoration:none;white-space:nowrap}');
// sommaire et sous-titre
if (!s.includes('href="#p5"')) s = s.replace('<a href="#hyp">', '<a href="#p5">Passe 5</a><a href="#hyp">');
s = s.replace(/Plan de la carte au \d\d\/\d\d\/\d{4}/, 'Plan de la carte au 20/11/2026');
fs.writeFileSync(f, s);
console.log('document : passe 5 (' + MODULES.length + ' modules, ' + niveaux.length + ' niveaux)');
