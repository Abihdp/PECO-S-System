import { useState, useMemo } from "react";
import { Modal } from "../ui/Modal";
import Icon from "../ui/Icon";
import { fmt, today } from "../../utils/helpers";
import { FORMAS_PAGO } from "../../constants";
import { ModalHistorial } from "../clientes/PageClientes";

// ─── Paso 1: buscar la venta original ──────────────────────────────────────────
function PasoBuscarVenta({ ventas, onSeleccionar, onClose }) {
  const [q, setQ] = useState("");

  const resultados = useMemo(() => {
    if (!q.trim()) return [];
    const query = q.toLowerCase();
    return ventas
      .filter(v =>
        String(v.id).includes(query) ||
        v.cliente.toLowerCase().includes(query) ||
        v.items?.some(i => i.nombre.toLowerCase().includes(query))
      )
      .sort((a, b) => b.id - a.id)
      .slice(0, 15);
  }, [ventas, q]);

  return (
    <Modal onClose={onClose} size="modal-md">
      <div className="modal-header">
        <div className="modal-title">Cambio de artículo — Buscar venta</div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      <div className="form-group" style={{ marginBottom: 14 }}>
        <label className="form-label">Buscar por N° de comprobante, cliente o artículo</label>
        <input
          className="form-input"
          autoFocus
          placeholder="Ej: 42, Juan Pérez, Remera..."
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </div>

      {q.trim() && resultados.length === 0 && (
        <div style={{ padding: "20px 0", textAlign: "center", color: "var(--text3)", fontSize: 13 }}>
          Sin resultados
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 360, overflowY: "auto" }}>
        {resultados.map(v => (
          <div
            key={v.id}
            onClick={() => onSeleccionar(v)}
            style={{
              background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8,
              padding: "10px 14px", cursor: "pointer",
            }}
            onMouseEnter={e => e.currentTarget.style.borderColor = "var(--accent)"}
            onMouseLeave={e => e.currentTarget.style.borderColor = "var(--border)"}
          >
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text1)" }}>
                #{v.id} — {v.cliente}
              </span>
              <span style={{ fontSize: 12, color: "var(--accent2)", fontWeight: 600 }}>{fmt(v.total)}</span>
            </div>
            <div style={{ fontSize: 11, color: "var(--text3)" }}>
              {v.fecha} · {v.items?.map(i => `${i.qty}× ${i.nombre}`).join(", ")}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

// ─── Paso 2: armar el cambio ────────────────────────────────────────────────────
function PasoArmarCambio({ venta, productos, stockDepositos, depositoId, depositoNombre, usuarioActivo, cambios = [], ventasTodas = [], clientes = [], pagosCtaCte = [], onClose, onConfirmar, onVolver }) {
  const [itemViejoIdx, setItemViejoIdx]   = useState(null);
  const [busqueda, setBusqueda]           = useState("");
  const [showResults, setShowResults]     = useState(false);
  const [productoNuevo, setProductoNuevo] = useState(null);
  const [qtyNuevo, setQtyNuevo]           = useState(1);
  const [formaPagoDif, setFormaPagoDif]   = useState(FORMAS_PAGO[0]);
  const [motivo, setMotivo]               = useState("");
  const [showHistorial, setShowHistorial] = useState(false);

  const cliente = venta.clienteId ? clientes.find(c => c.id === venta.clienteId) || null : null;

  const itemViejo = itemViejoIdx !== null ? venta.items[itemViejoIdx] : null;

  const qtyYaCambiada = (it) => cambios
    .filter(c => c.itemViejo?.nombre === it.nombre)
    .reduce((a, c) => a + (c.itemViejo?.qty || 0), 0);
  const itemYaCambiado = (it) => qtyYaCambiada(it) >= it.qty;

  const stockEnDeposito = (productoId) => {
    if (!depositoId) return 0;
    return stockDepositos?.find(s => s.productoId === productoId && s.depositoId === depositoId)?.cantidad ?? 0;
  };

  const resultadosBusqueda = useMemo(() => {
    if (!busqueda.trim()) return [];
    const q = busqueda.toLowerCase();
    return productos
      .filter(p => p.nombre.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q))
      .map(p => ({ ...p, stockDeposito: stockEnDeposito(p.id) }))
      .slice(0, 8);
  }, [busqueda, productos, depositoId, stockDepositos]);

  const totalViejo  = itemViejo ? itemViejo.precio * itemViejo.qty : 0;
  const totalNuevo  = productoNuevo ? productoNuevo.precio * qtyNuevo : 0;
  const diferencia  = totalNuevo - totalViejo; // positivo = cliente paga más / negativo = nota de crédito

  // Cuenta Corriente solo disponible para devoluciones si la venta tiene un cliente vinculado
  const formasDevolucion = cliente ? FORMAS_PAGO : FORMAS_PAGO.filter(f => f !== "Cuenta Corriente");

  const stockDisponibleNuevo = productoNuevo ? stockEnDeposito(productoNuevo.id) : 0;
  const stockSuficiente = !productoNuevo || qtyNuevo <= stockDisponibleNuevo;

  const puedeConfirmar = itemViejo && productoNuevo && qtyNuevo > 0 && stockSuficiente;

  const confirmar = () => {
    if (!puedeConfirmar) return;
    onConfirmar({
      ventaOriginalId: venta.id,
      ventaOriginalCliente: venta.cliente,
      ventaOriginalClienteId: venta.clienteId || null,
      fecha: today(),
      hora: new Date().toLocaleTimeString(),
      usuario: usuarioActivo?.nombre || "—",
      itemViejo: { ...itemViejo, productoId: productos.find(p => p.nombre === itemViejo.nombre)?.id },
      productoNuevo,
      qtyNuevo,
      totalViejo,
      totalNuevo,
      diferencia,
      formaPagoDif,
      motivo: motivo.trim(),
      depositoId,
      depositoNombre,
    });
  };

  return (
    <>
    <Modal onClose={onClose} size="modal-lg">
      <div className="modal-header">
        <div className="modal-title">Cambio de artículo — Venta #{venta.id}</div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

        {/* Cliente de la venta original */}
        <div className="card" style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: 10 }}>
          {cliente ? (
            <>
              <Icon name="users" size={15} style={{ color: "var(--accent2)", flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, color: "var(--text1)", fontWeight: 600 }}>{cliente.nombre}</div>
                <div style={{ fontSize: 11, color: "var(--text3)" }}>
                  DNI {cliente.dni} · {cliente.iva}
                </div>
              </div>
              <button className="btn btn-sm" onClick={() => setShowHistorial(true)}>
                <Icon name="chart" size={13} /> Ver historial
              </button>
            </>
          ) : (
            <>
              <Icon name="users" size={15} style={{ color: "var(--text3)", flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: "var(--text3)" }}>
                Consumidor Final — sin cuenta corriente registrada
              </span>
            </>
          )}
        </div>

        {/* Paso A: elegir artículo a devolver */}
        <div className="card" style={{ padding: "14px 16px" }}>
          <div className="card-title">1. Artículo que devuelve el cliente</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {venta.items?.map((it, idx) => {
              const yaCambiado = itemYaCambiado(it);
              return (
                <label
                  key={idx}
                  style={{
                    display: "flex", alignItems: "center", gap: 10,
                    padding: "8px 12px", borderRadius: 8,
                    cursor: yaCambiado ? "not-allowed" : "pointer",
                    opacity: yaCambiado ? 0.5 : 1,
                    background: itemViejoIdx === idx ? "color-mix(in srgb, var(--accent) 10%, transparent)" : "var(--bg3)",
                    border: `1px solid ${itemViejoIdx === idx ? "var(--accent)" : "var(--border)"}`,
                  }}
                >
                  <input
                    type="radio"
                    checked={itemViejoIdx === idx}
                    disabled={yaCambiado}
                    onChange={() => setItemViejoIdx(idx)}
                    style={{ accentColor: "var(--accent)" }}
                  />
                  <span style={{ flex: 1, fontSize: 13, color: "var(--text1)", textDecoration: yaCambiado ? "line-through" : "none" }}>
                    {it.qty}× {it.nombre}
                    {yaCambiado && (
                      <span style={{ marginLeft: 8, fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".03em", color: "var(--amber)" }}>
                        ya cambiado
                      </span>
                    )}
                  </span>
                  <span style={{ fontSize: 12, color: "var(--text3)", textDecoration: yaCambiado ? "line-through" : "none" }}>{fmt(it.precio)} c/u</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Paso B: elegir nuevo artículo */}
        {itemViejo && (
          <div className="card" style={{ padding: "14px 16px" }}>
            <div className="card-title">2. Artículo nuevo</div>
            <div style={{ position: "relative", marginBottom: 10 }}>
              <input
                className="form-input"
                placeholder="Buscar por nombre o código..."
                value={busqueda}
                onChange={e => { setBusqueda(e.target.value); setShowResults(true); }}
                onFocus={() => busqueda && setShowResults(true)}
                onBlur={() => setTimeout(() => setShowResults(false), 150)}
              />
              {showResults && resultadosBusqueda.length > 0 && (
                <div style={{
                  position: "absolute", zIndex: 20, width: "100%", top: "100%", left: 0,
                  background: "var(--bg3)", border: "1px solid var(--border2)",
                  borderRadius: "var(--radius)", marginTop: 4,
                  maxHeight: 200, overflowY: "auto", boxShadow: "0 8px 24px rgba(0,0,0,0.4)"
                }}>
                  {resultadosBusqueda.map(p => (
                    <div
                      key={p.id}
                      onMouseDown={e => {
                        e.preventDefault();
                        setProductoNuevo(p);
                        setBusqueda(p.nombre);
                        setShowResults(false);
                      }}
                      style={{
                        padding: "10px 14px", cursor: p.stockDeposito === 0 ? "not-allowed" : "pointer",
                        display: "flex", justifyContent: "space-between", alignItems: "center",
                        borderBottom: "1px solid var(--border)", fontSize: 13,
                        opacity: p.stockDeposito === 0 ? 0.5 : 1,
                      }}
                      onMouseEnter={e => { if (p.stockDeposito > 0) e.currentTarget.style.background = "color-mix(in srgb, var(--accent) 10%, transparent)"; }}
                      onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                    >
                      <div>
                        <div style={{ color: "var(--text1)", fontWeight: 500 }}>{p.nombre}</div>
                        <div style={{ fontSize: 11, color: "var(--text3)" }}>{p.codigo}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ color: "var(--accent2)", fontWeight: 600 }}>{fmt(p.precio)}</div>
                        <div style={{ fontSize: 11, color: p.stockDeposito === 0 ? "var(--red)" : "var(--text3)" }}>
                          Stock: {p.stockDeposito}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {productoNuevo && (
              <div style={{
                background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8,
                padding: "10px 14px", display: "flex", alignItems: "center", gap: 12
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, color: "var(--text1)", fontWeight: 500 }}>{productoNuevo.nombre}</div>
                  <div style={{ fontSize: 11, color: "var(--text3)" }}>{fmt(productoNuevo.precio)} c/u</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button className="qty-btn" onClick={() => setQtyNuevo(q => Math.max(1, q - 1))}>−</button>
                  <span style={{ minWidth: 24, textAlign: "center", fontSize: 13, fontWeight: 600 }}>{qtyNuevo}</span>
                  <button className="qty-btn" onClick={() => setQtyNuevo(q => Math.min(stockDisponibleNuevo, q + 1))}>+</button>
                </div>
                <div style={{ minWidth: 80, textAlign: "right", fontWeight: 700, color: "var(--accent2)" }}>
                  {fmt(totalNuevo)}
                </div>
              </div>
            )}

            {productoNuevo && !stockSuficiente && (
              <div style={{ marginTop: 8, fontSize: 12, color: "var(--red)" }}>
                Stock insuficiente — disponible: {stockDisponibleNuevo}
              </div>
            )}
          </div>
        )}

        {/* Paso C: diferencia */}
        {itemViejo && productoNuevo && (
          <div className="card" style={{ padding: "14px 16px" }}>
            <div className="card-title">3. Diferencia</div>

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
              <span style={{ color: "var(--text2)" }}>Valor artículo devuelto</span>
              <span style={{ color: "var(--text1)" }}>{fmt(totalViejo)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 10 }}>
              <span style={{ color: "var(--text2)" }}>Valor artículo nuevo</span>
              <span style={{ color: "var(--text1)" }}>{fmt(totalNuevo)}</span>
            </div>
            <div style={{ height: 1, background: "var(--border)", margin: "8px 0" }} />

            {diferencia === 0 && (
              <div style={{
                padding: "10px 14px", borderRadius: 8,
                background: "rgba(62,207,142,0.08)", border: "1px solid rgba(62,207,142,0.2)",
                display: "flex", justifyContent: "space-between", alignItems: "center"
              }}>
                <span style={{ fontSize: 13, color: "var(--text2)" }}>Cambio sin diferencia de precio</span>
                <span style={{ fontSize: 16, fontWeight: 700, color: "var(--green)" }}>{fmt(0)}</span>
              </div>
            )}

            {diferencia < 0 && (
              <>
                <div style={{
                  padding: "10px 14px", borderRadius: 8,
                  background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)",
                  display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10
                }}>
                  <span style={{ fontSize: 13, color: "var(--amber)" }}>
                    Se emite Nota de Crédito a favor del cliente
                  </span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: "var(--amber)" }}>{fmt(Math.abs(diferencia))}</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Forma de devolución</label>
                  <select
                    className="form-select"
                    value={formasDevolucion.includes(formaPagoDif) ? formaPagoDif : formasDevolucion[0]}
                    onChange={e => setFormaPagoDif(e.target.value)}
                  >
                    {formasDevolucion.map(f => <option key={f}>{f}</option>)}
                  </select>
                </div>
                <div style={{ fontSize: 12, color: "var(--text3)" }}>
                  {formaPagoDif === "Cuenta Corriente"
                    ? "El importe se acredita como saldo a favor del cliente en su cuenta corriente."
                    : `Se le entrega ${fmt(Math.abs(diferencia))} al cliente por ${formaPagoDif}. Se reflejará como egreso en Caja.`}
                </div>
              </>
            )}

            {diferencia > 0 && (
              <>
                <div style={{
                  padding: "10px 14px", borderRadius: 8,
                  background: "rgba(96,165,250,0.08)", border: "1px solid rgba(96,165,250,0.2)",
                  display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10
                }}>
                  <span style={{ fontSize: 13, color: "var(--blue)" }}>
                    El cliente debe pagar la diferencia
                  </span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: "var(--blue)" }}>{fmt(diferencia)}</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Forma de pago de la diferencia</label>
                  <select className="form-select" value={formaPagoDif} onChange={e => setFormaPagoDif(e.target.value)}>
                    {FORMAS_PAGO.filter(f => f !== "Cuenta Corriente").map(f => <option key={f}>{f}</option>)}
                  </select>
                </div>
              </>
            )}

            <div className="form-group" style={{ marginTop: 12 }}>
              <label className="form-label">Motivo del cambio (opcional)</label>
              <input
                className="form-input"
                placeholder="Ej: Talle incorrecto, cliente prefirió otro color..."
                value={motivo}
                onChange={e => setMotivo(e.target.value)}
              />
            </div>
          </div>
        )}

      </div>

      <div className="modal-footer">
        <button className="btn" onClick={onVolver}>← Volver</button>
        <button className="btn btn-primary" disabled={!puedeConfirmar} onClick={confirmar}>
          <Icon name="check" size={14} /> Confirmar cambio
        </button>
      </div>
    </Modal>

    {showHistorial && cliente && (
      <ModalHistorial
        cliente={cliente}
        ventas={ventasTodas}
        pagos={pagosCtaCte}
        onClose={() => setShowHistorial(false)}
      />
    )}
    </>
  );
}

// ─── Componente principal ──────────────────────────────────────────────────────
export default function ModalCambioArticulo({
  ventas, productos, setProductos,
  stockDepositos, setStockDepositos,
  depositos, usuarioActivo,
  cambiosArticulo = [],
  clientes = [], pagosCtaCte = [],
  onClose, onConfirmar,
}) {
  const [paso, setPaso] = useState("buscar"); // "buscar" | "armar"
  const [ventaSel, setVentaSel] = useState(null);

  const depositoId = depositos?.find(d => d.tipo !== "reserva")?.id || null;
  const depositoNombre = depositos?.find(d => d.id === depositoId)?.nombre || "—";

  if (paso === "buscar") {
    return (
      <PasoBuscarVenta
        ventas={ventas}
        onClose={onClose}
        onSeleccionar={(v) => { setVentaSel(v); setPaso("armar"); }}
      />
    );
  }

  return (
    <PasoArmarCambio
      venta={ventaSel}
      productos={productos}
      stockDepositos={stockDepositos}
      depositoId={depositoId}
      depositoNombre={depositoNombre}
      usuarioActivo={usuarioActivo}
      cambios={cambiosArticulo.filter(c => c.ventaOriginalId === ventaSel.id)}
      ventasTodas={ventas}
      clientes={clientes}
      pagosCtaCte={pagosCtaCte}
      onClose={onClose}
      onVolver={() => setPaso("buscar")}
      onConfirmar={(data) => {
        // 1. Devolver stock del artículo viejo
        if (data.itemViejo.productoId) {
          setProductos(prev => prev.map(p =>
            p.id === data.itemViejo.productoId ? { ...p, stock: p.stock + data.itemViejo.qty } : p
          ));
          setStockDepositos(prev => prev.map(s =>
            (s.productoId === data.itemViejo.productoId && s.depositoId === data.depositoId)
              ? { ...s, cantidad: s.cantidad + data.itemViejo.qty }
              : s
          ));
        }
        // 2. Descontar stock del artículo nuevo
        setProductos(prev => prev.map(p =>
          p.id === data.productoNuevo.id ? { ...p, stock: p.stock - data.qtyNuevo } : p
        ));
        setStockDepositos(prev => prev.map(s =>
          (s.productoId === data.productoNuevo.id && s.depositoId === data.depositoId)
            ? { ...s, cantidad: s.cantidad - data.qtyNuevo }
            : s
        ));
        onConfirmar(data);
      }}
    />
  );
}