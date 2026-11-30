package vigia.reco;

import vigia.reco.Modelos.*;
import java.util.*;

/** Combina filtrado colaborativo + contenido + árbol de decisión con pesos. */
public class Hibrido extends Base {
    private final FiltradoColaborativo cf = new FiltradoColaborativo(20);
    private final BasadoEnContenido cb = new BasadoEnContenido();
    private final ArbolDecision arbol = new ArbolDecision(6, 8);
    private final double wCf, wCb, wAr;
    public Hibrido(double wCf, double wCb, double wAr) { this.wCf = wCf; this.wCb = wCb; this.wAr = wAr; }
    @Override public String nombre() { return "Híbrido IA (CF+Contenido+Árbol)"; }

    @Override public void entrenar(Datos d, List<Interaccion> train) {
        super.entrenar(d, train);
        cf.entrenar(d, train); cb.entrenar(d, train); arbol.entrenar(d, train);
    }
    @Override public double predecir(int u, int i) {
        return acotar(wCf * cf.predecir(u, i) + wCb * cb.predecir(u, i) + wAr * arbol.predecir(u, i));
    }
    public ArbolDecision arbol() { return arbol; }
}
