import { useState, useMemo } from "react";
import { Modal } from "../ui/Modal";
import Icon from "../ui/Icon";
import { fmt } from "../../utils/helpers";
import { FORMAS_PAGO } from "../../constants";
import ModalNuevoCliente from "../clientes/ModalNuevoCliente";

export default function ModalEditarVenta({ venta, clientes, setClientes, usuarioActivo, cambios = [], onGuardar, onClose }) {
  const [clienteInput, setClienteInput]   = useState(venta.clienteId ? venta.cliente : "");
  const [clienteSelec, setClienteSelec]   = useState(
    venta.clienteId ? (clientes.find(c => c.id === venta.clienteId) || null) : null
  );
  const [formaPago, setFormaPago]         = useState(venta.formaPago);
  const [tipo, setTipo]                   = useState(venta.tipo);
  const [showNuevoCliente, setShowNuevoCliente] = useState(false);
  const [error, setError]                 = useState("");

  const clienteSugs = useMemo(() => {
    if (!clienteInput) return [];
    const q   = clienteInput.toLowerCase();
    const dni = clienteInput.replace(/[\.\-\s]/g, "");
    return clientes.filter(c =>
      c.nombre.toLowerCase().includes(q) ||
      c.dni?.replace(/[\.\-\s]/g, "").includes(dni)
    ).slice(0, 6);
  }, [clientes, clienteInput]);

  const clienteFinal = clienteSelec ? clienteSelec.nombre : "Consumidor Final";
  const esCtaCte     = formaPago === "Cuenta Corriente";

  const guardar = () => {
    if (esCtaCte && !clienteSelec) {
      setError("Cuenta corriente requiere un cliente seleccionado.");
      return;
    }
    setError("");
    onGuardar({
      ...venta,
      clienteId: clienteSelec?.id || null,
      cliente:   clienteFinal,
      formaPago,
      tipo,
      // Registro de auditoría mínimo
      editadoPor:    usuarioActivo.nombre,
      fechaEdicion:  new Date().toISOString().slice(0, 10),
    });
  };

  const cambio =
    clienteFinal !== venta.cliente ||
    formaPago    !== venta.formaPago ||
    tipo         !== venta.tipo;

  return (
    <Modal onClose={onClose} size="modal-md">
      <div className="modal-header">
        <div>
          <div className="modal-title">Editar comprobante #{venta.id}</div>
          <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>
            Editando como <strong style={{ color: "var(--accent2)" }}>{usuarioActivo.nombre}</strong>
            {" · "}{usuarioActivo.rol === "admin" ? "Administrador" : "Cajero"}
          </div>
        </div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      {/* Resumen inmutable */}
      <div style={{
        background: "var(--bg3)", border: "1px solid var(--border)",
        borderRadius: "var(--radius)", padding: "12px 14px", marginBottom: 16
      }}>
        <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>
          Datos fijos (no editables)
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 16px", fontSize: 13 }}>
          <span style={{ color: "var(--text3)" }}>Fecha</span>
          <span style={{ color: "var(--text2)" }}>{venta.fecha}</span>
          <span style={{ color: "var(--text3)" }}>Lista</span>
          <span style={{ color: "var(--text2)" }}>{venta.lista}</span>
          <span style={{ color: "var(--text3)" }}>Total</span>
          <span style={{ color: "var(--accent2)", fontWeight: 600 }}>{fmt(venta.total)}</span>
          <span style={{ color: "var(--text3)" }}>Registrado por</span>
          <span style={{ color: "var(--text2)" }}>{venta.usuario || "—"}</span>
        </div>

        {/* Artículos */}
        <div style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 8 }}>
          <div style={{ fontSize: 11, color: "var(--text3)", marginBottom: 6 }}>Artículos</div>
          {venta.items?.map((it, i) => {
            const qtyCambiada = cambios
              .filter(c => c.itemViejo?.nombre === it.nombre)
              .reduce((a, c) => a + (c.itemViejo?.qty || 0), 0);
            const cambiado = qtyCambiada > 0;
            return (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text2)", marginBottom: 2, opacity: cambiado ? 0.5 : 1 }}>
                <span style={{ textDecoration: cambiado ? "line-through" : "none" }}>
                  {it.qty}× {it.nombre}
                  {cambiado && (
                    <span style={{ marginLeft: 6, fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".03em", color: "var(--amber)" }}>
                      cambiado
                    </span>
                  )}
                </span>
                <span style={{ textDecoration: cambiado ? "line-through" : "none" }}>{fmt(it.precio * it.qty)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Campos editables */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

        {/* Cliente */}
        <div className="form-group">
          <label className="form-label">Cliente</label>
          <div style={{ position: "relative" }}>
            <input
              className="form-input"
              placeholder="Buscar por nombre o DNI (vacío = Consumidor Final)"
              value={clienteInput}
              onChange={e => { setClienteInput(e.target.value); setClienteSelec(null); setError(""); }}
            />
            {clienteInput && clienteSugs.length > 0 && (
              <div style={{
                position: "absolute", zIndex: 20, width: "100%", top: "100%", left: 0,
                background: "var(--bg3)", border: "1px solid var(--border2)",
                borderRadius: "var(--radius)", marginTop: 4,
                maxHeight: 200, overflowY: "auto", boxShadow: "0 8px 24px rgba(0,0,0,0.4)"
              }}>
                {clienteSugs.map(c => (
                  <div
                    key={c.id}
                    onMouseDown={e => { e.preventDefault(); setClienteSelec(c); setClienteInput(c.nombre); setError(""); }}
                    style={{ padding: "10px 14px", cursor: "pointer", borderBottom: "1px solid var(--border)", fontSize: 13 }}
                    onMouseEnter={e => e.currentTarget.style.background = "color-mix(in srgb, var(--accent) 10%, transparent)"}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                  >
                    <div style={{ color: "var(--text1)", fontWeight: 500 }}>{c.nombre}</div>
                    <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 1 }}>DNI {c.dni} · {c.iva}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 6, alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "var(--text3)" }}>
              {clienteSelec
                ? `${clienteSelec.nombre} — ${clienteSelec.iva}`
                : "Consumidor Final"}
            </span>
            <button
              className="btn btn-sm btn-ghost"
              style={{ marginLeft: "auto" }}
              onClick={() => setShowNuevoCliente(true)}
            >
              <Icon name="plus" size={12}/> Nuevo
            </button>
          </div>
        </div>

        {/* Forma de pago + Tipo */}
        <div className="form-row form-row-2" style={{ gap: 10 }}>
          <div className="form-group">
            <label className="form-label">Forma de pago</label>
            <select className="form-select" value={formaPago} onChange={e => { setFormaPago(e.target.value); setError(""); }}>
              {FORMAS_PAGO.map(f => <option key={f}>{f}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Tipo de comprobante</label>
            <select className="form-select" value={tipo} onChange={e => setTipo(e.target.value)}>
              <option>Mostrador</option>
              <option>Comprobante electrónico</option>
            </select>
          </div>
        </div>

        {esCtaCte && !clienteSelec && (
          <div style={{ padding: "8px 12px", background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)", borderRadius: 6, fontSize: 12, color: "var(--amber)" }}>
            Cuenta corriente requiere seleccionar un cliente.
          </div>
        )}

        {error && (
          <div style={{ padding: "8px 12px", background: "rgba(242,107,91,0.08)", border: "1px solid rgba(242,107,91,0.25)", borderRadius: 6, fontSize: 12, color: "var(--red)" }}>
            {error}
          </div>
        )}

        {/* Acciones */}
        <div style={{ display: "flex", gap: 8, paddingTop: 4 }}>
          <button
            className="btn btn-primary"
            style={{ flex: 1, justifyContent: "center" }}
            onClick={guardar}
            disabled={!cambio}
          >
            <Icon name="check" size={14}/> Guardar cambios
          </button>
          <button className="btn" style={{ flex: 1, justifyContent: "center" }} onClick={onClose}>
            Cancelar
          </button>
        </div>

        {!cambio && (
          <div style={{ textAlign: "center", fontSize: 12, color: "var(--text3)", marginTop: -8 }}>
            Sin cambios realizados
          </div>
        )}
      </div>

      {showNuevoCliente && (
        <ModalNuevoCliente
          onClose={() => setShowNuevoCliente(false)}
          onGuardar={(c) => {
            const nc = { ...c, id: clientes.length + Date.now() };
            setClientes(prev => [...prev, nc]);
            setClienteSelec(nc);
            setClienteInput(nc.nombre);
            setShowNuevoCliente(false);
          }}
        />
      )}
    </Modal>
  );
}
