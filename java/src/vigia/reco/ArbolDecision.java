package vigia.reco;

import vigia.reco.Modelos.*;
import java.util.*;

/**
 * Árbol de decisión de regresión (CART) construido con RECURSIVIDAD.
 * Decide qué acción recomendar según las características del conductor y de la acción.
 */
public class ArbolDecision extends Base {
    public static final String[] FEATURES = {"edad", "experiencia", "kmSemana", "score",
            "alertasFatiga", "alertasDistraccion", "alertasVelocidad", "alertasMantenimiento",
            "duracionMin", "costoSoles", "intensidad", "alertasDelRiesgoObjetivo", "riesgoObjetivoEsElMayor"};

    /** Nodo del árbol (estructura recursiva). */
    public static final class Nodo {
        int feature = -1; double umbral; double valor; int n;
        Nodo izq, der;
        boolean esHoja() { return izq == null; }
    }

    public Nodo raiz() { return raiz; }
    private final int maxProf, minHoja;
    private Nodo raiz;
    public ArbolDecision(int maxProf, int minHoja) { this.maxProf = maxProf; this.minHoja = minHoja; }
    @Override public String nombre() { return "Árbol de decisión (prof=" + maxProf + ")"; }

    double[] features(int u, int i) {
        Conductor c = datos.conductor(u); Accion a = datos.accion(i);
        double[] v = new double[FEATURES.length];
        double[] cv = c.vector();
        System.arraycopy(cv, 0, v, 0, 8);
        v[8] = a.duracionMin; v[9] = a.costoSoles; v[10] = a.intensidad;
        double obj = c.alertasDe(a.riesgoObjetivo);
        double max = Math.max(Math.max(c.alertasFatiga, c.alertasDistraccion), Math.max(c.alertasVelocidad, c.alertasMantenimiento));
        v[11] = obj; v[12] = obj >= max ? 1 : 0;
        return v;
    }

    @Override protected void ajustar(List<Interaccion> train) {
        double[][] X = new double[train.size()][]; double[] y = new double[train.size()];
        int[] idx = new int[train.size()];
        for (int t = 0; t < train.size(); t++) {
            Interaccion x = train.get(t);
            X[t] = features(x.conductorId, x.accionId); y[t] = x.calificacion; idx[t] = t;
        }
        raiz = construir(X, y, idx, 0);
    }

    /** Construcción recursiva: elige la mejor partición (menor SSE) y se llama a sí misma en cada rama. */
    private Nodo construir(double[][] X, double[] y, int[] idx, int prof) {
        Nodo nodo = new Nodo(); nodo.n = idx.length;
        double suma = 0; for (int i : idx) suma += y[i];
        nodo.valor = suma / idx.length;
        if (prof >= maxProf || idx.length < 2 * minHoja) return nodo;   // caso base

        double mejorSSE = Double.MAX_VALUE; int mf = -1; double mu = 0;
        for (int f = 0; f < FEATURES.length; f++) {
            double[] vals = new double[idx.length];
            for (int t = 0; t < idx.length; t++) vals[t] = X[idx[t]][f];
            double[] orden = vals.clone(); Arrays.sort(orden);
            int pasos = Math.min(16, orden.length - 1);
            for (int p = 1; p <= pasos; p++) {
                double u = (orden[(int) ((long) p * (orden.length - 1) / (pasos + 1))]
                          + orden[(int) ((long) p * (orden.length - 1) / (pasos + 1)) + 1]) / 2.0;
                double sl = 0, sl2 = 0, sr = 0, sr2 = 0; int nl = 0, nr = 0;
                for (int t = 0; t < idx.length; t++) {
                    double yy = y[idx[t]];
                    if (vals[t] <= u) { sl += yy; sl2 += yy * yy; nl++; } else { sr += yy; sr2 += yy * yy; nr++; }
                }
                if (nl < minHoja || nr < minHoja) continue;
                double sse = (sl2 - sl * sl / nl) + (sr2 - sr * sr / nr);
                if (sse < mejorSSE) { mejorSSE = sse; mf = f; mu = u; }
            }
        }
        if (mf < 0) return nodo;
        List<Integer> L = new ArrayList<>(), Rr = new ArrayList<>();
        for (int i : idx) (X[i][mf] <= mu ? L : Rr).add(i);
        nodo.feature = mf; nodo.umbral = mu;
        nodo.izq = construir(X, y, L.stream().mapToInt(Integer::intValue).toArray(), prof + 1);
        nodo.der = construir(X, y, Rr.stream().mapToInt(Integer::intValue).toArray(), prof + 1);
        return nodo;
    }

    /** Predicción recursiva: desciende por el árbol hasta una hoja. */
    private double evaluar(Nodo n, double[] x) {
        if (n.esHoja()) return n.valor;
        return evaluar(x[n.feature] <= n.umbral ? n.izq : n.der, x);
    }

    @Override public double predecir(int u, int i) { return acotar(evaluar(raiz, features(u, i))); }

    /** Reglas legibles del árbol (recorrido recursivo). */
    public String reglas() { StringBuilder sb = new StringBuilder(); imprimir(raiz, "", sb); return sb.toString(); }
    private void imprimir(Nodo n, String sangria, StringBuilder sb) {
        if (n.esHoja()) { sb.append(sangria).append(String.format("-> calificación esperada %.2f (n=%d)%n", n.valor, n.n)); return; }
        sb.append(sangria).append(String.format("SI %s <= %.1f%n", FEATURES[n.feature], n.umbral));
        imprimir(n.izq, sangria + "   ", sb);
        sb.append(sangria).append("SINO\n");
        imprimir(n.der, sangria + "   ", sb);
    }
    public int profundidadReal() { return prof(raiz); }
    private int prof(Nodo n) { return n.esHoja() ? 0 : 1 + Math.max(prof(n.izq), prof(n.der)); }
    public int hojas() { return hojas(raiz); }
    private int hojas(Nodo n) { return n.esHoja() ? 1 : hojas(n.izq) + hojas(n.der); }
}
