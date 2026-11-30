package vigia.reco;

import vigia.reco.Modelos.*;
import java.nio.file.*;
import java.util.*;

/** Exporta los resultados a JSON para que el panel web de empleados (React) los muestre. */
public final class ExportadorJson {
    private ExportadorJson() {}

    static String q(String s) { return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\""; }
    static String n(double v) { return String.format(Locale.US, "%.4f", v); }

    public static void escribir(Path destino, Datos d, Map<String, Validacion.Resumen> res,
                                Encuesta.Resultado eA, Encuesta.Resultado eH,
                                List<Object[]> rendimiento, Hibrido hy, Popularidad pop) throws Exception {
        StringBuilder sb = new StringBuilder("{\n");
        sb.append("  \"aviso\": \"Datos ficticios generados con semilla 42\",\n");
        sb.append("  \"datos\": {\"conductores\": ").append(d.conductores.size())
          .append(", \"acciones\": ").append(d.acciones.size())
          .append(", \"interacciones\": ").append(d.interacciones.size()).append("},\n");

        sb.append("  \"modelos\": [\n");
        int i = 0;
        for (Validacion.Resumen r : res.values()) {
            sb.append("    {\"nombre\": ").append(q(r.modelo))
              .append(", \"rmse\": ").append(n(r.media(m -> m.rmse))).append(", \"rmseSd\": ").append(n(r.desv(m -> m.rmse)))
              .append(", \"mae\": ").append(n(r.media(m -> m.mae))).append(", \"precision2\": ").append(n(r.media(m -> m.precisionK)))
              .append(", \"satisfaccion2\": ").append(n(r.media(m -> m.satisfaccionK))).append(", \"minutos2\": ").append(n(r.media(m -> m.minutosK)))
              .append("}").append(++i < res.size() ? "," : "").append("\n");
        }
        sb.append("  ],\n");

        Validacion.Resumen act = res.get("Actual (popularidad)"), hib = res.get("Híbrido IA (CF+Contenido+Árbol)");
        sb.append("  \"comparacion\": {")
          .append("\"satisfaccionActual\": ").append(n(act.media(m -> m.satisfaccionK))).append(", \"satisfaccionPropuesto\": ").append(n(hib.media(m -> m.satisfaccionK)))
          .append(", \"minutosActual\": ").append(n(act.media(m -> m.minutosK))).append(", \"minutosPropuesto\": ").append(n(hib.media(m -> m.minutosK)))
          .append(", \"csatActual\": ").append(n(eA.csat)).append(", \"csatPropuesto\": ").append(n(eH.csat))
          .append(", \"relevanciaActual\": ").append(n(eA.relevancia)).append(", \"relevanciaPropuesto\": ").append(n(eH.relevancia))
          .append("},\n");

        sb.append("  \"rendimiento\": [\n");
        for (int k = 0; k < rendimiento.size(); k++) {
            Object[] r = rendimiento.get(k);
            sb.append("    {\"conductores\": ").append(r[0]).append(", \"modelo\": ").append(q((String) r[1]))
              .append(", \"entrenarMs\": ").append(n((Double) r[2])).append(", \"recomendarMs\": ").append(n((Double) r[3])).append("}")
              .append(k + 1 < rendimiento.size() ? "," : "").append("\n");
        }
        sb.append("  ],\n");

        int muestra = Math.min(40, d.conductores.size());
        sb.append("  \"conductores\": [\n");
        for (int u = 0; u < muestra; u++) {
            Conductor c = d.conductor(u);
            Set<Integer> vistas = new HashSet<>();
            for (Interaccion x : d.interacciones) if (x.conductorId == u) vistas.add(x.accionId);
            sb.append("    {\"id\": ").append(u).append(", \"edad\": ").append((int) c.edad).append(", \"experiencia\": ").append((int) c.experiencia)
              .append(", \"score\": ").append((int) c.score).append(", \"riesgo\": ").append(q(c.riesgoDominante.name()))
              .append(", \"alertas\": {\"fatiga\": ").append((int) c.alertasFatiga).append(", \"distraccion\": ").append((int) c.alertasDistraccion)
              .append(", \"velocidad\": ").append((int) c.alertasVelocidad).append(", \"mantenimiento\": ").append((int) c.alertasMantenimiento).append("},\n");
            sb.append("     \"propuesto\": ").append(top(d, hy, vistas, u)).append(",\n");
            sb.append("     \"actual\": ").append(top(d, pop, vistas, u)).append("}").append(u + 1 < muestra ? "," : "").append("\n");
        }
        sb.append("  ]\n}\n");
        Files.write(destino, sb.toString().getBytes("UTF-8"));
    }

    private static String top(Datos d, Recomendador m, Set<Integer> vistas, int u) {
        StringBuilder s = new StringBuilder("[");
        List<Integer> ids = m.recomendar(d, vistas, u, 3);
        for (int k = 0; k < ids.size(); k++) {
            Accion a = d.accion(ids.get(k));
            s.append("{\"accion\": ").append(q(a.nombre)).append(", \"categoria\": ").append(q(a.categoria + " / " + a.subcategoria))
             .append(", \"puntaje\": ").append(n(m.predecir(u, a.id))).append("}").append(k + 1 < ids.size() ? ", " : "");
        }
        return s.append("]").toString();
    }
}
