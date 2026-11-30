package vigia.reco;

import vigia.reco.Modelos.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.function.Supplier;

/** Ejecuta todo el caso práctico y guarda la evidencia en la carpeta salida/. */
public class Main {
    static final StringBuilder LOG = new StringBuilder();
    static void p(String s) { System.out.println(s); LOG.append(s).append('\n'); }

    public static void main(String[] args) throws Exception {
        Path out = Paths.get(args.length > 0 ? args[0] : "salida");
        Files.createDirectories(out);
        final long SEMILLA = 42;

        // 1. DATOS
        Datos d = GeneradorDatos.generar(400, 0.6, SEMILLA);
        p("=== 1. DATOS (ficticios, semilla " + SEMILLA + ") ===");
        p("Conductores: " + d.conductores.size() + " | Acciones: " + d.acciones.size() + " | Interacciones: " + d.interacciones.size());
        double dens = 100.0 * d.interacciones.size() / ((double) d.conductores.size() * d.acciones.size());
        p(String.format("Densidad de la matriz conductor-acción: %.1f%%", dens));
        double[] dist = new double[6];
        for (Interaccion x : d.interacciones) dist[(int) x.calificacion]++;
        p("Distribución de calificaciones 1..5: " + Arrays.toString(Arrays.copyOfRange(dist, 1, 6)));
        guardarDatos(d, out);

        // 2. PATRONES Y CORRELACIONES
        p("\n=== 2. PATRONES Y CORRELACIONES ===");
        double[][] mc = Analisis.matrizCorrelacion(d);
        p("Correlaciones de Pearson más fuertes entre variables del conductor (|r| >= 0.30):");
        for (int a = 0; a < mc.length; a++) for (int b = a + 1; b < mc.length; b++)
            if (Math.abs(mc[a][b]) >= 0.30) p(String.format("  %-20s vs %-20s r=%+.2f", Conductor.NOMBRES[a], Conductor.NOMBRES[b], mc[a][b]));
        p("Correlación de cada variable con la calificación media que da el conductor:");
        Analisis.correlacionConCalificacion(d).forEach((k, v) -> p(String.format("  %-20s r=%+.2f", k, v)));
        double[] pat = Analisis.patronCoincidencia(d);
        p(String.format("Patrón clave: calificación media si la acción ataca su riesgo dominante = %.2f (n=%d) vs otras = %.2f (n=%d)", pat[0], (int) pat[2], pat[1], (int) pat[3]));
        int[] lab = Analisis.kmeans(d, 3, SEMILLA, 30);
        p("Segmentación k-means (k=3):");
        for (int c = 0; c < 3; c++) {
            double sc = 0, al = 0; int n = 0;
            for (int i = 0; i < lab.length; i++) if (lab[i] == c) { Conductor x = d.conductor(i); sc += x.score; al += x.alertasFatiga + x.alertasDistraccion + x.alertasVelocidad + x.alertasMantenimiento; n++; }
            p(String.format("  Segmento %d: %3d conductores | score medio %.1f | alertas totales medias %.1f", c, n, sc / n, al / n));
        }

        // 3. VALIDACIÓN CRUZADA
        p("\n=== 3. VALIDACIÓN CRUZADA (5-fold) Y RENDIMIENTO DE MODELOS ===");
        List<Supplier<Recomendador>> modelos = List.of(
                Popularidad::new, () -> new FiltradoColaborativo(20), BasadoEnContenido::new,
                () -> new ArbolDecision(6, 8), () -> new Hibrido(0.4, 0.2, 0.4));
        Map<String, Validacion.Resumen> res = Validacion.kFold(d, 5, 2, SEMILLA, modelos);
        List<String> csv = new ArrayList<>();
        csv.add("modelo,rmse,rmse_desv,mae,precision_at_2,satisfaccion_at_2,minutos_at_2,t_entrenar_ms,t_prediccion_us");
        p(String.format("%-34s %-14s %-7s %-8s %-8s %-8s", "Modelo", "RMSE(±sd)", "MAE", "P@2", "Satisf@2", "Min@2"));
        for (Validacion.Resumen r : res.values()) {
            p(String.format("%-34s %.3f±%.3f   %.3f   %.3f    %.2f     %.1f", r.modelo, r.media(m -> m.rmse), r.desv(m -> m.rmse),
                    r.media(m -> m.mae), r.media(m -> m.precisionK), r.media(m -> m.satisfaccionK), r.media(m -> m.minutosK)));
            csv.add(String.format(Locale.US, "\"%s\",%.4f,%.4f,%.4f,%.4f,%.4f,%.3f,%.2f,%.2f", r.modelo, r.media(m -> m.rmse), r.desv(m -> m.rmse),
                    r.media(m -> m.mae), r.media(m -> m.precisionK), r.media(m -> m.satisfaccionK), r.media(m -> m.minutosK),
                    r.media(m -> m.tEntrenarMs), r.media(m -> m.tPrediccionUs)));
        }
        Files.write(out.resolve("metricas_modelos.csv"), csv);

        p("\nCV del hiperparámetro 'profundidad del árbol' (RMSE medio ± sd):");
        Map<Integer, double[]> cvp = Validacion.cvProfundidad(d, 5, SEMILLA, new int[]{2, 3, 4, 6, 8, 10});
        cvp.forEach((k, v) -> p(String.format("  profundidad %2d -> RMSE %.3f ± %.3f", k, v[0], v[1])));

        // 4. COMPARACIÓN CON EL SISTEMA ACTUAL
        p("\n=== 4. COMPARACIÓN CON EL SISTEMA ACTUAL ===");
        Validacion.Resumen act = res.get("Actual (popularidad)"), hib = res.get("Híbrido IA (CF+Contenido+Árbol)");
        double sA = act.media(m -> m.satisfaccionK), sH = hib.media(m -> m.satisfaccionK);
        double tA = act.media(m -> m.minutosK), tH = hib.media(m -> m.minutosK);
        p(String.format("Satisfacción media del top-2: actual %.2f -> propuesto %.2f (%+.1f%%)", sA, sH, 100 * (sH - sA) / sA));
        p(String.format("Tiempo de uso medio del top-2: actual %.1f min -> propuesto %.1f min (%+.1f%%)", tA, tH, 100 * (tH - tA) / tA));
        p(String.format("Reducción del error (RMSE): %.1f%%", 100 * (act.media(m -> m.rmse) - hib.media(m -> m.rmse)) / act.media(m -> m.rmse)));
        List<String> filas = new ArrayList<>(); filas.add("sistema,id_conductor,P1_csat,P2_relevancia,P3_esfuerzo,P4_nps");
        Encuesta.Resultado eA = Encuesta.simular(120, sA, 1, filas, "actual");
        Encuesta.Resultado eH = Encuesta.simular(120, sH, 2, filas, "propuesto");
        Files.write(out.resolve("encuesta_simulada.csv"), filas);
        Files.write(out.resolve("encuesta_formato.txt"), Arrays.asList(Encuesta.PREGUNTAS));
        p(String.format("Encuesta simulada (n=120 por sistema): CSAT actual %.1f%% -> propuesto %.1f%% | NPS %+.0f -> %+.0f | Relevancia %.2f -> %.2f",
                eA.csat, eH.csat, eA.nps, eH.nps, eA.relevancia, eH.relevancia));

        // 5. ÁRBOL Y RECURSIVIDAD
        p("\n=== 5. ÁRBOL DE DECISIÓN (reglas, entrenado con todos los datos) ===");
        ArbolDecision arbol = new ArbolDecision(4, 15); arbol.entrenar(d, d.interacciones);
        p("Profundidad real: " + arbol.profundidadReal() + " | hojas: " + arbol.hojas());
        p(arbol.reglas());

        p("=== 6. RECOMENDACIÓN PARA UN CONDUCTOR (estructura jerárquica recursiva) ===");
        Hibrido hy = new Hibrido(0.4, 0.2, 0.4); hy.entrenar(d, d.interacciones);
        Conductor c = d.conductor(7);
        p(String.format("Conductor #%d | edad %.0f | exp %.0f años | %.0f km/sem | score %.0f | alertas F/D/V/M = %.0f/%.0f/%.0f/%.0f | riesgo dominante: %s",
                c.id, c.edad, c.experiencia, c.kmSemana, c.score, c.alertasFatiga, c.alertasDistraccion, c.alertasVelocidad, c.alertasMantenimiento, c.riesgoDominante));
        Set<Integer> vistas = new HashSet<>();
        for (Interaccion x : d.interacciones) if (x.conductorId == c.id) vistas.add(x.accionId);
        double[] puntaje = new double[d.acciones.size()];
        for (Accion a : d.acciones) puntaje[a.id] = hy.predecir(c.id, a.id);
        ArbolCategorias cat = ArbolCategorias.construir(d.acciones);
        StringBuilder sb = new StringBuilder(); cat.imprimir("", puntaje, sb); p(sb.toString());
        p("Mejor acción global (búsqueda recursiva): " + cat.mejorAccion(puntaje).nombre);
        p("Top-3 nuevas para el conductor (híbrido): ");
        for (int id : hy.recomendar(d, vistas, c.id, 3)) p(String.format("  %.2f  %s (%s/%s)", puntaje[id], d.accion(id).nombre, d.accion(id).categoria, d.accion(id).subcategoria));
        Popularidad pop = new Popularidad(); pop.entrenar(d, d.interacciones);
        p("Top-3 del sistema actual (igual para todos):");
        for (int id : pop.recomendar(d, vistas, c.id, 3)) p(String.format("  %.2f  %s", pop.predecir(c.id, id), d.accion(id).nombre));

        // 7. PRUEBAS DE RENDIMIENTO / ESCALABILIDAD
        p("\n=== 7. PRUEBAS DE RENDIMIENTO (escalabilidad) ===");
        p(String.format("%-11s %-12s %-30s %-16s %-16s", "Conductores", "Interacc.", "Modelo", "Entrenar (ms)", "Recomendar top-5 (ms/conductor)"));
        List<String> bench = new ArrayList<>(); bench.add("conductores,interacciones,modelo,entrenar_ms,recomendar_top5_ms");
        List<Object[]> rend = new ArrayList<>();
        for (int n : new int[]{100, 200, 400, 800}) {
            Datos dd = GeneradorDatos.generar(n, 0.6, SEMILLA);
            for (Supplier<Recomendador> s : modelos) {
                Recomendador m = s.get();
                long t0 = System.nanoTime(); m.entrenar(dd, dd.interacciones); double tr = (System.nanoTime() - t0) / 1e6;
                Set<Integer> vv = new HashSet<>();
                int muestra = Math.min(50, n); long t1 = System.nanoTime();
                for (int u = 0; u < muestra; u++) m.recomendar(dd, vv, u, 5);
                double rec = (System.nanoTime() - t1) / 1e6 / muestra;
                p(String.format("%-11d %-12d %-30s %-16.1f %-16.3f", n, dd.interacciones.size(), m.nombre(), tr, rec));
                bench.add(String.format(Locale.US, "%d,%d,\"%s\",%.2f,%.4f", n, dd.interacciones.size(), m.nombre(), tr, rec));
                rend.add(new Object[]{n, m.nombre(), tr, rec});
            }
        }
        Files.write(out.resolve("rendimiento.csv"), bench);
        ExportadorJson.escribir(out.resolve("recomendaciones.json"), d, res, eA, eH, rend, hy, pop);
        Files.write(out.resolve("resultados.txt"), LOG.toString().getBytes("UTF-8"));
        p("\nEvidencia guardada en: " + out.toAbsolutePath());
    }

