package vigia.reco;

import vigia.reco.Modelos.*;
import java.util.*;

/** Recomienda según conductores similares (filtrado colaborativo basado en usuarios, coseno centrado). */
public class FiltradoColaborativo extends Base {
    private final int k;
    private double[][] sim;
    public FiltradoColaborativo(int k) { this.k = k; }
    @Override public String nombre() { return "Colaborativo (vecinos k=" + k + ")"; }

    @Override protected void ajustar(List<Interaccion> train) {
        int nu = R.length, ni = R[0].length;
        sim = new double[nu][nu];
        for (int a = 0; a < nu; a++) {
            for (int b = a + 1; b < nu; b++) {
                double dot = 0, na = 0, nb = 0; int co = 0;
                for (int i = 0; i < ni; i++) {
                    double x = R[a][i], y = R[b][i];
                    if (Double.isNaN(x) || Double.isNaN(y)) continue;
                    double cx = x - mediaU[a], cy = y - mediaU[b];
                    dot += cx * cy; na += cx * cx; nb += cy * cy; co++;
                }
                double s = (co < 2 || na == 0 || nb == 0) ? 0 : dot / Math.sqrt(na * nb);
                s *= Math.min(1.0, co / 5.0); // penaliza pocos ítems en común
                sim[a][b] = s; sim[b][a] = s;
            }
        }
    }

    @Override public double predecir(int u, int i) {
        // k vecinos más similares que calificaron el ítem i
        int nu = R.length;
        List<Integer> vec = new ArrayList<>();
        for (int v = 0; v < nu; v++) if (v != u && !Double.isNaN(R[v][i]) && sim[u][v] > 0) vec.add(v);
        vec.sort((a, b) -> Double.compare(sim[u][b], sim[u][a]));
        double num = 0, den = 0;
        for (int j = 0; j < Math.min(k, vec.size()); j++) {
            int v = vec.get(j);
            num += sim[u][v] * (R[v][i] - mediaU[v]);
            den += Math.abs(sim[u][v]);
        }
        if (den == 0) return acotar(mediaU[u] + (mediaI[i] - mediaGlobal)); // respaldo sin vecinos
        return acotar(mediaU[u] + num / den);
    }
}
