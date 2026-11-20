# Essai CP-SAT sur un programme lineaire du plan (utilisateur, 19/11/2026 : « go essaie CP-SAT sur la passe commune ») :
# le meme modele que celui de HiGHS (fichier LP de la passe), lu par HiGHS, ecrit en MPS, importe dans OR-Tools (model_builder)
# et resolu par CP-SAT (les variables continues sont discretisees par CP-SAT). Affiche la meilleure solution et la borne au fil
# du temps (journal CP-SAT) et a la fin.
#   python -I cpsat_lp.py <fichier.lp> <temps_s> [fils]
import sys, time
import highspy
from ortools.linear_solver.python import model_builder as mb

lp, temps = sys.argv[1], float(sys.argv[2])
fils = int(sys.argv[3]) if len(sys.argv) > 3 else 8
mps = lp.rsplit('.', 1)[0] + '-cpsat.mps'
h = highspy.Highs()
h.setOptionValue('output_flag', False)
h.readModel(lp)
h.writeModel(mps)
print('modele :', h.getNumCol(), 'variables,', h.getNumRow(), 'contraintes ; ecrit', mps, flush=True)

m = mb.Model()
if not m.import_from_mps_file(mps):
    print('import MPS impossible'); sys.exit(1)
s = mb.Solver('sat')
s.set_time_limit_in_seconds(temps)
s.enable_output(True)
s.set_solver_specific_parameters('num_workers:%d,log_search_progress:true,mip_max_bound:20000' % fils)
t0 = time.time()
st = s.solve(m)
print('statut', st, '| solution', s.objective_value if st in (mb.SolveStatus.OPTIMAL, mb.SolveStatus.FEASIBLE) else None,
      '| borne', s.best_objective_bound, '| en', round(time.time() - t0), 's', flush=True)
