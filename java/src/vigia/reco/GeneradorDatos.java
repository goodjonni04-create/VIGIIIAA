package vigia.reco;

import vigia.reco.Modelos.*;
import java.util.*;

/** Genera datos FICTICIOS reproducibles (semilla fija) para el caso práctico. */
public final class GeneradorDatos {
    private GeneradorDatos() {}

    /** Catálogo: categoría, subcategoría, nombre, riesgo objetivo, duración(min), costo(S/), intensidad. */
    private static final Object[][] CATALOGO = {
        {"Capacitación", "Fatiga", "Micro-sueño: cómo detectarlo", Riesgo.FATIGA, 20, 0, 2},
        {"Capacitación", "Fatiga", "Pausas activas en ruta larga", Riesgo.FATIGA, 15, 0, 1},
        {"Capacitación", "Fatiga", "Higiene del sueño para conductores", Riesgo.FATIGA, 45, 40, 3},
        {"Capacitación", "Fatiga", "Simulador de somnolencia", Riesgo.FATIGA, 60, 120, 5},
        {"Capacitación", "Distracción", "Uso seguro del celular al volante", Riesgo.DISTRACCION, 25, 0, 2},
        {"Capacitación", "Distracción", "Atención plena en la conducción", Riesgo.DISTRACCION, 40, 60, 3},
        {"Capacitación", "Distracción", "Taller de distracciones visuales", Riesgo.DISTRACCION, 50, 90, 4},
        {"Capacitación", "Distracción", "Simulador de peatón inesperado", Riesgo.DISTRACCION, 60, 150, 5},
        {"Capacitación", "Velocidad", "Distancia de frenado y velocidad", Riesgo.VELOCIDAD, 30, 20, 2},
        {"Capacitación", "Velocidad", "Conducción defensiva urbana", Riesgo.VELOCIDAD, 90, 180, 4},
        {"Capacitación", "Velocidad", "Manejo en carretera de sierra", Riesgo.VELOCIDAD, 120, 250, 5},
        {"Capacitación", "Velocidad", "Ecodriving y control de crucero", Riesgo.VELOCIDAD, 35, 30, 2},
        {"Mantenimiento", "Frenos", "Revisión de pastillas y discos", Riesgo.MANTENIMIENTO, 60, 200, 3},
        {"Mantenimiento", "Frenos", "Cambio de líquido de frenos", Riesgo.MANTENIMIENTO, 45, 120, 2},
        {"Mantenimiento", "Neumáticos", "Rotación y balanceo", Riesgo.MANTENIMIENTO, 50, 90, 2},
        {"Mantenimiento", "Neumáticos", "Cambio de llantas desgastadas", Riesgo.MANTENIMIENTO, 90, 450, 4},
        {"Mantenimiento", "Motor", "Cambio de aceite y filtros", Riesgo.MANTENIMIENTO, 40, 160, 2},
        {"Mantenimiento", "Motor", "Diagnóstico OBD-II completo", Riesgo.MANTENIMIENTO, 30, 80, 1},
        {"Tecnología IA", "Cámara", "Calibración de cámara de cabina", Riesgo.DISTRACCION, 15, 0, 1},
        {"Tecnología IA", "Cámara", "Ajuste de umbral de somnolencia", Riesgo.FATIGA, 10, 0, 1},
        {"Tecnología IA", "Cámara", "Reentrenar detección de objetos", Riesgo.VELOCIDAD, 25, 0, 2},
        {"Tecnología IA", "Escáner", "Inspección visual con IA del vehículo", Riesgo.MANTENIMIENTO, 20, 0, 1},
        {"Tecnología IA", "Escáner", "Reporte de piezas con desgaste", Riesgo.MANTENIMIENTO, 15, 0, 1},
        {"Seguridad", "Alertas", "Configurar alertas de velocidad en tiempo real", Riesgo.VELOCIDAD, 10, 0, 1},
    };

    public static Datos generar(int nConductores, double densidad, long semilla) {
        Random rnd = new Random(semilla);
        List<Accion> acciones = new ArrayList<>();
        for (int i = 0; i < CATALOGO.length; i++) {
            Object[] c = CATALOGO[i];
            acciones.add(new Accion(i, (String) c[2], (String) c[0], (String) c[1], (Riesgo) c[3],
                    ((Number) c[4]).doubleValue(), ((Number) c[5]).doubleValue(), ((Number) c[6]).doubleValue()));
        }
        List<Conductor> conductores = new ArrayList<>();
        Riesgo[] rs = Riesgo.values();
        for (int i = 0; i < nConductores; i++) {
            Riesgo dom = rs[rnd.nextInt(rs.length)];
            double edad = clamp(22 + Math.abs(rnd.nextGaussian()) * 12, 21, 65);
            double exp = clamp(edad - 20 - rnd.nextDouble() * 8, 0, 40);
            double km = clamp(400 + rnd.nextGaussian() * 250 + exp * 8, 80, 1800);
            double[] al = new double[4];
            for (int r = 0; r < 4; r++) {
                double base = 1 + rnd.nextDouble() * 4 + (km / 600.0);
                if (rs[r] == dom) base += 7 + rnd.nextDouble() * 5;
                if (rs[r] == Riesgo.FATIGA) base += km / 500.0;            // más km → más fatiga
                if (rs[r] == Riesgo.VELOCIDAD) base += Math.max(0, (35 - edad) / 8.0); // jóvenes → velocidad
                al[r] = Math.round(base);
            }
            double score = clamp(100 - (al[0] * 1.6 + al[1] * 1.8 + al[2] * 1.5 + al[3] * 1.0) + exp * 0.3
                    + rnd.nextGaussian() * 2, 20, 100);
            conductores.add(new Conductor(i, Math.round(edad), Math.round(exp), Math.round(km),
                    Math.round(score), al[0], al[1], al[2], al[3], dom));
        }
        List<Interaccion> inter = new ArrayList<>();
        for (Conductor c : conductores) {
            for (Accion a : acciones) {
                if (rnd.nextDouble() > densidad) continue;
                double r = 3.0;
                r += (a.riesgoObjetivo == c.riesgoDominante) ? 1.4 : -0.25;
                r += 0.04 * (c.alertasDe(a.riesgoObjetivo) - 6);        // más alertas del tipo → más útil
                r += (c.experiencia < 5 ? -0.12 : 0.08) * (a.intensidad - 3); // novatos prefieren suave
                r -= a.costoSoles > 300 ? 0.3 : 0;
                r += rnd.nextGaussian() * 0.6;
                double cal = clamp(Math.round(r), 1, 5);
                double min = Math.max(1, a.duracionMin * (0.35 + 0.13 * cal + rnd.nextGaussian() * 0.05));
                inter.add(new Interaccion(c.id, a.id, cal, Math.round(min * 10) / 10.0));
            }
        }
        return new Datos(conductores, acciones, inter);
    }

    static double clamp(double v, double lo, double hi) { return Math.max(lo, Math.min(hi, v)); }
}
