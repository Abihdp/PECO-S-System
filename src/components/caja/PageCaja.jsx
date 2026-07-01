import { useState, useEffect } from "react";
import Modal from "../ui/Modal";
import Icon from "../ui/Icon";
import { fmt, today, uid, montoCtaCte, totalPorFormaPago } from "../../utils/helpers";
import { FORMAS_PAGO, CUENTAS_CONTABLES } from "../../constants/index";
import ModalDetalleCierre from "./ModalDetalleCierre";

// ─── Modal: Retiro con cuenta contable ─────────────────────────────────────────
function ModalRetiro({ disponible, onClose, onConfirm }) {
  const [monto,  setMonto]  = useState("");
  const [cuenta, setCuenta] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error,  setError]  = useState("");

  const montoNum  = parseFloat(monto);
  const sinFondos = !isNaN(montoNum) && montoNum > 0 && montoNum > disponible;

  const confirmar = () => {
    setError("");
    if (isNaN(montoNum) || montoNum <= 0) { setError("Ingresá un monto mayor a cero."); return; }
    if (montoNum > disponible) { setError(`Fondos insuficientes. Disponible: ${fmt(disponible)}`); return; }
    if (!cuenta) { setError("Seleccioná una cuenta contable."); return; }
    onConfirm({ monto: montoNum, cuentaContable: cuenta, motivo: motivo || "Retiro" });
  };

  return (
    <Modal onClose={onClose} size="modal-sm">
      <div className="modal-header">
        <div className="modal-title">Nuevo retiro</div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>
      <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="form-group">
          <label className="form-label">Cuenta contable <span style={{ color: "var(--red)" }}>*</span></label>
          <select className="form-select" value={cuenta}
            onChange={e => { setCuenta(e.target.value); setError(""); }}>
            <option value="">— Seleccionar cuenta —</option>
            {CUENTAS_CONTABLES.map(c => (
              <option key={c.id} value={c.nombre}>{c.codigo} · {c.nombre}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Monto <span style={{ color: "var(--red)" }}>*</span></label>
          <input className="form-input" type="number" placeholder="0" value={monto}
            onChange={e => { setMonto(e.target.value); setError(""); }} />
          <span style={{ fontSize: 11, color: "var(--text3)", marginTop: 4, display: "block" }}>
            Disponible en caja: <strong style={{ color: disponible < 0 ? "var(--red)" : "var(--text1)" }}>{fmt(disponible)}</strong>
          </span>
        </div>
        <div className="form-group">
          <label className="form-label">Motivo / Descripción</label>
          <input className="form-input" placeholder="Ej: Pago a proveedor, retiro dueño..."
            value={motivo} onChange={e => setMotivo(e.target.value)} />
        </div>
        {sinFondos && (
          <div style={{ padding: "9px 12px", background: "rgba(242,107,91,0.08)", border: "1px solid rgba(242,107,91,0.25)", borderRadius: 8, fontSize: 13, color: "var(--red)", display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="warning" size={14} color="var(--red)" />
            Fondos insuficientes. Disponible: <strong>{fmt(disponible)}</strong>
          </div>
        )}
        {error && !sinFondos && (
          <div style={{ padding: "9px 12px", background: "rgba(242,107,91,0.08)", border: "1px solid rgba(242,107,91,0.25)", borderRadius: 8, fontSize: 13, color: "var(--red)" }}>{error}</div>
        )}
      </div>
      <div className="modal-footer">
        <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn btn-danger" onClick={confirmar} disabled={sinFondos}
          style={{ opacity: sinFondos ? 0.5 : 1 }}>
          Confirmar retiro
        </button>
      </div>
    </Modal>
  );
}

// ─── Modal: Recibo / Nota de Crédito / Nota de Débito ─────────────────────────
function ModalComprobante({ tipo, numero, clientes, ventas, pagosCtaCte, onClose, onConfirm }) {
  const [clienteId,     setClienteId]     = useState("");
  const [clienteLibre,  setClienteLibre]  = useState("");
  const [seleccionadas, setSeleccionadas] = useState({}); // Recibo: { ventaId: montoStr }
  const [ventaIdRef,    setVentaIdRef]    = useState(""); // NC/ND: referencia simple
  const [concepto,      setConcepto]      = useState("");
  const [formaPago,     setFormaPago]     = useState("Efectivo");
  const [monto,         setMonto]         = useState(""); // cuando no hay selección
  const [observaciones, setObservaciones] = useState("");
  const [error,         setError]         = useState("");

  const esRecibo  = tipo === "Recibo";
  const colorTipo = tipo === "Recibo" ? "var(--green)" : tipo === "Nota de Crédito" ? "var(--blue)" : "var(--amber)";

  // Ventas en cta cte con saldo pendiente (Recibo)
  const ventasCuentaCorriente = clienteId
    ? ventas
        .filter(v => v.clienteId === parseInt(clienteId) && montoCtaCte(v) > 0)
        .map(v => {
          const pagado = (pagosCtaCte || [])
            .filter(p => p.ventaId === v.id)
            .reduce((sum, p) => sum + p.monto, 0);
          return { ...v, pagado, saldoPendiente: montoCtaCte(v) - pagado };
        })
        .filter(v => v.saldoPendiente > 0.009)
        .sort((a, b) => a.fecha.localeCompare(b.fecha)) // más antiguas primero
    : [];

  // Todas las ventas del cliente (NC/ND)
  const todasVentasCliente = clienteId
    ? ventas.filter(v => v.clienteId === parseInt(clienteId))
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
    : [];

  const tieneSeleccionadas = esRecibo && Object.keys(seleccionadas).length > 0;
  const totalSeleccionado  = Object.values(seleccionadas).reduce((s, m) => s + (parseFloat(m) || 0), 0);

  const ventaRefSel = ventaIdRef ? ventas.find(v => v.id === parseInt(ventaIdRef)) : null;

  const handleClienteChange = (e) => {
    setClienteId(e.target.value);
    setClienteLibre("");
    setSeleccionadas({});
    setVentaIdRef("");
    setError("");
  };

  const toggleVenta = (ventaId, saldoPendiente) => {
    setSeleccionadas(prev => {
      if (prev[ventaId] !== undefined) {
        const { [ventaId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [ventaId]: String(saldoPendiente) };
    });
    setError("");
  };

  const confirmar = () => {
    setError("");
    if (!concepto.trim()) { setError("Ingresá un concepto."); return; }

    let montoFinal;
    if (tieneSeleccionadas) {
      for (const [vid, montoStr] of Object.entries(seleccionadas)) {
        const m = parseFloat(montoStr);
        const v = ventasCuentaCorriente.find(v => v.id === parseInt(vid));
        if (isNaN(m) || m <= 0) { setError("Todos los montos deben ser mayores a cero."); return; }
        if (m > v.saldoPendiente + 0.009) {
          setError(`El monto supera el saldo de la factura del ${v.fecha} (saldo: ${fmt(v.saldoPendiente)}).`);
          return;
        }
      }
      montoFinal = totalSeleccionado;
    } else {
      montoFinal = parseFloat(monto);
      if (isNaN(montoFinal) || montoFinal <= 0) { setError("Ingresá un monto válido mayor a cero."); return; }
    }

    const clienteNombre = clienteId
      ? clientes.find(c => c.id === parseInt(clienteId))?.nombre || "—"
      : (clienteLibre.trim() || "Consumidor Final");

    onConfirm({
      id: uid(),
      tipo,
      numero,
      fecha: today(),
      clienteId: clienteId ? parseInt(clienteId) : null,
      cliente: clienteNombre,
      concepto: concepto.trim(),
      formaPago: esRecibo ? formaPago : null,
      monto: montoFinal,
      observaciones: observaciones.trim(),
      hora: new Date().toLocaleTimeString(),
      // Recibo con multi-selección de cta cte
      ventasSeleccionadas: tieneSeleccionadas
        ? Object.entries(seleccionadas).map(([vid, montoStr]) => {
            const v = ventasCuentaCorriente.find(v => v.id === parseInt(vid));
            const montoAbonado = parseFloat(montoStr);
            return { ventaId: parseInt(vid), montoAbonado, saldoPrevio: v.saldoPendiente, saldoNuevo: v.saldoPendiente - montoAbonado };
          })
        : null,
      // NC/ND con referencia simple
      ventaId:  !tieneSeleccionadas && ventaIdRef ? parseInt(ventaIdRef) : null,
      ventaRef: !tieneSeleccionadas && ventaRefSel ? `Venta #${ventaRefSel.id} · ${ventaRefSel.fecha} · ${fmt(ventaRefSel.total)}` : null,
    });
  };

  return (
    <Modal onClose={onClose} size="modal-lg">
      <div className="modal-header">
        <div className="modal-title">
          <span style={{ color: colorTipo }}>{tipo}</span>
          <span style={{ fontSize: 12, color: "var(--text3)", fontWeight: 400, marginLeft: 8 }}>#{numero}</span>
        </div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14, maxHeight: "70vh", overflowY: "auto" }}>

        {/* ── Cliente ── */}
        <div style={{ display: "grid", gridTemplateColumns: clienteId ? "1fr" : "1fr 1fr", gap: 10 }}>
          <div className="form-group">
            <label className="form-label">Cliente</label>
            <select className="form-select" value={clienteId} onChange={handleClienteChange}>
              <option value="">— Consumidor Final —</option>
              {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </div>
          {!clienteId && (
            <div className="form-group">
              <label className="form-label">Nombre libre (opcional)</label>
              <input className="form-input" placeholder="Ej: Juan García..."
                value={clienteLibre} onChange={e => setClienteLibre(e.target.value)} />
            </div>
          )}
        </div>

        {/* ── Facturas en cta cte — SOLO RECIBO ── */}
        {esRecibo && clienteId && (
          <div className="form-group">
            <label className="form-label" style={{ marginBottom: 10 }}>
              Facturas en Cuenta Corriente
              {tieneSeleccionadas && (
                <span style={{ marginLeft: 10, fontWeight: 700, color: "var(--green)", fontSize: 13 }}>
                  · Total a cobrar: {fmt(totalSeleccionado)}
                </span>
              )}
            </label>

            {ventasCuentaCorriente.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {ventasCuentaCorriente.map(v => {
                  const isSelected  = seleccionadas[v.id] !== undefined;
                  const montoInput  = seleccionadas[v.id] ?? "";
                  const montoNum    = parseFloat(montoInput);
                  const excede      = !isNaN(montoNum) && montoNum > v.saldoPendiente + 0.009;
                  const saldoResta  = !isNaN(montoNum) && montoNum > 0 ? v.saldoPendiente - montoNum : null;
                  return (
                    <div key={v.id} style={{
                      border: `1px solid ${isSelected ? "color-mix(in srgb, var(--accent) 50%, transparent)" : "var(--border)"}`,
                      borderRadius: 8,
                      background: isSelected ? "color-mix(in srgb, var(--accent) 6%, transparent)" : "var(--bg3)",
                      overflow: "hidden",
                    }}>
                      {/* Fila principal — clickeable para toggle */}
                      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", cursor: "pointer" }}
                        onClick={() => toggleVenta(v.id, v.saldoPendiente)}>
                        <input type="checkbox" readOnly checked={isSelected}
                          style={{ width: 15, height: 15, accentColor: "var(--accent)", flexShrink: 0, cursor: "pointer" }} />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, color: "var(--text1)", fontWeight: 500 }}>
                            {v.fecha} · {v.tipo || "Venta"}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>
                            {v.items?.slice(0, 3).map(i => i.nombre).join(" · ")}
                            {(v.items?.length ?? 0) > 3 ? " …" : ""}
                          </div>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <div style={{ fontSize: 11, color: "var(--text3)" }}>Factura: {fmt(v.total)}</div>
                          {v.pagado > 0 && (
                            <div style={{ fontSize: 11, color: "var(--text3)" }}>Abonado: {fmt(v.pagado)}</div>
                          )}
                          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--amber)" }}>
                            Saldo: {fmt(v.saldoPendiente)}
                          </div>
                        </div>
                      </div>

                      {/* Panel de pago — visible al seleccionar */}
                      {isSelected && (
                        <div style={{ padding: "10px 14px", borderTop: "1px solid var(--border)", background: "var(--bg4)", display: "flex", alignItems: "center", gap: 12 }}>
                          <div style={{ flex: 1, fontSize: 12 }}>
                            {saldoResta !== null && saldoResta > 0.009
                              ? <span style={{ color: "var(--text3)" }}>Queda pendiente: <strong style={{ color: "var(--amber)" }}>{fmt(saldoResta)}</strong></span>
                              : saldoResta !== null
                                ? <span style={{ color: "var(--green)", fontWeight: 600 }}>Pago total · Factura saldada</span>
                                : null}
                          </div>
                          <label style={{ fontSize: 12, color: "var(--text3)", flexShrink: 0 }}>Monto a pagar:</label>
                          <input
                            type="number"
                            className="form-input"
                            style={{ width: 120, padding: "5px 8px", flexShrink: 0, borderColor: excede ? "var(--red)" : undefined }}
                            value={montoInput}
                            onClick={e => e.stopPropagation()}
                            onChange={e => { setSeleccionadas(prev => ({ ...prev, [v.id]: e.target.value })); setError(""); }}
                          />
                        </div>
                      )}
                      {isSelected && excede && (
                        <div style={{ padding: "4px 14px 8px", fontSize: 11, color: "var(--red)", background: "var(--bg4)" }}>
                          El monto supera el saldo pendiente ({fmt(v.saldoPendiente)})
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: "var(--text3)", padding: "10px 14px", background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8 }}>
                Este cliente no tiene facturas pendientes en Cuenta Corriente.
              </div>
            )}
          </div>
        )}

        {/* ── Venta de referencia — NC / ND ── */}
        {!esRecibo && clienteId && (
          <div className="form-group">
            <label className="form-label">
              Factura / Venta relacionada
              <span style={{ fontSize: 11, color: "var(--text3)", fontWeight: 400, marginLeft: 6 }}>(opcional)</span>
            </label>
            {todasVentasCliente.length > 0 ? (
              <>
                <select className="form-select" value={ventaIdRef} onChange={e => setVentaIdRef(e.target.value)}>
                  <option value="">— Sin vínculo —</option>
                  {todasVentasCliente.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.fecha} · {v.tipo} · {v.formaPago} · {fmt(v.total)}
                    </option>
                  ))}
                </select>
                {ventaRefSel && (
                  <div style={{ marginTop: 5, fontSize: 11, color: "var(--text3)" }}>
                    {ventaRefSel.items?.map(i => i.nombre).join(", ")}
                  </div>
                )}
              </>
            ) : (
              <div style={{ fontSize: 12, color: "var(--text3)", padding: "8px 12px", background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 6 }}>
                Este cliente no tiene ventas registradas.
              </div>
            )}
          </div>
        )}

        {/* ── Concepto ── */}
        <div className="form-group">
          <label className="form-label">Concepto <span style={{ color: "var(--red)" }}>*</span></label>
          <input className="form-input"
            placeholder={
              esRecibo ? "Ej: Pago a cuenta corriente..." :
              tipo === "Nota de Crédito" ? "Ej: Devolución de mercadería..." :
              "Ej: Interés por mora en cuenta corriente..."
            }
            value={concepto} onChange={e => { setConcepto(e.target.value); setError(""); }} />
        </div>

        {/* ── Forma de cobro — solo Recibo ── */}
        {esRecibo && (
          <div className="form-group">
            <label className="form-label">Forma de cobro</label>
            <select className="form-select" value={formaPago} onChange={e => setFormaPago(e.target.value)}>
              {FORMAS_PAGO.map(f => <option key={f}>{f}</option>)}
            </select>
          </div>
        )}

        {/* ── Monto: auto si hay selección, manual si no ── */}
        {tieneSeleccionadas ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", background: "var(--bg4)", borderRadius: 8, border: "1px solid var(--border2)" }}>
            <span style={{ fontSize: 13, color: "var(--text2)" }}>Total a cobrar ({Object.keys(seleccionadas).length} factura{Object.keys(seleccionadas).length > 1 ? "s" : ""})</span>
            <span style={{ fontSize: 22, fontWeight: 700, color: "var(--green)", fontFamily: "var(--font-mono)" }}>
              {fmt(totalSeleccionado)}
            </span>
          </div>
        ) : (
          <div className="form-group">
            <label className="form-label">Monto <span style={{ color: "var(--red)" }}>*</span></label>
            <input className="form-input" type="number" placeholder="0"
              value={monto} onChange={e => { setMonto(e.target.value); setError(""); }} />
          </div>
        )}

        {/* ── Observaciones ── */}
        <div className="form-group">
          <label className="form-label">Observaciones</label>
          <input className="form-input" placeholder="Notas adicionales (opcional)"
            value={observaciones} onChange={e => setObservaciones(e.target.value)} />
        </div>

        {error && (
          <div style={{ padding: "9px 12px", background: "rgba(242,107,91,0.08)", border: "1px solid rgba(242,107,91,0.25)", borderRadius: 8, fontSize: 13, color: "var(--red)" }}>{error}</div>
        )}
      </div>

      <div className="modal-footer">
        <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn btn-primary" onClick={confirmar}
          style={{ background: colorTipo, borderColor: colorTipo, color: "#fff" }}>
          Emitir {tipo}
        </button>
      </div>
    </Modal>
  );
}

// ─── Estilos de badge por tipo de comprobante ──────────────────────────────────
const BADGE_TIPO = {
  "Recibo":          { bg: "rgba(62,207,142,0.12)",  color: "var(--green)", border: "rgba(62,207,142,0.3)"  },
  "Nota de Crédito": { bg: "rgba(96,165,250,0.12)",  color: "var(--blue)",  border: "rgba(96,165,250,0.3)"  },
  "Nota de Débito":  { bg: "rgba(245,158,11,0.12)",  color: "var(--amber)", border: "rgba(245,158,11,0.3)"  },
};

// ─── Modal: Desglose de ingresos del día ───────────────────────────────────────
function ModalDesglose({ ventasEf, ventasTr, ventasTa, ventasCh, ventasMp, cobrosEf, cobrosTr, cobrosTa, cobrosCh, cobrosMp, totalCtaCte, onClose }) {
  const totalVentas = ventasEf + ventasTr + ventasTa + ventasCh + ventasMp;
  const totalCobros = cobrosEf + cobrosTr + cobrosTa + cobrosCh + cobrosMp;

  const ventasRows = [
    { label: "Efectivo",      val: ventasEf },
    { label: "Tarjeta",       val: ventasTa },
    { label: "Transferencia", val: ventasTr },
    { label: "Cheque",        val: ventasCh },
    { label: "Mercado Pago",  val: ventasMp },
  ].filter(r => r.val > 0);

  const cobrosRows = [
    { label: "Efectivo",      val: cobrosEf },
    { label: "Tarjeta",       val: cobrosTa },
    { label: "Transferencia", val: cobrosTr },
    { label: "Cheque",        val: cobrosCh },
    { label: "Mercado Pago",  val: cobrosMp },
  ].filter(r => r.val > 0);

  const SecHeader = ({ label, color }) => (
    <tr style={{ background: "var(--bg4)" }}>
      <td colSpan={2} style={{ padding: "6px 14px 4px", fontSize: 9, fontWeight: 700, color: color || "var(--text3)", textTransform: "uppercase", letterSpacing: ".07em" }}>{label}</td>
    </tr>
  );
  const Row = ({ label, val, color }) => (
    <tr style={{ borderTop: "1px solid var(--border)" }}>
      <td style={{ padding: "8px 14px", fontSize: 12, color: "var(--text2)", fontWeight: 500 }}>{label}</td>
      <td style={{ padding: "8px 14px", textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: color || "var(--text1)" }}>{fmt(val)}</td>
    </tr>
  );
  const SubTotal = ({ label, val, color }) => (
    <tr style={{ borderTop: "2px solid var(--border2)", background: "rgba(0,0,0,0.18)" }}>
      <td style={{ padding: "7px 14px", fontSize: 11, fontWeight: 600, color: "var(--text2)" }}>{label}</td>
      <td style={{ padding: "7px 14px", textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 700, color: color || "var(--text1)" }}>{fmt(val)}</td>
    </tr>
  );

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)" }} onClick={onClose}>
      <div className="card" style={{ width: 420, maxWidth: "95vw", margin: 0 }} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div className="card-title" style={{ margin: 0 }}>Desglose de ingresos del día</div>
          <button className="btn btn-sm btn-ghost" onClick={onClose} style={{ padding: "4px 8px" }}><Icon name="x" size={14} /></button>
        </div>

        <div style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden", marginBottom: 14 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {/* ── Ventas del día ── */}
              <SecHeader label="Ventas del día" />
              {ventasRows.length > 0
                ? ventasRows.map((r, i) => <Row key={i} label={r.label} val={r.val} color="var(--green)" />)
                : <tr style={{ borderTop: "1px solid var(--border)" }}><td colSpan={2} style={{ padding: "8px 14px", fontSize: 11, color: "var(--text3)" }}>Sin ventas cobradas hoy</td></tr>
              }
              {totalCtaCte > 0 && (
                <Row label="Cta. Corriente (pendiente)" val={totalCtaCte} color="var(--amber)" />
              )}
              <SubTotal label="Subtotal ventas cobradas" val={totalVentas} color="var(--green)" />

              {/* ── Cobros de Cta. Cte. ── */}
              {cobrosRows.length > 0 && (
                <>
                  <SecHeader label="Cobros de Cta. Cte." color="var(--blue)" />
                  {cobrosRows.map((r, i) => <Row key={i} label={r.label} val={r.val} color="var(--blue)" />)}
                  <SubTotal label="Subtotal cobros" val={totalCobros} color="var(--blue)" />
                </>
              )}
            </tbody>
          </table>
        </div>

        {/* ── Resumen ── */}
        <div style={{ display: "flex", gap: 10 }}>
          <div className="metric-card" style={{ flex: 1, padding: "10px 14px", textAlign: "center" }}>
            <div className="metric-label">Ingresó a caja hoy</div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 17, fontWeight: 700, color: "var(--green)", marginTop: 4 }}>
              {fmt(totalVentas + totalCobros)}
            </div>
          </div>
          {totalCtaCte > 0 && (
            <div className="metric-card" style={{ flex: 1, padding: "10px 14px", textAlign: "center" }}>
              <div className="metric-label">Pendiente cta. cte.</div>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 17, fontWeight: 700, color: "var(--amber)", marginTop: 4 }}>
                {fmt(totalCtaCte)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Panel inline: Nuevo Recibo ───────────────────────────────────────────────
function PanelNuevoRecibo({ numero, clientes, ventas, pagosCtaCte, onConfirm }) {
  const [clienteId,     setClienteId]     = useState("");
  const [seleccionadas, setSeleccionadas] = useState({});
  const [concepto,      setConcepto]      = useState("");
  const [formaPago,     setFormaPago]     = useState("Efectivo");
  const [monto,         setMonto]         = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [error,         setError]         = useState("");
  const [exito,         setExito]         = useState(false);

  const ventasCuentaCorriente = clienteId
    ? ventas
        .filter(v => v.clienteId === parseInt(clienteId) && montoCtaCte(v) > 0)
        .map(v => {
          const pagado = (pagosCtaCte || []).filter(p => p.ventaId === v.id).reduce((s, p) => s + p.monto, 0);
          return { ...v, pagado, saldoPendiente: montoCtaCte(v) - pagado };
        })
        .filter(v => v.saldoPendiente > 0.009)
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
    : [];

  const tieneSeleccionadas = Object.keys(seleccionadas).length > 0;
  const totalSeleccionado  = Object.values(seleccionadas).reduce((s, m) => s + (parseFloat(m) || 0), 0);

  const handleClienteChange = (e) => { setClienteId(e.target.value); setSeleccionadas({}); setError(""); };
  const toggleVenta = (ventaId, saldoPendiente) => {
    setSeleccionadas(prev => {
      if (prev[ventaId] !== undefined) { const { [ventaId]: _, ...rest } = prev; return rest; }
      return { ...prev, [ventaId]: String(saldoPendiente) };
    });
    setError("");
  };

  const reset = () => { setClienteId(""); setSeleccionadas({}); setConcepto(""); setFormaPago("Efectivo"); setMonto(""); setObservaciones(""); setError(""); };

  const confirmar = () => {
    setError("");
    if (!concepto.trim()) { setError("Ingresá un concepto."); return; }
    let montoFinal;
    if (tieneSeleccionadas) {
      for (const [vid, montoStr] of Object.entries(seleccionadas)) {
        const m = parseFloat(montoStr);
        const v = ventasCuentaCorriente.find(v => v.id === parseInt(vid));
        if (isNaN(m) || m <= 0) { setError("Todos los montos deben ser mayores a cero."); return; }
        if (m > v.saldoPendiente + 0.009) { setError(`El monto supera el saldo de la factura del ${v.fecha} (saldo: ${fmt(v.saldoPendiente)}).`); return; }
      }
      montoFinal = totalSeleccionado;
    } else {
      montoFinal = parseFloat(monto);
      if (isNaN(montoFinal) || montoFinal <= 0) { setError("Ingresá un monto válido mayor a cero."); return; }
    }
    const clienteNombre = clienteId ? clientes.find(c => c.id === parseInt(clienteId))?.nombre || "—" : "Consumidor Final";
    onConfirm({
      id: uid(), tipo: "Recibo", numero, fecha: today(),
      clienteId: clienteId ? parseInt(clienteId) : null,
      cliente: clienteNombre, concepto: concepto.trim(), formaPago,
      monto: montoFinal, observaciones: observaciones.trim(),
      hora: new Date().toLocaleTimeString(),
      ventasSeleccionadas: tieneSeleccionadas
        ? Object.entries(seleccionadas).map(([vid, montoStr]) => {
            const v = ventasCuentaCorriente.find(v => v.id === parseInt(vid));
            const montoAbonado = parseFloat(montoStr);
            return { ventaId: parseInt(vid), montoAbonado, saldoPrevio: v.saldoPendiente, saldoNuevo: v.saldoPendiente - montoAbonado };
          })
        : null,
    });
    setExito(true);
    setTimeout(() => { setExito(false); reset(); }, 2000);
  };

  return (
    <div className="card" style={{ margin: 0 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div>
          <div className="card-title" style={{ margin: 0 }}>Nuevo Recibo</div>
          <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>#{numero}</div>
        </div>
        {exito && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", background: "rgba(62,207,142,0.12)", border: "1px solid rgba(62,207,142,0.3)", borderRadius: 8, fontSize: 13, color: "var(--green)" }}>
            <Icon name="check" size={14} color="var(--green)" /> Recibo emitido
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="form-group">
          <label className="form-label">Cliente</label>
          <select className="form-select" value={clienteId} onChange={handleClienteChange}>
            <option value="">— Consumidor Final —</option>
            {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>

        {clienteId && (
          <div className="form-group">
            <label className="form-label" style={{ marginBottom: 10 }}>
              Facturas en Cuenta Corriente
              {tieneSeleccionadas && (
                <span style={{ marginLeft: 10, fontWeight: 700, color: "var(--green)", fontSize: 13 }}>
                  · Total a cobrar: {fmt(totalSeleccionado)}
                </span>
              )}
            </label>
            {ventasCuentaCorriente.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {ventasCuentaCorriente.map(v => {
                  const isSelected = seleccionadas[v.id] !== undefined;
                  const montoInput = seleccionadas[v.id] ?? "";
                  const montoNum   = parseFloat(montoInput);
                  const excede     = !isNaN(montoNum) && montoNum > v.saldoPendiente + 0.009;
                  const saldoResta = !isNaN(montoNum) && montoNum > 0 ? v.saldoPendiente - montoNum : null;
                  return (
                    <div key={v.id} style={{ border: `1px solid ${isSelected ? "color-mix(in srgb, var(--accent) 50%, transparent)" : "var(--border)"}`, borderRadius: 8, background: isSelected ? "color-mix(in srgb, var(--accent) 6%, transparent)" : "var(--bg3)", overflow: "hidden" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", cursor: "pointer" }}
                        onClick={() => toggleVenta(v.id, v.saldoPendiente)}>
                        <input type="checkbox" readOnly checked={isSelected} style={{ width: 15, height: 15, accentColor: "var(--accent)", flexShrink: 0 }} />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, color: "var(--text1)", fontWeight: 500 }}>{v.fecha} · {v.tipo || "Venta"}</div>
                          <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>{v.items?.slice(0, 3).map(i => i.nombre).join(" · ")}{(v.items?.length ?? 0) > 3 ? " …" : ""}</div>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          {v.pagado > 0 && <div style={{ fontSize: 11, color: "var(--text3)" }}>Abonado: {fmt(v.pagado)}</div>}
                          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--amber)" }}>Saldo: {fmt(v.saldoPendiente)}</div>
                        </div>
                      </div>
                      {isSelected && (
                        <div style={{ padding: "10px 14px", borderTop: "1px solid var(--border)", background: "var(--bg4)", display: "flex", alignItems: "center", gap: 12 }}>
                          <div style={{ flex: 1, fontSize: 12 }}>
                            {saldoResta !== null && saldoResta > 0.009
                              ? <span style={{ color: "var(--text3)" }}>Queda pendiente: <strong style={{ color: "var(--amber)" }}>{fmt(saldoResta)}</strong></span>
                              : saldoResta !== null ? <span style={{ color: "var(--green)", fontWeight: 600 }}>Pago total · Factura saldada</span> : null}
                          </div>
                          <label style={{ fontSize: 12, color: "var(--text3)", flexShrink: 0 }}>Monto a pagar:</label>
                          <input type="number" className="form-input"
                            style={{ width: 120, padding: "5px 8px", flexShrink: 0, borderColor: excede ? "var(--red)" : undefined }}
                            value={montoInput}
                            onClick={e => e.stopPropagation()}
                            onChange={e => { setSeleccionadas(prev => ({ ...prev, [v.id]: e.target.value })); setError(""); }}
                          />
                        </div>
                      )}
                      {isSelected && excede && (
                        <div style={{ padding: "4px 14px 8px", fontSize: 11, color: "var(--red)", background: "var(--bg4)" }}>
                          El monto supera el saldo pendiente ({fmt(v.saldoPendiente)})
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: "var(--text3)", padding: "10px 14px", background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8 }}>
                Este cliente no tiene facturas pendientes en Cuenta Corriente.
              </div>
            )}
          </div>
        )}

        <div className="form-group">
          <label className="form-label">Concepto <span style={{ color: "var(--red)" }}>*</span></label>
          <input className="form-input" placeholder="Ej: Pago a cuenta corriente..."
            value={concepto} onChange={e => { setConcepto(e.target.value); setError(""); }} />
        </div>

        <div className="form-group">
          <label className="form-label">Forma de cobro</label>
          <select className="form-select" value={formaPago} onChange={e => setFormaPago(e.target.value)}>
            {FORMAS_PAGO.map(f => <option key={f}>{f}</option>)}
          </select>
        </div>

        {tieneSeleccionadas ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", background: "var(--bg4)", borderRadius: 8, border: "1px solid var(--border2)" }}>
            <span style={{ fontSize: 13, color: "var(--text2)" }}>Total a cobrar ({Object.keys(seleccionadas).length} factura{Object.keys(seleccionadas).length > 1 ? "s" : ""})</span>
            <span style={{ fontSize: 22, fontWeight: 700, color: "var(--green)", fontFamily: "var(--font-mono)" }}>{fmt(totalSeleccionado)}</span>
          </div>
        ) : (
          <div className="form-group">
            <label className="form-label">Monto <span style={{ color: "var(--red)" }}>*</span></label>
            <input className="form-input" type="number" placeholder="0"
              value={monto} onChange={e => { setMonto(e.target.value); setError(""); }} />
          </div>
        )}

        <div className="form-group">
          <label className="form-label">Observaciones</label>
          <input className="form-input" placeholder="Notas adicionales (opcional)"
            value={observaciones} onChange={e => setObservaciones(e.target.value)} />
        </div>

        {error && (
          <div style={{ padding: "9px 12px", background: "rgba(242,107,91,0.08)", border: "1px solid rgba(242,107,91,0.25)", borderRadius: 8, fontSize: 13, color: "var(--red)" }}>{error}</div>
        )}

        <button className="btn btn-success" onClick={confirmar} disabled={exito} style={{ justifyContent: "center" }}>
          <Icon name="check" size={14} /> Emitir Recibo
        </button>
      </div>
    </div>
  );
}

// ─── Modal: Reporte del último cierre ──────────────────────────────────────────
function ModalUltimoCierre({ cierre, onClose, isLocked, onSave }) {
  const [editMode,    setEditMode]    = useState(false);
  const [editReal,    setEditReal]    = useState("");
  const [editRetiroEf, setEditRetiroEf] = useState("");
  const [guardado,    setGuardado]    = useState(false);

  const editRealNum  = parseFloat(editReal);
  const editRetiroNum = parseFloat(editRetiroEf) || 0;
  const editDif      = !isNaN(editRealNum) ? editRealNum - cierre.esperado : null;
  const editSaldo    = !isNaN(editRealNum) ? Math.max(0, editRealNum - editRetiroNum) : null;
  const canSave      = !isNaN(editRealNum) && editRealNum >= 0;

  const entrarEdicion = () => {
    setEditReal(String(cierre.real));
    setEditRetiroEf(String(cierre.retiroFinalEfectivo || 0));
    setEditMode(true);
    setGuardado(false);
  };

  const cancelarEdicion = () => { setEditMode(false); setEditReal(""); setEditRetiroEf(""); };

  const guardar = () => {
    if (!canSave) return;
    const nuevoCierre = {
      ...cierre,
      real: editRealNum,
      diferencia: editRealNum - cierre.esperado,
      retiroFinalEfectivo: editRetiroNum,
      saldoInicial: Math.max(0, editRealNum - editRetiroNum),
    };
    onSave(nuevoCierre);
    setGuardado(true);
    setTimeout(() => { setGuardado(false); setEditMode(false); }, 1200);
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="card" style={{ width: 700, maxWidth: "95vw", maxHeight: "85vh", overflowY: "auto", margin: 0 }}
        onClick={e => e.stopPropagation()}>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div>
            <div className="card-title" style={{ margin: 0 }}>Cierre del {cierre.fecha} a las {cierre.hora}</div>
            {isLocked && (
              <div style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 4, fontSize: 11, padding: "2px 9px", borderRadius: 4, background: "rgba(62,207,142,0.1)", color: "var(--green)", border: "1px solid rgba(62,207,142,0.25)" }}>
                <Icon name="lock" size={11} color="var(--green)" /> Revisado por Tesorería · No editable
              </div>
            )}
            {!isLocked && !editMode && (
              <div style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 4, fontSize: 11, padding: "2px 9px", borderRadius: 4, background: "rgba(245,158,11,0.1)", color: "var(--amber)", border: "1px solid rgba(245,158,11,0.25)" }}>
                <Icon name="unlock" size={11} color="var(--amber)" /> Pendiente de revisión · Editable
              </div>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {!isLocked && !editMode && (
              <button className="btn btn-sm btn-ghost" onClick={entrarEdicion} style={{ fontSize: 11 }}>
                <Icon name="edit" size={13} /> Corregir cierre
              </button>
            )}
            <button className="btn btn-sm btn-ghost" onClick={onClose} style={{ padding: "4px 8px" }}>
              <Icon name="x" size={14} />
            </button>
          </div>
        </div>

        {/* ── Panel de edición ── */}
        {editMode && (
          <div style={{ marginBottom: 16, padding: 16, background: "color-mix(in srgb, var(--accent) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--accent) 30%, transparent)", borderRadius: 8 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--accent2)", textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 12 }}>
              Corrección del cierre
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Efectivo real contado</label>
                <input className="form-input" type="number" value={editReal}
                  onChange={e => setEditReal(e.target.value)} autoFocus />
                <span style={{ fontSize: 11, color: "var(--text3)", marginTop: 3, display: "block" }}>
                  Esperado: <strong>{fmt(cierre.esperado)}</strong>
                </span>
              </div>
              <div className="form-group">
                <label className="form-label">Efectivo a retirar (Tesorería)</label>
                <input className="form-input" type="number" value={editRetiroEf}
                  onChange={e => setEditRetiroEf(e.target.value)} />
                <span style={{ fontSize: 11, color: "var(--text3)", marginTop: 3, display: "block" }}>
                  Saldo inicial siguiente apertura
                </span>
              </div>
            </div>

            {editReal !== "" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 10 }}>
                <div className="metric-card" style={{ padding: "8px 12px" }}>
                  <div className="metric-label">Diferencia</div>
                  <div style={{ fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: 14, marginTop: 2, color: editDif === 0 ? "var(--green)" : editDif > 0 ? "var(--blue)" : "var(--red)" }}>
                    {editDif > 0 ? "+" : ""}{fmt(editDif ?? 0)}
                  </div>
                </div>
                <div className="metric-card" style={{ padding: "8px 12px" }}>
                  <div className="metric-label">Saldo siguiente apertura</div>
                  <div style={{ fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: 14, marginTop: 2, color: "var(--green)" }}>{fmt(editSaldo ?? 0)}</div>
                </div>
                <div className="metric-card" style={{ padding: "8px 12px" }}>
                  <div className="metric-label">Total a Tesorería</div>
                  <div style={{ fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: 14, marginTop: 2, color: "var(--accent2)" }}>
                    {fmt(editRetiroNum + (cierre.totalTarjeta || 0) + (cierre.totalTransf || 0) + (cierre.totalCheque || 0) + (cierre.totalMpago || 0))}
                  </div>
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}>
              <button className="btn btn-primary btn-sm" onClick={guardar} disabled={!canSave}>
                <Icon name="check" size={13} /> Guardar cambios
              </button>
              <button className="btn btn-ghost btn-sm" onClick={cancelarEdicion}>Cancelar</button>
              {guardado && (
                <span style={{ fontSize: 12, color: "var(--green)", display: "flex", alignItems: "center", gap: 4 }}>
                  <Icon name="check" size={12} color="var(--green)" /> Guardado
                </span>
              )}
            </div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
          <div className="cierre-box">
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 10 }}>Ventas por medio de pago</div>
            <div style={{ background: "var(--bg4)", border: "1px solid var(--border)", borderRadius: 6, overflow: "hidden" }}>
              <table style={{ width: "100%" }}>
                <thead><tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <th style={{ padding: "6px 10px", fontSize: 10, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".05em", textAlign: "left" }}>Tipo</th>
                  <th style={{ padding: "6px 10px", fontSize: 10, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".05em", textAlign: "right" }}>Importe</th>
                </tr></thead>
                <tbody>
                  {[
                    { label: "Efectivo",       val: cierre.totalEfectivo,     color: "var(--green)" },
                    { label: "Tarjeta",        val: cierre.totalTarjeta  || 0 },
                    { label: "Transferencia",  val: cierre.totalTransf   || 0 },
                    { label: "Cheque",         val: cierre.totalCheque   || 0 },
                    { label: "Mercado Pago",   val: cierre.totalMpago    || 0 },
                    { label: "Cta. Corriente", val: cierre.totalCtaCte   || 0, color: "var(--amber)" },
                  ].map((r, i) => (
                    <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "7px 10px", fontSize: 12, color: r.color || "var(--text2)" }}>{r.label}</td>
                      <td style={{ padding: "7px 10px", fontSize: 12, textAlign: "right", fontWeight: 600, color: r.color || (r.val > 0 ? "var(--text1)" : "var(--text3)"), fontFamily: "var(--font-mono)" }}>{fmt(r.val)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr style={{ borderTop: "1px solid var(--border2)", background: "var(--bg3)" }}>
                  <td style={{ padding: "8px 10px", fontSize: 12, fontWeight: 600, color: "var(--text1)" }}>Total rendición</td>
                  <td style={{ padding: "8px 10px", textAlign: "right", fontSize: 13, fontWeight: 700, color: "var(--accent2)", fontFamily: "var(--font-mono)" }}>
                    {fmt((cierre.totalEfectivo || 0) + (cierre.totalTarjeta || 0) + (cierre.totalTransf || 0) + (cierre.totalCheque || 0) + (cierre.totalMpago || 0) + (cierre.totalCtaCte || 0))}
                  </td>
                </tr></tfoot>
              </table>
            </div>
          </div>

          <div className="cierre-box">
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 10 }}>Cuadre de efectivo</div>
            <div className="total-line sub"><span>Inicio de caja</span><span>{fmt(cierre.inicio)}</span></div>
            <div className="total-line sub"><span>+ Efectivo cobrado</span><span style={{ color: "var(--green)" }}>+{fmt(cierre.totalEfectivo)}</span></div>
            <div className="total-line sub"><span>− Retiros ({(cierre.retiros || []).length})</span><span style={{ color: "var(--red)" }}>−{fmt(cierre.totalRetiros || 0)}</span></div>
            <div style={{ height: 1, background: "var(--border)", margin: "8px 0" }} />
            <div className="total-line sub"><span>Esperado en caja</span><span>{fmt(cierre.esperado)}</span></div>
            <div className="total-line sub"><span>Real contado</span><span>{fmt(cierre.real)}</span></div>
            <div style={{ height: 1, background: "var(--border)", margin: "8px 0" }} />
            <div className="total-line">
              <span style={{ fontWeight: 600 }}>Diferencia</span>
              <span style={{ fontWeight: 700, fontSize: 15, color: cierre.diferencia === 0 ? "var(--green)" : cierre.diferencia > 0 ? "var(--blue)" : "var(--red)" }}>
                {cierre.diferencia > 0 ? "+" : ""}{fmt(cierre.diferencia)}
                {" "}<span style={{ fontSize: 12, fontWeight: 400 }}>{cierre.diferencia === 0 ? "✓ Sin diferencia" : cierre.diferencia > 0 ? "(sobrante)" : "(faltante)"}</span>
              </span>
            </div>
            {cierre.saldoInicial != null && (
              <>
                <div style={{ height: 1, background: "var(--border)", margin: "8px 0" }} />
                <div className="total-line sub"><span style={{ color: "var(--text3)" }}>Efectivo retirado</span><span style={{ color: "var(--red)" }}>−{fmt(cierre.retiroFinalEfectivo || 0)}</span></div>
                <div className="total-line sub" style={{ fontWeight: 600 }}><span>Saldo dejado en caja</span><span style={{ color: "var(--green)" }}>{fmt(cierre.saldoInicial)}</span></div>
              </>
            )}
          </div>
        </div>

        {(cierre.totalCambiosIngreso > 0 || cierre.totalCambiosEgreso > 0 || cierre.creditosCtaCte > 0) && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
              Cambios de artículo · ya incluido en ventas por medio de pago
            </div>
            <div className="cierre-box">
              {cierre.totalCambiosIngreso > 0 && (
                <div className="total-line sub">
                  <span>Diferencia cobrada (Nota de Débito)</span>
                  <span style={{ color: "var(--green)" }}>+{fmt(cierre.totalCambiosIngreso)}</span>
                </div>
              )}
              {cierre.totalCambiosEgreso > 0 && (
                <div className="total-line sub">
                  <span>Devuelto al cliente (Nota de Crédito)</span>
                  <span style={{ color: "var(--red)" }}>−{fmt(cierre.totalCambiosEgreso)}</span>
                </div>
              )}
              {cierre.creditosCtaCte > 0 && (
                <div className="total-line sub">
                  <span style={{ color: "var(--amber)" }}>Acreditado en cta. cte. (Nota de Crédito)</span>
                  <span style={{ color: "var(--amber)" }}>−{fmt(cierre.creditosCtaCte)}</span>
                </div>
              )}
              {(cierre.totalAnulaciones || 0) > 0 && (
                <div className="total-line sub">
                  <span style={{ color: "var(--red)" }}>Ventas anuladas ({(cierre.anulacionesDia || []).length})</span>
                  <span style={{ color: "var(--red)" }}>−{fmt(cierre.totalAnulaciones)}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {(cierre.anulacionesDia || []).length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--red)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
              Ventas anuladas ({cierre.anulacionesDia.length})
            </div>
            <div style={{ background: "var(--bg3)", borderRadius: 8, overflow: "hidden", border: "1px solid rgba(242,107,91,0.25)" }}>
              {cierre.anulacionesDia.map((a, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", padding: "8px 12px", borderBottom: "1px solid var(--border)", gap: 8 }}>
                  <span style={{ fontSize: 12, color: "var(--text3)", minWidth: 55, flexShrink: 0 }}>{a.hora}</span>
                  <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: 4, background: "rgba(242,107,91,0.1)", color: "var(--red)", border: "1px solid rgba(242,107,91,0.2)", whiteSpace: "nowrap", flexShrink: 0 }}>
                    #{a.ventaId}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: "var(--text2)" }}>{a.cliente}</div>
                    <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>
                      {a.usuario} · {a.motivo}
                    </div>
                  </div>
                  <span style={{ color: "var(--red)", fontWeight: 600, fontSize: 13, flexShrink: 0 }}>−{fmt(a.total)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(cierre.retiros || []).length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Retiros registrados</div>
            <div style={{ background: "var(--bg3)", borderRadius: 8, overflow: "hidden", border: "1px solid var(--border)" }}>
              {cierre.retiros.map((r, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", padding: "8px 12px", borderBottom: "1px solid var(--border)", gap: 8 }}>
                  <span style={{ fontSize: 12, color: "var(--text3)", minWidth: 55 }}>{r.hora}</span>
                  {r.cuentaContable && (
                    <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: 4, background: "rgba(242,107,91,0.1)", color: "var(--red)", border: "1px solid rgba(242,107,91,0.2)" }}>{r.cuentaContable}</span>
                  )}
                  <span style={{ flex: 1, fontSize: 13, color: "var(--text2)" }}>{r.motivo}</span>
                  <span style={{ color: "var(--red)", fontWeight: 600, fontSize: 13 }}>−{fmt(r.monto)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(cierre.comprobantes || []).length > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Comprobantes emitidos</div>
            <div style={{ background: "var(--bg3)", borderRadius: 8, overflow: "hidden", border: "1px solid var(--border)" }}>
              {cierre.comprobantes.map((r, i) => {
                const st = BADGE_TIPO[r.tipo] || {};
                return (
                  <div key={i} style={{ display: "flex", alignItems: "center", padding: "8px 12px", borderBottom: "1px solid var(--border)", gap: 8 }}>
                    <span style={{ fontSize: 12, color: "var(--text3)", minWidth: 55 }}>{r.hora}</span>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 7px", borderRadius: 4, background: st.bg, color: st.color, border: `1px solid ${st.border}`, whiteSpace: "nowrap" }}>{r.tipo}</span>
                    <span style={{ fontSize: 12, color: "var(--text3)", minWidth: 65, fontFamily: "var(--font-mono)" }}>{r.numero}</span>
                    <span style={{ flex: 1, fontSize: 13, color: "var(--text2)" }}>{r.cliente}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: st.color, fontFamily: "var(--font-mono)" }}>{fmt(r.monto)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── PAGE: CAJA ────────────────────────────────────────────────────────────────
export default function PageCaja({ caja, setCaja, ventas, recibos, setRecibos, clientes, pagosCtaCte, setPagosCtaCte, tesoreria, setTesoreria, cambiosArticulo, anulaciones = [], historialCierres = [], setHistorialCierres, usuarioActivo }) {
  const [cierreReal,       setCierreReal]       = useState("");
  const [inicioCaja,       setInicioCaja]       = useState("");
  const [editandoInicio,   setEditandoInicio]   = useState(false);
  const [nuevoInicio,      setNuevoInicio]      = useState("");
  const [modalRetiro,      setModalRetiro]      = useState(false);
  const [modalComprobante, setModalComprobante] = useState(null);
  const [showDesglose,         setShowDesglose]         = useState(false);
  const [activeTab,            setActiveTab]            = useState("caja");
  const [retiroFinalEfectivo,  setRetiroFinalEfectivo]  = useState("");
  const [showUltimoCierre,     setShowUltimoCierre]     = useState(false);
  const [mainTab,              setMainTab]              = useState("dia");
  const [verDetalleCierre,     setVerDetalleCierre]     = useState(null);

  // Filtros historial
  const [hFDesde, setHFDesde] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [hFHasta,  setHFHasta]  = useState(today());
  const [hBuscar,  setHBuscar]  = useState("");

  // ── Migración: ultimoCierre → historialCierres ────────────────────────────
  useEffect(() => {
    if (!caja.ultimoCierre) return;
    if ((historialCierres || []).length > 0) return;
    if (typeof setHistorialCierres !== "function") return;
    setHistorialCierres([{
      id: 1,
      numero: "C-0001",
      fecha: caja.ultimoCierre.fecha || today(),
      horaApertura: "—",
      horaCierre: caja.ultimoCierre.hora || "—",
      usuario: "—",
      ventas: 0,
      totalVendido: 0,
      inicio: caja.ultimoCierre.inicio || 0,
      totalEfectivo: caja.ultimoCierre.totalEfectivo || 0,
      totalTarjeta:  caja.ultimoCierre.totalTarjeta  || 0,
      totalTransf:   caja.ultimoCierre.totalTransf   || 0,
      totalCheque:   caja.ultimoCierre.totalCheque   || 0,
      totalMpago:    caja.ultimoCierre.totalMpago    || 0,
      totalCtaCte:   caja.ultimoCierre.totalCtaCte   || 0,
      retiros:       caja.ultimoCierre.retiros        || [],
      totalRetiros:  caja.ultimoCierre.totalRetiros   || 0,
      esperado:      caja.ultimoCierre.esperado        || 0,
      real:          caja.ultimoCierre.real            || 0,
      diferencia:    caja.ultimoCierre.diferencia      || 0,
      detalle:       caja.ultimoCierre,
    }]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Vinculación cierre ↔ Tesorería ──────────────────────────────────────────
  const tesoreriaCierre = caja.ultimoCierre
    ? (tesoreria || []).find(t =>
        (caja.ultimoCierre.cierreId && t.cierreId === caja.ultimoCierre.cierreId) ||
        (!caja.ultimoCierre.cierreId && t.fecha === caja.ultimoCierre.fecha && t.hora === caja.ultimoCierre.hora)
      )
    : null;
  const ultimoCierreLocked = tesoreriaCierre?.estado === "en_caja_mayor";

  const onSaveUltimoCierre = (nuevoCierre) => {
    setCaja(prev => ({ ...prev, ultimoCierre: nuevoCierre }));
    if (tesoreriaCierre && typeof setTesoreria === "function") {
      const retiroEf = nuevoCierre.retiroFinalEfectivo || 0;
      const totalTesoreria = retiroEf + (nuevoCierre.totalTarjeta || 0) + (nuevoCierre.totalTransf || 0) + (nuevoCierre.totalCheque || 0) + (nuevoCierre.totalMpago || 0);
      setTesoreria(prev => prev.map(t => t.id === tesoreriaCierre.id
        ? { ...t, montoEfectivo: retiroEf, monto: totalTesoreria, diferencia: nuevoCierre.diferencia, saldoInicial: nuevoCierre.saldoInicial, detalle: nuevoCierre }
        : t
      ));
    }
  };

  // ── Ventas del día por medio de pago (considera ventas con pago dividido) ───
  const ventasHoy       = ventas.filter(v => v.fecha === today());
  const ventasEfectivo = totalPorFormaPago(ventasHoy, "Efectivo");
  const ventasTransf   = totalPorFormaPago(ventasHoy, "Transferencia");
  const ventasTarjeta  = totalPorFormaPago(ventasHoy, "Tarjeta Débito") + totalPorFormaPago(ventasHoy, "Tarjeta Crédito");
  const ventasCheque   = totalPorFormaPago(ventasHoy, "Cheque");
  const ventasMpago    = totalPorFormaPago(ventasHoy, "Mercado Pago");
  const totalCtaCte    = totalPorFormaPago(ventasHoy, "Cuenta Corriente");

  // ── Cobros de cta cte (Recibos del día) ──────────────────────────────────────
  const recibosDia        = (recibos || []).filter(r => r.fecha === today() && (!r.sessionId || r.sessionId === caja.sessionId));
  const recibosIngresoDia = recibosDia.filter(r => r.tipo === "Recibo");
  const cobrosEfectivo = recibosIngresoDia.filter(r => r.formaPago === "Efectivo").reduce((a, r) => a + r.monto, 0);
  const cobrosTransf   = recibosIngresoDia.filter(r => r.formaPago === "Transferencia").reduce((a, r) => a + r.monto, 0);
  const cobrosTarjeta  = recibosIngresoDia.filter(r => r.formaPago === "Tarjeta Débito" || r.formaPago === "Tarjeta Crédito").reduce((a, r) => a + r.monto, 0);
  const cobrosCheque   = recibosIngresoDia.filter(r => r.formaPago === "Cheque").reduce((a, r) => a + r.monto, 0);
  const cobrosMpago    = recibosIngresoDia.filter(r => r.formaPago === "Mercado Pago").reduce((a, r) => a + r.monto, 0);
  const totalCobros    = cobrosEfectivo + cobrosTransf + cobrosTarjeta + cobrosCheque + cobrosMpago;

  // ── Cambios de artículo del día (notas de débito = ingreso, notas de crédito = egreso) ──
  const cambiosDia = (cambiosArticulo || []).filter(c => c.fecha === today() && c.estado !== "anulada");

  // Notas de débito: el cliente pagó una diferencia → ingresa efectivamente a caja por su medio de pago
  const debitosEfectivo = cambiosDia.filter(c => c.diferencia > 0 && c.formaPagoDif === "Efectivo").reduce((a, c) => a + c.diferencia, 0);
  const debitosTransf   = cambiosDia.filter(c => c.diferencia > 0 && c.formaPagoDif === "Transferencia").reduce((a, c) => a + c.diferencia, 0);
  const debitosTarjeta  = cambiosDia.filter(c => c.diferencia > 0 && (c.formaPagoDif === "Tarjeta Débito" || c.formaPagoDif === "Tarjeta Crédito")).reduce((a, c) => a + c.diferencia, 0);
  const debitosCheque   = cambiosDia.filter(c => c.diferencia > 0 && c.formaPagoDif === "Cheque").reduce((a, c) => a + c.diferencia, 0);
  const debitosMpago    = cambiosDia.filter(c => c.diferencia > 0 && c.formaPagoDif === "Mercado Pago").reduce((a, c) => a + c.diferencia, 0);

  // Notas de crédito devueltas en mano (efectivo/transferencia/tarjeta/etc.) → salen de caja por ese medio
  const creditosEfectivo = cambiosDia.filter(c => c.diferencia < 0 && c.formaPagoDif === "Efectivo").reduce((a, c) => a + Math.abs(c.diferencia), 0);
  const creditosTransf   = cambiosDia.filter(c => c.diferencia < 0 && c.formaPagoDif === "Transferencia").reduce((a, c) => a + Math.abs(c.diferencia), 0);
  const creditosTarjeta  = cambiosDia.filter(c => c.diferencia < 0 && (c.formaPagoDif === "Tarjeta Débito" || c.formaPagoDif === "Tarjeta Crédito")).reduce((a, c) => a + Math.abs(c.diferencia), 0);
  const creditosCheque   = cambiosDia.filter(c => c.diferencia < 0 && c.formaPagoDif === "Cheque").reduce((a, c) => a + Math.abs(c.diferencia), 0);
  const creditosMpago    = cambiosDia.filter(c => c.diferencia < 0 && c.formaPagoDif === "Mercado Pago").reduce((a, c) => a + Math.abs(c.diferencia), 0);
  // Notas de crédito acreditadas en cuenta corriente del cliente → no afectan caja, se ven en su saldo
  const creditosCtaCte   = cambiosDia.filter(c => c.diferencia < 0 && c.formaPagoDif === "Cuenta Corriente").reduce((a, c) => a + Math.abs(c.diferencia), 0);

  const totalCambiosIngreso = debitosEfectivo + debitosTransf + debitosTarjeta + debitosCheque + debitosMpago;
  const totalCambiosEgreso  = creditosEfectivo + creditosTransf + creditosTarjeta + creditosCheque + creditosMpago;

  // ── Anulaciones del día (egresan del medio de pago original) ─────────────────
  const anulacionesDia = (anulaciones || []).filter(a => a.fecha === today());
  const pagosPorForma  = (forma) =>
    anulacionesDia.flatMap(a => a.pagos || []).filter(p => p.formaPago === forma).reduce((s, p) => s + p.monto, 0);
  const anulEfectivo = pagosPorForma("Efectivo");
  const anulTransf   = pagosPorForma("Transferencia");
  const anulTarjeta  = pagosPorForma("Tarjeta Débito") + pagosPorForma("Tarjeta Crédito");
  const anulCheque   = pagosPorForma("Cheque");
  const anulMpago    = pagosPorForma("Mercado Pago");
  const anulCtaCte   = pagosPorForma("Cuenta Corriente");
  const totalAnulaciones = anulEfectivo + anulTransf + anulTarjeta + anulCheque + anulMpago + anulCtaCte;

  // ── Combinados (ventas + cobros cta cte + cambios de artículo − anulaciones) ─
  const totalEfectivo = ventasEfectivo + cobrosEfectivo + debitosEfectivo - creditosEfectivo - anulEfectivo;
  const totalTransf   = ventasTransf   + cobrosTransf   + debitosTransf   - creditosTransf   - anulTransf;
  const totalTarjeta  = ventasTarjeta  + cobrosTarjeta  + debitosTarjeta  - creditosTarjeta  - anulTarjeta;
  const totalCheque   = ventasCheque   + cobrosCheque   + debitosCheque   - creditosCheque   - anulCheque;
  const totalMpago    = ventasMpago    + cobrosMpago    + debitosMpago    - creditosMpago    - anulMpago;

  const totalRetiros     = (caja.retiros || []).reduce((a, r) => a + r.monto, 0);
  const esperadoEfectivo = (caja.inicio || 0) + totalEfectivo - totalRetiros;
  const diferencia       = cierreReal ? (parseFloat(cierreReal) - esperadoEfectivo) : null;

  // ── Retiro de cierre ──────────────────────────────────────────────────────────
  const retiroEfNum        = parseFloat(retiroFinalEfectivo) || 0;
  const saldoInicialSig    = cierreReal !== "" ? Math.max(0, (parseFloat(cierreReal) || 0) - retiroEfNum) : null;
  const totalParaTesoreria = retiroEfNum + totalTarjeta + totalTransf + totalCheque + totalMpago;

  const nextNumero = (tipo) => {
    const prefix = tipo === "Recibo" ? "R" : tipo === "Nota de Crédito" ? "NC" : "ND";
    const count = (recibos || []).filter(r => r.tipo === tipo).length + 1;
    return `${prefix}-${String(count).padStart(4, "0")}`;
  };

  const abrirCaja = () => {
    const monto = parseFloat(inicioCaja);
    if (isNaN(monto) || monto < 0) { alert("Ingresá un monto válido"); return; }
    setCaja({ abierta: true, inicio: monto, sessionId: uid(), horaApertura: new Date().toLocaleTimeString(), retiros: [], ultimoCierre: caja.ultimoCierre });
    setInicioCaja("");
  };

  const abrirCajaDesdeUltimoCierre = () => {
    const inicio = caja.ultimoCierre.saldoInicial ?? caja.ultimoCierre.real;
    setCaja(prev => ({ abierta: true, inicio, sessionId: uid(), horaApertura: new Date().toLocaleTimeString(), retiros: [], ultimoCierre: prev.ultimoCierre }));
  };

  const guardarInicio = () => {
    const monto = parseFloat(nuevoInicio);
    if (isNaN(monto) || monto < 0) { alert("Monto inválido"); return; }
    setCaja(prev => ({ ...prev, inicio: monto }));
    setEditandoInicio(false);
    setNuevoInicio("");
  };

  const agregarRetiro = ({ monto, cuentaContable, motivo }) => {
    setCaja(prev => ({
      ...prev,
      retiros: [...(prev.retiros || []), {
        id: Date.now(), monto, motivo, cuentaContable,
        hora: new Date().toLocaleTimeString(),
      }]
    }));
    setModalRetiro(false);
  };

  const eliminarRetiro = (id) => {
    setCaja(prev => ({ ...prev, retiros: prev.retiros.filter(r => r.id !== id) }));
  };

  const emitirComprobante = (data) => {
    const dataConSession = { ...data, sessionId: caja.sessionId };
    setRecibos(prev => [...(prev || []), dataConSession]);
    // Si es Recibo con ventas de cta cte seleccionadas → crear pagosCtaCte vinculados
    if (data.tipo === "Recibo" && data.ventasSeleccionadas?.length > 0) {
      const now = Date.now();
      const nuevos = data.ventasSeleccionadas.map((vs, i) => ({
        id: now + i,
        clienteId: data.clienteId,
        ventaId: vs.ventaId,
        reciboId: data.id,
        fecha: data.fecha,
        monto: vs.montoAbonado,
        observacion: `${data.numero} · ${data.concepto}`,
      }));
      setPagosCtaCte(prev => [...(prev || []), ...nuevos]);
    }
    if (modalComprobante) setModalComprobante(null);
  };

  const cerrarCaja = () => {
    const real = parseFloat(cierreReal);
    if (isNaN(real)) { alert("Ingresá el monto real en caja"); return; }
    const diff = real - esperadoEfectivo;
    const saldoInicial = Math.max(0, real - retiroEfNum);
    const cierreId = uid();
    const cierreData = {
      cierreId,
      fecha: today(), hora: new Date().toLocaleTimeString(),
      inicio: caja.inicio,
      totalEfectivo, totalTransf, totalTarjeta, totalCheque, totalMpago, totalCtaCte,
      ventasEfectivo, ventasTransf, ventasTarjeta, ventasCheque, ventasMpago,
      cobrosEfectivo, cobrosTransf, cobrosTarjeta, cobrosCheque, cobrosMpago, totalCobros,
      totalCambiosIngreso, totalCambiosEgreso, creditosCtaCte,
      totalAnulaciones, anulEfectivo, anulTransf, anulTarjeta, anulCheque, anulMpago, anulCtaCte,
      anulacionesDia,
      retiros: caja.retiros || [], totalRetiros,
      esperado: esperadoEfectivo, real, diferencia: diff,
      retiroFinalEfectivo: retiroEfNum,
      saldoInicial,
      comprobantes: recibosDia,
    };
    setCaja(prev => ({ ...prev, abierta: false, ultimoCierre: cierreData }));
    if (typeof setTesoreria === "function") {
      setTesoreria(prev => [...(prev || []), {
        id: uid(), cierreId, tipo: "Cierre de Caja",
        fecha: today(), hora: new Date().toLocaleTimeString(),
        montoEfectivo: retiroEfNum,
        montoTarjeta: totalTarjeta, montoTransf: totalTransf,
        montoCheque: totalCheque, montoMpago: totalMpago,
        monto: totalParaTesoreria, diferencia: diff,
        saldoInicial, estado: "pendiente",
        detalle: cierreData,
      }]);
    }
    // ── Historial de cierres ──
    if (typeof setHistorialCierres === "function") {
      const nroActual = (historialCierres || []).length + 1;
      const ventasHoyCerradas = (ventas || []).filter(v => v.fecha === today() && v.estado !== "anulada");
      setHistorialCierres(prev => [...(prev || []), {
        id: nroActual,
        numero: `C-${String(nroActual).padStart(4, "0")}`,
        fecha: today(),
        horaApertura: caja.horaApertura || "—",
        horaCierre: new Date().toLocaleTimeString(),
        usuario: usuarioActivo?.nombre || "—",
        ventas: ventasHoyCerradas.length,
        totalVendido: ventasHoyCerradas.reduce((a, v) => a + (v.total || 0), 0),
        inicio: caja.inicio,
        totalEfectivo, totalTarjeta, totalTransf, totalCheque, totalMpago, totalCtaCte,
        retiros: caja.retiros || [],
        totalRetiros,
        esperado: esperadoEfectivo,
        real,
        diferencia: diff,
        detalle: cierreData,
      }]);
    }
    setCierreReal("");
    setRetiroFinalEfectivo("");
    setActiveTab("caja");
  };

  // ── Historial: filtros ────────────────────────────────────────────────────
  const histFiltrados = (historialCierres || [])
    .filter(c => {
      if (hFDesde && c.fecha < hFDesde) return false;
      if (hFHasta && c.fecha > hFHasta) return false;
      if (hBuscar.trim()) {
        const q = hBuscar.trim().toLowerCase();
        return (c.numero || "").toLowerCase().includes(q) ||
               (c.usuario || "").toLowerCase().includes(q);
      }
      return true;
    })
    .slice().sort((a, b) => b.id - a.id);

  const histSumaDif    = histFiltrados.reduce((a, c) => a + (c.diferencia || 0), 0);
  const histSumaVentas = histFiltrados.reduce((a, c) => a + (c.totalVendido || 0), 0);
  const histPromDiario = histFiltrados.length > 0 ? histSumaVentas / histFiltrados.length : 0;

  const histExportCSV = () => {
    const headers = ["N° Cierre","Fecha","Usuario","Ventas","Total Vendido","Esperado","Real","Diferencia"];
    const rows = histFiltrados.map(c => [
      c.numero, c.fecha, c.usuario || "—", c.ventas || 0,
      (c.totalVendido || 0).toFixed(2), (c.esperado || 0).toFixed(2),
      (c.real || 0).toFixed(2), (c.diferencia || 0).toFixed(2),
    ].join(","));
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `cierres-${hFDesde || "inicio"}-${hFHasta || "hoy"}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div style={{ maxWidth: 1100 }}>

      {/* ── Modales ── */}
      {modalRetiro && (
        <ModalRetiro
          disponible={esperadoEfectivo}
          onClose={() => setModalRetiro(false)}
          onConfirm={agregarRetiro}
        />
      )}
      {showDesglose && (
        <ModalDesglose
          ventasEf={ventasEfectivo} ventasTr={ventasTransf} ventasTa={ventasTarjeta}
          ventasCh={ventasCheque}   ventasMp={ventasMpago}
          cobrosEf={cobrosEfectivo} cobrosTr={cobrosTransf} cobrosTa={cobrosTarjeta}
          cobrosCh={cobrosCheque}   cobrosMp={cobrosMpago}
          totalCtaCte={totalCtaCte}
          onClose={() => setShowDesglose(false)}
        />
      )}

      {modalComprobante && (
        <ModalComprobante
          tipo={modalComprobante}
          numero={nextNumero(modalComprobante)}
          clientes={clientes || []}
          ventas={ventas || []}
          pagosCtaCte={pagosCtaCte || []}
          onClose={() => setModalComprobante(null)}
          onConfirm={emitirComprobante}
        />
      )}

      {/* ── Status bar ── */}
      <div className={`caja-status ${caja.abierta ? "caja-open" : "caja-closed"}`}>
        <div className="caja-dot" />
        <div style={{ flex: 1 }}>
          <span style={{ fontWeight: 600, color: "var(--text1)" }}>
            Caja {caja.abierta ? "abierta" : "cerrada"}
          </span>
          {caja.abierta && !editandoInicio && (
            <span style={{ fontSize: 12, color: "var(--text3)", marginLeft: 10 }}>
              Apertura: {caja.horaApertura} · Inicio: {fmt(caja.inicio)}
            </span>
          )}
          {caja.abierta && editandoInicio && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, marginLeft: 10 }}>
              <input className="form-input" type="number"
                style={{ width: 110, padding: "3px 8px", fontSize: 12 }}
                value={nuevoInicio} onChange={e => setNuevoInicio(e.target.value)}
                placeholder={String(caja.inicio)} autoFocus />
              <button className="btn btn-sm btn-success" onClick={guardarInicio}>Guardar</button>
              <button className="btn btn-sm btn-ghost" onClick={() => setEditandoInicio(false)}>Cancelar</button>
            </span>
          )}
        </div>
        {caja.abierta && !editandoInicio && (
          <button className="btn btn-sm btn-ghost" style={{ fontSize: 11 }}
            onClick={() => { setNuevoInicio(String(caja.inicio)); setEditandoInicio(true); }}>
            Modificar inicio
          </button>
        )}
        {caja.abierta
          ? <Icon name="unlock" size={16} color="var(--green)" />
          : <Icon name="lock"   size={16} color="var(--red)" />}
      </div>

      {/* ── Main tabs ── */}
      <div style={{ display: "flex", gap: 4, marginBottom: 16, background: "var(--bg2)", borderRadius: 10, padding: 4 }}>
        {[
          { id: "dia",       label: "Caja del día",         icon: "cash"    },
          { id: "historial", label: "Historial de cierres", icon: "receipt" },
        ].map(tab => (
          <button key={tab.id}
            className={`btn btn-sm ${mainTab === tab.id ? "btn-primary" : "btn-ghost"}`}
            style={{ flex: 1, justifyContent: "center", borderRadius: 7 }}
            onClick={() => setMainTab(tab.id)}>
            <Icon name={tab.icon} size={13} /> {tab.label}
            {tab.id === "historial" && (historialCierres || []).length > 0 && (
              <span style={{ marginLeft: 4, fontSize: 10, padding: "1px 6px", borderRadius: 10,
                background: mainTab === "historial" ? "rgba(255,255,255,0.2)" : "var(--bg3)",
                color: mainTab === "historial" ? "inherit" : "var(--text3)" }}>
                {(historialCierres || []).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {mainTab === "dia" && (<>
      {/* ── Abrir caja ── */}
      {!caja.abierta && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-title">Abrir caja</div>
          {caja.ultimoCierre ? (
            <>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text3)", marginBottom: 4 }}>Saldo dejado en el cierre anterior · {caja.ultimoCierre.fecha}</div>
                  <div style={{ fontFamily: "var(--font-mono)", fontSize: 22, fontWeight: 700, color: "var(--green)" }}>{fmt(caja.ultimoCierre.saldoInicial ?? caja.ultimoCierre.real)}</div>
                </div>
                <Icon name="cash" size={28} color="var(--green)" />
              </div>
              <p style={{ fontSize: 12, color: "var(--text3)", margin: "0 0 14px" }}>
                El monto inicial queda fijado al saldo dejado en el cierre anterior. Para corregir diferencias usá el módulo Tesorería.
              </p>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button className="btn btn-success" onClick={abrirCajaDesdeUltimoCierre}>
                  <Icon name="unlock" size={14} /> Abrir caja · {fmt(caja.ultimoCierre.saldoInicial ?? caja.ultimoCierre.real)}
                </button>
                <button className="btn btn-ghost btn-sm" style={{ fontSize: 11 }} onClick={() => setShowUltimoCierre(true)}>
                  <Icon name="eye" size={13} /> Ver reporte
                </button>
              </div>
            </>
          ) : (
            <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">Efectivo inicial en caja</label>
                <input className="form-input" type="number" placeholder="Ej: 5000"
                  value={inicioCaja} onChange={e => setInicioCaja(e.target.value)} />
              </div>
              <button className="btn btn-success" onClick={abrirCaja}>
                <Icon name="unlock" size={14} /> Abrir caja
              </button>
            </div>
          )}
        </div>
      )}

      {caja.abierta && (
        <>
          {/* ── Tabs ── */}
          <div style={{ display: "flex", gap: 4, marginBottom: 16, background: "var(--bg2)", borderRadius: 10, padding: 4 }}>
            {[
              { id: "caja",         label: "Caja y Retiros", icon: "cash"    },
              { id: "recibos",      label: "Recibos",        icon: "receipt" },
              { id: "comprobantes", label: "Comprobantes",   icon: "tag"     },
            ].map(tab => (
              <button key={tab.id}
                className={`btn btn-sm ${activeTab === tab.id ? "btn-primary" : "btn-ghost"}`}
                style={{ flex: 1, justifyContent: "center", borderRadius: 7 }}
                onClick={() => setActiveTab(tab.id)}>
                <Icon name={tab.icon} size={13} /> {tab.label}
              </button>
            ))}
          </div>

          {/* ── Tab: Caja y Retiros ── */}
          {activeTab === "caja" && (<>
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
              <button className="btn btn-danger btn-sm" onClick={() => setModalRetiro(true)}>
                <Icon name="upload" size={14} /> Registrar Retiro
              </button>
            </div>

          {/* ── Movimientos del día + Cierre lado a lado ── */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>

            {/* Movimientos del día */}
            <div className="card" style={{ margin: 0 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                <div className="card-title" style={{ margin: 0 }}>Movimientos del día</div>
                <button className="btn btn-sm btn-ghost" style={{ fontSize: 11, gap: 5 }}
                  onClick={() => setShowDesglose(true)}>
                  <Icon name="chart" size={13} /> Ver desglose
                </button>
              </div>
              <div style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden", marginBottom: 14 }}>
                <table style={{ width: "100%" }}>
                  <thead>
                    <tr style={{ background: "var(--bg4)" }}>
                      <th style={{ padding: "7px 12px", textAlign: "left", fontSize: 10, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".05em" }}>Medio de pago</th>
                      <th style={{ padding: "7px 12px", textAlign: "right", fontSize: 10, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".05em" }}>Importe</th>
                      <th style={{ padding: "7px 12px", textAlign: "left", fontSize: 10, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".05em" }}>Obs.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* ── Sección: Ventas del día ── */}
                    <tr style={{ background: "var(--bg4)" }}>
                      <td colSpan={3} style={{ padding: "5px 12px 3px", fontSize: 9, fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".06em" }}>Ventas del día</td>
                    </tr>
                    {[
                      { label: "Efectivo",       val: ventasEfectivo, obs: "Ingresa a caja", warn: false },
                      { label: "Tarjeta",        val: ventasTarjeta,  obs: "Déb. + Cré.",    warn: false },
                      { label: "Transferencia",  val: ventasTransf,   obs: "",               warn: false },
                      { label: "Cheque",         val: ventasCheque,   obs: "",               warn: false },
                      { label: "Mercado Pago",   val: ventasMpago,    obs: "",               warn: false },
                      { label: "Cta. Corriente", val: totalCtaCte,    obs: "No a caja",      warn: true  },
                    ].map((row, i) => (
                      <tr key={i} style={{ borderTop: "1px solid var(--border)" }}>
                        <td style={{ padding: "8px 12px", fontSize: 12, color: row.warn ? "var(--amber)" : "var(--text2)", fontWeight: 500 }}>{row.label}</td>
                        <td style={{ padding: "8px 12px", textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: row.warn ? "var(--amber)" : row.val > 0 ? "var(--green)" : "var(--text3)" }}>{fmt(row.val)}</td>
                        <td style={{ padding: "8px 12px", fontSize: 10, color: "var(--text3)" }}>{row.obs}</td>
                      </tr>
                    ))}
                    {/* ── Sección: Cobros de Cta. Cte. ── */}
                    {totalCobros > 0 && (
                      <>
                        <tr style={{ background: "var(--bg4)", borderTop: "2px solid var(--border2)" }}>
                          <td colSpan={3} style={{ padding: "5px 12px 3px", fontSize: 9, fontWeight: 700, color: "var(--blue)", textTransform: "uppercase", letterSpacing: ".06em" }}>Cobros Cta. Cte.</td>
                        </tr>
                        {[
                          { label: "Efectivo",      val: cobrosEfectivo },
                          { label: "Tarjeta",       val: cobrosTarjeta  },
                          { label: "Transferencia", val: cobrosTransf   },
                          { label: "Cheque",        val: cobrosCheque   },
                          { label: "Mercado Pago",  val: cobrosMpago    },
                        ].filter(r => r.val > 0).map((row, i) => (
                          <tr key={i} style={{ borderTop: "1px solid var(--border)" }}>
                            <td style={{ padding: "8px 12px", fontSize: 12, color: "var(--text2)", fontWeight: 500 }}>{row.label}</td>
                            <td style={{ padding: "8px 12px", textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: "var(--blue)" }}>{fmt(row.val)}</td>
                            <td style={{ padding: "8px 12px", fontSize: 10, color: "var(--text3)" }}>Ingresa a caja</td>
                          </tr>
                        ))}
                      </>
                    )}
                    {/* ── Sección: Anulaciones del día ── */}
                    {totalAnulaciones > 0 && (
                      <>
                        <tr style={{ background: "var(--bg4)", borderTop: "2px solid var(--border2)" }}>
                          <td colSpan={3} style={{ padding: "5px 12px 3px", fontSize: 9, fontWeight: 700, color: "var(--red)", textTransform: "uppercase", letterSpacing: ".06em" }}>
                            Ventas anuladas ({anulacionesDia.length})
                          </td>
                        </tr>
                        {[
                          { label: "Efectivo",      val: anulEfectivo },
                          { label: "Tarjeta",       val: anulTarjeta  },
                          { label: "Transferencia", val: anulTransf   },
                          { label: "Cheque",        val: anulCheque   },
                          { label: "Mercado Pago",  val: anulMpago    },
                        ].filter(r => r.val > 0).map((row, i) => (
                          <tr key={`an-${i}`} style={{ borderTop: "1px solid var(--border)" }}>
                            <td style={{ padding: "8px 12px", fontSize: 12, color: "var(--red)", fontWeight: 500 }}>{row.label}</td>
                            <td style={{ padding: "8px 12px", textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: "var(--red)" }}>−{fmt(row.val)}</td>
                            <td style={{ padding: "8px 12px", fontSize: 10, color: "var(--text3)" }}>Devuelto / anulado</td>
                          </tr>
                        ))}
                        {anulCtaCte > 0 && (
                          <tr style={{ borderTop: "1px solid var(--border)" }}>
                            <td style={{ padding: "8px 12px", fontSize: 12, color: "var(--amber)", fontWeight: 500 }}>Cta. Cte. (anulada)</td>
                            <td style={{ padding: "8px 12px", textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: "var(--amber)" }}>−{fmt(anulCtaCte)}</td>
                            <td style={{ padding: "8px 12px", fontSize: 10, color: "var(--text3)" }}>Deuda cancelada</td>
                          </tr>
                        )}
                      </>
                    )}
                    {/* ── Sección: Cambios de artículo ── */}
                    {(totalCambiosIngreso > 0 || totalCambiosEgreso > 0 || creditosCtaCte > 0) && (
                      <>
                        <tr style={{ background: "var(--bg4)", borderTop: "2px solid var(--border2)" }}>
                          <td colSpan={3} style={{ padding: "5px 12px 3px", fontSize: 9, fontWeight: 700, color: "var(--accent2)", textTransform: "uppercase", letterSpacing: ".06em" }}>Cambios de artículo</td>
                        </tr>
                        {[
                          { label: "Efectivo (ND)",      val: debitosEfectivo },
                          { label: "Tarjeta (ND)",       val: debitosTarjeta  },
                          { label: "Transferencia (ND)", val: debitosTransf   },
                          { label: "Cheque (ND)",        val: debitosCheque   },
                          { label: "Mercado Pago (ND)",  val: debitosMpago    },
                        ].filter(r => r.val > 0).map((row, i) => (
                          <tr key={`nd-${i}`} style={{ borderTop: "1px solid var(--border)" }}>
                            <td style={{ padding: "8px 12px", fontSize: 12, color: "var(--text2)", fontWeight: 500 }}>{row.label}</td>
                            <td style={{ padding: "8px 12px", textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: "var(--green)" }}>+{fmt(row.val)}</td>
                            <td style={{ padding: "8px 12px", fontSize: 10, color: "var(--text3)" }}>Diferencia cobrada</td>
                          </tr>
                        ))}
                        {[
                          { label: "Efectivo (NC)",      val: creditosEfectivo },
                          { label: "Tarjeta (NC)",       val: creditosTarjeta  },
                          { label: "Transferencia (NC)", val: creditosTransf   },
                          { label: "Cheque (NC)",        val: creditosCheque   },
                          { label: "Mercado Pago (NC)",  val: creditosMpago    },
                        ].filter(r => r.val > 0).map((row, i) => (
                          <tr key={`nc-${i}`} style={{ borderTop: "1px solid var(--border)" }}>
                            <td style={{ padding: "8px 12px", fontSize: 12, color: "var(--amber)", fontWeight: 500 }}>{row.label}</td>
                            <td style={{ padding: "8px 12px", textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: "var(--red)" }}>−{fmt(row.val)}</td>
                            <td style={{ padding: "8px 12px", fontSize: 10, color: "var(--text3)" }}>Devuelto al cliente</td>
                          </tr>
                        ))}
                        {creditosCtaCte > 0 && (
                          <tr style={{ borderTop: "1px solid var(--border)" }}>
                            <td style={{ padding: "8px 12px", fontSize: 12, color: "var(--amber)", fontWeight: 500 }}>Cta. Corriente (NC)</td>
                            <td style={{ padding: "8px 12px", textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: "var(--amber)" }}>−{fmt(creditosCtaCte)}</td>
                            <td style={{ padding: "8px 12px", fontSize: 10, color: "var(--text3)" }}>No a caja — saldo cliente</td>
                          </tr>
                        )}
                      </>
                    )}
                  </tbody>
                  <tfoot>
                    <tr style={{ borderTop: "2px solid var(--border2)", background: "var(--bg4)" }}>
                      <td style={{ padding: "9px 12px", fontSize: 12, fontWeight: 600, color: "var(--text1)" }}>Total</td>
                      <td style={{ padding: "9px 12px", textAlign: "right", fontSize: 14, fontWeight: 700, color: "var(--accent2)", fontFamily: "var(--font-mono)" }}>
                        {fmt(ventasEfectivo + ventasTarjeta + ventasTransf + ventasCheque + ventasMpago + totalCtaCte + totalCobros + totalCambiosIngreso - totalCambiosEgreso - totalAnulaciones)}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Lista de retiros */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontWeight: 600, fontSize: 11, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em" }}>
                  Retiros
                </span>
                <span style={{ fontSize: 11, color: "var(--text3)" }}>
                  Disp.: <strong style={{ color: esperadoEfectivo < 0 ? "var(--red)" : "var(--text1)" }}>{fmt(esperadoEfectivo)}</strong>
                </span>
              </div>

              {(caja.retiros || []).length > 0 ? (
                <div style={{ background: "var(--bg3)", borderRadius: 8, overflow: "hidden", border: "1px solid var(--border)" }}>
                  {caja.retiros.map(r => (
                    <div key={r.id} style={{ display: "flex", alignItems: "center", padding: "7px 10px", borderBottom: "1px solid var(--border)", gap: 7 }}>
                      <span style={{ fontSize: 11, color: "var(--text3)", minWidth: 50 }}>{r.hora}</span>
                      {r.cuentaContable && (
                        <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: "rgba(242,107,91,0.1)", color: "var(--red)", border: "1px solid rgba(242,107,91,0.2)", whiteSpace: "nowrap" }}>
                          {r.cuentaContable}
                        </span>
                      )}
                      <span style={{ flex: 1, fontSize: 12, color: "var(--text2)" }}>{r.motivo}</span>
                      <span style={{ color: "var(--red)", fontWeight: 600, fontSize: 12, marginRight: 4 }}>−{fmt(r.monto)}</span>
                      <button className="btn btn-sm btn-ghost" style={{ padding: "2px 5px" }}
                        onClick={() => eliminarRetiro(r.id)} title="Eliminar retiro">
                        <Icon name="trash" size={12} color="var(--red)" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 12, color: "var(--text3)", padding: "6px 0" }}>Sin retiros registrados.</div>
              )}
            </div>

            {/* Cierre de caja */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-title">Cierre de caja</div>

              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
                  Ingresos por medio de pago
                </div>
                <div className="total-line sub"><span>Efectivo</span><span style={{ color: "var(--green)" }}>{fmt(totalEfectivo)}</span></div>
                <div className="total-line sub"><span>Tarjeta</span><span>{fmt(totalTarjeta)}</span></div>
                <div className="total-line sub"><span>Transferencia</span><span>{fmt(totalTransf)}</span></div>
                <div className="total-line sub"><span>Cheque</span><span>{fmt(totalCheque)}</span></div>
                <div className="total-line sub"><span>Mercado Pago</span><span>{fmt(totalMpago)}</span></div>
                <div className="total-line sub">
                  <span style={{ color: "var(--amber)" }}>Cta. Corriente</span>
                  <span style={{ color: "var(--amber)" }}>{fmt(totalCtaCte)}</span>
                </div>
                <div style={{ height: 1, background: "var(--border)", margin: "8px 0" }} />
                <div className="total-line sub" style={{ fontWeight: 600 }}>
                  <span>Total cobrado</span>
                  <span style={{ color: "var(--text1)" }}>{fmt(totalEfectivo + totalTarjeta + totalTransf + totalCheque + totalMpago)}</span>
                </div>
              </div>

              {(totalCambiosIngreso > 0 || totalCambiosEgreso > 0 || creditosCtaCte > 0) && (
                <>
                  <div style={{ height: 1, background: "var(--border2)", marginBottom: 14 }} />
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: 10, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
                      Cambios de artículo · ya incluido arriba
                    </div>
                    {totalCambiosIngreso > 0 && (
                      <div className="total-line sub">
                        <span>Diferencia cobrada (Nota de Débito)</span>
                        <span style={{ color: "var(--green)" }}>+{fmt(totalCambiosIngreso)}</span>
                      </div>
                    )}
                    {totalCambiosEgreso > 0 && (
                      <div className="total-line sub">
                        <span>Devuelto al cliente (Nota de Crédito)</span>
                        <span style={{ color: "var(--red)" }}>−{fmt(totalCambiosEgreso)}</span>
                      </div>
                    )}
                    {creditosCtaCte > 0 && (
                      <div className="total-line sub">
                        <span style={{ color: "var(--amber)" }}>Acreditado en cta. cte. (Nota de Crédito)</span>
                        <span style={{ color: "var(--amber)" }}>−{fmt(creditosCtaCte)}</span>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div style={{ height: 1, background: "var(--border2)", marginBottom: 14 }} />

              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
                  Cuadre de efectivo
                </div>
                <div className="total-line sub"><span>Inicio de caja</span><span>{fmt(caja.inicio)}</span></div>
                <div className="total-line sub"><span>+ Efectivo cobrado</span><span style={{ color: "var(--green)" }}>+{fmt(totalEfectivo)}</span></div>
                <div className="total-line sub"><span>− Retiros ({(caja.retiros || []).length})</span><span style={{ color: "var(--red)" }}>−{fmt(totalRetiros)}</span></div>
                <div style={{ height: 1, background: "var(--border)", margin: "8px 0" }} />
                <div className="total-line" style={{ fontWeight: 600, fontSize: 13 }}>
                  <span>Esperado en caja</span>
                  <span style={{ color: "var(--text1)" }}>{fmt(esperadoEfectivo)}</span>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 8 }}>
                <label className="form-label">Efectivo real contado</label>
                <input className="form-input" type="number"
                  placeholder="Contá y escribí el total..."
                  value={cierreReal} onChange={e => setCierreReal(e.target.value)} />
              </div>

              {cierreReal !== "" && diferencia !== null && (
                <div className="metric-card" style={{ marginBottom: 14, padding: "8px 14px" }}>
                  <div className="metric-label">Diferencia de efectivo</div>
                  <div className="metric-value" style={{ fontSize: 16, color: diferencia === 0 ? "var(--green)" : diferencia > 0 ? "var(--blue)" : "var(--red)" }}>
                    {diferencia > 0 ? "+" : ""}{fmt(diferencia)}
                    <span style={{ fontSize: 11, fontWeight: 400, marginLeft: 8 }}>
                      {diferencia === 0 ? "✓ Sin diferencia" : diferencia > 0 ? "(sobrante)" : "(faltante)"}
                    </span>
                  </div>
                </div>
              )}

              {/* ── Retiro de cierre ── */}
              {cierreReal !== "" && (
                <>
                  <div style={{ height: 1, background: "var(--border2)", margin: "0 0 14px" }} />
                  <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 10 }}>
                    Distribución del retiro
                  </div>

                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label">Efectivo a retirar (va a Tesorería)</label>
                    <input className="form-input" type="number"
                      placeholder={`Ej: ${fmt(parseFloat(cierreReal) || 0)}`}
                      value={retiroFinalEfectivo}
                      onChange={e => setRetiroFinalEfectivo(e.target.value)} />
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: saldoInicialSig < 0 ? "rgba(242,107,91,0.08)" : "var(--bg3)", border: `1px solid ${saldoInicialSig < 0 ? "rgba(242,107,91,0.3)" : "var(--border)"}`, borderRadius: 8, marginBottom: 12 }}>
                    <span style={{ fontSize: 12, color: "var(--text2)" }}>Saldo inicial para próxima apertura</span>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: 15, fontWeight: 700, color: saldoInicialSig != null && saldoInicialSig >= 0 ? "var(--green)" : "var(--red)" }}>
                      {saldoInicialSig !== null ? fmt(saldoInicialSig) : "—"}
                    </span>
                  </div>

                  <div style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden", marginBottom: 14 }}>
                    <div style={{ padding: "5px 12px 3px", background: "var(--bg4)", fontSize: 9, fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".06em" }}>
                      Resumen — va a Tesorería
                    </div>
                    {[
                      { label: "Efectivo", val: retiroEfNum,  color: "var(--green)" },
                      { label: "Tarjeta",        val: totalTarjeta, show: totalTarjeta > 0 },
                      { label: "Transferencia",  val: totalTransf,  show: totalTransf  > 0 },
                      { label: "Cheque",         val: totalCheque,  show: totalCheque  > 0 },
                      { label: "Mercado Pago",   val: totalMpago,   show: totalMpago   > 0 },
                    ].filter(r => r.show !== false).map((row, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 12px", borderTop: "1px solid var(--border)" }}>
                        <span style={{ fontSize: 12, color: row.color || "var(--text2)" }}>{row.label}</span>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: row.color || "var(--text1)" }}>{fmt(row.val)}</span>
                      </div>
                    ))}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderTop: "2px solid var(--border2)", background: "var(--bg4)" }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text1)" }}>Total a Tesorería</span>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: 14, fontWeight: 700, color: "var(--accent2)" }}>{fmt(totalParaTesoreria)}</span>
                    </div>
                  </div>
                </>
              )}

              <button className="btn btn-danger" onClick={cerrarCaja} style={{ width: "100%", justifyContent: "center" }}>
                <Icon name="lock" size={14} /> Cerrar caja
              </button>
            </div>
          </div>

          </>)}

          {/* ── Tab: Recibos ── */}
          {activeTab === "recibos" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
              <PanelNuevoRecibo
                numero={nextNumero("Recibo")}
                clientes={clientes || []}
                ventas={ventas || []}
                pagosCtaCte={pagosCtaCte || []}
                onConfirm={emitirComprobante}
              />
              <div className="card" style={{ margin: 0 }}>
                <div className="card-title" style={{ marginBottom: 12 }}>Recibos emitidos hoy</div>
                {recibosDia.filter(r => r.tipo === "Recibo").length > 0 ? (
                  <div style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
                    {recibosDia.filter(r => r.tipo === "Recibo").map(r => {
                      const st = BADGE_TIPO[r.tipo] || {};
                      return (
                        <div key={r.id} style={{ borderBottom: "1px solid var(--border)" }}>
                          <div style={{ display: "flex", alignItems: "center", padding: "8px 12px", gap: 10 }}>
                            <span style={{ fontSize: 12, color: "var(--text3)", minWidth: 55 }}>{r.hora}</span>
                            <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 4, background: st.bg, color: st.color, border: `1px solid ${st.border}`, whiteSpace: "nowrap" }}>{r.tipo}</span>
                            <span style={{ fontSize: 12, color: "var(--text3)", minWidth: 70, fontFamily: "var(--font-mono)" }}>{r.numero}</span>
                            <span style={{ flex: 1, fontSize: 13, color: "var(--text2)" }}>{r.cliente}</span>
                            {r.formaPago && <span style={{ fontSize: 11, color: "var(--text3)" }}>{r.formaPago}</span>}
                            <span style={{ fontSize: 13, fontWeight: 600, color: st.color, fontFamily: "var(--font-mono)" }}>{fmt(r.monto)}</span>
                          </div>
                          {r.ventasSeleccionadas?.length > 0 && (
                            <div style={{ padding: "4px 12px 8px", display: "flex", flexDirection: "column", gap: 3 }}>
                              {r.ventasSeleccionadas.map((vs, i) => (
                                <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, paddingLeft: 20, fontSize: 11 }}>
                                  <span style={{ color: "var(--text3)" }}>Factura #{vs.ventaId}:</span>
                                  <span style={{ color: "var(--green)", fontFamily: "var(--font-mono)", fontWeight: 600 }}>{fmt(vs.montoAbonado)}</span>
                                  {vs.saldoNuevo > 0.009
                                    ? <span style={{ color: "var(--amber)" }}>· Saldo pendiente: {fmt(vs.saldoNuevo)}</span>
                                    : <span style={{ color: "var(--green)" }}>· Factura saldada</span>}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ padding: "28px 0", textAlign: "center", fontSize: 13, color: "var(--text3)" }}>
                    Sin recibos emitidos en esta sesión
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Tab: Comprobantes NC / ND ── */}
          {activeTab === "comprobantes" && (
            <div className="card">
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <button className="btn btn-sm"
                  style={{ background: "rgba(96,165,250,0.13)", color: "var(--blue)", border: "1px solid rgba(96,165,250,0.3)" }}
                  onClick={() => setModalComprobante("Nota de Crédito")}>
                  <Icon name="minus" size={14} /> Nueva Nota de Crédito
                </button>
                <button className="btn btn-sm"
                  style={{ background: "rgba(245,158,11,0.1)", color: "var(--amber)", border: "1px solid rgba(245,158,11,0.3)" }}
                  onClick={() => setModalComprobante("Nota de Débito")}>
                  <Icon name="plus" size={14} /> Nueva Nota de Débito
                </button>
              </div>

              {recibosDia.filter(r => r.tipo !== "Recibo").length > 0 ? (
                <div style={{ marginTop: 14, background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
                  <div style={{ padding: "6px 12px", background: "var(--bg4)", borderBottom: "1px solid var(--border)", fontSize: 10, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em" }}>
                    Comprobantes emitidos hoy
                  </div>
                  {recibosDia.filter(r => r.tipo !== "Recibo").map(r => {
                    const st = BADGE_TIPO[r.tipo] || {};
                    return (
                      <div key={r.id} style={{ borderBottom: "1px solid var(--border)" }}>
                        <div style={{ display: "flex", alignItems: "center", padding: "8px 12px", gap: 10 }}>
                          <span style={{ fontSize: 12, color: "var(--text3)", minWidth: 55 }}>{r.hora}</span>
                          <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 4, background: st.bg, color: st.color, border: `1px solid ${st.border}`, whiteSpace: "nowrap" }}>{r.tipo}</span>
                          <span style={{ fontSize: 12, color: "var(--text3)", minWidth: 70, fontFamily: "var(--font-mono)" }}>{r.numero}</span>
                          <span style={{ flex: 1, fontSize: 13, color: "var(--text2)" }}>{r.cliente}</span>
                          <span style={{ fontSize: 13, fontWeight: 600, color: st.color, fontFamily: "var(--font-mono)" }}>{fmt(r.monto)}</span>
                        </div>
                        {r.ventaRef && (
                          <div style={{ padding: "2px 12px 6px 20px", fontSize: 11, color: "var(--text3)" }}>Vínculo: {r.ventaRef}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ marginTop: 14, padding: "24px 0", textAlign: "center", fontSize: 12, color: "var(--text3)" }}>
                  Sin notas de crédito/débito emitidas hoy
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ── Último cierre (modal) ── */}
      {caja.ultimoCierre && (
        <div style={{ textAlign: "right", marginTop: 12 }}>
          <button className="btn btn-ghost btn-sm" style={{ fontSize: 11 }}
            onClick={() => setShowUltimoCierre(true)}>
            <Icon name="eye" size={13} /> Ver reporte del último cierre · {caja.ultimoCierre.fecha}
          </button>
        </div>
      )}
      </>)}

      {/* ── Tab: Historial de cierres ── */}
      {mainTab === "historial" && (
        <div>
          {/* Filtros */}
          <div className="card" style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Desde</label>
                <input className="form-input" type="date" value={hFDesde} onChange={e => setHFDesde(e.target.value)} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Hasta</label>
                <input className="form-input" type="date" value={hFHasta} onChange={e => setHFHasta(e.target.value)} />
              </div>
              <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                <label className="form-label">Buscar (N° cierre o usuario)</label>
                <input className="form-input" type="text" placeholder="Ej: C-0003 o Juan..."
                  value={hBuscar} onChange={e => setHBuscar(e.target.value)} />
              </div>
              {(hBuscar || hFDesde) && (
                <button className="btn btn-ghost btn-sm"
                  onClick={() => { setHFDesde(""); setHFHasta(today()); setHBuscar(""); }}>
                  Limpiar
                </button>
              )}
            </div>
          </div>

          {/* Métricas */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 14 }}>
            <div className="metric-card">
              <div className="metric-label">Total de cierres</div>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 24, fontWeight: 700, color: "var(--accent2)", marginTop: 4 }}>
                {histFiltrados.length}
              </div>
            </div>
            <div className="metric-card">
              <div className="metric-label">Suma de diferencias</div>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 24, fontWeight: 700, marginTop: 4,
                color: histSumaDif === 0 ? "var(--green)" : histSumaDif > 0 ? "var(--blue)" : "var(--red)" }}>
                {histSumaDif >= 0 ? "+" : "−"}{fmt(Math.abs(histSumaDif))}
              </div>
            </div>
            <div className="metric-card">
              <div className="metric-label">Promedio vendido por cierre</div>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 24, fontWeight: 700, color: "var(--text1)", marginTop: 4 }}>
                {fmt(histPromDiario)}
              </div>
            </div>
          </div>

          {/* Tabla */}
          <div className="card">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <div className="card-title" style={{ marginBottom: 0 }}>
                Cierres registrados
                {histFiltrados.length > 0 && (
                  <span style={{ fontSize: 12, color: "var(--text3)", fontWeight: 400, marginLeft: 8 }}>
                    ({histFiltrados.length})
                  </span>
                )}
              </div>
              <button className="btn btn-ghost btn-sm" onClick={histExportCSV} disabled={histFiltrados.length === 0}>
                <Icon name="upload" size={13} /> Exportar CSV
              </button>
            </div>

            {histFiltrados.length > 0 ? (
              <div style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680 }}>
                  <thead>
                    <tr style={{ background: "var(--bg4)" }}>
                      {["N° Cierre","Fecha","Usuario","Ventas","Total vendido","Esperado","Real","Diferencia",""].map((h, i) => (
                        <th key={i} style={{
                          padding: "7px 12px", fontSize: 10, fontWeight: 700,
                          color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em",
                          borderBottom: "1px solid var(--border)",
                          textAlign: i >= 3 && i < 8 ? "right" : i === 8 ? "center" : "left",
                        }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {histFiltrados.map(c => {
                      const dif = c.diferencia || 0;
                      const difColor = dif === 0 ? "var(--green)" : dif > 0 ? "var(--blue)" : "var(--red)";
                      return (
                        <tr key={c.id} style={{ borderBottom: "1px solid var(--border)", cursor: "default" }}
                          onMouseEnter={e => e.currentTarget.style.background = "var(--bg4)"}
                          onMouseLeave={e => e.currentTarget.style.background = ""}>
                          <td style={{ padding: "8px 12px", fontSize: 12, fontWeight: 700, color: "var(--accent2)", fontFamily: "var(--font-mono)" }}>
                            {c.numero}
                          </td>
                          <td style={{ padding: "8px 12px", fontSize: 12, color: "var(--text2)" }}>
                            {c.fecha}
                          </td>
                          <td style={{ padding: "8px 12px", fontSize: 12, color: "var(--text2)" }}>
                            {c.usuario || "—"}
                          </td>
                          <td style={{ padding: "8px 12px", fontSize: 12, color: "var(--text3)", textAlign: "right" }}>
                            {c.ventas || 0}
                          </td>
                          <td style={{ padding: "8px 12px", fontSize: 12, fontFamily: "var(--font-mono)", color: "var(--text1)", textAlign: "right" }}>
                            {fmt(c.totalVendido || 0)}
                          </td>
                          <td style={{ padding: "8px 12px", fontSize: 12, fontFamily: "var(--font-mono)", color: "var(--text2)", textAlign: "right" }}>
                            {fmt(c.esperado || 0)}
                          </td>
                          <td style={{ padding: "8px 12px", fontSize: 12, fontFamily: "var(--font-mono)", fontWeight: 600, color: "var(--text1)", textAlign: "right" }}>
                            {fmt(c.real || 0)}
                          </td>
                          <td style={{ padding: "8px 12px", textAlign: "right" }}>
                            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 700, color: difColor }}>
                              {dif >= 0 ? "+" : "−"}{fmt(Math.abs(dif))}
                            </span>
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "center" }}>
                            <button className="btn btn-ghost btn-sm" style={{ fontSize: 11, padding: "3px 8px" }}
                              onClick={() => setVerDetalleCierre(c)}>
                              <Icon name="eye" size={12} /> Ver
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ padding: "44px 0", textAlign: "center", fontSize: 13, color: "var(--text3)" }}>
                No hay cierres registrados en el período seleccionado
              </div>
            )}
          </div>
        </div>
      )}

      {showUltimoCierre && caja.ultimoCierre && (
        <ModalUltimoCierre
          cierre={caja.ultimoCierre}
          onClose={() => setShowUltimoCierre(false)}
          isLocked={ultimoCierreLocked}
          onSave={onSaveUltimoCierre}
        />
      )}
      {verDetalleCierre && (
        <ModalDetalleCierre
          cierre={verDetalleCierre}
          onClose={() => setVerDetalleCierre(null)}
        />
      )}
    </div>
  );
}


// ─── PAGE: COMPRAS ─────────────────────────────────────────────────────────────
