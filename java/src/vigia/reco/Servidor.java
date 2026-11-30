package vigia.reco;

import com.sun.net.httpserver.*;
import vigia.reco.Modelos.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.Executors;
import java.util.function.Supplier;

/**
 * Servidor web del panel de empleados VIGIA. Solo usa el JDK (com.sun.net.httpserver).
 * Variables de entorno: PORT (8080), EMPLEADO_USER, EMPLEADO_PASS, WEB_DIR (web).
 */
public class Servidor {
    static final long SEMILLA = 42;
    static Datos d; static Hibrido hy; static Popularidad pop;
    static String evidencia; static double[] media; static double[] dist = new double[5];
    static final Map<Integer, ArbolDecision> arboles = new HashMap<>();
    static final Map<Integer, double[]> cvCache = new HashMap<>();
    static final Map<Integer, Set<Integer>> vistas = new HashMap<>();
    static volatile boolean deOracle = false;           // true si los datos vienen de Oracle
    static volatile Datos precargado = null;            // datos ya leidos de Oracle, listos para iniciar()
    static final List<int[]> pendientes = Collections.synchronizedList(new ArrayList<>()); // encuestas por subir a Oracle
    static final List<int[]> encuestas = Collections.synchronizedList(new ArrayList<>());
    static final String USER = System.getenv().getOrDefault("EMPLEADO_USER", "empleado");
    static final String PASS = System.getenv().getOrDefault("EMPLEADO_PASS", "vigia123");
    static final Path WEB = Paths.get(System.getenv().getOrDefault("WEB_DIR", "dist"));

    static synchronized ArbolDecision arbol(int prof) {
        return arboles.computeIfAbsent(prof, p -> { ArbolDecision a = new ArbolDecision(p, 15); a.entrenar(d, d.interacciones); return a; });
    }

    public static void main(String[] args) throws Exception {
        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
        System.out.println("Entrenando modelos y validando (5-fold)...");
        iniciar();
        HttpServer s = HttpServer.create(SIN_LOGIN ? new InetSocketAddress(InetAddress.getLoopbackAddress(), port) : new InetSocketAddress(port), 0);
        s.createContext("/", Servidor::manejar);
        s.setExecutor(Executors.newFixedThreadPool(8));
        s.start();
        hiloOracle();
        System.out.println("VIGIA listo en http://localhost:" + port + (SIN_LOGIN ? "  (sin login)" : "  (usuario: " + USER + ")"));
        if (!SIN_LOGIN && System.getenv("EMPLEADO_PASS") == null) System.out.println("AVISO: usa EMPLEADO_PASS para cambiar la clave por defecto.");
    }

    /** Lee Oracle hasta `intentos` veces. Devuelve null si no se pudo. */
    static Datos leerOracle(int intentos, boolean avisar) {
        for (int i = 1; i <= intentos; i++) {
            try { return OracleRest.cargarDatos(); }
            catch (Exception ex) {
                if (avisar) System.out.println("[Oracle] Intento " + i + "/" + intentos + " fallido: " + ex.getMessage());
                if (i < intentos) { try { Thread.sleep(2000); } catch (InterruptedException ie) { return null; } }
            }
        }
        return null;
    }

    /** Reintenta cada 60 s cargar Oracle (si aun hay datos simulados) y sube las encuestas pendientes. */
    static void hiloOracle() {
        if (!OracleRest.activo()) return;
        Thread t = new Thread(() -> {
            while (true) {
                try { Thread.sleep(60_000); } catch (InterruptedException e) { return; }
                try {
                    if (!deOracle) {
                        Datos x = leerOracle(1, false);
                        if (x != null) { precargado = x; iniciar(); }
                    }
                    subirPendientes();
                } catch (Exception ex) { System.out.println("[Oracle] Reintento fallido: " + ex.getMessage()); }
            }
        }, "oracle-reintentos");
        t.setDaemon(true); t.start();
    }

    /** Sube a Oracle las encuestas que no se pudieron guardar antes. */
    static synchronized void subirPendientes() {
        int n = 0;
        while (!pendientes.isEmpty()) {
            int[] r = pendientes.get(0);
            try { OracleRest.guardarEncuesta(r[0], r[1], r[2], r[3], false); pendientes.remove(0); n++; }
            catch (Exception ex) { break; }
        }
        if (n > 0) System.out.println("[Oracle] Encuestas pendientes subidas: " + n);
    }

