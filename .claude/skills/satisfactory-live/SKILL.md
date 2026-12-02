---
name: satisfactory-live
description: "Agir dans la partie Satisfactory en cours avec l'agent Frida (tools/re/frida) : lire le monde, construire, démonter, téléporter le joueur, poser des rails, gares et signaux (railplan.js), des convoyeurs et ascenseurs (beltline.js), des piles de machines (pile.js), câbler le courant, poser des balises, sauvegarder la partie. À utiliser dès qu'une demande vise le jeu lancé (« construis », « pose », « démonte », « prolonge la voie », « téléporte-moi », « raccorde au courant », « mets une balise », « sauvegarde », « où suis-je », un bâtiment ou une position dans la partie), même si l'utilisateur ne nomme ni Frida ni l'agent. Pas pour éditer un fichier .sav (satisfactoryLib, skill satisfactory) ni pour le viewer 3D."
---

# Agir dans la partie en cours (agent Frida)

L'agent `tools/re/frida/` agit dans le jeu lancé (Satisfactory 1.2, Steam) : il lit le monde, construit, démonte et déplace le joueur. Tout passe par les fonctions du jeu, retrouvées par leur nom exporté ou par réflexion. Le module du jeu exporte presque toutes ses fonctions sous leur nom C++ décoré.

## Démarrer

