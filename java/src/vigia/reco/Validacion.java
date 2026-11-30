package vigia.reco;

import vigia.reco.Modelos.*;
import java.util.*;
import java.util.function.Supplier;

/** Validación cruzada (k-fold) y métricas de rendimiento. */
public final class Validacion {
    private Validacion() {}

    public static final class Metricas {
        public double rmse, mae, precisionK, satisfaccionK, minutosK, tEntrenarMs, tPrediccionUs;
    }
    public static final class Resumen {
        public final String modelo;
        public final List<Metricas> folds = new ArrayList<>();
        Resumen(String m) { modelo = m; }
        public double media(java.util.function.ToDoubleFunction<Metricas> f) { return folds.stream().mapToDouble(f).average().orElse(0); }
        public double desv(java.util.function.ToDoubleFunction<Metricas> f) {
            double m = media(f); return Math.sqrt(folds.stream().mapToDouble(x -> Math.pow(f.applyAsDouble(x) - m, 2)).sum() / folds.size());
        }
    }

    public static Map<String, Resumen> kFold(Datos d, int k, int topK, long semilla, List<Supplier<Recomendador>> modelos) {
        List<Interaccion> todo = new ArrayList<>(d.interacciones);
        Collections.shuffle(todo, new Random(semilla));
        Map<String, Resumen> res = new LinkedHashMap<>();
        for (int f = 0; f < k; f++) {
            List<Interaccion> test = new ArrayList<>(), train = new ArrayList<>();
            for (int i = 0; i < todo.size(); i++) (i % k == f ? test : train).add(todo.get(i));
            for (Supplier<Recomendador> s : modelos) {
                Recomendador m = s.get();
                res.computeIfAbsent(m.nombre(), Resumen::new).folds.add(evaluar(m, d, train, test, topK));
            }
        }
        return res;
    }

    public static Metricas evaluar(Recomendador m, Datos d, List<Interaccion> train, List<Interaccion> test, int topK) {
        Metricas r = new Metricas();
        long t0 = System.nanoTime(); m.entrenar(d, train); r.tEntrenarMs = (System.nanoTime() - t0) / 1e6;
        double se = 0, ae = 0; double[] pred = new double[test.size()];
        long t1 = System.nanoTime();
        for (int i = 0; i < test.size(); i++) pred[i] = m.predecir(test.get(i).conductorId, test.get(i).accionId);
        r.tPrediccionUs = (System.nanoTime() - t1) / 1e3 / Math.max(1, test.size());
        for (int i = 0; i < test.size(); i++) { double e = pred[i] - test.get(i).calificacion; se += e * e; ae += Math.abs(e); }
        r.rmse = Math.sqrt(se / test.size()); r.mae = ae / test.size();

        // Ranking por conductor entre sus acciones de prueba (con resultado real conocido)
        Map<Integer, List<Integer>> porU = new HashMap<>();
        for (int i = 0; i < test.size(); i++) porU.computeIfAbsent(test.get(i).conductorId, x -> new ArrayList<>()).add(i);
        double p = 0, s = 0, mi = 0; int users = 0;
        for (List<Integer> lst : porU.values()) {
            if (lst.size() < topK + 1) continue;
            lst.sort((a, b) -> Double.compare(pred[b], pred[a]));
            int hits = 0; double sat = 0, min = 0;
            for (int j = 0; j < topK; j++) {
                Interaccion x = test.get(lst.get(j));
                if (x.calificacion >= 4) hits++;
                sat += x.calificacion; min += x.minutosUso;
            }
            p += hits / (double) topK; s += sat / topK; mi += min / topK; users++;
        }
        r.precisionK = users == 0 ? 0 : p / users; r.satisfaccionK = users == 0 ? 0 : s / users; r.minutosK = users == 0 ? 0 : mi / users;
        return r;
    }

    /** Validación cruzada del hiperparámetro "profundidad del árbol". */
    public static Map<Integer, double[]> cvProfundidad(Datos d, int k, long semilla, int[] profundidades) {
        Map<Integer, double[]> out = new LinkedHashMap<>();
        for (int pr : profundidades) {
            List<Supplier<Recomendador>> l = List.of(() -> new ArbolDecision(pr, 8));
            Resumen r = kFold(d, k, 2, semilla, l).values().iterator().next();
            out.put(pr, new double[]{r.media(x -> x.rmse), r.desv(x -> x.rmse)});
        }
        return out;
    }
}
