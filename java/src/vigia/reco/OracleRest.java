package vigia.reco;

import vigia.reco.Modelos.*;
import java.io.*;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.TimeUnit;

/**
 * Conexion a Oracle (APEX / ORDS) por REST. Solo usa el JDK.
 * Se activa con la variable ORDS_URL (o el archivo java/ords_url.txt), por ejemplo:
 *   https://oracleapex.com/ords/vigiastudio_12
 * Si no esta definida o falla, el sistema sigue con datos simulados (sin romper nada).
 *
 * TRANSPORTES: el firewall de Oracle a veces responde 403 ("fw_error_www") al HttpClient de Java
 * aunque el mismo URL funcione en el navegador. Por eso se prueban 3 vias y se usa la primera que responda:
 *   1) java (HttpClient)   2) curl (curl.exe en Windows)   3) powershell
 * Variable opcional ORDS_TRANSPORTE = auto (por defecto) | java | curl | powershell.
 */
public final class OracleRest {
    private OracleRest() {}

    static final String BASE = limpiar(System.getenv("ORDS_URL"));
    static final String PEDIDO = limpiarTransporte(System.getenv("ORDS_TRANSPORTE"));
    static final String[] ORDEN = {"java", "curl", "powershell"};
    static final boolean WINDOWS = System.getProperty("os.name", "").toLowerCase().contains("win");
    static final long PAUSA_MS = 45_000;

