package vigia.reco;

import java.util.*;

/**
 * Formato de medición de satisfacción (CSAT, NPS y relevancia percibida).
 * Las respuestas se SIMULAN a partir de la satisfacción esperada de cada sistema.
 */
public final class Encuesta {
    private Encuesta() {}

    public static final String[] PREGUNTAS = {
        "P1 (CSAT)  ¿Qué tan satisfecho está con las recomendaciones de VIGIA? (1 = nada, 5 = muy satisfecho)",
        "P2 (Relevancia) Las acciones sugeridas fueron útiles para mejorar mi conducción (1-5, Likert)",
        "P3 (Esfuerzo) Fue fácil encontrar la acción que necesitaba (1-5, Likert)",
        "P4 (NPS)  ¿Qué tan probable es que recomiende VIGIA a otro conductor? (0-10)",
        "P5 (Abierta) ¿Qué mejoraría de las recomendaciones?"
    };

    public static final class Resultado {
        public double csat, relevancia, nps; public int n;
    }

    /** Genera n respuestas simuladas; "satisfaccion" es la calificación media (1..5) del sistema. */
    public static Resultado simular(int n, double satisfaccion, long semilla, List<String> filasCsv, String sistema) {
        Random rnd = new Random(semilla); Resultado r = new Resultado(); r.n = n;
        int sat = 0, prom = 0, det = 0; double rel = 0;
        for (int i = 1; i <= n; i++) {
            int p1 = clamp(Math.round(satisfaccion + rnd.nextGaussian() * 0.8), 1, 5);
            int p2 = clamp(Math.round(satisfaccion + rnd.nextGaussian() * 0.9), 1, 5);
            int p3 = clamp(Math.round(satisfaccion + 0.2 + rnd.nextGaussian() * 0.9), 1, 5);
            int p4 = clamp(Math.round((satisfaccion - 1) * 2.5 + rnd.nextGaussian() * 1.5), 0, 10);
            if (p1 >= 4) sat++;
            rel += p2; if (p4 >= 9) prom++; else if (p4 <= 6) det++;
            if (filasCsv != null) filasCsv.add(String.join(",", sistema, "C" + i, "" + p1, "" + p2, "" + p3, "" + p4));
        }
        r.csat = 100.0 * sat / n; r.relevancia = rel / n; r.nps = 100.0 * (prom - det) / n;
        return r;
    }
    private static int clamp(long v, int lo, int hi) { return (int) Math.max(lo, Math.min(hi, v)); }
}