    static void guardarDatos(Datos d, Path out) throws IOException {
        List<String> a = new ArrayList<>(); a.add("id,edad,experiencia,kmSemana,score,alertasFatiga,alertasDistraccion,alertasVelocidad,alertasMantenimiento,riesgoDominante");
        for (Conductor c : d.conductores) a.add(String.format(Locale.US, "%d,%.0f,%.0f,%.0f,%.0f,%.0f,%.0f,%.0f,%.0f,%s", c.id, c.edad, c.experiencia, c.kmSemana, c.score, c.alertasFatiga, c.alertasDistraccion, c.alertasVelocidad, c.alertasMantenimiento, c.riesgoDominante));
        Files.write(out.resolve("conductores.csv"), a);
        List<String> b = new ArrayList<>(); b.add("id,nombre,categoria,subcategoria,riesgoObjetivo,duracionMin,costoSoles,intensidad");
        for (Accion x : d.acciones) b.add(String.format(Locale.US, "%d,\"%s\",%s,%s,%s,%.0f,%.0f,%.0f", x.id, x.nombre, x.categoria, x.subcategoria, x.riesgoObjetivo, x.duracionMin, x.costoSoles, x.intensidad));
        Files.write(out.resolve("acciones.csv"), b);
        List<String> c = new ArrayList<>(); c.add("conductorId,accionId,calificacion,minutosUso");
        for (Interaccion x : d.interacciones) c.add(String.format(Locale.US, "%d,%d,%.0f,%.1f", x.conductorId, x.accionId, x.calificacion, x.minutosUso));
        Files.write(out.resolve("interacciones.csv"), c);
    }
}
