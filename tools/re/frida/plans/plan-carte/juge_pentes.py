# Programme lineaire du juge garde en memoire pour l'ajustement des prix (slope scaling de juge.js). Essai du 21/11/2026 : a
# 40 tours au lieu de 12 l'ajustement des prix seul passait de 554 a 484 M et baissait encore, mais chaque tour coutait 6,7 s
# (modele relu et resolu de zero par resoudre_lp.py). Ici le modele est lu une fois ; a chaque tour, seuls les couts des flux
# entre zones changent et HiGHS repart de la base precedente.
# Dialogue par lignes JSON : a l'ouverture, resout le modele tel qu'ecrit et rend { status, objective, columns } ; puis, pour
# chaque ligne recue { "couts": { variable: cout }, "bornes": { variable: [min, max] } }, change ces couts (et ces bornes),
# resout et rend la meme chose.
#   python -u -I juge_pentes.py <modele.lp>
import json
import math
import sys
import time

import highspy

h = highspy.Highs()
h.setOptionValue('log_to_console', False)
h.setOptionValue('output_flag', False)
h.readModel(sys.argv[1])
n = h.getNumCol()
noms = [h.getColName(i)[1] for i in range(n)]
idx = {k: i for i, k in enumerate(noms)}
# mise a l'echelle de l'objectif, comme resoudre_lp.py (HiGHS : « excessively large costs »)
couts = [abs(c) for c in h.getLp().col_cost_ if c]
if couts and max(couts) > 1e6:
    h.setOptionValue('user_objective_scale', -int(math.ceil(math.log2(max(couts) / 1e6))))


def resoudre():
    t = time.time()
    h.run()
    vals = list(h.getSolution().col_value)
    return {
        'status': h.modelStatusToString(h.getModelStatus()),
        'objective': h.getInfo().objective_function_value,
        'temps': round(time.time() - t, 2),
        'columns': {noms[i]: v for i, v in enumerate(vals) if abs(v) > 1e-9},
    }


print(json.dumps(resoudre()), flush=True)
for ligne in sys.stdin:
    ligne = ligne.strip()
    if not ligne:
        continue
    msg = json.loads(ligne)
    for k, c in msg['couts'].items():
        h.changeColCost(idx[k], float(c))
    # bornes { variable: [min, max] } (juge.js --croisement 0 : roles des zones fixes ou liberes)
    for k, (lo, hi) in msg.get('bornes', {}).items():
        h.changeColBounds(idx[k], float(lo), float(hi))
    print(json.dumps(resoudre()), flush=True)
