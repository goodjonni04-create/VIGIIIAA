package vigia.reco;

import vigia.reco.Modelos.*;
import java.util.*;

/** Patrones, correlaciones y segmentación (k-means) de los conductores. */
public final class Analisis {
    private Analisis() {}

    public static double pearson(double[] x, double[] y) {
        int n = x.length; double mx = 0, my = 0;
        for (int i = 0; i < n; i++) { mx += x[i]; my += y[i]; }
        mx /= n; my /= n;
        double sxy = 0, sxx = 0, syy = 0;
        for (int i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) * (x[i] - mx); syy += (y[i] - my) * (y[i] - my); }
        return (sxx == 0 || syy == 0) ? 0 : sxy / Math.sqrt(sxx * syy);
    }

    public static double[][] matrizCorrelacion(Datos d) {
        int f = Conductor.NOMBRES.length, n = d.conductores.size();
        double[][] col = new double[f][n];
        for (int i = 0; i < n; i++) { double[] v = d.conductores.get(i).vector(); for (int j = 0; j < f; j++) col[j][i] = v[j]; }
        double[][] m = new double[f][f];
        for (int a = 0; a < f; a++) for (int b = 0; b < f; b++) m[a][b] = pearson(col[a], col[b]);
        return m;
    }

    /** Correlación entre cada característica del conductor y la calificación media que otorga. */
    public static Map<String, Double> correlacionConCalificacion(Datos d) {
        int n = d.conductores.size(); double[] suma = new double[n]; int[] c = new int[n];
        for (Interaccion x : d.interacciones) { suma[x.conductorId] += x.calificacion; c[x.conductorId]++; }
        double[] media = new double[n];
        for (int i = 0; i < n; i++) media[i] = c[i] == 0 ? 3 : suma[i] / c[i];
        Map<String, Double> r = new LinkedHashMap<>();
        for (int j = 0; j < Conductor.NOMBRES.length; j++) {
            double[] col = new double[n];
            for (int i = 0; i < n; i++) col[i] = d.conductores.get(i).vector()[j];
            r.put(Conductor.NOMBRES[j], pearson(col, media));
        }
        return r;
    }

    /** Patrón clave: calificación media cuando la acción ataca el riesgo dominante del conductor vs. cuando no. */
    public static double[] patronCoincidencia(Datos d) {
        double sa = 0, sb = 0; int na = 0, nb = 0;
        for (Interaccion x : d.interacciones) {
            boolean coincide = d.accion(x.accionId).riesgoObjetivo == d.conductor(x.conductorId).riesgoDominante;
            if (coincide) { sa += x.calificacion; na++; } else { sb += x.calificacion; nb++; }
        }
        return new double[]{sa / na, sb / nb, na, nb};
    }

    /** K-means sobre características estandarizadas. Devuelve la etiqueta de cada conductor. */
    public static int[] kmeans(Datos d, int k, long semilla, int iteraciones) {
        int n = d.conductores.size(), f = 5;
        double[][] X = new double[n][f];
        for (int i = 0; i < n; i++) {
            Conductor c = d.conductores.get(i);
            X[i] = new double[]{c.score, c.alertasFatiga, c.alertasDistraccion, c.alertasVelocidad, c.alertasMantenimiento};
        }
        for (int j = 0; j < f; j++) {
            double m = 0, s = 0; for (int i = 0; i < n; i++) m += X[i][j]; m /= n;
            for (int i = 0; i < n; i++) s += (X[i][j] - m) * (X[i][j] - m); s = Math.sqrt(s / n);
            for (int i = 0; i < n; i++) X[i][j] = s == 0 ? 0 : (X[i][j] - m) / s;
        }
        Random rnd = new Random(semilla);
        double[][] cen = new double[k][];
        for (int c = 0; c < k; c++) cen[c] = X[rnd.nextInt(n)].clone();
        int[] lab = new int[n];
        for (int it = 0; it < iteraciones; it++) {
            for (int i = 0; i < n; i++) {
                double best = Double.MAX_VALUE;
                for (int c = 0; c < k; c++) { double dist = 0; for (int j = 0; j < f; j++) dist += Math.pow(X[i][j] - cen[c][j], 2); if (dist < best) { best = dist; lab[i] = c; } }
            }
            double[][] nuevo = new double[k][f]; int[] cnt = new int[k];
            for (int i = 0; i < n; i++) { cnt[lab[i]]++; for (int j = 0; j < f; j++) nuevo[lab[i]][j] += X[i][j]; }
            for (int c = 0; c < k; c++) if (cnt[c] > 0) for (int j = 0; j < f; j++) cen[c][j] = nuevo[c][j] / cnt[c];
        }
        return lab;
    }
}
