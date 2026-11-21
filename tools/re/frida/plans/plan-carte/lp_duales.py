# Resout un petit programme lineaire (format LP) avec HiGHS et ecrit la solution AVEC les valeurs duales des lignes :
# { status, objective, columns: { nom: valeur non nulle }, rows: { nom: duale non nulle } }.
# Sert a l'amelioration du placement de une-passe-lp.js : la duale d'une ligne d'offre ou de demande dit ce que vaut un objet
# de plus dans une maille, donc ou il est rentable de deplacer un module.
#   python -I lp_duales.py <modele.lp> <solution.json>
import json
import math
import sys

import highspy

h = highspy.Highs()
h.setOptionValue('log_to_console', False)
h.setOptionValue('output_flag', False)
h.readModel(sys.argv[1])
# mise a l'echelle de l'objectif, comme resoudre_lp.py (HiGHS : « excessively large costs »)
couts = [abs(c) for c in h.getLp().col_cost_ if c]
if couts and max(couts) > 1e6:
    h.setOptionValue('user_objective_scale', -int(math.ceil(math.log2(max(couts) / 1e6))))
h.run()
sol = h.getSolution()
res = {
    'status': h.modelStatusToString(h.getModelStatus()),
    'objective': h.getInfo().objective_function_value,
    'columns': {h.getColName(i)[1]: v for i, v in enumerate(sol.col_value) if abs(v) > 1e-9},
    'rows': {h.getRowName(i)[1]: v for i, v in enumerate(sol.row_dual) if abs(v) > 1e-9},
}
with open(sys.argv[2], 'w', encoding='utf-8') as f:
    json.dump(res, f)
print(res['status'], res['objective'])
