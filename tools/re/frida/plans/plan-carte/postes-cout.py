# Postes de cout d'un modele (utilisateur, 19/11/2026 : « si on reste a 60 % d'ecart ca veut dire quoi ? ») : repartit
# l'objectif par famille de variables (prefixe du nom) pour une solution enregistree, puis pour la relaxation continue
# (entiers rendus fractionnaires : c'est d'elle que part la borne du solveur).
#   python postes-cout.py <modele.lp> <solution.json> [temps_relaxation=120]
import json
import re
import sys
from collections import defaultdict

import highspy

modele, fsol = sys.argv[1], sys.argv[2]
temps = float(sys.argv[3]) if len(sys.argv) > 3 else 120.0
h = highspy.Highs()
h.setOptionValue('output_flag', False)
h.setOptionValue('threads', 2)
h.readModel(modele)
lp = h.getLp()
n = h.getNumCol()
noms = [h.getColName(i)[1] for i in range(n)]
couts = list(lp.col_cost_)
famille = [re.match(r'[A-Za-z]+', s).group(0) if re.match(r'[A-Za-z]+', s) else s for s in noms]
entiere = {}
integ = list(lp.integrality_) if len(lp.integrality_) else [highspy.HighsVarType.kContinuous] * n
for i in range(n):
    entiere.setdefault(famille[i], integ[i] != highspy.HighsVarType.kContinuous)
with open(fsol, encoding='utf-8') as f:
    sol = json.load(f)['columns']
inc = defaultdict(float)
for i in range(n):
    if couts[i]:
        inc[famille[i]] += couts[i] * sol.get(noms[i], 0.0)
# relaxation continue
h.setOptionValue('time_limit', temps)
h.changeColsIntegrality(n, list(range(n)), [highspy.HighsVarType.kContinuous] * n)
h.run()
rel = defaultdict(float)
vals = list(h.getSolution().col_value)
for i in range(n):
    if couts[i]:
        rel[famille[i]] += couts[i] * vals[i]
ti, tr = sum(inc.values()), sum(rel.values())
print('relaxation :', h.modelStatusToString(h.getModelStatus()))
print('%-10s %-7s %14s %6s %14s %6s' % ('famille', 'entier', 'solution', '%', 'relaxation', '%'))
for k in sorted(set(inc) | set(rel), key=lambda k: -inc.get(k, 0)):
    if abs(inc.get(k, 0)) + abs(rel.get(k, 0)) < 1e-6 * max(ti, 1):
        continue
    print('%-10s %-7s %14.0f %5.1f%% %14.0f %5.1f%%' % (k, 'oui' if entiere.get(k) else 'non', inc.get(k, 0), 100 * inc.get(k, 0) / ti, rel.get(k, 0), 100 * rel.get(k, 0) / tr if tr else 0))
print('%-10s %-7s %14.0f %6s %14.0f' % ('total', '', ti, '', tr))
