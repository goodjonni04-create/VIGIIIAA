package vigia.reco;

import vigia.reco.Modelos.*;
import java.util.*;

/**
 * Estructura jerárquica de las recomendaciones (Categoría -> Subcategoría -> Acción)
 * manejada con FUNCIONES RECURSIVAS.
 */
public class ArbolCategorias {
    public final String nombre;
    public final List<ArbolCategorias> hijos = new ArrayList<>();
    public final List<Accion> acciones = new ArrayList<>();   // sólo en hojas
    public ArbolCategorias(String nombre) { this.nombre = nombre; }

    public static ArbolCategorias construir(List<Accion> catalogo) {
        ArbolCategorias raiz = new ArbolCategorias("Catálogo VIGIA");
        Map<String, ArbolCategorias> cats = new LinkedHashMap<>(), subs = new LinkedHashMap<>();
        for (Accion a : catalogo) {
            ArbolCategorias c = cats.computeIfAbsent(a.categoria, k -> { ArbolCategorias n = new ArbolCategorias(k); raiz.hijos.add(n); return n; });
            ArbolCategorias s = subs.computeIfAbsent(a.categoria + "/" + a.subcategoria, k -> { ArbolCategorias n = new ArbolCategorias(a.subcategoria); c.hijos.add(n); return n; });
            s.acciones.add(a);
        }
        return raiz;
    }

    /** Cuenta recursivamente todas las acciones bajo el nodo. */
    public int contar() {
        int t = acciones.size();
        for (ArbolCategorias h : hijos) t += h.contar();
        return t;
    }

    /** Puntaje promedio de la rama (recursivo) dado el puntaje personalizado de cada acción. */
    public double puntajeRama(double[] puntaje) {
        double suma = 0; int n = 0;
        for (Accion a : acciones) { suma += puntaje[a.id]; n++; }
        for (ArbolCategorias h : hijos) { int c = h.contar(); suma += h.puntajeRama(puntaje) * c; n += c; }
        return n == 0 ? 0 : suma / n;
    }

    /** Mejor acción de la rama (recursivo): desciende por la subrama con mayor puntaje. */
    public Accion mejorAccion(double[] puntaje) {
        if (hijos.isEmpty()) {
            Accion mejor = null;
            for (Accion a : acciones) if (mejor == null || puntaje[a.id] > puntaje[mejor.id]) mejor = a;
            return mejor;
        }
        Accion mejor = null;
        for (ArbolCategorias h : hijos) {
            Accion c = h.mejorAccion(puntaje);
            if (c != null && (mejor == null || puntaje[c.id] > puntaje[mejor.id])) mejor = c;
        }
        return mejor;
    }

    /** Imprime la estructura con el puntaje de cada rama (recursivo). */
    public void imprimir(String sangria, double[] puntaje, StringBuilder sb) {
        sb.append(sangria).append(nombre).append(String.format("  [puntaje %.2f | %d acciones]%n", puntajeRama(puntaje), contar()));
        for (Accion a : acciones) sb.append(sangria).append("   • ").append(a.nombre).append(String.format("  (%.2f)%n", puntaje[a.id]));
        for (ArbolCategorias h : hijos) h.imprimir(sangria + "   ", puntaje, sb);
    }

    /** Aplana recursivamente la estructura en la lista de todas las acciones. */
    public void aplanar(List<Accion> destino) {
        destino.addAll(acciones);
        for (ArbolCategorias h : hijos) h.aplanar(destino);
    }
}
