package vigia.reco;

import vigia.reco.Modelos.*;
import java.util.*;

/** Estadísticas comunes (medias global/usuario/ítem) y matriz de calificaciones. */
abstract class Base implements Recomendador {
    protected Datos datos;
    protected double[][] R;          // R[u][i], NaN si no hay calificación
    protected double mediaGlobal;
    protected double[] mediaU, mediaI;

    @Override public void entrenar(Datos d, List<Interaccion> train) {
        datos = d;
        int nu = d.conductores.size(), ni = d.acciones.size();
        R = new double[nu][ni];
        for (double[] f : R) Arrays.fill(f, Double.NaN);
        double s = 0;
        for (Interaccion x : train) { R[x.conductorId][x.accionId] = x.calificacion; s += x.calificacion; }
        mediaGlobal = train.isEmpty() ? 3 : s / train.size();
        mediaU = new double[nu]; mediaI = new double[ni];
        int[] cu = new int[nu], ci = new int[ni];
        for (Interaccion x : train) {
            mediaU[x.conductorId] += x.calificacion; cu[x.conductorId]++;
            mediaI[x.accionId] += x.calificacion; ci[x.accionId]++;
        }
        for (int u = 0; u < nu; u++) mediaU[u] = cu[u] == 0 ? mediaGlobal : mediaU[u] / cu[u];
        for (int i = 0; i < ni; i++) mediaI[i] = ci[i] == 0 ? mediaGlobal : mediaI[i] / ci[i];
        ajustar(train);
    }
    protected void ajustar(List<Interaccion> train) {}
    protected static double acotar(double v) { return Math.max(1, Math.min(5, v)); }
}
