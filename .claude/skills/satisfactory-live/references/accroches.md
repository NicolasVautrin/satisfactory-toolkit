# Accroches : distances, bras, tolérances

Référence des distances et des règles d'accroche entre pièces de convoyage et de tuyauterie. Elle regroupe ce qui était dispersé dans `convoyeurs.md`, `piles.md` et les scripts (utilisateur, 28/11/2026 : « il faut vraiment que tu organises une section dans skill pour les snaps, l'autre fois on avait galéré pour trouver la distance minimale entre 2 relais »). Chaque fait dit d'où il vient : code du jeu (lu dans Ghidra), essai en jeu, ou règle de l'utilisateur. Compléter cette page à chaque nouvelle mesure.

## Relais (fusionneurs et répartiteurs)

| Fait | Valeur | Source |
|---|---|---|
| Écart minimal entre deux relais reliés par un convoyeur | **8 m** de centre à centre. À 4 m, il ne reste que 2 m de convoyeur, refusé (« accroche au départ échouée ») | essai, `trajet()` de `module-nuke1.js` (29/10/2026) |
| Deux relais sans liaison, côte à côte | 5 m : dégagement souple seul, accepté | essai (S181, 28/11/2026) |
| Boîte d'un relais | 4 × 4 × 2,6 m | `routeur-air.js` |
| Relais au-dessus ou au-dessous d'une autre ligne | 4 m d'écart au moins ; à 2 m, sa boîte touche la ligne | `routeur-air.js`, `nuke-s165-couloir.js` |
| Connecteurs | à 1 m du centre ; le jeu mesure l'accroche à 1 m devant chaque connecteur (`mConnectorClearance`) | Ghidra |
| Côtés au cap θ (sens du flux) | `Output2` / `Input2` à θ + 90°, `Output3` / `Input3` à θ − 90° : cap 0 → 2 sud, 3 nord ; cap 180 → 2 nord, 3 sud ; cap 90 → 2 ouest, 3 est ; cap −90 → 2 est, 3 ouest | `pose-lib.js` (`SIDE`) |
| Répartiteur intelligent, numéros de sortie des règles (`smartRules`) | 0 = centre (`Output1`), 1 = `Output2`, 2 = `Output3` | `carburant-fusee.js`, `acier-compacte.js` |
| Accroches verticales | les répartiteurs et fusionneurs ont un point d'accroche dessus et dessous (`mLiftConnection_Top` / `_Bottom`) : un ascenseur s'y pose à l'aplomb, sans bras | Ghidra, 28/11/2026 |

## Ascenseurs

**Règle de placement du jeu** (`AFGConveyorLiftHologram::SetHologramLocationAndRotation`, lu dans Ghidra le 28/11/2026) : accroché à un connecteur, l'ascenseur se pose à côté, dans l'axe du connecteur. La distance vaut le dégagement du connecteur plus celui du bras de l'ascenseur ; le rayon de visée n'y change rien.

| Accroché à… | Colonne de l'ascenseur | Source |
|---|---|---|
| la sortie d'un fusionneur ou d'un répartiteur | 3 m devant le connecteur (1 m + 2 m), soit 4 m du centre du relais ; `snapTolerance` 400 | Ghidra, essai S90 |
| le bout d'un autre ascenseur | 4 m devant son bras (2 m + 2 m) ; `snapTolerance` 1000 | Ghidra, essai S90 (28/11/2026) |
| l'accroche verticale d'un relais | à l'aplomb du relais | Ghidra |

