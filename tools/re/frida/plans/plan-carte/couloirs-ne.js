// Couloirs de l'amas NE (utilisateur, 22/11/2026 : « y'aurait peut-etre moyen de definir les couloirs et meme qu'ils
// apparaissent sur la map avant de commencer a construire », « il faut aller au dela de l'amat qu'on build et prolonger
// jusqu'aux amats adjacents »). couloirs.json est hors depot (.gitignore en liste blanche) : ce script en est la source.
//   node couloirs-ne.js && node juge-carte.js up-ns1
// Genere plan-carte/couloirs.json : couloirs de l'amas NE (S158 E229, pile de carburant posee) prolonges jusqu'aux amas
// voisins du plan juge-up-ns1 (S123 E229, S125 E263, S158 E194, S193 E193, S124 E193) et a la gare de la zone 9.
// Debits tires de plan-carte/juge-up-ns1-carte.json (directs, chargements) et passe-eau-up-ns1.json.
'use strict';
const fs = require('fs');
const OUT = require('path').join(__dirname, 'couloirs.json');
const P = (x, y) => ({ x, y });
// noeuds
const N = {
  LAC: P(299700, 108700), L1: P(299700, 117500), BPN: P(267000, 117500), BNE: P(262700, 117500), T1: P(250000, 117500),
  PN: P(267000, 113000), NE2: P(262700, 120500),
  TG: P(250000, 107300), GARE: P(239000, 107300), TN: P(250000, 124000), AN: P(235000, 124000), TS: P(250000, 145000),
  C0: P(247500, 140900), CS: P(247500, 145000), C1: P(247500, 148300), C2: P(247500, 152000),
  OIL: P(183500, 191000), MEN: P(191000, 191000), S1: P(183500, 166000), BW: P(194000, 166000), W158: P(194000, 160000),
  S2: P(210000, 166000), CH: P(210000, 163000), S3: P(223000, 152000), S4: P(242300, 152000),
  W0: P(222500, 138000), W1: P(211000, 138000), W2: P(200000, 138000), W3: P(200000, 124300), W4: P(196000, 124300),
  T0: P(222500, 140900), CL: P(239775, 148300),
  // fer de l'atelier d'acide (plan up-ns1c) : foreuse S147 E221 -> relais du minerai (221 481 ; 151 000 ; 190 m) ; couloir prevu
  // des trois autres gisements du plan sous la pile, montee en (222 100 ; 151 000) jusqu'a l'entree est du relais
  FA: P(221481, 147394), FR: P(221481, 151000), FP: P(221481, 154500), FG1: P(233300, 139880), FG2: P(233300, 151000),
  FG3: P(222100, 151000), FB: P(225651, 151000), FS: P(225651, 147648),
  // uranium des modules de combustible de l'amas S236 E71 (plan up-ns1c) : lignes droites en l'air
  U1A: P(-75893, 51637), U1B: P(53439, 233000), U2A: P(38000, 91736), U2B: P(88639, 233000),
};
// lignes : route = couloirs traverses, suffixe + (aller : dans l'ordre des points du couloir) ou - (retour)
const conv = (o) => ({ unite: '/min', genre: 'convoyeur', ...o });
const tuy = (o) => ({ unite: 'm3/min', genre: 'tuyau', ...o });
const PILE = 'pile de carburant NE', ACIDE = 'pile de carburant NE (atelier d\'acide)';
const SO_PILE = ['so-champ+', 'so-crete+', 'so-charbon+', 'so-pile+', 'so-soufre+', 'colonne+'];
const LAC_PILE = ['ne-lac-est+', 'ne-lac-milieu+', 'ne-lac-ouest+', 'tronc-amasn+', 'tronc-pile+', 'colonne+'];
const PILE_GARE = ['colonne-', 'tronc-pile-', 'tronc-amasn-', 'tronc-gare-', 'gare+'];
const L = [
  // pile de carburant (posee)
  tuy({ objet: 'pétrole', debit: 670, de: 'gisements purs S188 E182 et S191 E185', vers: 'pile, têtes de pétrole (est)', module: PILE, etat: 'pose', route: SO_PILE }),
  tuy({ objet: 'pétrole', debit: 110, de: 'champ de pétrole nord (S112-115 E264)', vers: 'pile, têtes de pétrole (est)', module: PILE, etat: 'pose', route: ['ne-petrole+', 'ne-lac-milieu+', 'ne-lac-ouest+', 'tronc-amasn+', 'tronc-pile+', 'colonne+'] }),
  conv({ objet: 'soufre', debit: 820, de: 'gisement pur S153 E242', vers: 'pile, têtes de soufre T et N (est)', module: PILE, etat: 'pose', route: ['so-soufre+', 'colonne+'] }),
  conv({ objet: 'charbon', debit: 150, de: 'gisement S148 E240 (sous la pile)', vers: 'pile, têtes de charbon N (est)', module: PILE, etat: 'pose', route: ['charbon-local+', 'colonne+'] }),
  conv({ objet: 'charbon', debit: 50, de: 'gisement S163 E210', vers: 'pile, têtes de charbon N (est)', module: PILE, etat: 'pose', route: ['so-charbon-br+', 'so-charbon+', 'so-pile+', 'so-soufre+', 'colonne+'] }),
  tuy({ objet: 'azote', debit: 300, de: 'puits S138-140 E212-218', vers: 'pile, têtes d\'azote (est)', module: PILE, etat: 'pose', route: ['ouest-puits+', 'traverse+', 'colonne+'] }),
  tuy({ objet: 'azote', debit: 560, de: 'puits S138-140 E212-218', vers: 'atelier d\'acide nitrique (face ouest)', module: ACIDE, etat: 'pose', route: ['ouest-puits+'] }),
  tuy({ objet: 'eau', debit: 1200, de: 'lac S109 E300', vers: 'pile, lignes d\'eau des D et des R (est)', module: PILE, etat: 'pose', route: LAC_PILE }),
  tuy({ objet: 'eau', debit: 140, de: 'lac S109 E300', vers: 'atelier d\'acide nitrique (face ouest)', module: ACIDE, etat: 'pose', route: ['ne-lac-est+', 'ne-lac-milieu+', 'ne-lac-ouest+', 'tronc-amasn+', 'tronc-pile+', 'colonne-', 'traverse-'] }),
  conv({ objet: 'minerai de fer', debit: 37.7, de: 'gisement S147 E221 (pour l\'instant les 37,7 du plan ; plan : 9,4)', vers: 'atelier d\'acide nitrique (pile des plaques)', module: ACIDE, etat: 'pose', route: ['fer-acide-local+'] }),
  conv({ objet: 'minerai de fer', debit: 15, de: 'gisement S146 E233', vers: 'atelier d\'acide nitrique (relais du minerai, entree est)', module: ACIDE, etat: 'futur', route: ['fer-acide+'] }),
  conv({ objet: 'minerai de fer', debit: 9.4, de: 'gisement S148 E226', vers: 'atelier d\'acide nitrique (relais du minerai, entree est)', module: ACIDE, etat: 'futur', route: ['fer-acide-br+', 'fer-acide+'] }),
  conv({ objet: 'minerai de fer', debit: 3.9, de: 'gisement S140 E233', vers: 'atelier d\'acide nitrique (relais du minerai, entree est)', module: ACIDE, etat: 'futur', route: ['fer-acide+'] }),
  conv({ objet: 'charbon compacté', debit: 174, de: 'pile (export, face ouest, x 225 000)', vers: 'poutres moulées de l\'amas S125 E263', module: PILE, etat: 'pose', route: ['traverse+', 'colonne-', 'tronc-pile-', 'tronc-amasn-', 'ne-lac-ouest-', 'ne-amas-se+'] }),
  conv({ objet: 'charbon compacté', debit: 66, de: 'pile (export, face ouest, x 225 000)', vers: 'gare de la zone 9', module: PILE, etat: 'pose', route: ['traverse+'].concat(PILE_GARE) }),
  conv({ objet: 'caoutchouc', debit: 69, de: 'pile (export, face est)', vers: 'moteurs modulaires de l\'amas S193 E193', module: PILE, etat: 'pose', route: ['colonne-', 'so-soufre-', 'so-pile-', 'so-charbon-', 'so-crete-', 'so-champ-', 'so-moteurs+'] }),
  conv({ objet: 'caoutchouc', debit: 28, de: 'pile (export, face est)', vers: 'gare de la zone 9', module: PILE, etat: 'pose', route: PILE_GARE }),
  // 10 autres modules de l'amas (au sol sous la pile) : futurs
  tuy({ objet: 'pétrole', debit: 84, de: 'gisement pur S191 E185', vers: 'turbocarburant emballé (amas)', module: 'turbocarburant emballé', etat: 'futur', route: SO_PILE }),
  conv({ objet: 'charbon', debit: 235, de: 'gisement S163 E210', vers: 'cristaux temporels (amas)', module: 'cristaux temporels', etat: 'futur', route: ['so-charbon-br+', 'so-charbon+', 'so-pile+', 'so-soufre+', 'colonne+'] }),
  conv({ objet: 'canisters', debit: 59, de: 'canisters de l\'amas S158 E194', vers: 'turbocarburant emballé (amas)', module: 'turbocarburant emballé', etat: 'futur', route: ['so-amas194-', 'so-charbon+', 'so-pile+', 'so-soufre+', 'colonne+'] }),
  conv({ objet: 'canisters', debit: 53, de: 'canisters de l\'amas S123 E229', vers: 'turbocarburant emballé (amas)', module: 'turbocarburant emballé', etat: 'futur', route: ['amasn-', 'tronc-pile+', 'colonne+'] }),
  conv({ objet: 'poutres moulées', debit: 122, de: 'poutres moulées de l\'amas S125 E263', vers: 'cadres polyvalents (amas)', module: 'cadres polyvalents', etat: 'futur', route: ['ne-amas-se-', 'ne-lac-ouest+', 'tronc-amasn+', 'tronc-pile+', 'colonne+'] }),
  tuy({ objet: 'eau', debit: 719, de: 'lac S109 E300', vers: 'autres modules de l\'amas (sol sous la pile)', module: '10 autres modules de l\'amas', etat: 'futur', route: LAC_PILE }),
  conv({ objet: 'tuyaux en fer', debit: 205, de: 'tuyaux en fer (amas)', vers: 'gare de la zone 9', module: 'tuyaux en fer', etat: 'futur', route: PILE_GARE }),
  conv({ objet: 'cadres modulaires', debit: 16, de: 'cadres modulaires (amas)', vers: 'gare de la zone 9', module: 'cadres modulaires', etat: 'futur', route: PILE_GARE }),
  conv({ objet: 'cristaux temporels', debit: 56, de: 'cristaux temporels (amas)', vers: 'gare de la zone 9', module: 'cristaux temporels', etat: 'futur', route: PILE_GARE }),
  conv({ objet: 'stators', debit: 24, de: 'stators (amas)', vers: 'barres EM de l\'amas S123 E229', module: 'stators', etat: 'futur', route: ['colonne-', 'tronc-pile-', 'amasn+'] }),
  conv({ objet: 'plaques renforcées', debit: 7, de: 'plaques renforcées (amas)', vers: 'cadres modulaires de l\'amas S123 E229', module: 'plaques renforcées', etat: 'futur', route: ['colonne-', 'tronc-pile-', 'amasn+'] }),
  conv({ objet: 'turbocarburant emballé', debit: 37, de: 'turbocarburant emballé (amas)', vers: 'cristaux temporels de l\'amas S123 E229', module: 'turbocarburant emballé', etat: 'futur', route: ['colonne-', 'tronc-pile-', 'amasn+'] }),
  conv({ objet: 'cadres polyvalents', debit: 14, de: 'cadres polyvalents (amas)', vers: 'générateurs de champ magnétique de l\'amas S123 E229', module: 'cadres polyvalents', etat: 'futur', route: ['colonne-', 'tronc-pile-', 'amasn+'] }),
  conv({ objet: 'cadres polyvalents', debit: 14, de: 'cadres polyvalents (amas)', vers: 'générateurs de champ magnétique de l\'amas S158 E194', module: 'cadres polyvalents', etat: 'futur', route: ['colonne-', 'so-soufre-', 'so-pile-', 'so-charbon-', 'so-amas194+'] }),
  conv({ objet: 'cadres polyvalents', debit: 12, de: 'cadres polyvalents (amas)', vers: 'générateurs de champ magnétique de l\'amas S124 E193', module: 'cadres polyvalents', etat: 'futur', route: ['traverse-', 'ouest-puits-', 'ouest-amas193+'] }),
  // uranium (plan up-ns1c, 22/11/2026 : « on ramene l'uranium la ou est prevu le module d'uranium au sud ouest »)
  conv({ objet: 'uranium', debit: 600, de: 'gisement S52 O76 (normal, Mk3 a 250 %)', vers: 'combustible nucleaire S236 E50 et E57 (300 chacun)', module: 'combustible nucleaire S236', etat: 'futur', route: ['uranium-1+'] }),
  conv({ objet: 'uranium', debit: 600, de: 'gisement S92 E38 (normal, Mk3 a 250 %)', vers: 'combustible nucleaire S236 E85 et E92 (300 chacun)', module: 'combustible nucleaire S236', etat: 'futur', route: ['uranium-2+'] }),
  // voisins sur les memes troncons
  tuy({ objet: 'eau', debit: 1156, de: 'lac S109 E300', vers: 'amas S125 E263', module: 'amas S125 E263', etat: 'futur', route: ['ne-lac-est+', 'ne-lac-milieu+', 'ne-amas-se+'] }),
  tuy({ objet: 'pétrole', debit: 175, de: 'champ de pétrole nord (S110-116 E264-271)', vers: 'carburant et coke de l\'amas S125 E263', module: 'amas S125 E263', etat: 'futur', route: ['ne-petrole+', 'ne-lac-milieu+', 'ne-amas-se+'] }),
];
const CO = [
  ['ne-lac-est', 'Lac S109 E300 → embranchement du pétrole nord', ['LAC', 'L1', 'BPN'], 'Extracteurs à 250 % au ras de l\'eau, rien d\'autre au niveau des extracteurs ; colonnes de tuyaux (pompes Mk2) jusqu\'à 175 m.'],
  ['ne-lac-milieu', 'Embranchement du pétrole nord → embranchement de l\'amas S125 E263', ['BPN', 'BNE'], ''],
  ['ne-lac-ouest', 'Embranchement de l\'amas S125 E263 → tronc (x 250 000)', ['BNE', 'T1'], 'Passe entre le champ de pétrole nord et l\'amas S125 E263.'],
  ['ne-petrole', 'Champ de pétrole nord → couloir du lac', ['PN', 'BPN'], 'Branchement à angle droit ; pompes à pétrole au sol, colonne jusqu\'à 175 m.'],
  ['ne-amas-se', 'Couloir du lac → amas S125 E263', ['BNE', 'NE2'], 'Branchement à angle droit, descente aux modules (sol).'],
  ['tronc-gare', 'Tronc (x 250 000) : gare → couloir du lac', ['TG', 'T1'], 'Au-dessus de la vallée de la rivière.'],
  ['gare', 'Tronc → gare de la zone 9', ['TG', 'GARE'], 'Descente aux quais (sol).'],
  ['tronc-amasn', 'Tronc : couloir du lac → embranchement de l\'amas S123 E229', ['T1', 'TN'], ''],
  ['amasn', 'Tronc → amas S123 E229 (face est)', ['TN', 'AN'], 'Branchement à angle droit, descente aux modules (sol).'],
  ['tronc-pile', 'Tronc : amas S123 E229 → colonne d\'intrants de la pile', ['TN', 'TS', 'CS'], 'À l\'est des aiguilles (171 m au plus).'],
  ['colonne', 'Colonne d\'intrants (face est de la pile)', ['C0', 'CS', 'C1', 'C2'], 'Montées verticales (ascenseurs, tuyaux debout) de 175 m aux têtes : étage 1 (186-207 m), étage 2 (235-256 m) ; descentes vers les modules au sol.'],
  ['traverse', 'Traverse sous la pile (face ouest → colonne d\'intrants)', ['T0', 'C0'], 'Sous les machines (185 m), au-dessus des aiguilles ; le charbon compacté y entre à x 225 000.'],
  ['charbon-local', 'Charbon S148 E240 (sous la pile) → colonne d\'intrants', ['CL', 'C1'], 'Ascenseur de la foreuse jusqu\'à 175 m.'],
  ['so-soufre', 'Soufre S153 E242 → colonne d\'intrants', ['S4', 'C2'], 'Ascenseur au pied du gisement, puis vers l\'est.'],
  ['so-pile', 'Couloir sud-ouest : crête → soufre (bord sud de la pile)', ['S3', 'S4'], 'Sous le bord sud de la pile.'],
  ['so-charbon', 'Couloir sud-ouest : embranchement de l\'amas S158 E194 → crête', ['BW', 'S2', 'S3'], 'Au-dessus de la crête, dans la carte (le vide est au sud-est).'],
  ['so-charbon-br', 'Charbon S163 E210 → couloir sud-ouest', ['CH', 'S2'], 'Branchement à angle droit.'],
  ['so-amas194', 'Couloir sud-ouest → amas S158 E194', ['BW', 'W158'], 'Branchement à angle droit, descente aux modules (sol).'],
  ['so-crete', 'Couloir sud-ouest : x 183 500 → embranchement de l\'amas S158 E194', ['S1', 'BW'], 'Au nord des collines de 150 à 217 m (S168-183 E197-210).'],
  ['so-champ', 'Couloir sud-ouest : champ de pétrole S188-191 E182-185 → y 166 000', ['OIL', 'S1'], 'Entre les deux gisements purs ; pompes au sol, colonne jusqu\'à 175 m.'],
  ['so-moteurs', 'Champ de pétrole sud-ouest → amas S193 E193', ['OIL', 'MEN'], 'Branchement à angle droit, descente aux modules (sol).'],
  ['fer-acide-local', 'Fer de l\'atelier d\'acide : foreuse S147 E221 → relais du minerai → pile des plaques', ['FA', 'FR', 'FP'], 'Posé le 22/11 : foreuse sous un surplomb (plafond de roche a 40-64 m), colonne de 4 ascenseurs jusqu\'a 190 m, relais (221 481 ; 151 000) dont l\'entree est reste libre pour le couloir des trois autres gisements.'],
  ['fer-acide', 'Couloir prevu du fer de l\'acide : S140 E233 → S146 E233 → sous la pile → montee (222 100 ; 151 000) → entree est du relais du minerai', ['FG1', 'FG2', 'FG3', 'FR'], 'Au sol sous la pile (avec les lignes de fer des 10 modules au sol), puis montee jusqu\'a 190 m hors de l\'emprise de la pile (x 223 500) ; 28,3 /min du plan (15 + 9,4 + 3,9).'],
  ['fer-acide-br', 'Branchement de S148 E226 sur le couloir du fer de l\'acide', ['FS', 'FB'], 'A angle droit.'],
  ['uranium-1', 'Uranium S52 O76 → combustible S236 E50 / E57', ['U1A', 'U1B'], 'Ligne seule, droite, en l\'air a 255 m (relief le plus haut 247 m, abime traverse) ; colonne d\'ascenseurs a la foreuse (191 m), repartiteur 1 -> 2 au-dessus des deux modules ; flux tendu, sans tampon.', 255, 'S236 E71'],
  ['uranium-2', 'Uranium S92 E38 → combustible S236 E85 / E92', ['U2A', 'U2B'], 'Ligne seule, droite, en l\'air a 185 m (gisement sous un surplomb de 179 m, relief ensuite sous 130 m) ; colonne d\'ascenseurs a la foreuse (-48 m), repartiteur 1 -> 2 au-dessus des deux modules ; flux tendu, sans tampon.', 185, 'S236 E71'],
  ['ouest-puits', 'Puits d\'azote → atelier d\'acide (face ouest de la pile)', ['W1', 'W0'], 'Collecteur des 4 extracteurs de puits (300 + 75 + 300 + 185) ; l\'atelier fait 140 m3/min d\'acide pour les têtes K (ouest).'],
  ['ouest-amas193', 'Puits d\'azote → amas S124 E193', ['W1', 'W2', 'W3', 'W4'], 'Au-dessus de l\'abîme ; descente aux modules (sol).'],
];
const ids = new Set(CO.map((c) => c[0]));
for (const l of L) for (const r of l.route) if (!ids.has(r.slice(0, -1))) throw new Error('route inconnue ' + r + ' (' + l.objet + ')');
for (const c of CO) for (const k of c[2]) if (!N[k]) throw new Error('noeud inconnu ' + k);
const couloirs = CO.map(([id, nom, pts, note, altitude, amas]) => {
  const lignes = L.filter((l) => l.route.some((r) => r.slice(0, -1) === id)).map((l) => {
    const r = l.route.find((q) => q.slice(0, -1) === id);
    return { objet: l.objet, debit: l.debit, unite: l.unite, sens: r.endsWith('+') ? 'aller' : 'retour', de: l.de, vers: l.vers, module: l.module, etat: l.etat, genre: l.genre };
  });
  return { id, nom, amas: amas || 'S158 E229', altitude: altitude || 175, points: pts.map((k) => N[k]), lignes, note };
});
const doc = {
  date: new Date().toISOString(),
  doc: 'Couloirs du plan (lignes empilées, en l\'air) : points en uu du jeu (100 uu = 1 m), altitude en m. Lignes : sens = aller (dans l\'ordre des points) ou retour ; etat = pose (pour un module construit) ou futur ; genre = convoyeur (Mk6, 1 200 /min) ou tuyau (Mk2, 600 m3/min). Plan de référence : juge-up-ns1. Généré pour l\'amas S158 E229 (pile de carburant NE) ; à compléter amas par amas.',
  couloirs,
  emprises: [
    // gares du plan up-ns1c (22/11/2026) : piles de gares a helices (layouts/gares-empilees.js) et anneau de S89 E208
    { nom: 'Pôle S157 E232 : 3 gares empilées (posé)', x0: 215110, y0: 148221, x1: 231600, y1: 165967, note: 'S156 E227 h11 / h13 / h15 (105, 130, 155 m), hélices d\'entrée et de sortie ; double voie vers l\'anneau de S89 E208 posée (910 m à 10 %).' },
    { nom: 'Anneau S89 E208 (posé)', x0: 207325, y0: 74950, x1: 222675, y1: 82800, note: 'Anneau à 40 m au-dessus de la mer : côté ouest voie de S54 E105 (raccords libres), côté est branche de S54 E267, ligne extérieure sud vers S157 E232, ligne extérieure nord vers la pile de S89 E208.' },
    { nom: 'Pile S89 E208 : 6 gares (posée)', x0: 214625, y0: 55698, x1: 231717, y1: 70890, note: 'S62 E220 h4 à h16 : 6 gares empilées de 40 à 165 m (tournées 1, 21, 0, 20, 27, 2 du bas vers le haut), axe 340, entrée-sortie au sud sur la ligne extérieure nord de l\'anneau ; tampons et trieurs côté sud-est.' },
    { nom: 'Pile S54 E105 (zone 12) : 7 gares (posée)', x0: 88619, y0: 64332, x1: 102741, y1: 82704, note: '7 gares empilées de 187 à 337 m, en l\'air au-dessus des falaises (177 m au plus dessous), axe 80 ; entrée-sortie à l\'ouest, sur le haut de l\'hélice à double voie.' },
    { nom: 'Hélice à double voie de la zone 12 (posée)', x0: 88600, y0: 63900, x1: 94200, y1: 69600, note: 'Un tour et demi, de 125 à 187 m (voies à 17 et 24,5 m de l\'axe) ; en haut, l\'entrée-sortie de la pile ; en bas, la liaison à plat (460 m à 125 m entre les falaises) jusqu\'à la branche sud de l\'anneau rond.' },
    { nom: 'Anneau rond de la zone 12 (posé)', x0: 123800, y0: 46800, x1: 136200, y1: 59200, note: 'Anneau rond de 46 m de rayon à 125 m, sur le plateau dégagé (relief sous 118 m) ; branches : S89 E208 (20°), liaison de la pile (90°), S122 E23 (160°), N14 E3 (230°), N15 E185 (300°).' },
    { nom: 'Pile S54 E267 (zone 27) : 2 gares (posée)', x0: 258679, y0: 50290, x1: 277799, y1: 66633, note: 'S55 E267 h4 et h6 : 2 gares empilées à 40 et 65 m (tournées 13 et 14), axe 40 ; branche de 376 m au-dessus de la mer jusqu\'au côté est de l\'anneau.' },
    { nom: 'Anneau rond de la zone 25 (posé)', x0: 5653, y0: 128723, x1: 25277, y1: 148347, note: 'Anneau rond de 46 m de rayon à 140 m, en l\'air au-dessus d\'une baie au sud du plateau de S122 E23 (falaises au nord, au nord-est et au nord-ouest) ; branches : zone 12 (30°, voie posée), pile (100°), S159 O34 (170°), S91 O30 (240°, hélice à prévoir pour monter au plateau), S230 E106 (310° : tourne aussitôt à l\'est, passe au-dessus de la voie de la zone 12, puis au sud-est).' },
    { nom: 'Pile S122 E23 (zone 25) : 4 gares (posée)', x0: -5960, y0: 149037, x1: 15812, y1: 163500, note: 'S157 E8 h14 / h16 / h19 / h21 : 4 gares empilées de 140 à 215 m au-dessus de l\'eau (tournées 7, 16, 20, 24), axe 170 ; entrée-sortie au nord, accrochée à la branche sud de l\'anneau ; courant par un relais en (11 000 ; 150 000) ; modules du pôle sur le plateau (≈ 250 m) : convoyeurs par ascenseurs.' },
    { nom: 'Pile de carburant pour fusées NE (posée)', x0: 223000, y0: 136700, x1: 246000, y1: 152500, note: 'Machines de 185 à 256 m, générateurs de 283 à 400 m ; le sol dessous reste aux 10 autres modules de l\'amas (le fer sous la pile y va par des lignes locales).' },
    { nom: 'Atelier d\'acide nitrique (posé le 22/11)', x0: 211800, y0: 136000, x1: 223000, y1: 156000, note: '140 m3/min d\'acide pour les têtes K (ouest, 194 et 243 m) : 5 mélangeurs à 189 m, pile des plaques à 3 niveaux (189, 220, 251 m) au sud, azote des satellites 10, 12 et 6 (560, collecteur au sol en y 136 800), eau 161,5 par le bout de la traverse, minerai 37,7 de S147 E221 (plan up-ns1c : 4 gisements, couloir prévu).' },
  ],
};
fs.writeFileSync(OUT, JSON.stringify(doc, null, 1) + '\n');
console.log('ecrit', OUT, couloirs.length, 'couloirs');