    /** GET /api/oracle/recargar: vuelve a leer Oracle ahora mismo y reentrena. */
    static String recargar() {
        if (!OracleRest.activo()) return "{\"ok\":false,\"mensaje\":\"Falta ORDS_URL\"}";
        try {
            precargado = OracleRest.cargarDatos();
            iniciar();
            subirPendientes();
            return "{\"ok\":true,\"datos\":\"oracle\",\"conductores\":" + d.conductores.size() + ",\"acciones\":" + d.acciones.size()
                    + ",\"calificaciones\":" + d.interacciones.size() + ",\"transporte\":" + ExportadorJson.q(OracleRest.transporteActual()) + "}";
        } catch (Exception ex) {
            return "{\"ok\":false,\"datos\":\"" + (deOracle ? "oracle" : "simulado") + "\",\"mensaje\":" + ExportadorJson.q(String.valueOf(ex.getMessage())) + "}";
        }
    }

    static synchronized void iniciar() throws Exception {
        d = null; deOracle = false;
        arboles.clear(); cvCache.clear(); vistas.clear(); Arrays.fill(dist, 0);
        if (precargado != null) { d = precargado; precargado = null; deOracle = true; }
        else if (OracleRest.activo()) {
            d = leerOracle(3, true);
            deOracle = d != null;
            if (d == null) System.out.println("[Oracle] No se pudo leer Oracle. Se usan datos simulados y se reintenta cada 60 s.");
        } else System.out.println("[Oracle] ORDS_URL no definida: se usan datos simulados.");
        if (deOracle) System.out.println("[Oracle] Datos cargados desde Oracle (" + OracleRest.transporteActual() + "): " + d.conductores.size()
                + " conductores, " + d.acciones.size() + " acciones, " + d.interacciones.size() + " calificaciones.");
        if (d == null) d = GeneradorDatos.generar(400, 0.6, SEMILLA);
        hy = new Hibrido(0.4, 0.2, 0.4); hy.entrenar(d, d.interacciones);
        pop = new Popularidad(); pop.entrenar(d, d.interacciones);
        media = new double[d.acciones.size()]; int[] cn = new int[media.length];
        for (Interaccion x : d.interacciones) {
            vistas.computeIfAbsent(x.conductorId, k -> new HashSet<>()).add(x.accionId);
            media[x.accionId] += x.calificacion; cn[x.accionId]++; dist[(int) x.calificacion - 1]++;
        }
        for (int i = 0; i < media.length; i++) media[i] /= Math.max(1, cn[i]);

        List<Supplier<Recomendador>> modelos = List.of(Popularidad::new, () -> new FiltradoColaborativo(20), BasadoEnContenido::new,
                () -> new ArbolDecision(6, 8), () -> new Hibrido(0.4, 0.2, 0.4));
        Map<String, Validacion.Resumen> res = Validacion.kFold(d, 5, 2, SEMILLA, modelos);
        Validacion.Resumen act = res.get("Actual (popularidad)"), hib = res.get("Híbrido IA (CF+Contenido+Árbol)");
        List<String> filas = new ArrayList<>();
        Encuesta.Resultado eA = Encuesta.simular(120, act.media(m -> m.satisfaccionK), 1, filas, "actual");
        Encuesta.Resultado eH = Encuesta.simular(120, hib.media(m -> m.satisfaccionK), 2, filas, "propuesto");
        List<Object[]> rend = new ArrayList<>();
        for (int n : new int[]{100, 200, 400}) {
            Datos dd = GeneradorDatos.generar(n, 0.6, SEMILLA);
            for (Supplier<Recomendador> s : modelos) {
                Recomendador m = s.get();
                long t0 = System.nanoTime(); m.entrenar(dd, dd.interacciones); double tr = (System.nanoTime() - t0) / 1e6;
                long t1 = System.nanoTime(); int k = Math.min(50, n);
                for (int u = 0; u < k; u++) m.recomendar(dd, new HashSet<>(), u, 5);
                rend.add(new Object[]{n, m.nombre(), tr, (System.nanoTime() - t1) / 1e6 / k});
            }
        }
        Path tmp = Files.createTempFile("vigia", ".json");
        ExportadorJson.escribir(tmp, d, res, eA, eH, rend, hy, pop);
        evidencia = new String(Files.readAllBytes(tmp), StandardCharsets.UTF_8); Files.delete(tmp);
        cvCache.put(-1, new double[]{act.media(m -> m.rmse)});
    }

    // ------------------------------------------------------------------ HTTP
    static final boolean SIN_LOGIN = System.getenv("SIN_LOGIN") != null;