- **Ascenseur posé seul** (RPC `liftFree`, 30/11/2026, demande de l'utilisateur : « il faut apprendre à l'agent de poser un lift dans le vide ») : `call('liftFree', recette, pied, { topZ, down, startScroll, endScroll, ignore: ['FGCDInvalidFloor'] })`, en l'air comme au sol. Lu dans Ghidra : `AFGConveyorLiftHologram::DoMultiStepPlacement` (1er clic le pied, 2e clic la hauteur) ; `UpdateConnectionDirections` : sans accroche, bas = entrée et haut = sortie, sauf en mode `mBuildModeReverse` (`down: true`, posé par `AFGHologram::SetBuildModeOverride`) où l'entrée est en haut. Les bras suivent les axes du **monde** : bras du bas au cap monde `startScroll` (n'importe quel angle), bras du haut au cap `startScroll + endScroll`, où `endScroll` n'agit que par quarts de tour (212 demandé, 180 obtenu ; essais du 30/11/2026). Dans un repère tourné, retrancher son angle (`s181-jonction.js` `ascenseurSeul`). On s'en sert pour éviter un relais qui ne porterait que l'ascenseur : on pose l'ascenseur seul, puis les convoyeurs vers ses deux bouts.
- Un ascenseur s'accroche aussi à une **entrée** : il la nourrit par son bout et se pose 3 m devant. On peut ainsi descendre une colonne depuis l'entrée d'un fusionneur (`colonneSous` de `s181-jonction.js`), puis amener la ligne à son pied.
- **Deux ascenseurs s'enchaînent bras contre bras, sans relais ni convoyeur entre eux** (utilisateur, 28/11/2026 : « tu peux connecter 2 lift sans relai, encore moins avec belt »). L'empilement de deux ascenseurs dans la même colonne n'existe pas dans le jeu : chaque ascenseur de la chaîne est décalé de 4 m.
- **Colonne en zigzag** : avec `endScroll` 0, le bras du bas est tourné du même côté que celui du haut. L'ascenseur suivant revient alors vers la colonne d'avant : la chaîne reste dans une bande de 4 m (essai S90 : relais à y 112 799, ascenseur 1 à y 112 399, ascenseur 2 à y 112 799, 48 m plus bas). Pour le dernier ascenseur, choisir `endScroll` (0, 90, 180 ou 270) pour tourner son bras vers la suite de la ligne, et le vérifier après la pose (normale du bout libre) : c'est la boucle de `beltline.js`.
- Hauteur d'un ascenseur : 4 m au moins, 48 m au plus (`data/splineLimits.json`) ; le jeu a posé 48 m pour un `endZ` demandé à 47,75 m. Au-delà de 48 m, le jeu coupe à 48 m sans refus (S181 : 90 → 42 m pour 45 demandés).
- `endZ` est une hauteur du **monde** pour le jeu. Dans un script à repère (`repere.js`, décalage `dz`), `rcall('belt', …)` la convertit maintenant comme les points (28/11/2026). Avant ce correctif, les colonnes de `colonne()` posées dans le repère de S165 / S181 s'arrêtaient 17 m trop bas, et le jeu acceptait le convoyeur suivant en rampe de 17 m sur 40 m, sans erreur. Après une colonne, relire la hauteur de son bras libre (`connections`).
- `endScroll` 180 : bras du bas à l'opposé de celui du haut (ascenseur direct d'un répartiteur vers une entrée 4 m plus loin).
- Depuis un répartiteur au cap 90, l'ascenseur direct vers une entrée 10 m plus bas monte de 4 m au lieu de descendre (refusé par la garde) ; au cap −90, il descend (S90, 28/11/2026).
- Les connecteurs d'un ascenseur sont au centre de sa colonne, à 3 m de celui d'un bâtiment et à 4 m de celui d'un autre ascenseur.

## Convoyeurs

| Fait | Valeur | Source |
|---|---|---|
| Longueur | 2 m au moins (refusé à 2 m entre relais à 4 m), 56 m au plus | `splineLimits.json`, essais |
| Convoyeur de 2 m | fait des seules sections droites des deux bouts : le moindre écart de hauteur est refusé (`FGCDConveyorTooSteep`, 16 cm entre la sortie d'une foreuse et le pied posé 3 m devant, S52 le 30/11/2026). Poser la pièce à la hauteur **relevée** sur la sortie | essai |
| Sortie d'une foreuse Mk3 | 8 m du centre du gisement dans le cap, **+1,44 m** au-dessus du gisement (g516 et S153, 30/11/2026 ; +1,6 m relevé sur g124 ne vaut pas partout) | essais |
| Pente | bouts horizontaux, courbe d'Hermite : pente au milieu = 1,5 × la moyenne. Moyenne de 0,55 sur 5 m refusée (`FGCDConveyorTooSteep`) ; 3 m de montée sur 5 m refusés ; 4,5 m sur 12 m acceptés | `convoyeurs.md`, essais S165 et S90 |
| Rayon de virage | 1,8 m au moins | `convoyeurs.md` |
| Écart vertical entre deux lignes empilées | 4 m dans les bandes (+1, +5, +11 m) ; 2 m sur poteaux empilables | montages validés |

## Garde des raccords (`client.js`)

Après chaque pièce de convoyage ou de tuyauterie, chaque raccord est contrôlé ; sinon la pièce est démontée :
- connecteurs face à face : produit scalaire des normales sous −0,5 ;
- positions : confondues (60 uu), ou à la même hauteur (60 uu près) et à 4,2 m au plus à plat ;
- pompe : le bout d'en face est comparé au centre de la pompe (ses connecteurs sont à 2 m de part et d'autre dans son axe).