    static final HttpClient HTTP = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(15)).followRedirects(HttpClient.Redirect.NORMAL).build();
    // Cabeceras de navegador (algunos WAF rechazan el User-Agent por defecto de Java).
    static final String UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
    static final String ACCEPT = "application/json, text/plain, */*";
    static final String LANG = "es-PE,es;q=0.9,en;q=0.8";

    /** Transporte elegido (el primero que dio respuesta sin firewall). null = aun sin elegir. */
    static volatile String transporte = null;
    static volatile long pausaHasta = 0;

    /** Se lanza cuando Oracle esta en pausa (tras un fallo reciente); no es un error nuevo, no se loguea. */
    public static final class EnPausa extends RuntimeException {
        EnPausa() { super("Oracle en pausa tras un fallo reciente"); }
    }

    public static boolean activo() { return BASE != null; }
    public static String transporteActual() { return transporte != null ? transporte : PEDIDO; }

    static String limpiar(String s) {
        if (s == null || s.isBlank()) return null;
        s = s.trim();
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        return s;
    }
    static String limpiarTransporte(String s) {
        if (s == null) return "auto";
        s = s.trim().toLowerCase();
        return (s.equals("java") || s.equals("curl") || s.equals("powershell")) ? s : "auto";
    }

    // ------------------------------------------------------------------ Pausa (sin spam de logs)
    static boolean enPausa() { return System.currentTimeMillis() < pausaHasta; }
    static void iniciarPausa(Exception e) {
        boolean yaEstaba = enPausa();
        pausaHasta = System.currentTimeMillis() + PAUSA_MS;
        if (!yaEstaba) System.out.println("[Oracle] Sin conexion (" + resumen(String.valueOf(e.getMessage())) + "). Pausa de 45 s; se siguen usando datos simulados.");
    }

    // ------------------------------------------------------------------ Transportes
    static final class Resp {
        final int codigo; final String cuerpo;
        Resp(int codigo, String cuerpo) { this.codigo = codigo; this.cuerpo = cuerpo == null ? "" : cuerpo; }
    }

    /** Firewall de Oracle: 403 o pagina HTML "fw_error". */
    static boolean firewall(Resp r) { return r.codigo == 403 || r.cuerpo.contains("fw_error"); }

    /** Envia la peticion probando los transportes. Devuelve la respuesta (aunque no sea 200). */
    static Resp enviar(String metodo, String ruta, String body) throws Exception {
        String url = BASE + ruta;
        String t = transporte;
        if (t != null) {
            try {
                Resp r = por(t, metodo, url, body);
                if (!firewall(r)) return r;
            } catch (Exception ignorar) { /* se vuelve a probar abajo */ }
            transporte = null; // el elegido dejo de funcionar: se re-evalua
        }
        List<String> candidatos = "auto".equals(PEDIDO) ? Arrays.asList(ORDEN) : List.of(PEDIDO);
        Resp ultimo = null; StringBuilder errs = new StringBuilder();
        for (String c : candidatos) {
            try {
                Resp r = por(c, metodo, url, body);
                if (!firewall(r)) {
                    transporte = c;
                    System.out.println("[Oracle] Transporte elegido: " + c);
                    return r;
                }
                ultimo = r;
                errs.append(c).append("=").append(r.codigo).append(" FIREWALL; ");
            } catch (Exception ex) {
                errs.append(c).append(": ").append(resumen(String.valueOf(ex.getMessage()))).append("; ");
            }
        }
        if (ultimo != null) return ultimo; // todos dieron firewall
        throw new RuntimeException("Ningun transporte funciono (" + errs.toString().trim() + ")");
    }

    static Resp por(String t, String metodo, String url, String body) throws Exception {
        switch (t) {
            case "java": return viaJava(metodo, url, body);
            case "curl": return viaCurl(metodo, url, body);
            default:     return viaPowershell(metodo, url, body);
        }
    }

    static Resp viaJava(String metodo, String url, String body) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(30))
                .header("User-Agent", UA).header("Accept", ACCEPT).header("Accept-Language", LANG);
        if ("POST".equals(metodo)) b.header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
        else b.GET();
        HttpResponse<String> resp = HTTP.send(b.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        return new Resp(resp.statusCode(), resp.body());
    }

    static Resp viaCurl(String metodo, String url, String body) throws Exception {
        List<String> cmd = new ArrayList<>(List.of(WINDOWS ? "curl.exe" : "curl", "-sS", "-L", "--max-time", "30",
                "-X", metodo, "-H", "User-Agent: " + UA, "-H", "Accept: " + ACCEPT, "-H", "Accept-Language: " + LANG,
                "-w", "\\n__HTTP__%{http_code}"));
        if (body != null) { cmd.add("-H"); cmd.add("Content-Type: application/json"); cmd.add("--data-binary"); cmd.add("@-"); }
        cmd.add(url);
        Process p = new ProcessBuilder(cmd).start();
        try (OutputStream os = p.getOutputStream()) { if (body != null) os.write(body.getBytes(StandardCharsets.UTF_8)); }
        byte[] out = p.getInputStream().readAllBytes();
        byte[] err = p.getErrorStream().readAllBytes();
        if (!p.waitFor(40, TimeUnit.SECONDS)) { p.destroyForcibly(); throw new RuntimeException("curl: tiempo agotado"); }
        String s = new String(out, StandardCharsets.UTF_8);
        int i = s.lastIndexOf("\n__HTTP__");
        if (i < 0) throw new RuntimeException("curl fallo: " + resumen(new String(err, StandardCharsets.UTF_8)));
        int codigo = Integer.parseInt(s.substring(i + 9).trim());
        if (codigo == 0) throw new RuntimeException("curl sin respuesta: " + resumen(new String(err, StandardCharsets.UTF_8)));
        return new Resp(codigo, s.substring(0, i));
    }

    static Resp viaPowershell(String metodo, String url, String body) throws Exception {
        String ps = "$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=[Text.Encoding]::UTF8;"
                + "$h=@{'Accept'=$env:V_ACCEPT;'Accept-Language'=$env:V_LANG};"
                + "try{"
                + "if($env:V_METODO -eq 'POST'){$r=Invoke-WebRequest -UseBasicParsing -UserAgent $env:V_UA -Headers $h -Uri $env:V_URL -Method POST -ContentType 'application/json' -Body ([Text.Encoding]::UTF8.GetBytes($env:V_BODY))}"
                + "else{$r=Invoke-WebRequest -UseBasicParsing -UserAgent $env:V_UA -Headers $h -Uri $env:V_URL}"
                + ";$c=[int]$r.StatusCode;$b=$r.Content"
                + "}catch{$c=0;$b=$_.Exception.Message;if($_.Exception.Response){$c=[int]$_.Exception.Response.StatusCode;"
                + "try{$s=New-Object IO.StreamReader($_.Exception.Response.GetResponseStream());$b=$s.ReadToEnd()}catch{}}};"
                + "Write-Output ($c.ToString()+'|'+$b)";
        String enc = Base64.getEncoder().encodeToString(ps.getBytes(StandardCharsets.UTF_16LE));
        ProcessBuilder pb = new ProcessBuilder("powershell", "-NoProfile", "-NonInteractive", "-EncodedCommand", enc);
        pb.environment().put("V_URL", url); pb.environment().put("V_METODO", metodo);
        pb.environment().put("V_UA", UA); pb.environment().put("V_ACCEPT", ACCEPT); pb.environment().put("V_LANG", LANG);
        pb.environment().put("V_BODY", body == null ? "" : body);
        Process p = pb.start();
        p.getOutputStream().close();
        byte[] out = p.getInputStream().readAllBytes();
        byte[] err = p.getErrorStream().readAllBytes();
        if (!p.waitFor(60, TimeUnit.SECONDS)) { p.destroyForcibly(); throw new RuntimeException("powershell: tiempo agotado"); }
        String s = new String(out, StandardCharsets.UTF_8);
        if (s.startsWith("\uFEFF")) s = s.substring(1);
        int i = s.indexOf('|');
        if (i < 0) throw new RuntimeException("powershell fallo: " + resumen(new String(err, StandardCharsets.UTF_8) + s));
        int codigo = Integer.parseInt(s.substring(0, i).trim());
        if (codigo == 0) throw new RuntimeException("powershell sin respuesta: " + resumen(s.substring(i + 1)));
        return new Resp(codigo, s.substring(i + 1).replaceAll("\\s+$", ""));
    }

    // ------------------------------------------------------------------ HTTP (con pausa)
    static String get(String ruta, boolean respetarPausa) throws Exception {
        if (respetarPausa && enPausa()) throw new EnPausa();
        try {
            Resp r = enviar("GET", ruta, null);
            if (r.codigo != 200) throw new RuntimeException("Oracle respondio " + r.codigo + (firewall(r) ? " FIREWALL" : "") + " en " + ruta + " :: " + resumen(r.cuerpo));
            pausaHasta = 0;
            return r.cuerpo;
        } catch (Exception e) { iniciarPausa(e); throw e; }
    }

    static void post(String ruta, String json, boolean respetarPausa) throws Exception {
        if (respetarPausa && enPausa()) throw new EnPausa();
        try {
            Resp r = enviar("POST", ruta, json);
            if (r.codigo / 100 != 2) throw new RuntimeException("Oracle respondio " + r.codigo + (firewall(r) ? " FIREWALL" : "") + " al guardar en " + ruta + ": " + resumen(r.cuerpo));
            pausaHasta = 0;
        } catch (Exception e) { iniciarPausa(e); throw e; }
    }

    static String resumen(String b) {
        if (b == null) return "";
        b = b.replaceAll("\\s+", " ").trim();
        return b.length() > 200 ? b.substring(0, 200) + "..." : b;
    }

    /** Lee TODAS las filas de una tabla AutoREST (pagina de 500 en 500 hasta que hasMore = false). */
    @SuppressWarnings("unchecked")
    static List<Map<String, Object>> tabla(String nombre, boolean respetarPausa) throws Exception {
        List<Map<String, Object>> todo = new ArrayList<>();
        int offset = 0;
        while (true) {
            Object o = Json.parsear(get("/" + nombre + "/?limit=500&offset=" + offset, respetarPausa));
            Map<String, Object> m = (Map<String, Object>) o;
            List<Object> items = (List<Object>) m.getOrDefault("items", List.of());
            for (Object it : items) todo.add((Map<String, Object>) it);
            if (items.isEmpty() || !Boolean.TRUE.equals(m.get("hasMore"))) break;
            offset += items.size();
        }
        return todo;
    }

    static double num(Map<String, Object> f, String k) {
        Object v = f.get(k);
        return v instanceof Number ? ((Number) v).doubleValue() : 0;
    }
    static String str(Map<String, Object> f, String k) { Object v = f.get(k); return v == null ? "" : v.toString(); }

    // ------------------------------------------------------------------ Datos del modelo
    /** Carga acciones, conductores e interacciones desde Oracle. Los ids de Oracle son (id Java + 1). */
    public static Datos cargarDatos() throws Exception {
        List<Map<String, Object>> fa = tabla("acciones", false), fc = tabla("conductores", false), fi = tabla("interacciones", false);
        fa.sort(Comparator.comparingDouble(f -> num(f, "id_accion")));
        fc.sort(Comparator.comparingDouble(f -> num(f, "id_conductor")));
        if (fa.isEmpty() || fc.isEmpty() || fi.isEmpty())
            throw new RuntimeException("Las tablas de Oracle estan vacias o sin REST activado (acciones=" + fa.size() + ", conductores=" + fc.size() + ", interacciones=" + fi.size() + ")");

        List<Accion> acciones = new ArrayList<>();
        for (int i = 0; i < fa.size(); i++) {
            Map<String, Object> f = fa.get(i);
            if ((int) num(f, "id_accion") != i + 1) throw new RuntimeException("Los ids de acciones deben ser 1..N sin huecos");
            acciones.add(new Accion(i, str(f, "nombre"), str(f, "categoria"), str(f, "subcategoria"),
                    Riesgo.valueOf(str(f, "riesgo_objetivo")), num(f, "duracion_min"), num(f, "costo_soles"), num(f, "intensidad")));
        }
        List<Conductor> conductores = new ArrayList<>();
        for (int i = 0; i < fc.size(); i++) {
            Map<String, Object> f = fc.get(i);
            if ((int) num(f, "id_conductor") != i + 1) throw new RuntimeException("Los ids de conductores deben ser 1..N sin huecos");
            conductores.add(new Conductor(i, num(f, "edad"), num(f, "experiencia_anios"), num(f, "km_semana"), num(f, "score"),
                    num(f, "alertas_fatiga"), num(f, "alertas_distraccion"), num(f, "alertas_velocidad"), num(f, "alertas_mantenimiento"),
                    Riesgo.valueOf(str(f, "riesgo_dominante"))));
        }
        List<Interaccion> inter = new ArrayList<>();
        for (Map<String, Object> f : fi) {
            int c = (int) num(f, "id_conductor") - 1, a = (int) num(f, "id_accion") - 1;
            if (c < 0 || c >= conductores.size() || a < 0 || a >= acciones.size()) continue;
            inter.add(new Interaccion(c, a, num(f, "calificacion"), num(f, "minutos_uso")));
        }
        return new Datos(conductores, acciones, inter);
    }

    // ------------------------------------------------------------------ Encuestas
    public static void guardarEncuesta(int csat, int relev, int esfuerzo, int nps) throws Exception {
        guardarEncuesta(csat, relev, esfuerzo, nps, true);
    }

    public static void guardarEncuesta(int csat, int relev, int esfuerzo, int nps, boolean respetarPausa) throws Exception {
        post("/encuestas/", "{\"sistema\":\"vigia\",\"p1_csat\":" + csat + ",\"p2_relevancia\":" + relev
                + ",\"p3_esfuerzo\":" + esfuerzo + ",\"p4_nps\":" + nps + "}", respetarPausa);
    }

    /** Devuelve {n, csat%, nps} calculados con las encuestas guardadas en Oracle. */
    public static double[] resumenEncuestas() throws Exception {
        List<Map<String, Object>> f = tabla("encuestas", true);
        int n = 0, sat = 0, pro = 0, det = 0;
        for (Map<String, Object> r : f) {
            if (!"vigia".equals(str(r, "sistema"))) continue;
            n++;
            if (num(r, "p1_csat") >= 4) sat++;
            if (num(r, "p4_nps") >= 9) pro++;
            if (num(r, "p4_nps") <= 6) det++;
        }
        return new double[]{n, n == 0 ? 0 : 100.0 * sat / n, n == 0 ? 0 : 100.0 * (pro - det) / n};
    }

    /** Respuesta de /api/oracle/estado: prueba cada tabla con REST activado (sin respetar la pausa). */
    public static String estado(boolean datosDeOracle, int pendientes) {
        if (!activo()) return "{\"activo\":false,\"conectado\":false,\"datos\":\"simulado\",\"mensaje\":\"Falta ORDS_URL\"}";
        StringBuilder sb = new StringBuilder("{\"activo\":true,\"tablas\":{");
        boolean todoOk = true; String[] t = {"acciones", "conductores", "interacciones", "encuestas"};
        for (int i = 0; i < t.length; i++) {
            String r;
            try { get("/" + t[i] + "/?limit=1", false); r = "ok"; }
            catch (Exception e) { r = String.valueOf(e.getMessage()); todoOk = false; }
            sb.append(i > 0 ? "," : "").append("\"").append(t[i]).append("\":").append(ExportadorJson.q(r));
        }
        return sb.append("},\"conectado\":").append(todoOk)
                .append(",\"datos\":\"").append(datosDeOracle ? "oracle" : "simulado").append("\"")
                .append(",\"transporte\":").append(ExportadorJson.q(transporteActual()))
                .append(",\"encuestasPendientes\":").append(pendientes).append("}").toString();
    }

    // ------------------------------------------------------------------ Mini lector de JSON (sin librerias)
    static final class Json {
        private final String s; private int p;
        private Json(String s) { this.s = s; }
        static Object parsear(String s) { Json j = new Json(s); Object o = j.valor(); return o; }
        private void ws() { while (p < s.length() && Character.isWhitespace(s.charAt(p))) p++; }
        private Object valor() {
            ws(); char c = s.charAt(p);
            if (c == '{') return objeto();
            if (c == '[') return lista();
            if (c == '"') return cadena();
            if (s.startsWith("true", p)) { p += 4; return Boolean.TRUE; }
            if (s.startsWith("false", p)) { p += 5; return Boolean.FALSE; }
            if (s.startsWith("null", p)) { p += 4; return null; }
            int i = p; while (p < s.length() && "+-0123456789.eE".indexOf(s.charAt(p)) >= 0) p++;
            return Double.parseDouble(s.substring(i, p));
        }
        private Map<String, Object> objeto() {
            Map<String, Object> m = new LinkedHashMap<>(); p++; ws();
            if (s.charAt(p) == '}') { p++; return m; }
            while (true) {
                ws(); String k = cadena(); ws(); p++; // ':'
                m.put(k, valor()); ws();
                if (s.charAt(p++) == '}') return m;
            }
        }
        private List<Object> lista() {
            List<Object> l = new ArrayList<>(); p++; ws();
            if (s.charAt(p) == ']') { p++; return l; }
            while (true) { l.add(valor()); ws(); if (s.charAt(p++) == ']') return l; }
        }
        private String cadena() {
            StringBuilder b = new StringBuilder(); p++;
            while (true) {
                char c = s.charAt(p++);
                if (c == '"') return b.toString();
                if (c == '\\') {
                    char e = s.charAt(p++);
                    switch (e) {
                        case 'n': b.append('\n'); break; case 't': b.append('\t'); break; case 'r': b.append('\r'); break;
                        case 'b': b.append('\b'); break; case 'f': b.append('\f'); break;
                        case 'u': b.append((char) Integer.parseInt(s.substring(p, p + 4), 16)); p += 4; break;
                        default: b.append(e);
                    }
                } else b.append(c);
            }
        }
    }
}
