import { useState } from "react";
import { fmt, today, mesLabel, periodoCerrado } from "../../utils/helpers.js";
import { Modal } from "../ui/Modal.jsx";
import Icon from "../ui/Icon.jsx";

const FORMAS_PAGO_GASTO = ["Efectivo", "Transferencia", "Cheque"];

// Cuentas de gasto del plan de cuentas (tipo "egreso", nivel 3, imputable)
export default function ModalNuevoGasto({ planCuentas, proveedores, gastos, periodosCerrados = [], onClose, onConfirm }) {
  const cuentasGasto = (planCuentas || []).filter(
    c => c.tipo === "egreso" && c.imputable && c.id !== "511" && c.id !== "528"
    // excluye "Costo de Mercaderías" (viene de compras) y "Faltante de Caja" (viene del cierre de caja)
  );

  const [cuentaId, setCuentaId]       = useState(cuentasGasto[0]?.id || "");
  const [fecha, setFecha]             = useState(today());
  const [concepto, setConcepto]       = useState("");
  const [monto, setMonto]             = useState("");
  const [formaPago, setFormaPago]     = useState("Efectivo");
  const [proveedorId, setProveedorId] = useState("");
  const [referencia, setReferencia]   = useState("");
  const [recurrente, setRecurrente]   = useState(false);

  const montoNum   = parseFloat(monto) || 0;
  const canConfirm = !!cuentaId && !!concepto.trim() && montoNum > 0;
  const nroGasto    = `G-${String((gastos?.length || 0) + 1).padStart(4, "0")}`;
  const proveedor   = (proveedores || []).find(p => String(p.id) === String(proveedorId));

  const confirmar = () => {
    if (!canConfirm) return;
    const cerrado = periodoCerrado(fecha, periodosCerrados);
    if (cerrado) { alert(`El período ${mesLabel(cerrado.mes)} está cerrado. Pedile al administrador que lo reabra desde Tesorería → Cierre de Período.`); return; }
    onConfirm({
      nro: nroGasto,
      fecha,
      cuentaId,
      concepto: concepto.trim(),
      monto: montoNum,
      formaPago,
      proveedorId: proveedor ? proveedor.id : null,
      proveedor: proveedor ? proveedor.nombre : null,
      referencia: referencia.trim(),
      recurrente,
      estado: "registrado",
    });
  };

  return (
    <Modal onClose={onClose} size="modal-sm">
      <div className="modal-header">
        <div className="modal-title">Nuevo gasto</div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>

        <div className="form-row form-row-2">
          <div className="form-group">
            <label className="form-label">Categoría *</label>
            <select className="form-select" value={cuentaId} onChange={e => setCuentaId(e.target.value)}>
              {cuentasGasto.map(c => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Fecha</label>
            <input className="form-input" type="date" value={fecha} onChange={e => setFecha(e.target.value)} />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Concepto *</label>
          <input
            className="form-input"
            value={concepto}
            onChange={e => setConcepto(e.target.value)}
            placeholder="Ej: Alquiler local junio, Factura de luz, Sueldo cajera..."
          />
        </div>

        <div className="form-row form-row-2">
          <div className="form-group">
            <label className="form-label">Monto *</label>
            <input
              className="form-input"
              type="number"
              value={monto}
              onChange={e => setMonto(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Forma de pago</label>
            <select className="form-select" value={formaPago} onChange={e => setFormaPago(e.target.value)}>
              {FORMAS_PAGO_GASTO.map(f => <option key={f}>{f}</option>)}
            </select>
          </div>
        </div>

        {proveedores && proveedores.length > 0 && (
          <div className="form-group">
            <label className="form-label">Proveedor (opcional)</label>
            <select className="form-select" value={proveedorId} onChange={e => setProveedorId(e.target.value)}>
              <option value="">Sin proveedor asociado</option>
              {proveedores.map(p => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </div>
        )}

        <div className="form-group">
          <label className="form-label">Referencia (opcional)</label>
          <input
            className="form-input"
            value={referencia}
            onChange={e => setReferencia(e.target.value)}
            placeholder={formaPago === "Cheque" ? "N° de cheque / banco" : "N° de comprobante / factura"}
          />
        </div>

        <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:13, color:"var(--text2)", cursor:"pointer" }}>
          <input
            type="checkbox"
            checked={recurrente}
            onChange={e => setRecurrente(e.target.checked)}
            style={{ width:16, height:16, accentColor:"var(--accent)" }}
          />
          Es un gasto recurrente (se repite todos los meses)
        </label>

        {monto && (
          <div style={{
            padding:"10px 14px", borderRadius:8,
            background:"rgba(242,107,91,0.08)", border:"1px solid rgba(242,107,91,0.2)",
            display:"flex", justifyContent:"space-between", alignItems:"center"
          }}>
            <span style={{ fontSize:12, color:"var(--text2)" }}>Este gasto va a impactar en el Libro Diario</span>
            <span style={{ fontSize:16, fontWeight:700, color:"var(--red)" }}>−{fmt(montoNum)}</span>
          </div>
        )}
      </div>

      <div className="modal-footer">
        <button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn btn-primary" disabled={!canConfirm} onClick={confirmar}>
          <Icon name="check" size={14} /> Registrar gasto
        </button>
      </div>
    </Modal>
  );
}
