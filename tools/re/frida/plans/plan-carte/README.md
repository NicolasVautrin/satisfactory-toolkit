# Plan de la carte

Plan de l'usine à l'échelle de la carte : modules placés par passes (programmes linéaires en nombres entiers, HiGHS), gares
et tournées de trains (CP-SAT), réseau de double voie, carte et document des modules. Les résultats s'écrivent dans
`../cache/carte/` : `carte-plan.html`, `carte-plan-autonome.html`, `modules-plan.html`, `suivi.html`.

## Chaînes

| Script | Rôle |
|---|---|
| `essai-tout.ps1` | Tout : bilan global, passes 1 à 4, haut du plan, tournées, carte, document. |
| `essai-rapide.ps1 [-Depuis <étape \| rang>] [-SansSynthese]` | Passe commune (carburant, nucléaire), passe 1, pôles de gare, passes 2 à 4, pétrochimie, aluminium, puis tournées, réseau et carte. |
| `essai-haut.ps1 [-Depuis <étape \| rang>] [-NouveauDepart]` | Haut du plan : ressources libres, bilan des points, inventaire, 7 niveaux de modules, tournées, réseau, carte. |
| `tournees-carte.ps1` | Tournées, réseau et carte seuls, sur le plan en place. |

Suivi en direct : `node suivi.js rapide.log` ou `node suivi.js haut.log --haut`. La page `suivi.html` est servie par
`../serve-suivi.js` (port 8770).

## Étapes principales

- `liberes-modules.js` : gisements rendus par le nucléaire et le carburant en place (tous les gisements sont libres).
- `passe-modules.js` : 15 modules de carburant et 7 modules nucléaires.
- `passe1.js` à `passe4.js`, `passe-petrole.js`, `passe-alu.js` : produits de niveau 1 à 4. Les besoins viennent du bilan
  global (`plan-totaux.js`, `totaux-plan.json`).
- `poles-gare.js`, `gares.js` : pôles de gare et paires de gares (registre `gares-plan.json`).
- Haut du plan : `appro-haut.js`, `bilan-haut.py` (`--global` pour tout le plan), `haut-modules.js` (catalogue),
  `inventaire-haut.js`, `passe-haut.js --niveau 1..7`.
- `tournees.js --cpsat 600` (`cpsat_tournees.py`), `reseau-voie.js`, `carte-plan.js`, `maj-doc-*.js`.
- Solveur : `resoudre_lp.py` (HiGHS, arrêt sur ralentissement par `STAGNATION`, départ `DEPART`).

## Données d'entrée

- `carte-sites.json`, `eau-masque.json` (non versionnés, lourds) : `carte-gisements.js`, `carte-eau.js`.
- `piles.json`, `aval-extracteurs.json` : lus en jeu.
- `../cache/usine.sqlite` (plan de l'optimiseur, pièces en place), `data/mapObjects.json`.

## Prérequis

Node 24 (`node:sqlite`), Python avec `highspy`, OR-Tools pour CP-SAT (lancer `cpsat_*.py` sans `-I`).
