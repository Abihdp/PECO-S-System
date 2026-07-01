import { useState } from "react";
import Icon from "../ui/Icon";
import { Modal } from "../ui/Modal";
import { fmt } from "../../utils/helpers";

export default function ModalTicket({ venta, cambios = [], onClose }) {
  const [modo, setModo] = useState("oscuro"); // "oscuro" | "claro"
  const claro = modo === "claro";

  const ticket = claro ? styles.claro : styles.oscuro;

  return (
    <Modal onClose={onClose} size="modal-sm">
      <div className="modal-header">
        <div className="modal-title">Comprobante #{venta.id || "—"}</div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      {/* Toggle de vista — visible y etiquetado */}
      <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
        <button
          onClick={() => setModo("oscuro")}
          style={{
            ...toggleBtn,
            background: !claro ? "var(--bg4)" : "transparent",
            color:      !claro ? "var(--text1)" : "var(--text3)",
            borderColor: !claro ? "var(--border2)" : "transparent",
            fontWeight:  !claro ? 600 : 400,
          }}
        >
          <Icon name="moon" size={13}/> Oscuro
        </button>
        <button
          onClick={() => setModo("claro")}
          style={{
            ...toggleBtn,
            background: claro ? "#fff" : "transparent",
            color:      claro ? "#111" : "var(--text3)",
            borderColor: claro ? "#ccc" : "transparent",
            fontWeight:  claro ? 600 : 400,
          }}
        >
          <Icon name="sun" size={13}/> Claro (imprimir)
        </button>
      </div>

      {/* Cuerpo del ticket */}
      <div style={{ background: ticket.bg, borderRadius: 8, padding: 16, marginBottom: 16, border: claro ? "1px solid #ccc" : "none" }}>
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: ticket.title }}>PECO S.</div>
          <div style={{ fontSize: 11, color: ticket.muted }}>Sistema de Gestión Comercial</div>
          <div style={{ fontSize: 11, color: ticket.muted, marginTop: 4 }}>{venta.fecha}</div>
        </div>

        <div style={{ height: 1, background: ticket.divider, margin: "10px 0" }}/>

        <TLine label="Cliente" value={venta.cliente}  ticket={ticket}/>
        {venta.pagos && venta.pagos.length > 1 ? (
          venta.pagos.map((p, i) => (
            <TLine key={i} label={i === 0 ? "Pago" : ""} value={`${p.formaPago}: ${fmt(p.monto)}`} ticket={ticket}/>
          ))
        ) : (
          <TLine label="Pago" value={venta.formaPago} ticket={ticket}/>
        )}
        <TLine label="Tipo"    value={venta.tipo}     ticket={ticket}/>

        <div style={{ height: 1, background: ticket.divider, margin: "10px 0" }}/>

        {venta.esSeña && (
          <div style={{ marginBottom: 6 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: claro ? "#7c6fef" : "var(--accent2)", border: `1px solid ${claro ? "#c4baf7" : "rgba(124,111,239,0.3)"}`, borderRadius: 4, padding: "1px 5px" }}>SEÑA / RESERVA</span>
          </div>
        )}

        {(venta.items || []).map((item, i) => {
          const qtyCambiada = cambios
            .filter(c => c.itemViejo?.nombre === item.nombre)
            .reduce((a, c) => a + (c.itemViejo?.qty || 0), 0);
          const cambiado = qtyCambiada > 0;
          return (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0", fontSize: 12, gap: 8, opacity: cambiado ? 0.5 : 1 }}>
              <span style={{ color: ticket.text, textDecoration: cambiado ? "line-through" : "none" }}>
                {item.qty}× {item.nombre}
                {cambiado && (
                  <span style={{ marginLeft: 6, fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".03em", color: claro ? "#b45309" : "var(--amber)" }}>
                    cambiado
                  </span>
                )}
              </span>
              <span style={{ color: ticket.accent, fontWeight: 600, whiteSpace: "nowrap", textDecoration: cambiado ? "line-through" : "none" }}>
                {fmt(item.precio * item.qty)}
              </span>
            </div>
          );
        })}

        <div style={{ height: 1, background: ticket.divider, margin: "10px 0" }}/>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 16, fontWeight: 700, padding: "4px 0" }}>
          <span style={{ color: ticket.title }}>TOTAL</span>
          <span style={{ color: ticket.title }}>{fmt(venta.total)}</span>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn" style={{ flex: 1, justifyContent: "center" }} onClick={() => window.print()}>
          <Icon name="printer" size={14}/> Imprimir
        </button>
        <button className="btn btn-primary" style={{ flex: 1, justifyContent: "center" }} onClick={onClose}>
          <Icon name="check" size={14}/> Listo
        </button>
      </div>
    </Modal>
  );
}

function TLine({ label, value, ticket }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0", fontSize: 12, gap: 8 }}>
      <span style={{ color: ticket.muted, whiteSpace: "nowrap" }}>{label}</span>
      <span style={{ color: ticket.text, textAlign: "right", wordBreak: "break-word" }}>{value}</span>
    </div>
  );
}

const styles = {
  oscuro: {
    bg:      "var(--bg3)",
    title:   "var(--text1)",
    text:    "var(--text1)",
    muted:   "var(--text3)",
    divider: "var(--border)",
    accent:  "var(--accent2)",
  },
  claro: {
    bg:      "#ffffff",
    title:   "#111111",
    text:    "#222222",
    muted:   "#777777",
    divider: "#dddddd",
    accent:  "#5048c8",
  },
};

const toggleBtn = {
  display: "flex", alignItems: "center", gap: 6,
  padding: "5px 12px", fontSize: 12, border: "1px solid transparent",
  borderRadius: 6, cursor: "pointer",
  fontFamily: "inherit", transition: "all .15s",
};

// ─── MODAL NUEVO CLIENTE ───────────────────────────────────────────────────────
