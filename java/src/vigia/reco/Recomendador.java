package vigia.reco;

import vigia.reco.Modelos.*;
import java.util.*;

/** Contrato común de todos los modelos de recomendación. */
public interface Recomendador {
    String nombre();
    void entrenar(Datos datos, List<Interaccion> train);
    /** Calificación estimada (1..5) del conductor para la acción. */
    double predecir(int conductorId, int accionId);

    /** Top-N de acciones no calificadas aún por el conductor (ordenadas por puntaje). */
    default List<Integer> recomendar(Datos datos, Set<Integer> yaVistas, int conductorId, int n) {
        List<Integer> ids = new ArrayList<>();
        double[] sc = new double[datos.acciones.size()];
        for (Accion a : datos.acciones) {
            sc[a.id] = yaVistas.contains(a.id) ? Double.NEGATIVE_INFINITY : predecir(conductorId, a.id);
            ids.add(a.id);
        }
        ids.sort((x, y) -> Double.compare(sc[y], sc[x]));
        return new ArrayList<>(ids.subList(0, Math.min(n, ids.size())));
    }
}
