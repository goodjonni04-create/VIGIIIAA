package vigia.reco;

import java.util.*;

/** Modelos de datos del sistema de recomendación VIGIA (datos ficticios). */
public final class Modelos {
    private Modelos() {}

    /** Factores de riesgo detectados por la cámara con IA y el escáner del vehículo. */
    public enum Riesgo { FATIGA, DISTRACCION, VELOCIDAD, MANTENIMIENTO }

    /** Conductor de la flota (equivale al "usuario" de un sistema de películas). */
    public static final class Conductor {
        public final int id;
        public final double edad, experiencia, kmSemana, score;
        public final double alertasFatiga, alertasDistraccion, alertasVelocidad, alertasMantenimiento;
        public final Riesgo riesgoDominante;

        public Conductor(int id, double edad, double experiencia, double kmSemana, double score,
                         double aF, double aD, double aV, double aM, Riesgo dom) {
            this.id = id; this.edad = edad; this.experiencia = experiencia; this.kmSemana = kmSemana;
            this.score = score; this.alertasFatiga = aF; this.alertasDistraccion = aD;
            this.alertasVelocidad = aV; this.alertasMantenimiento = aM; this.riesgoDominante = dom;
        }

        /** Vector numérico de características (usado por correlaciones, k-means y árbol). */
        public double[] vector() {
            return new double[]{edad, experiencia, kmSemana, score,
                    alertasFatiga, alertasDistraccion, alertasVelocidad, alertasMantenimiento};
        }
        public static final String[] NOMBRES = {"edad", "experiencia", "kmSemana", "score",
                "alertasFatiga", "alertasDistraccion", "alertasVelocidad", "alertasMantenimiento"};

        public double alertasDe(Riesgo r) {
            switch (r) {
                case FATIGA: return alertasFatiga;
                case DISTRACCION: return alertasDistraccion;
                case VELOCIDAD: return alertasVelocidad;
                default: return alertasMantenimiento;
            }
        }
    }

    /** Acción recomendable (equivale a la "película"): capacitación, servicio, ajuste de cámara... */
    public static final class Accion {
        public final int id;
        public final String nombre, categoria, subcategoria;
        public final Riesgo riesgoObjetivo;
        public final double duracionMin, costoSoles, intensidad; // intensidad 1..5

        public Accion(int id, String nombre, String categoria, String subcategoria, Riesgo r,
                      double duracionMin, double costoSoles, double intensidad) {
            this.id = id; this.nombre = nombre; this.categoria = categoria; this.subcategoria = subcategoria;
            this.riesgoObjetivo = r; this.duracionMin = duracionMin; this.costoSoles = costoSoles;
            this.intensidad = intensidad;
        }

        /** Vector de características: one-hot del riesgo objetivo + atributos numéricos normalizados. */
        public double[] vector() {
            double[] v = new double[Riesgo.values().length + 3];
            v[riesgoObjetivo.ordinal()] = 1.0;
            v[4] = duracionMin / 120.0;
            v[5] = costoSoles / 500.0;
            v[6] = intensidad / 5.0;
            return v;
        }
        public static final String[] NOMBRES = {"duracionMin", "costoSoles", "intensidad", "riesgoObjetivoEsDominante"};
    }

    /** Interacción conductor–acción (equivale a la calificación/visualización de una película). */
    public static final class Interaccion {
        public final int conductorId, accionId;
        public final double calificacion;   // 1..5
        public final double minutosUso;     // tiempo de uso (equivale al tiempo de visualización)
        public Interaccion(int c, int a, double cal, double min) {
            this.conductorId = c; this.accionId = a; this.calificacion = cal; this.minutosUso = min;
        }
    }

    /** Conjunto de datos completo. */
    public static final class Datos {
        public final List<Conductor> conductores;
        public final List<Accion> acciones;
        public final List<Interaccion> interacciones;
        public Datos(List<Conductor> c, List<Accion> a, List<Interaccion> i) {
            conductores = c; acciones = a; interacciones = i;
        }
        public Conductor conductor(int id) { return conductores.get(id); }
        public Accion accion(int id) { return acciones.get(id); }
    }
}
