import Modal from "../ui/Modal";
import Icon from "../ui/Icon";
import { fmt } from "../../utils/helpers";

// ─── Fila de tabla ──────────────────────────────────────────────────────────────
function Row({ label, val, color, bold, sub }) {
  return (
    <tr style={{ borderTop: "1px solid var(--border)", background: sub ? "var(--bg4)" : undefined }}>
      <td style={{ padding: "7px 12px", fontSize: 12, color: color || "var(--text2)", fontWeight: bold ? 700 : 500 }}>
        {label}
      </td>
      <td style={{ padding: "7px 12px", textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: bold ? 700 : 600, color: color || "var(--text1)" }}>
        {fmt(val || 0)}
      </td>
    </tr>
  );
}

function SectionHeader({ label, color }) {
  return (
    <tr style={{ background: "var(--bg4)" }}>
      <td colSpan={2} style={{ padding: "5px 12px 3px", fontSize: 9, fontWeight: 700, color: color || "var(--text3)", textTransform: "uppercase", letterSpacing: ".07em" }}>
        {label}
      </td>
    </tr>
  );
}

// ─── MODAL DETALLE CIERRE ───────────────────────────────────────────────────────
export default function ModalDetalleCierre({ cierre, onClose }) {
  const d = cierre.detalle || cierre; // soporta entrada directa o con .detalle

  const difColor = (d.diferencia || 0) === 0 ? "var(--green)" : (d.diferencia || 0) > 0 ? "var(--blue)" : "var(--red)";
  const difLabel = (d.diferencia || 0) > 0 ? "Sobrante" : (d.diferencia || 0) < 0 ? "Faltante" : "Sin diferencia";

  const ventaRows = [
    { label: "Efectivo",       val: d.ventasEfectivo || d.totalEfectivo },
    { label: "Tarjeta",        val: d.ventasTarjeta  || d.totalTarjeta  },
    { label: "Transferencia",  val: d.ventasTransf   || d.totalTransf   },
    { label: "Cheque",         val: d.ventasCheque   || d.totalCheque   },
    { label: "Mercado Pago",   val: d.ventasMpago    || d.totalMpago    },
    { label: "Cta. Corriente", val: d.totalCtaCte,   ctacte: true       },
  ].filter(r => (r.val || 0) > 0);

  const cobrosRows = [
    { label: "Efectivo",      val: d.cobrosEfectivo },
    { label: "Tarjeta",       val: d.cobrosTarjeta  },
    { label: "Transferencia", val: d.cobrosTransf   },
    { label: "Cheque",        val: d.cobrosCheque   },
    { label: "Mercado Pago",  val: d.cobrosMpago    },
  ].filter(r => (r.val || 0) > 0);

  const totalCobros = cobrosRows.reduce((a, r) => a + (r.val || 0), 0);

  const totalVentasCaja = ventaRows.filter(r => !r.ctacte).reduce((a, r) => a + (r.val || 0), 0);

  return (
    <Modal onClose={onClose} size="modal-lg">
      <div className="modal-header">
        <div>
          <div className="modal-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ color: "var(--accent2)" }}>{cierre.numero || "Cierre"}</span>
            <span style={{ fontSize: 12, color: "var(--text3)", fontWeight: 400 }}>{cierre.fecha || d.fecha}</span>
          </div>
          <div style={{ display: "flex", gap: 16, marginTop: 4, fontSize: 11, color: "var(--text3)" }}>
            {cierre.usuario && cierre.usuario !== "—" && (
              <span>👤 {cierre.usuario}</span>
            )}
            {cierre.horaApertura && cierre.horaApertura !== "—" && (
              <span>Apertura: {cierre.horaApertura}</span>
            )}
            <span>Cierre: {cierre.horaCierre || d.hora || "—"}</span>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
          <button className="btn btn-sm btn-ghost" onClick={() => window.print()} title="Imprimir">
            <Icon name="receipt" size={14} /> Imprimir
          </button>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
      </div>

      <div style={{ padding: "20px 24px", maxHeight: "72vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 16 }}>

        {/* ── Métricas rápidas ── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
          {[
            { label: "Total vendido",  val: fmt(cierre.totalVendido || totalVentasCaja + (d.totalCtaCte || 0)), color: "var(--accent2)" },
            { label: "Esperado caja",  val: fmt(d.esperado || 0),  color: "var(--text1)" },
            { label: "Real contado",   val: fmt(d.real || 0),      color: "var(--text1)" },
            { label: difLabel,         val: fmt(Math.abs(d.diferencia || 0)), color: difColor },
          ].map((m, i) => (
            <div key={i} className="metric-card" style={{ textAlign: "center", padding: "10px 12px" }}>
              <div className="metric-label">{m.label}</div>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 16, fontWeight: 700, color: m.color, marginTop: 4 }}>
                {m.val}
              </div>
            </div>
          ))}
        </div>

        {/* ── Ventas + cobros por medio de pago ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>

          {/* Ventas */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
              Ventas por medio de pago
            </div>
            <div style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <tbody>
                  <SectionHeader label="Ventas del día" />
                  {ventaRows.length > 0 ? ventaRows.map((r, i) => (
                    <Row key={i} label={r.label} val={r.val} color={r.ctacte ? "var(--amber)" : undefined} />
                  )) : (
                    <tr><td colSpan={2} style={{ padding: "10px 12px", fontSize: 12, color: "var(--text3)" }}>Sin ventas registradas</td></tr>
                  )}
                  <Row label="Subtotal cobrado" val={totalVentasCaja} bold sub />
                  {(d.totalCtaCte || 0) > 0 && (
                    <Row label="+ Cta. cte. (pendiente)" val={d.totalCtaCte} color="var(--amber)" sub />
                  )}

                  {cobrosRows.length > 0 && (
                    <>
                      <SectionHeader label="Cobros de Cta. Cte." color="var(--blue)" />
                      {cobrosRows.map((r, i) => (
                        <Row key={i} label={r.label} val={r.val} color="var(--blue)" />
                      ))}
                      <Row label="Subtotal cobros" val={totalCobros} bold sub />
                    </>
                  )}

                  {(d.totalCambiosIngreso || 0) > 0 && (
                    <>
                      <SectionHeader label="Notas de Débito" color="var(--accent2)" />
                      <Row label="Diferencias cobradas" val={d.totalCambiosIngreso} color="var(--green)" />
                    </>
                  )}
                  {(d.totalCambiosEgreso || 0) > 0 && (
                    <>
                      <SectionHeader label="Notas de Crédito" color="var(--amber)" />
                      <Row label="Devuelto al cliente" val={d.totalCambiosEgreso} color="var(--red)" />
                    </>
                  )}
                  {(d.totalAnulaciones || 0) > 0 && (
                    <>
                      <SectionHeader label="Anulaciones" color="var(--red)" />
                      <Row label="Reintegros totales" val={d.totalAnulaciones} color="var(--red)" />
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cuadre de efectivo */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
              Cuadre de efectivo
            </div>
            <div style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <tbody>
                  {[
                    { label: "Saldo inicial",         val: d.inicio || 0 },
                    { label: "+ Efectivo del día",     val: d.totalEfectivo || 0, color: "var(--green)" },
                    { label: "− Retiros",              val: -(d.totalRetiros || 0), color: "var(--red)" },
                    { label: "= Esperado en caja",     val: d.esperado || 0, bold: true, sub: true },
                    { label: "Real contado",           val: d.real || 0, bold: true },
                    { label: "Diferencia",             val: d.diferencia || 0, bold: true, color: difColor },
                  ].map((r, i) => (
                    <Row key={i} label={r.label} val={r.val} color={r.color} bold={r.bold} sub={r.sub} />
                  ))}
                  {(d.retiroFinalEfectivo || 0) > 0 && (
                    <>
                      <tr style={{ borderTop: "2px solid var(--border2)", background: "var(--bg4)" }}>
                        <td colSpan={2} style={{ padding: "5px 12px 3px", fontSize: 9, fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".07em" }}>
                          Distribución del cierre
                        </td>
                      </tr>
                      <Row label="Efectivo a Tesorería" val={d.retiroFinalEfectivo} />
                      <Row label="Saldo p/ próx. apertura" val={d.saldoInicial || 0} color="var(--green)" bold />
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {/* Resumen por tipo no-efectivo */}
            {((d.totalTarjeta || 0) + (d.totalTransf || 0) + (d.totalCheque || 0) + (d.totalMpago || 0)) > 0 && (
              <div style={{ marginTop: 12, background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
                <div style={{ padding: "5px 12px 3px", background: "var(--bg4)", fontSize: 9, fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".07em" }}>
                  No efectivo (a Tesorería)
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <tbody>
                    {[
                      { label: "Tarjeta",       val: d.totalTarjeta },
                      { label: "Transferencia", val: d.totalTransf  },
                      { label: "Cheque",        val: d.totalCheque  },
                      { label: "Mercado Pago",  val: d.totalMpago   },
                    ].filter(r => (r.val || 0) > 0).map((r, i) => (
                      <Row key={i} label={r.label} val={r.val} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* ── Retiros del día ── */}
        {(d.retiros || []).length > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
              Retiros registrados
            </div>
            <div style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
              {d.retiros.map((r, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", padding: "8px 12px", borderBottom: "1px solid var(--border)", gap: 8 }}>
                  <span style={{ fontSize: 12, color: "var(--text3)", minWidth: 55 }}>{r.hora}</span>
                  {r.cuentaContable && (
                    <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: 4, background: "rgba(242,107,91,0.1)", color: "var(--red)", border: "1px solid rgba(242,107,91,0.2)" }}>
                      {r.cuentaContable}
                    </span>
                  )}
                  <span style={{ flex: 1, fontSize: 13, color: "var(--text2)" }}>{r.motivo}</span>
                  <span style={{ color: "var(--red)", fontWeight: 600, fontSize: 13, fontFamily: "var(--font-mono)" }}>
                    −{fmt(r.monto)}
                  </span>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 12px", background: "var(--bg4)", borderTop: "2px solid var(--border2)" }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text1)" }}>Total retiros</span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 700, color: "var(--red)" }}>
                  −{fmt(d.totalRetiros || 0)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ── Ventas anuladas en ese cierre ── */}
        {(d.anulacionesDia || []).length > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--red)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
              Ventas anuladas ({d.anulacionesDia.length})
            </div>
            <div style={{ background: "var(--bg3)", border: "1px solid rgba(242,107,91,0.25)", borderRadius: 8, overflow: "hidden" }}>
              {d.anulacionesDia.map((a, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", padding: "8px 12px", borderBottom: "1px solid var(--border)", gap: 8 }}>
                  <span style={{ fontSize: 12, color: "var(--text3)", minWidth: 55, flexShrink: 0 }}>{a.hora}</span>
                  <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: 4, background: "rgba(242,107,91,0.1)", color: "var(--red)", border: "1px solid rgba(242,107,91,0.2)", flexShrink: 0 }}>
                    #{a.ventaId}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: "var(--text2)" }}>{a.cliente}</div>
                    <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>{a.motivo}</div>
                  </div>
                  <span style={{ color: "var(--red)", fontWeight: 600, fontSize: 13, fontFamily: "var(--font-mono)", flexShrink: 0 }}>
                    −{fmt(a.total)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Comprobantes emitidos ── */}
        {(d.comprobantes || []).length > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
              Comprobantes emitidos ({d.comprobantes.length})
            </div>
            <div style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
              {d.comprobantes.map((r, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", padding: "8px 12px", borderBottom: "1px solid var(--border)", gap: 8, fontSize: 12 }}>
                  <span style={{ color: "var(--text3)", minWidth: 55 }}>{r.hora}</span>
                  <span style={{ padding: "1px 7px", borderRadius: 4, fontSize: 10, fontWeight: 700,
                    background: r.tipo === "Recibo" ? "rgba(62,207,142,0.12)" : r.tipo === "Nota de Crédito" ? "rgba(96,165,250,0.12)" : "rgba(245,158,11,0.12)",
                    color: r.tipo === "Recibo" ? "var(--green)" : r.tipo === "Nota de Crédito" ? "var(--blue)" : "var(--amber)",
                  }}>
                    {r.tipo}
                  </span>
                  <span style={{ color: "var(--text3)", fontFamily: "var(--font-mono)", minWidth: 65 }}>{r.numero}</span>
                  <span style={{ flex: 1, color: "var(--text2)" }}>{r.cliente}</span>
                  <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600, color: "var(--text1)" }}>{fmt(r.monto)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      <div className="modal-footer">
        <button className="btn btn-ghost" onClick={onClose}>Cerrar</button>
        <button className="btn btn-sm" onClick={() => window.print()}>
          <Icon name="receipt" size={14} /> Imprimir
        </button>
      </div>
    </Modal>
  );
}
