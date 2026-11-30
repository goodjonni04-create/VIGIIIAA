package vigia.reco;

/** Línea base = "sistema actual": recomienda lo más popular para todos, sin personalizar. */
public class Popularidad extends Base {
    @Override public String nombre() { return "Actual (popularidad)"; }
    @Override public double predecir(int u, int i) { return acotar(mediaI[i]); }
}
