# Cooperation HiGHS -> CP-SAT (utilisateur, 19/11/2026 : « go teste la cooperation HiGHS puis CP-SAT ») : le meme programme
# lineaire, resolu par CP-SAT en partant de la solution de HiGHS (indice de solution, repare si l'arrondi des debits le rend
# infaisable). CP-SAT ameliore ensuite par voisinages. Ecrit la meilleure solution en JSON (meme format que resoudre_lp.py).
#   python cpsat_hint.py <fichier.lp> <solution_highs.json> <temps_s> <sortie.json> [fils]
import sys, json, time
import highspy
from ortools.linear_solver.python import model_builder as mb

lp, solf, temps, sortie = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]
fils = int(sys.argv[5]) if len(sys.argv) > 5 else 8
mps = lp.rsplit('.', 1)[0] + '-cpsat.mps'
h = highspy.Highs(); h.setOptionValue('output_flag', False); h.readModel(lp); h.writeModel(mps)
sol = json.load(open(solf))
cols = sol['columns']
print('modele :', h.getNumCol(), 'variables ; solution HiGHS :', sol.get('status'), '| objectif', sol.get('objective'), '| ecart', sol.get('gap'), flush=True)

m = mb.Model()
if not m.import_from_mps_file(mps):
    print('import MPS impossible'); sys.exit(1)
n = 0
for i in range(m.num_variables):
    v = m.var_from_index(i)
    x = cols.get(v.name, 0.0)
    if v.is_integral:
        x = round(x)
    else:
        x = round(x)  # CP-SAT discretise les variables continues a l'unite
    m.add_hint(v, x); n += 1
print('indices donnes :', n, flush=True)
s = mb.Solver('sat')
s.set_time_limit_in_seconds(temps)
s.enable_output(True)
s.set_solver_specific_parameters('num_workers:%d,log_search_progress:true,mip_max_bound:20000,repair_hint:true,hint_conflict_limit:100000' % fils)
t0 = time.time()
st = s.solve(m)
ok = st in (mb.SolveStatus.OPTIMAL, mb.SolveStatus.FEASIBLE)
print('statut', st, '| solution', s.objective_value if ok else None, '| borne', s.best_objective_bound, '| en', round(time.time() - t0), 's', flush=True)
if ok:
    out = {'status': str(st), 'objective': s.objective_value, 'gap': None, 'columns': {m.var_from_index(i).name: s.value(m.var_from_index(i)) for i in range(m.num_variables)}}
    json.dump(out, open(sortie, 'w'))