## Forme des convoyeurs (`client.js`, `courbes.js`)

Après chaque convoyeur construit, la garde `formeConvoyeur` de `client.js` relit sa spline (`mSplineData`) et la compare à sa corde. Un retour en arrière (boucle, demi-tour) ou un détour de plus de 1,5 fois la corde fait démonter le convoyeur, et la construction échoue. Le jeu accepte ces formes sans erreur (utilisateur, 28/11/2026 : « tu check pas la spline des belt que tu pose ? »). Le calcul est dans `forme-spline.js`. Pour l'existant, lancer `node courbes.js [--depuis id | --etat f.json | --tout] [--serres]`.

Pour éviter ces formes :
- le bras d'un ascenseur regarde dans le sens de la ligne qui suit : colonne derrière l'entrée d'une pile, pas à côté ;
- un pied d'ascenseur regarde vers l'arrivée ;
- une ligne de pile entre et sort par deux colonnes différentes : avec une seule colonne, `pile-convoyeurs.js` lui donne le sens de la pile, et la jonction fait deux crochets.

## Poteaux empilables (`pile-convoyeurs.js`)

- 2 m par étage ; point d'accroche (`SnapOnly0`) 3 m au-dessus de la base, tourné dans le sens de marche.
- `base` : pied du premier poteau posé en l'air.
- Portée entre deux colonnes : 56 m au plus, pente sous 0,55.

## Tuyaux, jonctions, pompes

- Tuyau : 56 m au plus, aucune contrainte de pente (règle de l'utilisateur : jamais d'épingle).
- Jonction à plat (cap 0) : `Connection0` ouest, `1` est, `2` sud, `3` nord. Debout (roulis −90) : axe est-ouest (cap 0) 0 ouest, 1 est, 2 haut, 3 bas ; axe nord-sud (cap −90) 0 sud, 1 nord, 2 haut, 3 bas (`pose-lib.js`).
- Poussée : extracteur, machine ou puits 10 m ; pompe Mk1 20 m ; Mk2 50 m. Première pompe d'une colonne à portée de cette poussée, sur la partie verticale (refusée dans un coude : `FGCDPipeAttachmentTooSharpTurn`).
- Pompe posée seule : cap = sens du débit, `Connection0` en amont.
- **Tampon de fluide** (fluide rendu par des machines dans un réseau d'extracteurs : machines → pompe Mk2 → tampon → réseau) : **12 m au moins au-dessus des lignes qu'il sert** (utilisateur, 28/11/2026). Le tampon industriel a ses raccords 1,75 m au-dessus de sa base. À S90, posé au niveau de sa ligne, il s'est rempli face à l'extracteur (2 400 / 2 400 m³) : sortie d'eau des raffineries de ferraille bloquée, toute la chaîne de l'alclad et du pétrole arrêtée. Reposé avec sa base à 18 m pour une ligne à +5 m.

## Connecteurs des machines (repère local, cap 0)

| Machine | Entrées | Sorties | Source |
|---|---|---|---|
| Raffinerie | `Input0` (200, 900, 100), `PipeInputFactory` (−200, 900, 175), vers +y | `Output1` (200, −900, 100), `PipeOutputFactory` (−200, −900, 175), vers −y | relevé S181 |
| Mélangeur | `Input0` (200, −700), `Input1` (600, −700), `PipeInputFactory` (−200, −700, 175), `PipeInputFactory1` (−600, −700), vers −y | `Output1` (−200, 700), `PipeOutputFactory` (−600, 740), vers +y | relevé S126 |
| Extracteur d'eau | — | sortie à 4,6 m du centre, +2,4 m ; sens selon la molette (une molette peut être refusée par le fond, `FGCDResourceIsTooShallow`, et l'autre acceptée) | `module-alu.js`, S90 |
| Fonderie simple | `Input0` (0, −300, 100) | `Output2` (0, 200, 100) | `knowledge.js`, S90 |
| Puits de pétrole | — | 7,6 m du centre côté +y local, +1,75 m ; cap = sens de la sortie − 90 | `petrochimie-alu.js` |
