import { useState, useMemo } from "react";
import Icon from "../ui/Icon.jsx";
import { fmt, precioPorLista, labelLista } from "../../utils/helpers.js";

const AMBITOS = [
  { id: "categoria",  label: "Categoría"  },
  { id: "proveedor",  label: "Proveedor"  },
  { id: "producto",   label: "Producto"   },
];

const BASES_COSTO = [
  { id: "sin", label: "Costo sin IVA" },
  { id: "con", label: "Costo con IVA" },
];

const REDONDEOS = [
  { id: "0",    label: "Sin redondeo" },
  { id: "10",   label: "Más cercano a $10" },
  { id: "50",   label: "Más cercano a $50" },
  { id: "100",  label: "Más cercano a $100" },
  { id: "1000", label: "Más cercano a $1.000" },
];

const ALICUOTA_IVA = 21;

const redondear = (valor, denom) => denom > 0 ? Math.round(valor / denom) * denom : Math.round(valor);

export default function ModalAjustePrecioPorcentaje({ productos, setProductos, proveedores, categorias, listas, listaInicial, onClose }) {
  const listaBaseId = (listas.find(l => l.pct === 0) || listas[0]).id;
  const [listaId,       setListaId]       = useState(listaInicial ?? listaBaseId);
  const [ambito,        setAmbito]        = useState("categoria");
  const [ambitoValor,   setAmbitoValor]   = useState("");
  const [baseCosto,     setBaseCosto]     = useState("sin"); // "sin" | "con" IVA
  const [redondeo,      setRedondeo]      = useState("0");
  const [pct,           setPct]           = useState("");
  const [previewAjuste, setPreviewAjuste] = useState(null); // null | filas[]

  const listaSeleccionada = useMemo(
    () => listas.find(l => l.id === Number(listaId)) || listas[0],
    [listas, listaId]
  );

  const cambiarLista  = (val) => { setListaId(val); setPreviewAjuste(null); };
  const cambiarAmbito = (val) => { setAmbito(val); setAmbitoValor(""); setPreviewAjuste(null); };

  const costoBase = (p) => baseCosto === "con" ? Math.round(p.costo * (1 + ALICUOTA_IVA / 100)) : p.costo;

  const productosEnAmbito = useMemo(() => {
    if (!ambitoValor) return [];
    return productos.filter(p => {
      if (p.activo === false) return false;
      if (ambito === "categoria") return p.categoria === ambitoValor;
      if (ambito === "proveedor") return String(p.proveedorId) === String(ambitoValor);
      if (ambito === "producto")  return String(p.id) === String(ambitoValor);
      return false;
    });
  }, [productos, ambito, ambitoValor]);

  const calcularVistaPrevia = () => {
    if (!ambitoValor) return alert("Seleccioná un valor para el ámbito elegido.");
    const pctNum = Number(pct);
    if (!pct || isNaN(pctNum) || pctNum === 0) return alert("Ingresá un porcentaje válido (puede ser negativo para descuentos).");
    if (productosEnAmbito.length === 0) return alert("No hay productos activos que coincidan con ese filtro.");
    const denom = Number(redondeo);
    const filas = productosEnAmbito.map(p => {
      const base = costoBase(p);
      return {
        productoId:   p.id,
        codigo:       p.codigo,
        nombre:       p.nombre,
        costoBase:    base,
        precioActual: precioPorLista(p, listaSeleccionada),
        precioNuevo:  Math.max(0, redondear(base * (1 + pctNum / 100), denom)),
      };
    });
    setPreviewAjuste(filas);
  };

  const aplicarAjuste = () => {
    if (!previewAjuste) return;
    setProductos(prev => prev.map(p => {
      const r = previewAjuste.find(r => r.productoId === p.id);
      if (!r) return p;
      // El % de una lista nunca pisa el costo ni el precio de venta base del
      // producto: siempre se guarda como precio final propio de esa lista,
      // calculado directamente sobre el costo (con o sin IVA, a elección).
      return { ...p, precios: { ...p.precios, [listaSeleccionada.id]: r.precioNuevo } };
    }));
    alert(`Precio de "${listaSeleccionada.nombre}" actualizado en ${previewAjuste.length} producto(s).`);
    setPreviewAjuste(null);
    setPct("");
    setAmbitoValor("");
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal modal-lg" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Ajustar % por lista</div>
          <button className="close-btn" onClick={onClose}>
            <Icon name="close" size={16}/>
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="form-row form-row-3">
            <div className="form-group">
              <label className="form-label">Lista de precio</label>
              <select className="form-select" value={listaId} onChange={e => cambiarLista(e.target.value)}>
                {listas.map(l => (
                  <option key={l.id} value={l.id}>{labelLista(l)}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Aplicar por</label>
              <select className="form-select" value={ambito} onChange={e => cambiarAmbito(e.target.value)}>
                {AMBITOS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">
                {ambito === "categoria" ? "Categoría" : ambito === "proveedor" ? "Proveedor" : "Producto"}
              </label>
              <select className="form-select" value={ambitoValor} onChange={e => { setAmbitoValor(e.target.value); setPreviewAjuste(null); }}>
                <option value="">Seleccionar...</option>
                {ambito === "categoria" && categorias.map(c => <option key={c} value={c}>{c}</option>)}
                {ambito === "proveedor" && proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                {ambito === "producto"  && productos.filter(p => p.activo !== false).map(p => (
                  <option key={p.id} value={p.id}>{p.codigo} — {p.nombre}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
            <div className="form-group" style={{ width: 180 }}>
              <label className="form-label">Aplicar % sobre</label>
              <select className="form-select" value={baseCosto} onChange={e => { setBaseCosto(e.target.value); setPreviewAjuste(null); }}>
                {BASES_COSTO.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ width: 160 }}>
              <label className="form-label">% a aplicar</label>
              <input
                className="form-input"
                type="number"
                placeholder="Ej: 100 ó 150"
                value={pct}
                onChange={e => { setPct(e.target.value); setPreviewAjuste(null); }}
              />
            </div>
            <div className="form-group" style={{ width: 180 }}>
              <label className="form-label">Redondear a</label>
              <select className="form-select" value={redondeo} onChange={e => { setRedondeo(e.target.value); setPreviewAjuste(null); }}>
                {REDONDEOS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </div>
            <button className="btn btn-sm btn-primary" onClick={calcularVistaPrevia}>
              <Icon name="search" size={13}/> Vista previa
            </button>
          </div>
          <div style={{ fontSize: 12, color: "var(--text3)", marginTop: -8 }}>
            El precio final se calcula como costo × (1 + %), no como un incremento sobre el precio final anterior.
          </div>

          {previewAjuste && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <div style={{ fontSize: 12, color: "var(--text3)" }}>
                  Ajustando <strong style={{ color: "var(--text2)" }}>{listaSeleccionada.nombre}</strong> sobre {BASES_COSTO.find(b => b.id === baseCosto)?.label.toLowerCase()} — {previewAjuste.length} producto{previewAjuste.length !== 1 ? "s" : ""} afectado{previewAjuste.length !== 1 ? "s" : ""}
                </div>
                <button className="btn btn-sm btn-success" onClick={aplicarAjuste}>
                  <Icon name="check" size={13}/> Aplicar a {previewAjuste.length} producto{previewAjuste.length !== 1 ? "s" : ""}
                </button>
              </div>
              <div className="table-wrap" style={{ maxHeight: 280, overflowY: "auto" }}>
                <table>
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Producto</th>
                      <th>{BASES_COSTO.find(b => b.id === baseCosto)?.label}</th>
                      <th>Precio final actual</th>
                      <th>Precio final nuevo</th>
                      <th>Diferencia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewAjuste.map(r => (
                      <tr key={r.productoId}>
                        <td className="mono" style={{ fontSize: 12, color: "var(--text3)" }}>{r.codigo}</td>
                        <td style={{ color: "var(--text1)" }}>{r.nombre}</td>
                        <td style={{ color: "var(--text3)" }}>{fmt(r.costoBase)}</td>
                        <td style={{ color: "var(--text2)" }}>{fmt(r.precioActual)}</td>
                        <td style={{ color: "var(--accent2)", fontWeight: 600 }}>{fmt(r.precioNuevo)}</td>
                        <td style={{ color: r.precioNuevo >= r.precioActual ? "var(--green)" : "var(--red)", fontWeight: 500 }}>
                          {r.precioNuevo >= r.precioActual ? "+" : ""}{fmt(r.precioNuevo - r.precioActual)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-sm btn-ghost" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  );
}
