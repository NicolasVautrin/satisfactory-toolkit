# Essai CP-SAT sur le modele des tournees (utilisateur, 20/11/2026 : « est ce que CP-SAT serait meilleur sur ce genre de
# pb ? », « au moins pour la premiere solution ») : meme fichier LP que HiGHS (tournees.lp, tout en entiers), lu par HiGHS,
# ecrit en MPS, resolu par CP-SAT (OR-Tools model_builder). Journal de recherche dans <sortie>.log ; solution ecrite
# { status, objective, gap, columns } (meme format que resoudre_lp.py : utilisable comme DEPART de HiGHS) ; gares et lignes
# deduites des couts des lignes x_t (GARE x arrets + KM x km, GARE = 3 M).
#   python cpsat_tournees.py <tournees.lp> <sortie.json> <temps_s> [fils] [depart.json]     (sans -I : dateutil dans le site utilisateur)
import sys, time, json, re
import highspy
from ortools.linear_solver.python import model_builder as mb

lp, sortie, temps = sys.argv[1], sys.argv[2], float(sys.argv[3])
fils = int(sys.argv[4]) if len(sys.argv) > 4 else 16
GARE = 3000000
mps = lp.rsplit('.', 1)[0] + '-cpsat.mps'
h = highspy.Highs(); h.setOptionValue('output_flag', False); h.readModel(lp); h.writeModel(mps)
lpm = h.getLp(); noms = list(lpm.col_names_); couts = list(lpm.col_cost_)
print('modele :', h.getNumCol(), 'variables,', h.getNumRow(), 'contraintes', flush=True)
m = mb.Model()
if not m.import_from_mps_file(mps): print('import MPS impossible'); sys.exit(1)
# depart (22/11/2026) : solution de depart { colonnes } en indication (hint), completee par 0, reparee par CP-SAT si elle
# ne respecte plus le modele
depart = json.load(open(sys.argv[5])) if len(sys.argv) > 5 else None
if depart:
    for i in range(m.num_variables):
        v = m.var_from_index(i); m.add_hint(v, depart.get(v.name, 0))
    print('depart :', len(depart), 'colonnes non nulles', flush=True)
s = mb.Solver('sat')
s.set_time_limit_in_seconds(temps)
s.enable_output(True)
s.set_solver_specific_parameters('num_workers:%d,log_search_progress:true,mip_max_bound:20000' % fils + (',repair_hint:true' if depart else ''))
t0 = time.time()
st = s.solve(m)
ok = st in (mb.SolveStatus.OPTIMAL, mb.SolveStatus.FEASIBLE)
cols = {}
if ok:
    for i in range(m.num_variables):
        v = m.var_from_index(i); x = s.value(v)
        if abs(x) > 1e-9: cols[v.name] = x
obj = s.objective_value if ok else None
borne = s.best_objective_bound
gares = sum(int(couts[j] // GARE) * round(cols.get(n, 0)) for j, n in enumerate(noms) if re.match(r'^x_\d+$', n))
lignes = sum(round(cols.get(n, 0)) for n in noms if re.match(r'^x_\d+$', n))
gap = (obj - borne) / abs(obj) if ok and obj else None
json.dump({'status': str(st), 'objective': obj, 'gap': gap, 'columns': cols}, open(sortie, 'w'))
print('statut', st, '| objectif', obj, '| borne', borne, '| ecart', None if gap is None else round(100 * gap, 1), '% | gares', gares, '| lignes', lignes, '| en', round(time.time() - t0), 's', flush=True)