« Lance l'agent » se fait en quatre appels PowerShell, sans rien d'autre (pas de Monitor, pas d'exploration) :

1. **État du jeu, en un appel** : processus, port de l'hôte, dernière carte chargée.
   ```powershell
   Get-Process FactoryGameSteam* -EA SilentlyContinue | Select ProcessName, StartTime; Get-NetTCPConnection -LocalPort 8766 -EA SilentlyContinue | Select State, OwningProcess; Select-String "$env:LOCALAPPDATA\FactoryGame\Saved\Logs\FactoryGame.log" -Pattern 'LoadMap: ' | Select -Last 1
   ```
   `Map_Menu` dans la dernière ligne = menu principal : on peut lancer. Une carte de jeu = partie déjà chargée : les étiquettes des gares seraient perdues, demander à l'utilisateur de revenir au menu. Port 8766 occupé = ancien hôte : `curl -s -X POST http://127.0.0.1:8766/shutdown`, ou arrêter sa tâche de fond.
2. **Hôte en arrière-plan** (outil PowerShell, `run_in_background`) :
   ```powershell
   Set-Location C:\Users\nicolasv\satisfactory-toolkit\tools\re\frida; python -u host.py > "<scratchpad>\host.log" 2>&1
   ```
3. **Attente du « ready »**, en un appel bloquant d'au plus 30 s :
   ```powershell
   $f="<scratchpad>\host.log"; for($i=0;$i -lt 60;$i++){ if((Test-Path $f) -and (Select-String $f 'ready|Error|Traceback' -Quiet)){break}; Start-Sleep -Milliseconds 500 }; Get-Content $f -Tail 3
   ```
   Vérifier `tagsSaveGame: true` dans la ligne `pump`, puis dire à l'utilisateur de charger sa partie.
4. **Après le chargement** (l'utilisateur le signale) : `node plans/moniteurs.js` (fenêtres des moniteurs à 10 min), puis les veilles en cours (déchets des modules, déraillements).

Arrêt : `curl -s -X POST http://127.0.0.1:8766/shutdown` (retire proprement les accroches). Quand le jeu se ferme, le script Frida est détruit (« script has been destroyed ») : il faut relancer l'hôte au prochain démarrage du jeu, depuis l'étape 1.

- L'agent est formé de `ue.js`, `pump.js` et `game.js`, concaténés. Relancer l'hôte après toute modification de ces fichiers.
- À son démarrage, l'agent fait sauvegarder les étiquettes Unreal des acteurs (`tagsSaveGame: true` dans le log), qui notent ce qu'une gare charge ou reçoit. **Lancer l'agent avant de charger une partie**, sinon ces étiquettes sont perdues : voir `references/commandes.md`, section Étiquettes.
- À son démarrage aussi, l'agent lance le **régulateur des tournées** : celles d'une gare étiquetée `regulation`, avec le diagnostic de charge des quais. Voir `references/rails.md` et `plans/regulateur.js`. Il s'arrête avec l'hôte et repart avec lui.
- L'hôte ne traite qu'**un appel à la fois** : les appels simultanés échouent. Lancer les commandes l'une après l'autre.
- **Ne jamais couper la sortie d'un script qui agit** avec `| Select-Object -First N` (ou `head`) : PowerShell arrête le processus dès qu'il a reçu N lignes, sans erreur, et la suite des réglages n'est jamais faite. Le 25/10/2026, les recettes de 22 raffineries du module alu et de 11 du bloc de coke manquaient ainsi. `-Last N` ne coupe rien.
- Les fonctions appelables sont listées dans `host.py` (`ALLOWED`). Une nouvelle RPC doit y être ajoutée.
- « timeout : … non exécuté (jeu en pause ou partie non chargée ?) » veut dire que le jeu ne tourne pas. L'agent travaille dans la boucle du jeu (`TickFactory`), qui s'arrête en pause : demander à l'utilisateur de reprendre la partie.

## Règles de travail

Ces règles viennent de l'utilisateur ou d'incidents réels. La raison suit chaque règle, pour juger des cas limites.

- **Ne sauvegarder la partie que sur demande** (`node plans/fg.js save <etiquette>`). Pas de sauvegarde de ma propre initiative, même avant une démolition ou une grande construction : utilisateur, 28/10/2026, « arrête de sauvegarder, on n'a jamais eu l'occasion de récupérer une sauvegarde ».
- **Ne toucher que ce que la demande vise.** Une nouvelle consigne porte sur la tâche suivante, pas sur ce qui vient d'être fait. Le 21/10/2026, j'ai démonté 14 rails que l'utilisateur ne visait pas (« ma requête concernait uniquement la prochaine tâche »).
- **Ne téléporter le joueur qu'avec son accord.** L'accord vaut pour la tournée demandée, pas pour la suite. Deux cas :
  - **« amène-moi en … »** : `node fg.js goto <x,y> [m]`. Le joueur est posé à 3 m du poteau raccordé le plus proche, à sa hauteur : il vole et a besoin du courant, le sol ne compte pas. Les coordonnées données par l'utilisateur sont en mètres (`goto -1621,-1489 m`). Il n'y a pas de retour, sauf demande (`fg.js retour`). Utilisateur, 27/10/2026 : « comment faire en sorte que tu n'aies plus à chercher comment me téléporter ».
  - **Mes propres tournées** (chantier qui exige le joueur sur place) : arriver « sur du dur », attendre que le terrain charge, puis ramener le joueur à son point de départ, même en cas d'échec. Voir `references/pieges.md`. Pour un simple relevé, ne pas déplacer le joueur : poser des sources de streaming (règle suivante).
- **Charger la zone avant tout relevé loin du joueur.** Les rochers, falaises et arches ne sont chargés qu'à moins de 256 m du joueur (World Partition). Avant un relevé (`relief`, `rays`, `sweeps`, `overlaps`, essais de pose) à plus de 250 m :
  1. poser des sources de streaming (`streamingSourceAdd`, tous les 250 à 300 m sur la zone) ;
  2. attendre la fin du chargement (`streamingSources`) ;
  3. relever ;
  4. retirer les sources (`streamingSourceRemove`).

  `tracer.js` le fait seul. Un relevé loin du joueur sans streaming ne voit pas les rochers : il ne prouve jamais l'absence d'obstacle. Le 27/10/2026, j'ai conclu « rien au-dessus de l'eau » dans un chenal traversé par des arches. L'utilisateur : « pour ça tu as le streaming, je devrais pas avoir à te le rappeler ».
- **Contrôler après chaque pose, puis dire ce qui est vérifié et ce qui est déduit.** Le jeu peut construire sans raccorder, sans erreur. Un raccord pris ne prouve pas la géométrie : l'outil inscrit les raccords de force. Contrôler aussi les hauteurs des bouts (ascenseurs posés à l'envers, 13/11/2026, « t'as complètement foiré le trieur »). Contrôles : `verif-plan.js` pour les voies, `fg.js rails`, `fg.js call power <acteur>` pour le courant, recensement des bâtiments.
- **Fluide rendu par des machines dans un réseau d'extracteurs** : la sortie du tampon surélevé doit passer devant l'extracteur.
  - Les machines poussent leur fluide rendu dans une pompe, qui le monte dans le tampon : la pompe est à l'entrée du tampon seulement.
  - La sortie du tampon alimente les consommateurs par gravité, sans pompe. Ses raccords sont à 12 m au moins au-dessus des lignes servies.
  - L'extracteur reste branché sur les consommateurs, mais sa poussée doit s'arrêter sous les raccords du tampon et au-dessus des consommateurs. Il pousse de 10 m ; une pompe Mk1 ajoute 20 m au-dessus d'elle, une Mk2 50 m.
  - L'utilisateur, le 29/11/2026 : « le principe c'est que la sortie du tampon soit prioritaire sur l'extracteur d'eau car pousse plus fort ».
  - Sinon l'extracteur met le réseau sous une pression qui bloque la sortie des machines, qui ne poussent que de 10 m, et il reflue dans le tampon. Constaté à S90 : une pompe Mk2 sur la colonne de l'extracteur poussait l'eau à 39 m, au-dessus du tampon à 20 m ; la chaîne de l'alclad s'était arrêtée.
- **Mesurer un débit seulement dans des conditions qui le rendent fiable**, posées avant de lancer la mesure. Un moniteur ne mesure que ce qui passe : si quelque chose bloque en aval, il mesure ce blocage. Utilisateur, 13/11/2026 : « tu peux pas faire de mesure si les tampons sont pleins », puis « tu dois être capable de comprendre les conditions à atteindre pour obtenir des mesures fiables ». Conditions à tenir sur toute la fenêtre :
  - **aval libre** : aucun tampon ni quai plein entre le moniteur et la consommation. Garder les tampons sous un seuil qui laisse la place de ce qui arrive entre deux relevés, par exemple 3 000 sur 4 800 avec des relevés toutes les 30 s (`removeItems`, avec l'accord de l'utilisateur) ;
  - **source pleine** quand on mesure ce qu'une tournée peut porter : tampon de chargement plein ;
  - **fenêtre plus longue que le cycle** : un train livre par à-coups, la fenêtre doit couvrir une dizaine de passages (30 min pour une tournée de 3 ou 4 trains). Sur 10 min, un train de plus ou de moins déplace le chiffre de 20 à 30 % ;
  - **lecture une fenêtre entière après le dernier changement** : vidange, réglage, pose sur la ligne ;
  - **savoir ce que voit le moniteur** : son convoyeur (`mConveyorBase`), ce qui entre et sort entre la source et lui. Au q1 de N211 O143, j'ai pris pour des sorties de quai des moniteurs posés entre le trieur du caterium et celui du soufre ;
  - **contrôler le moniteur par un bilan** : entrées = sorties + variation des stocks + retraits ;
  - **convoyeur de 3 m au moins sous un moniteur** : le moniteur mesure à 2,4 m du début de son convoyeur (`mOffsetAlongConveyor` 240 uu). Essai du 13/11, 10 min, tampon non plein : sur 3 m, 583/min pour 584/min sur la file en amont ; sur 2 m, 16/min pour 582/min ;
  - **fenêtre de 10 min sur tout moniteur posé**, sans attendre qu'on le demande (« je devrais pas avoir à te le dire », 13/11). `client.js` la règle à chaque pose de moniteur. Le jeu la remet à 60 s quand un convoyeur de la ligne est posé ou démonté : après un chantier sur une ligne mesurée, relancer `node plans/moniteurs.js`.

  Les relevés du 13/11 à 09:36 et 10:23 ont été faits tampons pleins : ils mesuraient ce que la consommation reprenait, pas ce que le quai livrait.
- **Aucune adresse ni décalage du binaire écrit en dur** : l'agent doit survivre à une mise à jour du jeu. Ghidra (serveur MCP sur le port 13338, projet `C:\Users\nicolasv\ghidra-projects\satisfactory_cl513885`) sert à **lire** le code du jeu, jamais à fournir une adresse.
- **Lire en jeu** ce qui s'y lit (recettes, positions, connecteurs, gisements), plutôt que `gameData.json` ou `mapObjects.json`.
- **Les constructions sont gratuites**, par choix de l'utilisateur : le coût n'est pas prélevé.
- **Pas de capture d'écran** sans demande de l'utilisateur.

Règles de jeu de l'utilisateur, détaillées dans la mémoire du projet :
- **cadences : 250 % seulement pour les foreuses, les pressuriseurs de puits et les générateurs électriques ; TOUTES les machines de production (constructeurs, raffineries, mélangeurs, fonderies, assembleuses, fabricants…) et les extracteurs d'eau à 100 %**. Dimensionner un atelier à 100 % (9 constructeurs pour 180 tôles/min). Rappelé plusieurs fois par l'utilisateur ; `client.js` refuse `setClock` au-delà de 100 % sur les autres machines ;
- **productivité attendue à 250 %** (utilisateur, 16/11/2026 : « note une fois pour toutes ») : débit qui arrive / (débit de la recette à 100 % × 2,5). Une machine dimensionnée à 250 % (foreuse, centrale) tourne vers 100 %. Une machine passée à 250 % par exception dans une filière dimensionnée à 100 % (filière plutonium du nucléaire : cellules, barres, accélérateurs, retraitement) tourne vers 40 % ; les 33 à 36 % relevés le 16/11/2026 sont son régime normal, pas une panne ;
- ne jamais arrêter la chaîne d'approvisionnement des centrales ;
- pas de convoyeur sous l'eau ;
- voies à 10 % de pente au plus, sauf raccords de gare et hélices ;
- double voie à 7,5 m d'axe en axe depuis le 28/10/2026 (6,5 m avant le 26/10, puis 7 m : deux déraillements, à 7 m au pied des hélices et à 6,5 m en courbe), circulation à gauche ;
- gares sur le modèle validé ;
- ne jamais raccorder après coup un convoyeur déjà construit (`SetConnection` fait planter le jeu).

Étages des complexes sur l'eau (métallurgie et nucléaire, mer du nord), mêmes hauteurs partout. Pas de fondations : les machines sont posées en l'air (refus `FGCDInvalidFloor` ignoré). C'est la machine la plus haute d'un étage, mesurée en jeu (`fg.js bounds`), qui fixe la base de l'étage du dessus, avec 2 m de marge :
- étage 0, plan d'eau (-17,3 m) : extracteurs d'eau (sommet -2,4 m), et les machines à fluide basses, mélangeurs (15 m) ou conditionneurs (12 m), posés à -17 m entre eux ;
- étage 1, base 0 m : machines à fluide, dont les raffineries (cheminée à 30 m) et les centrales nucléaires ; une pompe de relevage (20 m) par colonne d'eau ;
- étage 1 bis, base +32 m : machines à fluide (raffineries de la métallurgie) ;
- étage 2, base +64 m : ce qui ne consomme pas de fluide, en piles verticales.

Nucléaire :
- rien ne se construit au-dessus des centrales (27 m de haut) : leurs piles vont à côté ;
- matières radioactives en flux tendu, par convoyeur direct, sans stockage ni train ;
- répartition du radioactif par arbre équilibré de répartiteurs (1, 2, 4, 8, 16), jamais par ligne de répartiteurs ;
- déchets en sortie de centrale : alerter dès une dizaine d'unités en attente.

## Commandes de base : `plans/fg.js`

Une commande correspond à une lecture ou à une action, avec un résultat en JSON. Les préférer à un script écrit pour chaque vérification. `node fg.js help` affiche la liste à jour, tirée de l'en-tête du script.

```bash
node fg.js player | teleport <point> [cap] | save [etiquette]
node fg.js goto <x,y[,z]> [m] [--dry] | retour                 # « amene-moi » (voir Regles de travail)
node fg.js selection                                           # ce que vise / a selectionne le pistolet de demontage du joueur
node fg.js scan <classe> [--near <point|acteur>] [--radius m] [--limit n]
node fg.js pose|bounds|dump|rails|ports|signals <acteur...>     # dump <acteur> [champ...] ; fields <classe> [motif]
node fg.js markers [motif] | markers-add <nom> <point> | markers-remove <motif>
node fg.js dismantle <acteur...> | load-mode <quai...> [load|unload]
node fg.js call <fonction> [arg...]                            # appel brut d'une RPC de l'agent
```

Pour les scripts, `require('./plans/client.js').call(<rpc>, ...args)` appelle l'hôte directement.

## Lire l'usine : la base d'abord, pas le jeu

L'état de l'usine se lit dans la base `plans/cache/usine.sqlite`, pas par des `scan` / `connections` / `dump` en jeu. La base contient les pièces, leurs raccords, les réseaux et les circuits. `node base.js suivre` la tient à jour en continu ; vérifier qu'elle tourne. Le jeu ne sert qu'à construire et à relire ce que la base marque « à vérifier » : contenus, débits.

L'utilisateur, le 12/11/2026, à propos d'un répartiteur qu'il venait de poser : « c'est pas la procédure, normalement ces pièces sont en base ».

```bash
node base.js etat                                  # releve, suivi (dernier passage), pieces retirees a traiter
node base.js joueur [--minutes n] [--classe motif] # ce que l'utilisateur vient de poser a la main (sans plan:) ou de retirer :
                                                   #   position, cap, etiquettes, raccords ; « regarde comment j'ai fait »
node base.js a-traiter | traite <piece...>         # pieces retirees : etats et etiquettes a reporter
node reseau.js [<piece>]                           # reseau d'une piece (sans piece : la piece visee), feuilles et bilan
node registre.js ...                               # reseaux nommes (nommer, voir, verifier)
```

## Le plan de la carte et le terrain : `plans/plan.js`

Le plan de la carte (sites, gisements, lignes du plan) est un graphe dans la même base, à côté du réel. Toute question « que porte ce tronçon », « qu'est-ce qui manque à ce site », « où sont les têtes libres » se lit là, sans décoder le JSON du plan ni fouiller les fichiers d'état. L'utilisateur, le 29/11/2026 : « tu passe bcp de temps a t'y retrouver », puis « le plan c'est la théorie, et ensuite y'a la pratique, comment concilier les 2 ».

```bash
node plan.js site S165O195 [--detail]      # types du plan, entrees / sorties / lignes de passage, etat de chacune
node plan.js troncon S52O76 S64O145        # lignes du plan a porter sur le troncon (sens), ce qui est pose
node plan.js ligne "^Uranium:S52"          # chemin, pieces, morceaux, tetes et bouts libres (position, cap)
node plan.js manque S165O195               # lignes d'entree non raccordees, sources absentes, en remontant
node plan.js libres S113O160 [rayon m]     # tetes et bouts libres des lignes du plan
node plan.js reseau <piece> [--jeu]        # reseau d'une piece (ou reseaux d'une machine) : entrees / sorties branchees ou
                                           #   libres, lignes du plan ; --jeu : objets portes, productivite des machines des bords
node plan.js reseaux S165O195 [--jeu]      # un resume par reseau portant les lignes du plan du site
node plan.js ecarts [--tout]               # plan sans pratique, pratique sans plan, ecarts de valeur
node plan.js accepter <cle> <genre> <raison>   # ecart decide avec l'utilisateur (debit, trace, implantation...)
node plan.js implanter module:<x> site <noeud> | couloir | ancien   # rattacher un module au plan
```

- **Clé d'une ligne du plan** : `<objet>:<de>><vers>`, par exemple `Uranium:S52O76>S165O195`. Les pièces qui la portent ont l'étiquette `ligne:<clé>`, sauvée avec la partie.
- **Sites voisins d'abord** : avant de fixer un couloir, `plan.js voisins <layout>` liste les sites du plan près de son axe. Un gros site non modélisé se modélise avant (implantation, hologramme, `plan.js implanter`), puis le couloir se place en fonction de lui : « quand les lignes passent sur des troncs proches de gros sites non modélisés, il faut modéliser les sites ».
- **Déclarer, ne pas deviner** : un nouveau couloir part de `plan.js troncon` ; chaque ligne de son plan de pile reçoit le champ `"plan": [clés]` (`[]` pour une ligne interne au site). `pile-convoyeurs.js` pose alors `ligne:` sur chaque tronçon. Ensuite `plan.js etiqueter <layout> --appliquer` (bouts) et `plan.js propager --appliquer`, qui étend les étiquettes le long des raccords (relais, ascenseurs, descentes) jusqu'aux machines. L'appartenance d'une ligne n'est jamais déduite de la proximité : « c'est un peu bancal ton fonctionnement par bulle non ? ».
- **Nouveau plan** : `plan.js charger <fichier>`. Les clés restent stables tant que l'objet, la source et la destination ne changent pas ; `ecarts` liste les étiquettes devenues orphelines.
- Les étiquettes posées par l'agent après la pose (`tags`) passent par son journal ; la base les suit (événement `etiquettes`).
- **Objets sur un convoyeur** : `mNumItems` d'une chaîne de convoyeurs est sa capacité, pas son contenu. Les objets se comptent par `mLeadItemIndex` / `mTailItemIndex` (−1 : vide), ce que fait `plan.js reseau --jeu`.

Relevés de relief, de rochers et de bâtiments pour un tracé : toujours avec la base géographique, `TRACER_AGENT=geo` devant `tracer.js` (carte, coupe, convoyeur, rail) et devant tout script qui relève via `tracer.js` (`routeur-air.js`, axe de `pile-convoyeurs.js`). L'agent du jeu reste le défaut de `tracer.js` : une carte de 1,2 km a pris plus de 10 min en jeu, contre 47 s avec la base.

## Où trouver le détail

| Sujet | Fichier |
|---|---|
| Commandes `fg.js` en détail : repères `@u,v,z`, `bounds`, répartiteur intelligent, sauvegarde, RPC utiles | `references/commandes.md` |
| Voies ferrées : `railplan.js`, raccords à distance et `railLink`, blocs et écarts, gare de triage, modèle de gare, hélices ; trains, horaires et tournées (`trains.js`) | `references/rails.md` |
| Convoyeurs, ascenseurs, répartiteurs, pompes, hauteur des poteaux : `beltline.js` ; chantier de foreuses autour d'une gare, dans l'ordre : carte du relief (`tracer.js carte`), foreuses orientées (`foreuses.js`), plan groupé des lignes (`lignes-gare.js`), courant après les convoyeurs (`courant.js`) | `references/convoyeurs.md` |
| **Accroches : distances entre relais, bras d'ascenseur, chaînes d'ascenseurs bras contre bras, tolérances, garde des raccords, connecteurs des machines** | `references/accroches.md` |
| Piles de machines : `pile.js` | `references/piles.md` |
| Distance au joueur, téléportation, relief, électricité, tours radar | `references/pieges.md` |
| Scripts de chantier (complexes, modules, gares, eau, tours) et outils annexes | `references/chantiers.md` |

Les règles du jeu sur les trains (signaux, blocs, débit) sont dans le skill `satisfactory`, fichier `trains.md`.

Autres scripts de `plans/` :
- `tampons-quais.js` : tampons des quais de chargement d'une gare (montage validé, toutes gares) : fondations, conteneur à 3 m des entrées, deux convoyeurs Mk6 de 3 m, puis vérification. Les quais sont lus dans l'état de la gare : `node tampons-quais.js <etat> fondations|conteneurs|raccords|verifie --noms a,b,c,d` ;
- `tracer.js` : tracé automatique et déterministe d'une ligne entre deux poses. Il se faufile entre le relief, les rochers, les bâtiments et les câbles, puis le valide avec la collision réelle du jeu. Voir `references/rails.md`. L'utilisateur le veut posé directement, sans lui montrer le tracé ;
- `bulle.js` : démolition d'une zone en bulle (sphère centrée sur le joueur, une balise ou un point). Étapes :
  1. `inventaire` : tout ce qui est dans la bulle, fondations comprises, en un appel (8 s pour 1 000 bâtiments) ;
  2. `surligner` : contour rouge du pistolet de démontage sur les bâtiments ; les fondations ne peuvent pas l'être ;
  3. `voir` / `cacher` : sphère d'hologramme qui montre la bulle ;
  4. `demolir` : par lots de 150, en 16 s pour 860 bâtiments et 790 fondations.

  Foreuses et réseau électrique (pylônes, poteaux, câbles) sont laissés d'office (consigne de l'utilisateur, 22/10/2026) ; `--tout` les inclut. Montrer la bulle et attendre son feu vert avant `demolir`. Un train garé hors de la bulle n'y est pas : le chercher (`scan FGRailroadVehicle`) avant de retirer les voies d'une gare ;
- `railmap.js` : tracé autour d'une gare ;
- `railsignals.js` : audit des blocs, comparé à ceux du jeu ;
- `verif-plan.js` : joints construits comparés au plan ;
- `zones.js` : rails posables depuis une position du joueur ;
- `collect.js` : ramassage des sphères de Mercer et autres objets.