    static boolean autorizado(HttpExchange e) {
        if (SIN_LOGIN) return true;
        String h = e.getRequestHeaders().getFirst("Authorization");
        String esp = "Basic " + Base64.getEncoder().encodeToString((USER + ":" + PASS).getBytes(StandardCharsets.UTF_8));
        return h != null && MessageDigest.isEqual(h.getBytes(StandardCharsets.UTF_8), esp.getBytes(StandardCharsets.UTF_8));
    }

    static void manejar(HttpExchange e) throws IOException {
        try {
            String ruta = e.getRequestURI().getPath();
            if (ruta.equals("/healthz")) { enviar(e, 200, "text/plain; charset=utf-8", "ok"); return; }   // para el health check de Render
            if (!ruta.startsWith("/api/")) { estatico(e, ruta); return; }   // el front (landing/login) es público
            if (!autorizado(e)) {
                e.getResponseHeaders().add("WWW-Authenticate", "Basic realm=\"VIGIA empleados\"");
                enviar(e, 401, "text/plain; charset=utf-8", "Acceso restringido a empleados"); return;
            }
            Map<String, String> q = params(e.getRequestURI().getRawQuery());
            String json = "application/json; charset=utf-8";
            switch (ruta) {
                case "/api/base": enviar(e, 200, json, base()); break;
                case "/api/cliente": enviar(e, 200, json, cliente(ent(q, "id", 0), ent(q, "depth", 4), ent(q, "accion", -1))); break;
                case "/api/cv": enviar(e, 200, json, cv(ent(q, "depth", 4))); break;
                case "/api/costos": enviar(e, 200, json, costos(ent(q, "n", 500))); break;
                case "/api/oracle/estado": enviar(e, 200, json, OracleRest.estado(deOracle, pendientes.size())); break;
                case "/api/oracle/recargar": enviar(e, 200, json, recargar()); break;
                case "/api/encuesta":
                    if ("POST".equals(e.getRequestMethod())) {
                        Map<String, String> f = params(new String(e.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                        int[] r = {ent(f, "p0", 3), ent(f, "p1", 3), ent(f, "p2", 3), ent(f, "p3", 5)};
                        encuestas.add(r);
                        if (OracleRest.activo()) {
                            try { OracleRest.guardarEncuesta(r[0], r[1], r[2], r[3]); }
                            catch (Exception ex) {
                                pendientes.add(r);   // queda en cola y se sube sola cuando Oracle responda
                                if (!(ex instanceof OracleRest.EnPausa)) System.out.println("[Oracle] No se pudo guardar la encuesta (queda en cola): " + ex.getMessage());
                            }
                        }
                    }
                    enviar(e, 200, json, encuesta()); break;
                default: enviar(e, 404, json, "{\"error\":\"No encontrado\"}");
            }
        } catch (Exception ex) {
            enviar(e, 500, "application/json; charset=utf-8", "{\"error\":" + ExportadorJson.q(String.valueOf(ex.getMessage())) + "}");
        }
    }

    /** Sirve el build de React (carpeta dist). Cualquier ruta desconocida devuelve index.html (SPA). */
    static void estatico(HttpExchange e, String ruta) throws IOException {
        Path raiz = WEB.toAbsolutePath().normalize();
        Path f = raiz.resolve(ruta.equals("/") ? "index.html" : ruta.substring(1)).normalize();
        if (!f.startsWith(raiz) || !Files.isRegularFile(f)) f = raiz.resolve("index.html");
        if (!Files.isRegularFile(f)) { enviar(e, 404, "text/plain; charset=utf-8", "Falta compilar el front: ejecuta npm run build"); return; }
        byte[] b = Files.readAllBytes(f);
        String nom = f.getFileName().toString().toLowerCase(), tipo = "application/octet-stream";
        String[][] mt = {{".html", "text/html; charset=utf-8"}, {".js", "text/javascript; charset=utf-8"}, {".mjs", "text/javascript; charset=utf-8"}, {".css", "text/css; charset=utf-8"},
                {".json", "application/json"}, {".svg", "image/svg+xml"}, {".png", "image/png"}, {".jpg", "image/jpeg"}, {".webp", "image/webp"}, {".ico", "image/x-icon"},
                {".woff2", "font/woff2"}, {".wasm", "application/wasm"}, {".csv", "text/csv; charset=utf-8"}, {".txt", "text/plain; charset=utf-8"}};
        for (String[] m : mt) if (nom.endsWith(m[0])) { tipo = m[1]; break; }
        e.getResponseHeaders().set("Content-Type", tipo);
        e.sendResponseHeaders(200, b.length);
        try (OutputStream o = e.getResponseBody()) { o.write(b); }
    }

    static void enviar(HttpExchange e, int cod, String tipo, String cuerpo) throws IOException {
        byte[] b = cuerpo.getBytes(StandardCharsets.UTF_8);
        e.getResponseHeaders().set("Content-Type", tipo);
        e.getResponseHeaders().set("Cache-Control", "no-store");
        e.sendResponseHeaders(cod, b.length);
        try (OutputStream o = e.getResponseBody()) { o.write(b); }
    }

    static Map<String, String> params(String s) throws UnsupportedEncodingException {
        Map<String, String> m = new HashMap<>();
        if (s == null || s.isEmpty()) return m;
        for (String kv : s.split("&")) { String[] p = kv.split("=", 2); m.put(URLDecoder.decode(p[0], "UTF-8"), p.length > 1 ? URLDecoder.decode(p[1], "UTF-8") : ""); }
        return m;
    }
    static int ent(Map<String, String> q, String k, int def) { try { return Integer.parseInt(q.get(k)); } catch (Exception ex) { return def; } }
    static String n(double v) { return ExportadorJson.n(v); }

    // ------------------------------------------------------------------ API
    static String base() {
        StringBuilder sb = new StringBuilder("{\"features\":[");
        for (int i = 0; i < ArbolDecision.FEATURES.length; i++) sb.append(i > 0 ? "," : "").append(ExportadorJson.q(ArbolDecision.FEATURES[i]));
        sb.append("],\"a\":[");
        for (Accion a : d.acciones) sb.append(a.id > 0 ? "," : "").append("[").append(a.id).append(",").append(ExportadorJson.q(a.nombre)).append(",")
                .append(ExportadorJson.q(a.categoria)).append(",").append(ExportadorJson.q(a.subcategoria)).append(",").append(a.riesgoObjetivo.ordinal())
                .append(",").append((int) a.duracionMin).append(",").append((int) a.costoSoles).append(",").append((int) a.intensidad).append("]");
        sb.append("],\"c\":[");
        for (Conductor c : d.conductores) sb.append(c.id > 0 ? "," : "").append("[").append(c.id).append(",").append((int) c.edad).append(",").append((int) c.experiencia)
                .append(",").append((int) c.kmSemana).append(",").append((int) c.score).append(",").append((int) c.alertasFatiga).append(",").append((int) c.alertasDistraccion)
                .append(",").append((int) c.alertasVelocidad).append(",").append((int) c.alertasMantenimiento).append(",").append(c.riesgoDominante.ordinal()).append("]");
        sb.append("],\"media\":").append(arr(media)).append(",\"dist\":").append(arr(dist));
        sb.append(",\"patron\":").append(arr(Analisis.patronCoincidencia(d)));
        double[][] mc = Analisis.matrizCorrelacion(d);
        sb.append(",\"corr\":[");
        for (int i = 0; i < mc.length; i++) sb.append(i > 0 ? "," : "").append(arr(mc[i]));
        sb.append("],\"evidencia\":").append(evidencia).append("}");
        return sb.toString();
    }

    static String arr(double[] v) {
        StringBuilder s = new StringBuilder("[");
        for (int i = 0; i < v.length; i++) s.append(i > 0 ? "," : "").append(n(v[i]));
        return s.append("]").toString();
    }

    static String cliente(int id, int depth, int accion) {
        if (id < 0 || id >= d.conductores.size()) throw new IllegalArgumentException("Cliente inexistente");
        depth = Math.max(2, Math.min(6, depth));
        ArbolDecision t = arbol(depth);
        Set<Integer> v = vistas.getOrDefault(id, new HashSet<>());
        List<Integer> ph = hy.recomendar(d, v, id, 3), pa = pop.recomendar(d, v, id, 3);
        int sel = accion >= 0 && accion < d.acciones.size() ? accion : ph.get(0);
        double[] x = t.features(id, sel);
        StringBuilder sb = new StringBuilder("{\"sel\":" + sel + ",\"pred\":" + n(t.predecir(id, sel)));
        sb.append(",\"prop\":").append(lista(ph, hy, t, id)).append(",\"act\":").append(lista(pa, pop, t, id));
        sb.append(",\"ruta\":[");
        ArbolDecision.Nodo nd = t.raiz(); boolean primero = true;
        while (!nd.esHoja()) {
            boolean izq = x[nd.feature] <= nd.umbral;
            sb.append(primero ? "" : ",").append("[").append(nd.feature).append(",").append(n(x[nd.feature])).append(",").append(izq ? 1 : 0).append(",").append(n(nd.umbral)).append("]");
            primero = false; nd = izq ? nd.izq : nd.der;
        }
        sb.append("],\"arbol\":"); nodo(t.raiz(), x, true, sb);
        List<Integer> ids = new ArrayList<>(); for (Accion a : d.acciones) ids.add(a.id);
        ids.sort((p, q) -> Double.compare(t.predecir(id, q), t.predecir(id, p)));
        sb.append(",\"rank\":[");
        for (int i = 0; i < 6; i++) sb.append(i > 0 ? "," : "").append("[").append(ids.get(i)).append(",").append(n(t.predecir(id, ids.get(i)))).append("]");
        return sb.append("]}").toString();
    }

    static String lista(List<Integer> ids, Recomendador m, ArbolDecision t, int c) {
        StringBuilder s = new StringBuilder("[");
        for (int i = 0; i < ids.size(); i++) s.append(i > 0 ? "," : "").append("[").append(ids.get(i)).append(",").append(n(m.predecir(c, ids.get(i)))).append(",").append(n(t.predecir(c, ids.get(i)))).append("]");
        return s.append("]").toString();
    }

    /** Serialización recursiva del árbol, marcando el camino que sigue el caso evaluado. */
    static void nodo(ArbolDecision.Nodo nd, double[] x, boolean on, StringBuilder sb) {
        sb.append("{\"n\":").append(nd.n).append(",\"m\":").append(n(nd.valor)).append(",\"on\":").append(on);
        if (!nd.esHoja()) {
            boolean izq = x[nd.feature] <= nd.umbral;
            sb.append(",\"f\":").append(nd.feature).append(",\"t\":").append(n(nd.umbral)).append(",\"l\":");
            nodo(nd.izq, x, on && izq, sb); sb.append(",\"r\":"); nodo(nd.der, x, on && !izq, sb);
        }
        sb.append("}");
    }

    static String cv(int depth) {
        depth = Math.max(2, Math.min(6, depth));
        double[] r;
        synchronized (cvCache) {
            r = cvCache.get(depth);
            if (r == null) { r = Validacion.cvProfundidad(d, 5, SEMILLA, new int[]{depth}).get(depth); cvCache.put(depth, r); }
        }
        return "{\"tree\":" + n(r[0]) + ",\"sd\":" + n(r[1]) + ",\"base\":" + n(cvCache.get(-1)[0]) + "}";
    }

    static String costos(int c) {
        c = Math.max(100, Math.min(5000, c));
        int[] v = {(int) Math.round(110 + c * .05), (int) Math.round(90 + c * .1), (int) Math.round(c * .3), 60};
        String[][] f = {{"Servidor API + modelo", "2 vCPU · 4 GB"}, {"Base de datos PostgreSQL", "50 GB · réplica"}, {"Almacenamiento video/alertas", (int) (c * .4) + " GB"}, {"Monitoreo y respaldos", "8 h/mes"}};
        int mes = 0; StringBuilder sb = new StringBuilder("{\"filas\":[");
        for (int i = 0; i < 4; i++) { mes += v[i]; sb.append(i > 0 ? "," : "").append("[").append(ExportadorJson.q(f[i][0])).append(",").append(ExportadorJson.q(f[i][1])).append(",").append(v[i]).append("]"); }
        int imp = 38000;
        return sb.append("],\"mes\":").append(mes).append(",\"imp\":").append(imp).append(",\"anio1\":").append(imp + mes * 12).append("}").toString();
    }

    static String encuesta() {
        if (OracleRest.activo()) {
            try {
                double[] r = OracleRest.resumenEncuestas();
                return "{\"n\":" + (int) r[0] + ",\"csat\":" + n(r[1]) + ",\"nps\":" + n(r[2]) + ",\"fuente\":\"oracle\"}";
            } catch (Exception ex) { if (!(ex instanceof OracleRest.EnPausa)) System.out.println("[Oracle] No se pudo leer encuestas: " + ex.getMessage()); }
        }
        int n = encuestas.size(), sat = 0, pro = 0, det = 0;
        synchronized (encuestas) { for (int[] r : encuestas) { if (r[0] >= 4) sat++; if (r[3] >= 9) pro++; if (r[3] <= 6) det++; } }
        return "{\"n\":" + n + ",\"csat\":" + n(n == 0 ? 0 : 100.0 * sat / n) + ",\"nps\":" + n(n == 0 ? 0 : 100.0 * (pro - det) / n) + ",\"fuente\":\"memoria\"}";
    }
}
