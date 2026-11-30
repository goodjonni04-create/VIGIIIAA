package vigia.reco;

import vigia.reco.Modelos.*;
import java.util.*;

/** Usa las características de las acciones (riesgo objetivo, duración, costo, intensidad) para armar un perfil por conductor. */
public class BasadoEnContenido extends Base {
    private double[][] perfil, itemVec;
    @Override public String nombre() { return "Contenido (características)"; }

    @Override protected void ajustar(List<Interaccion> train) {
        int nu = R.length, ni = R[0].length, d = datos.acciones.get(0).vector().length;
        itemVec = new double[ni][];
        for (Accion a : datos.acciones) itemVec[a.id] = a.vector();
        perfil = new double[nu][d];
        for (Interaccion x : train) {
            double w = x.calificacion - mediaU[x.conductorId]; // preferencia relativa
            for (int j = 0; j < d; j++) perfil[x.conductorId][j] += w * itemVec[x.accionId][j];
        }
    }

    @Override public double predecir(int u, int i) {
        double c = coseno(perfil[u], itemVec[i]);
        return acotar(mediaU[u] + 0.5 * (mediaI[i] - mediaGlobal) + 2.0 * c);
    }

    static double coseno(double[] a, double[] b) {
        double dot = 0, na = 0, nb = 0;
        for (int j = 0; j < a.length; j++) { dot += a[j] * b[j]; na += a[j] * a[j]; nb += b[j] * b[j]; }
        return (na == 0 || nb == 0) ? 0 : dot / Math.sqrt(na * nb);
    }
}
