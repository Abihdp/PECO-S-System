import { Modal } from "../ui/Modal";
import Icon from "../ui/Icon";
import { fmt } from "../../utils/helpers";

export default function ModalComprobanteCambio({ cambio, onClose }) {
  const esNotaCredito = cambio.diferencia < 0;
  const esNotaDebito   = cambio.diferencia > 0;
  const sinDiferencia  = cambio.diferencia === 0;

  const tipoLabel = esNotaCredito ? "Nota de Crédito" : esNotaDebito ? "Nota de Débito" : "Comprobante de Cambio";
  const tipoColor = esNotaCredito ? "var(--amber)" : esNotaDebito ? "var(--blue)" : "var(--green)";

  return (
    <Modal onClose={onClose} size="modal-sm">
      <div className="modal-header">
        <div className="modal-title">{cambio.nro}</div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      <div style={{ background: "var(--bg3)", borderRadius: 8, padding: 16, marginBottom: 16 }}>
        <div style={{ textAlign: "center", marginBottom: 14 }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: "var(--text1)" }}>PECO S.</div>
          <div style={{
            display: "inline-block", marginTop: 6, padding: "3px 12px", borderRadius: 99,
            fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".04em",
            background: `color-mix(in srgb, ${tipoColor} 14%, transparent)`, color: tipoColor,
          }}>
            {tipoLabel}
          </div>
          <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 6 }}>
            {cambio.fecha} · {cambio.hora?.slice(0, 5)}
          </div>
        </div>

        <div className="divider" />

        <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 4 }}>
          Cliente: <strong style={{ color: "var(--text1)" }}>{cambio.ventaOriginalCliente}</strong>
        </div>
        <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 4 }}>
          Venta original: <strong style={{ color: "var(--text1)" }}>#{cambio.ventaOriginalId}</strong>
        </div>
        {cambio.motivo && (
          <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 4 }}>
            Motivo: {cambio.motivo}
          </div>
        )}

        <div className="divider" />

        <div style={{ fontSize: 12, color: "var(--text3)", marginBottom: 6 }}>Artículo devuelto</div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 10 }}>
          <span>{cambio.itemViejo.qty}× {cambio.itemViejo.nombre}</span>
          <span style={{ color: "var(--text2)" }}>−{fmt(cambio.totalViejo)}</span>
        </div>

        <div style={{ fontSize: 12, color: "var(--text3)", marginBottom: 6 }}>Artículo nuevo</div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 10 }}>
          <span>{cambio.qtyNuevo}× {cambio.productoNuevo.nombre}</span>
          <span style={{ color: "var(--text2)" }}>+{fmt(cambio.totalNuevo)}</span>
        </div>

        <div className="divider" />

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text1)" }}>
            {esNotaCredito ? "A favor del cliente" : esNotaDebito ? "A cobrar al cliente" : "Diferencia"}
          </span>
          <span style={{ fontSize: 22, fontWeight: 700, color: tipoColor }}>
            {fmt(Math.abs(cambio.diferencia))}
          </span>
        </div>

        {esNotaDebito && (
          <div style={{ marginTop: 8, fontSize: 12, color: "var(--text3)", textAlign: "right" }}>
            Cobrado por {cambio.formaPagoDif}
          </div>
        )}

        {esNotaCredito && (
          <div style={{ marginTop: 8, fontSize: 12, color: "var(--text3)", textAlign: "right" }}>
            {cambio.formaPagoDif === "Cuenta Corriente"
              ? "Acreditado en cuenta corriente del cliente"
              : `Devuelto por ${cambio.formaPagoDif}`}
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn" style={{ flex: 1, justifyContent: "center" }} onClick={() => window.print()}>
          <Icon name="printer" size={14} /> Imprimir
        </button>
        <button className="btn btn-primary" style={{ flex: 1, justifyContent: "center" }} onClick={onClose}>
          <Icon name="check" size={14} /> Listo
        </button>
      </div>
    </Modal>
  );
}