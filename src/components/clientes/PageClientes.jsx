import { useState, useMemo } from "react";
import Icon from "../ui/Icon.jsx";
import { Modal } from "../ui/Modal.jsx";
import { fmt, today, uid, montoCtaCte, calcularMoraCliente, detalleVentasCtaCte } from "../../utils/helpers.js";
import ModalNuevoCliente from "./ModalNuevoCliente.jsx";
import ConfigMora from "./ConfigMora.jsx";
import ModalDetalleCtaCte from "./ModalDetalleCtaCte.jsx";

const FORMAS_PAGO_COBRO = ["Efectivo", "Transferencia", "Tarjeta Débito", "Tarjeta Crédito", "Cheque", "Mercado Pago"];

function nextReciboNumero(recibos) {
  const count = (recibos || []).filter(r => r.tipo === "Recibo").length + 1;
  return `R-${String(count).padStart(4, "0")}`;
}

// ─── Helpers de exportación — tabla clientes ──────────────────────────────────
function exportCSV(rows, filename) {
  const headers = ["Nombre","DNI","Teléfono","Dirección","IVA","Días de mora","% recargo","Saldo original","Recargo mora","Total con recargo","Primera compra","Última compra","Total compras"];
  const lines = [headers.join(","), ...rows.map(r =>
    [r.nombre, r.dni, r.tel, `"${r.dir}"`, r.iva,
     r.diasMora ?? "-", r.pctAplicado || 0, r.saldoOriginal, r.recargo, r.saldoConRecargo, r.primeraCompra||"-", r.ultimaCompra||"-", r.totalCompras
    ].join(",")
  )];
  const blob = new Blob([lines.join("\n")], { type:"text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

function exportHTML(rows, filename) {
  const filas = rows.map(r => `
    <tr>
      <td>${r.nombre}</td><td>${r.dni}</td><td>${r.tel}</td>
      <td>${r.iva}</td>
      <td style="text-align:right">${r.diasMora ?? "-"}</td>
      <td style="text-align:right">${r.pctAplicado ? `+${r.pctAplicado}%` : "-"}</td>
      <td style="text-align:right">$${Math.round(r.saldoOriginal).toLocaleString("es-AR")}</td>
      <td style="text-align:right">$${Math.round(r.recargo).toLocaleString("es-AR")}</td>
      <td style="text-align:right;color:${r.saldoConRecargo>0?"#c0392b":"#27ae60"};font-weight:600">
        $${Math.round(r.saldoConRecargo).toLocaleString("es-AR")}
      </td>
      <td>${r.primeraCompra||"-"}</td>
      <td>${r.ultimaCompra||"-"}</td>
      <td style="text-align:right">$${r.totalCompras.toLocaleString("es-AR")}</td>
    </tr>`).join("");

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
  <title>Clientes - Cuenta Corriente</title>
  <style>
    body{font-family:Arial,sans-serif;padding:24px;color:#1a1a2e}
    h2{margin-bottom:4px}p{color:#666;font-size:13px;margin-bottom:20px}
    table{width:100%;border-collapse:collapse;font-size:13px}
    th{background:#2c2c54;color:#fff;padding:10px 12px;text-align:left}
    td{padding:9px 12px;border-bottom:1px solid #eee}
    tr:nth-child(even) td{background:#f9f9f9}
    .footer{margin-top:20px;font-size:11px;color:#999}
  </style></head><body>
  <h2>Reporte de Clientes — Cuenta Corriente</h2>
  <p>Generado el ${new Date().toLocaleDateString("es-AR",{day:"numeric",month:"long",year:"numeric"})}</p>
  <table>
    <thead><tr>
      <th>Nombre</th><th>DNI</th><th>Teléfono</th><th>IVA</th>
      <th>Días de mora</th><th>% recargo</th><th>Saldo</th><th>Primera compra</th><th>Última compra</th><th>Total compras</th>
    </tr></thead>
    <tbody>${filas}</tbody>
  </table>
  <div class="footer">PECO S. — Sistema de Gestión Comercial</div>
  </body></html>`;

  const blob = new Blob([html], { type:"text/html;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

// ─── Helpers de exportación — reporte por período ─────────────────────────────
const _estadoLabel = e =>
  e === "al_dia" ? "Al día" : e === "con_saldo" ? "Con saldo"
  : e === "vencido_30" ? "Vencido +30" : "Vencido +60";

function exportCSVReporte(rows, filename) {
  const headers = ["Cliente","DNI","Primera deuda período","Última deuda período",
    "Compras período","Pagos período","Saldo período","Saldo total","Días de mora","Estado"];
  const lines = [headers.join(","), ...rows.map(r =>
    [`"${r.nombre}"`, r.dni, r.primeraDeuda||"-", r.ultimaDeuda||"-",
     r.comprasPeriodo, r.pagosPeriodo, r.saldoPeriodo, r.saldoTotal,
     r.diasMora, _estadoLabel(r.estadoBadge)
    ].join(",")
  )];
  const blob = new Blob([lines.join("\n")], { type:"text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

function exportHTMLReporte(rows, metrics, desde, hasta, filename) {
  const periodoLabel = (desde || hasta) ? `${desde || "inicio"} al ${hasta || "hoy"}` : "Todo el historial";
  const estadoStyle = e =>
    e === "al_dia" ? "background:#d4edda;color:#155724"
    : e === "con_saldo" ? "background:#fff3cd;color:#856404"
    : e === "vencido_30" ? "background:#fde8e8;color:#c0392b"
    : "background:#7f1d1d;color:#fff";

  const filas = rows.map(r => `
    <tr${r.diasMora > 60 ? ' style="background:#fff5f5"' : ''}>
      <td>${r.nombre}</td><td>${r.dni}</td>
      <td>${r.primeraDeuda||"-"}</td><td>${r.ultimaDeuda||"-"}</td>
      <td style="text-align:right">$${Math.round(r.comprasPeriodo).toLocaleString("es-AR")}</td>
      <td style="text-align:right;color:#27ae60">$${Math.round(r.pagosPeriodo).toLocaleString("es-AR")}</td>
      <td style="text-align:right;color:${r.saldoPeriodo>0?"#e67e22":"#27ae60"}">$${Math.round(r.saldoPeriodo).toLocaleString("es-AR")}</td>
      <td style="text-align:right;font-weight:700;color:${r.saldoTotal>0?"#c0392b":"#27ae60"}">$${Math.round(r.saldoTotal).toLocaleString("es-AR")}</td>
      <td style="text-align:right">${r.diasMora}</td>
      <td><span style="padding:2px 8px;border-radius:99px;font-size:11px;font-weight:600;${estadoStyle(r.estadoBadge)}">${_estadoLabel(r.estadoBadge)}</span></td>
    </tr>`).join("");

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<title>Reporte Cta. Cte. — PECO S.</title>
<style>
  body{font-family:Arial,sans-serif;padding:24px;color:#1a1a2e}
  h2{margin-bottom:4px}
  p.sub{color:#666;font-size:13px;margin-bottom:16px}
  .metrics{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:20px}
  .metric{background:#f5f5f5;border-radius:6px;padding:12px 18px;min-width:150px}
  .metric label{display:block;font-size:10px;color:#666;text-transform:uppercase;letter-spacing:.04em;font-weight:600;margin-bottom:4px}
  .metric strong{font-size:17px;font-weight:700}
  table{width:100%;border-collapse:collapse;font-size:12px}
  th{background:#2c2c54;color:#fff;padding:9px 10px;text-align:left;white-space:nowrap}
  td{padding:8px 10px;border-bottom:1px solid #eee}
  tr:nth-child(even) td{background:#f9f9f9}
  .footer{margin-top:20px;font-size:11px;color:#999}
</style></head><body>
<h2>Reporte de Cuenta Corriente por Período — PECO S.</h2>
<p class="sub">Período: ${periodoLabel} &nbsp;·&nbsp; Generado: ${new Date().toLocaleDateString("es-AR",{day:"numeric",month:"long",year:"numeric"})}</p>
<div class="metrics">
  <div class="metric"><label>Deuda generada en período</label><strong>$${Math.round(metrics.totalDeuda).toLocaleString("es-AR")}</strong></div>
  <div class="metric"><label>Pagado en período</label><strong style="color:#27ae60">$${Math.round(metrics.totalPagado).toLocaleString("es-AR")}</strong></div>
  <div class="metric"><label>Saldo neto período</label><strong style="color:${metrics.saldoNeto>0?"#c0392b":"#27ae60"}">$${Math.round(metrics.saldoNeto).toLocaleString("es-AR")}</strong></div>
  <div class="metric"><label>Clientes con saldo</label><strong>${metrics.conSaldo}</strong></div>
  <div class="metric"><label>Monto vencido (+30d)</label><strong style="color:#c0392b">$${Math.round(metrics.montoVencido).toLocaleString("es-AR")}</strong></div>
</div>
<table>
  <thead><tr>
    <th>Cliente</th><th>DNI</th><th>Primera deuda</th><th>Última deuda</th>
    <th>Compras período</th><th>Pagos período</th><th>Saldo período</th>
    <th>Saldo total</th><th>Días mora</th><th>Estado</th>
  </tr></thead>
  <tbody>${filas}</tbody>
</table>
<div class="footer">PECO S. — Sistema de Gestión Comercial</div>
</body></html>`;

  const blob = new Blob([html], { type:"text/html;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

// ─── Modal historial de cliente ────────────────────────────────────────────────
export function ModalHistorial({ cliente, ventas, pagos, configMoraGlobal, onClose, onConfigMora, usuarioActivo }) {
  const ventasCliente = ventas
    .filter(v => v.clienteId === cliente.id)
    .sort((a,b) => b.fecha.localeCompare(a.fecha));

  const pagosCliente = (pagos || [])
    .filter(p => p.clienteId === cliente.id)
    .sort((a,b) => b.fecha.localeCompare(a.fecha));

  const totalComprado = ventasCliente.reduce((a,v) => a+v.total, 0);
  const totalCtaCte   = ventasCliente.reduce((a,v) => a+montoCtaCte(v), 0);
  const totalPagado   = pagosCliente.reduce((a,p) => a+p.monto, 0);
  const saldo         = totalCtaCte - totalPagado;

  const mora = calcularMoraCliente(cliente.id, ventas, pagos, configMoraGlobal, cliente.configMora);
  const ventasDetalle = detalleVentasCtaCte(cliente.id, ventas, pagos);
  const configLabel = cliente.configMora?.usarGlobal === false ? "Individual" : "Global";
  const configValues = mora.config || {};

  const [tab, setTab] = useState("compras");

  return (
    <Modal onClose={onClose} size="modal-lg">
      <div className="modal-header">
        <div>
          <div className="modal-title">{cliente.nombre}</div>
          <div style={{fontSize:12,color:"var(--text3)",marginTop:2}}>
            {cliente.iva} · DNI {cliente.dni} · {cliente.tel}
          </div>
        </div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:18}}>
        {[
          { label:"Total comprado",    val:fmt(totalComprado),       color:"var(--text1)" },
          { label:"En cta. corriente", val:fmt(totalCtaCte),         color:"var(--amber)"  },
          { label:"Total pagado",      val:fmt(totalPagado),         color:"var(--green)"  },
          { label:"Saldo pendiente",   val:fmt(mora.saldoConRecargo),
            sub: mora.recargo > 0 ? `Incluye +${mora.config.pctAplicado}% por mora (${mora.diasMora} días)` : null,
            color: mora.saldoConRecargo>0?"var(--red)":"var(--green)" },
        ].map((m,i) => (
          <div key={i} style={{background:"var(--bg3)",border:"1px solid var(--border)",borderRadius:"var(--radius)",padding:"12px 14px"}}>
            <div style={{fontSize:11,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".04em",marginBottom:4,fontWeight:600}}>{m.label}</div>
            <div style={{fontSize:18,fontWeight:700,color:m.color}}>{m.val}</div>
            {m.sub && <div style={{fontSize:10,color:"var(--amber)",marginTop:3}}>{m.sub}</div>}
          </div>
        ))}
      </div>

      <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:10,marginBottom:18}}>
        <div style={{background:"var(--bg3)",border:"1px solid var(--border)",borderRadius:"var(--radius)",padding:14}}>
          <div className="form-label" style={{marginBottom:6}}>Estado de mora</div>
          <div style={{fontSize:14,fontWeight:700,color:"var(--text1)",marginBottom:8}}>{mora.estado.replace(/_/g, " ")}</div>
          <div style={{fontSize:12,color:"var(--text3)",marginBottom:4}}>Días de mora actuales</div>
          <div style={{fontSize:18,fontWeight:700}}>{mora.diasMora ?? "—"}</div>
        </div>
        <div style={{background:"var(--bg3)",border:"1px solid var(--border)",borderRadius:"var(--radius)",padding:14}}>
          <div className="form-label" style={{marginBottom:6}}>Configuración aplicada</div>
          <div style={{fontSize:13,color:"var(--text2)",marginBottom:10}}>{configLabel} ({configValues.pctAplicado ?? configValues.pct}% {configValues.tipo === "mensual" ? "/mes" : configValues.tipo === "diario" ? "/día" : ""})</div>
          <div style={{fontSize:12,color:"var(--text3)",marginBottom:4}}>Días de gracia</div>
          <div style={{fontSize:16,fontWeight:700}}>{configValues.diasGracia}</div>
          <div style={{fontSize:12,color:"var(--text3)",marginTop:8}}>Total original</div>
          <div style={{fontSize:16,fontWeight:700}}>{fmt(mora.saldoOriginal)}</div>
          <div style={{fontSize:12,color:"var(--text3)",marginTop:8}}>Recargo</div>
          <div style={{fontSize:16,fontWeight:700,color:"var(--amber)"}}>{fmt(mora.recargo)}</div>
        </div>
      </div>

      <div style={{display:"flex",background:"var(--bg3)",border:"1px solid var(--border)",borderRadius:8,overflow:"hidden",marginBottom:16,width:"fit-content"}}>
        {[["compras","Compras"],["pagos","Pagos cta. cte."]].map(([k,l]) => (
          <button key={k} onClick={()=>setTab(k)} style={{
            padding:"7px 18px",fontSize:13,fontWeight:500,border:"none",cursor:"pointer",
            background: tab===k ? "var(--accent)" : "transparent",
            color: tab===k ? "#fff" : "var(--text2)"
          }}>{l}</button>
        ))}
      </div>

      {tab==="compras" && (
        <div style={{background:"var(--bg3)",border:"1px solid var(--border)",borderRadius:"var(--radius)",overflow:"hidden"}}>
          {ventasDetalle.length === 0 ? (
            <div style={{padding:30,textAlign:"center",color:"var(--text3)",fontSize:13}}>Sin compras registradas</div>
          ) : (
            <table style={{width:"100%",borderCollapse:"collapse"}}>
              <thead>
                <tr style={{borderBottom:"1px solid var(--border)"}}>
                  {["Fecha","Items","Pago","Saldo pendiente","Mora","Total"].map(h=>(
                    <th key={h} style={{padding:"8px 12px",fontSize:11,fontWeight:600,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".04em",textAlign:"left"}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ventasDetalle.map(v => (
                  <tr key={v.id} style={{borderBottom:"1px solid var(--border)"}}>
                    <td style={{padding:"9px 12px",fontSize:13,color:"var(--text2)"}}>{v.fecha}</td>
                    <td style={{padding:"9px 12px",fontSize:12,color:"var(--text3)"}}>{v.items.map(i=>`${i.qty}x ${i.nombre}`).join(", ")}</td>
                    <td style={{padding:"9px 12px"}}>{fmt(montoCtaCte(v))}</td>
                    <td style={{padding:"9px 12px",fontSize:12}}>{fmt(v.saldoPendiente)}</td>
                    <td style={{padding:"9px 12px"}}>
                      {v.saldoPendiente > 0 && v.diasMora > configValues.diasGracia ? (
                        <span className="badge badge-danger">{v.diasMora} días</span>
                      ) : v.saldoPendiente > 0 ? (
                        <span style={{fontSize:11,color:"var(--text3)"}}>{v.diasMora} días</span>
                      ) : (
                        <span style={{fontSize:11,color:"var(--text3)"}}>Pagado</span>
                      )}
                    </td>
                    <td style={{padding:"9px 12px",fontWeight:600,color:"var(--accent2)",textAlign:"right"}}>{fmt(v.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab==="pagos" && (
        <div style={{background:"var(--bg3)",border:"1px solid var(--border)",borderRadius:"var(--radius)",overflow:"hidden"}}>
          {pagosCliente.length === 0 ? (
            <div style={{padding:30,textAlign:"center",color:"var(--text3)",fontSize:13}}>Sin pagos registrados</div>
          ) : (
            <table style={{width:"100%",borderCollapse:"collapse"}}>
              <thead>
                <tr style={{borderBottom:"1px solid var(--border)"}}>
                  {["Fecha","Observación","Monto"].map(h=>(
                    <th key={h} style={{padding:"8px 12px",fontSize:11,fontWeight:600,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".04em",textAlign:"left"}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pagosCliente.map(p => (
                  <tr key={p.id} style={{borderBottom:"1px solid var(--border)"}}>
                    <td style={{padding:"9px 12px",fontSize:13,color:"var(--text2)"}}>{p.fecha}</td>
                    <td style={{padding:"9px 12px",fontSize:13,color:"var(--text3)"}}>{p.observacion}</td>
                    <td style={{padding:"9px 12px",fontWeight:600,color:"var(--green)",textAlign:"right"}}>
                      +{fmt(p.monto)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div style={{marginTop:16,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        {usuarioActivo?.rol === "admin" && (
          <button className="btn btn-ghost" onClick={() => onConfigMora?.()}>Configurar mora individual</button>
        )}
        <button className="btn" onClick={onClose}>Cerrar</button>
      </div>
    </Modal>
  );
}

// ─── Page principal ────────────────────────────────────────────────────────────
export default function PageClientes({ clientes, setClientes, ventas, pagosCtaCte, setPagosCtaCte, cambiosArticulo, configMora, setConfigMora, recibos, setRecibos, caja, usuarioActivo }) {
  const [showModal, setShowModal] = useState(false);
  const [historialCliente, setHistorialCliente] = useState(null);
  const [tab, setTab] = useState("todos");
  const [busqueda, setBusqueda] = useState("");
  const [vencidosFiltro, setVencidosFiltro] = useState("todos");
  const [diasCustom, setDiasCustom] = useState(30);
  const [ordenVencidos, setOrdenVencidos] = useState("mayor_deuda");
  const [editConfigGlobal, setEditConfigGlobal] = useState(false);
  const [editConfigCliente, setEditConfigCliente] = useState(null);
  const [pagoCliente, setPagoCliente] = useState(null);
  const [pagoMonto, setPagoMonto] = useState(0);
  const [pagoObservacion, setPagoObservacion] = useState("");
  const [pagoFormaPago, setPagoFormaPago] = useState("Efectivo");

  // Estado para el reporte por período
  const [reporteDesde, setReporteDesde] = useState("");
  const [reporteHasta, setReporteHasta] = useState("");
  const [reporteClienteId, setReporteClienteId] = useState("");
  const [reporteEstado, setReporteEstado] = useState("todos");
  const [reporteDiasMin, setReporteDiasMin] = useState(0);
  const [reporteDetalleCliente, setReporteDetalleCliente] = useState(null);

  const clientesConSaldo = useMemo(() => {
    return clientes.map(c => {
      const mora = calcularMoraCliente(c.id, ventas, pagosCtaCte, configMora, c.configMora);
      const ventasCliente = ventas.filter(v => v.clienteId===c.id);
      const todasVentas = [...ventasCliente].sort((a,b)=>a.fecha.localeCompare(b.fecha));
      const primeraCompra = todasVentas[0]?.fecha || null;
      const ultimaCompra = todasVentas[todasVentas.length-1]?.fecha || null;
      const totalCompras = todasVentas.reduce((a,v)=>a+v.total,0);
      return { ...c, ...mora, primeraCompra, ultimaCompra, totalCompras };
    });
  }, [clientes, ventas, pagosCtaCte, configMora]);

  const filtrados = useMemo(() => {
    let lista = clientesConSaldo;
    if (tab === "ctacte") {
      lista = lista.filter(c => c.saldoOriginal > 0);
    }
    if (tab === "vencidos") {
      lista = lista.filter(c => c.estado === "vencido_leve" || c.estado === "vencido_grave");
      const threshold = vencidosFiltro === "todos" ? 0 : vencidosFiltro === "custom" ? Number(diasCustom) : Number(vencidosFiltro);
      if (threshold > 0) lista = lista.filter(c => c.diasMora > threshold);
      if (ordenVencidos === "mayor_mora") lista = lista.sort((a,b) => (b.diasMora || 0) - (a.diasMora || 0));
      if (ordenVencidos === "mayor_deuda") lista = lista.sort((a,b) => b.saldoOriginal - a.saldoOriginal);
      if (ordenVencidos === "nombre") lista = lista.sort((a,b) => a.nombre.localeCompare(b.nombre));
    }
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      lista = lista.filter(c =>
        c.nombre.toLowerCase().includes(q) ||
        c.dni.includes(q) ||
        c.tel.includes(q)
      );
    }
    return lista;
  }, [clientesConSaldo, tab, busqueda, vencidosFiltro, diasCustom, ordenVencidos]);

  const rowsExport = clientesConSaldo.filter(c=>c.saldoOriginal>0);

  const vencidosMetrics = useMemo(() => {
    const vencidosAll = clientesConSaldo.filter(c => c.estado === "vencido_leve" || c.estado === "vencido_grave");
    return {
      totalOriginal: vencidosAll.reduce((a,c)=>a+c.saldoOriginal,0),
      totalRecargo: vencidosAll.reduce((a,c)=>a+c.recargo,0),
      totalConRecargo: vencidosAll.reduce((a,c)=>a+c.saldoConRecargo,0),
      clientesVencidos: vencidosAll.length,
      clientesEnGracia: clientesConSaldo.filter(c => c.estado === "en_gracia").length,
    };
  }, [clientesConSaldo]);

  // ─── Datos del reporte por período ───────────────────────────────────────────
  const reporteData = useMemo(() => {
    if (tab !== "reporte") return [];
    return clientes
      .filter(c => !reporteClienteId || String(c.id) === String(reporteClienteId))
      .map(c => {
        const allVentasCtaCte = (ventas || []).filter(v => v.clienteId === c.id && montoCtaCte(v) > 0);

        const ventasPeriodo = allVentasCtaCte
          .filter(v => (!reporteDesde || v.fecha >= reporteDesde) && (!reporteHasta || v.fecha <= reporteHasta))
          .sort((a, b) => a.fecha.localeCompare(b.fecha));

        const pagosPeriodoArr = (pagosCtaCte || []).filter(p =>
          p.clienteId === c.id &&
          (!reporteDesde || p.fecha >= reporteDesde) &&
          (!reporteHasta || p.fecha <= reporteHasta)
        );

        const comprasPeriodo = ventasPeriodo.reduce((a, v) => a + montoCtaCte(v), 0);
        const pagosPeriodo = pagosPeriodoArr.reduce((a, p) => a + p.monto, 0);
        const saldoPeriodo = comprasPeriodo - pagosPeriodo;
        const primeraDeuda = ventasPeriodo[0]?.fecha || null;
        const ultimaDeuda = ventasPeriodo[ventasPeriodo.length - 1]?.fecha || null;

        const mora = calcularMoraCliente(c.id, ventas, pagosCtaCte, configMora, c.configMora);
        const diasMora = mora.diasMora ?? 0;

        // Incluir si tuvo actividad en el período, o (sin filtro de fecha) si tiene historial ctacte
        const hasPeriodActivity = comprasPeriodo > 0 || pagosPeriodo > 0;
        const hasHistoricalActivity = !reporteDesde && !reporteHasta && allVentasCtaCte.length > 0;
        if (!hasPeriodActivity && !hasHistoricalActivity) return null;

        let estadoBadge;
        if (mora.saldoOriginal <= 0) estadoBadge = "al_dia";
        else if (diasMora > 60) estadoBadge = "vencido_60";
        else if (diasMora > 30) estadoBadge = "vencido_30";
        else estadoBadge = "con_saldo";

        return { ...c, comprasPeriodo, pagosPeriodo, saldoPeriodo, saldoTotal: mora.saldoOriginal, saldoConRecargo: mora.saldoConRecargo, recargo: mora.recargo, diasMora, estadoBadge, primeraDeuda, ultimaDeuda };
      })
      .filter(Boolean)
      .filter(c => {
        if (reporteEstado === "pendiente" && c.saldoTotal <= 0) return false;
        if (reporteEstado === "al_dia" && c.saldoTotal > 0) return false;
        if (reporteEstado === "vencido" && c.diasMora <= 30) return false;
        if (Number(reporteDiasMin) > 0 && c.diasMora < Number(reporteDiasMin)) return false;
        return true;
      });
  }, [tab, clientes, ventas, pagosCtaCte, configMora, reporteDesde, reporteHasta, reporteClienteId, reporteEstado, reporteDiasMin]);

  const reporteMetrics = useMemo(() => ({
    totalDeuda: reporteData.reduce((a, c) => a + c.comprasPeriodo, 0),
    totalPagado: reporteData.reduce((a, c) => a + c.pagosPeriodo, 0),
    saldoNeto: reporteData.reduce((a, c) => a + c.saldoPeriodo, 0),
    conSaldo: reporteData.filter(c => c.saldoTotal > 0).length,
    montoVencido: reporteData.filter(c => c.diasMora > 30).reduce((a, c) => a + c.saldoTotal, 0),
  }), [reporteData]);

  return (
    <div>
      {/* Header */}
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16,flexWrap:"wrap"}}>

        <div style={{display:"flex",background:"var(--bg2)",border:"1px solid var(--border)",borderRadius:8,overflow:"hidden"}}>
          {[ ["todos","Todos los clientes"], ["ctacte","Cuenta corriente"], ["vencidos","Vencidos"], ["reporte","Reporte Cta. Cte."] ].map(([k,l])=> (
            <button key={k} onClick={()=>setTab(k)} style={{
              padding:"7px 16px",fontSize:13,fontWeight:500,border:"none",cursor:"pointer",
              background: tab===k ? "var(--accent)" : "transparent",
              color: tab===k ? "#fff" : "var(--text2)"
            }}>{l}</button>
          ))}
        </div>

        {tab !== "reporte" && (
          <div style={{position:"relative"}}>
            <div style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",color:"var(--text3)",pointerEvents:"none"}}>
              <Icon name="search" size={14}/>
            </div>
            <input
              style={{paddingLeft:32,padding:"7px 12px 7px 32px",fontSize:13,background:"var(--bg2)",border:"1px solid var(--border2)",borderRadius:"var(--radius-sm)",color:"var(--text1)",fontFamily:"inherit",outline:"none",width:200}}
              placeholder="Buscar cliente..."
              value={busqueda}
              onChange={e=>setBusqueda(e.target.value)}
            />
          </div>
        )}

        <div style={{marginLeft:"auto",display:"flex",gap:8,flexWrap:"wrap"}}>
          {usuarioActivo?.rol === "admin" && (
            <button className="btn" onClick={()=>setEditConfigGlobal(true)}>
              <Icon name="settings" size={14}/> Configurar mora
            </button>
          )}
          {tab === "ctacte" && (
            <>
              <button className="btn" onClick={()=>exportCSV(rowsExport,"clientes-ctacte.csv")}><Icon name="chart" size={14}/> Exportar CSV</button>
              <button className="btn" onClick={()=>exportHTML(rowsExport,"clientes-ctacte.html")}><Icon name="printer" size={14}/> Exportar PDF/HTML</button>
            </>
          )}
          {tab === "reporte" && (
            <>
              <button className="btn" onClick={()=>exportCSVReporte(reporteData,`reporte-ctacte${reporteDesde?"-"+reporteDesde:""}.csv`)}>
                <Icon name="chart" size={14}/> Exportar CSV
              </button>
              <button className="btn" onClick={()=>exportHTMLReporte(reporteData,reporteMetrics,reporteDesde,reporteHasta,`reporte-ctacte${reporteDesde?"-"+reporteDesde:""}.html`)}>
                <Icon name="printer" size={14}/> Exportar PDF/HTML
              </button>
            </>
          )}
          <button className="btn btn-primary" onClick={()=>setShowModal(true)}><Icon name="plus" size={15}/> Nuevo cliente</button>
        </div>
      </div>

      {/* Métricas vencidos */}
      {tab === "vencidos" && (
        <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:12,marginBottom:16}}>
          {[
            { label:"Saldo original vencido", val:fmt(vencidosMetrics.totalOriginal), color:"var(--text1)" },
            { label:"Total recargos", val:fmt(vencidosMetrics.totalRecargo), color:"var(--amber)" },
            { label:"Total con recargo", val:fmt(vencidosMetrics.totalConRecargo), color:"var(--red)" },
            { label:"Clientes vencidos", val:vencidosMetrics.clientesVencidos, color:"var(--text1)" },
            { label:"Clientes en gracia", val:vencidosMetrics.clientesEnGracia, color:"var(--green)" },
          ].map((m,i) => (
            <div key={i} style={{background:"var(--bg2)",border:"1px solid var(--border)",borderRadius:"var(--radius)",padding:"14px 16px"}}>
              <div style={{fontSize:11,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".04em",marginBottom:4,fontWeight:600}}>{m.label}</div>
              <div style={{fontSize:22,fontWeight:700,color:m.color}}>{m.val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Controles vencidos */}
      {tab === "vencidos" && (
        <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:16}}>
          <div style={{display:"flex",gap:6,alignItems:"center"}}>
            <span style={{fontSize:12,color:"var(--text3)"}}>Umbral de días de mora:</span>
            {["todos","30","60","90","custom"].map(v => (
              <button key={v} onClick={()=>setVencidosFiltro(v)} className={`btn btn-sm ${vencidosFiltro===v?"btn-primary":"btn-ghost"}`}>
                {v==="todos"?"Todos con mora":v==="custom"?"Personalizado":"+"+v+" días"}
              </button>
            ))}
          </div>
          {vencidosFiltro === "custom" && (
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <input type="number" className="form-input" style={{width:90}} min={1} value={diasCustom} onChange={e=>setDiasCustom(Number(e.target.value) || 0)} />
              <span style={{fontSize:12,color:"var(--text3)"}}>días</span>
            </div>
          )}
          <div style={{display:"flex",gap:6,alignItems:"center",marginLeft:"auto"}}>
            <span style={{fontSize:12,color:"var(--text3)"}}>Ordenar por:</span>
            {[["mayor_deuda","Mayor deuda"],["mayor_mora","Mayor mora"],["nombre","Nombre"]].map(([val,label]) => (
              <button key={val} onClick={()=>setOrdenVencidos(val)} className={`btn btn-sm ${ordenVencidos===val?"btn-primary":"btn-ghost"}`}>{label}</button>
            ))}
          </div>
        </div>
      )}

      {/* Tabla clientes (todos / ctacte / vencidos) */}
      {tab !== "reporte" && (
        <div className="card">
          <div className="card-title">
            {tab === "todos" && "Clientes registrados"}
            {tab === "ctacte" && "Clientes con cuenta corriente"}
            {tab === "vencidos" && "Clientes vencidos"}
            <span style={{marginLeft:8,fontWeight:400,color:"var(--text3)",fontSize:11}}>{filtrados.length} resultado{filtrados.length!==1?"s":""}</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>DNI</th>
                  <th>Teléfono</th>
                  <th>IVA</th>
                  {tab === "ctacte" && <th>Primera compra</th>}
                  {tab === "ctacte" && <th>Última compra</th>}
                  <th>Total compras</th>
                  {tab === "ctacte" && <th>Saldo original</th>}
                  {tab === "ctacte" && <th>Recargo mora</th>}
                  {tab === "ctacte" && <th>Total con recargo</th>}
                  {tab === "vencidos" && <th>Días de mora</th>}
                  {tab === "vencidos" && <th>Configuración</th>}
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtrados.length===0 && (
                  <tr><td colSpan={12} style={{textAlign:"center",padding:30,color:"var(--text3)"}}>Sin resultados</td></tr>
                )}
                {filtrados.map(c => {
                  const configLabel = c.config?.usarGlobal === false ? "Individual" : "Global";
                  const configText = c.config?.usarEscala
                    ? `${configLabel} (${c.config.pctAplicado ?? c.config.pct}% según escala)`
                    : `${configLabel} (${c.config.pctAplicado ?? c.config.pct}%/${c.config.tipo === "diario" ? "día" : "mes"})`;
                  const moraStyle = c.diasMora > 90 ? { background:"#7f1d1d", color:"#fff" }
                    : c.diasMora > 60 ? { background:"#d97706", color:"#fff" }
                    : c.diasMora > 30 ? { background:"#f59e0b", color:"#1a1a1a" }
                    : { background:"#facc15", color:"#1a1a1a" };
                  return (
                    <tr key={c.id}>
                      <td style={{color:"var(--text1)",fontWeight:500}}>{c.nombre}</td>
                      <td className="mono">{c.dni}</td>
                      <td style={{color:"var(--text3)"}}>{c.tel}</td>
                      <td><span className="badge badge-accent">{c.iva}</span></td>
                      {tab === "ctacte" && <td style={{fontSize:12,color:"var(--text3)"}}>{c.primeraCompra||"—"}</td>}
                      {tab === "ctacte" && <td style={{fontSize:12,color:"var(--text3)"}}>{c.ultimaCompra||"—"}</td>}
                      <td style={{color:"var(--text2)"}}>{fmt(c.totalCompras)}</td>
                      {tab === "ctacte" && <td>{fmt(c.saldoOriginal)}</td>}
                      {tab === "ctacte" && <td>{fmt(c.recargo)}</td>}
                      {tab === "ctacte" && <td><span style={{fontWeight:700,color:c.saldoConRecargo>0?"var(--red)":"var(--green)"}}>{fmt(c.saldoConRecargo)}</span></td>}
                      {tab === "vencidos" && (
                        <td>
                          {c.diasMora != null ? (
                            <span className="badge" style={{padding:"3px 8px",borderRadius:99,fontSize:11,...moraStyle}}>{c.diasMora} días</span>
                          ) : "—"}
                        </td>
                      )}
                      {tab === "vencidos" && <td style={{fontSize:12,color:"var(--text3)"}}>{configText}</td>}
                      <td style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                        <button className="btn btn-sm" onClick={()=>setHistorialCliente(c)}><Icon name="chart" size={13}/> Historial</button>
                        {c.saldoOriginal > 0 && (
                          <button className="btn btn-ghost btn-sm" onClick={() => { setPagoCliente(c); setPagoMonto(c.saldoConRecargo); setPagoObservacion(""); setPagoFormaPago("Efectivo"); }}>
                            <Icon name="plus" size={13}/> Pago
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Panel Reporte Cta. Cte. por período ─────────────────────────────── */}
      {tab === "reporte" && (
        <>
          {/* Filtros */}
          <div className="card" style={{marginBottom:14}}>
            <div className="card-title">Filtros del reporte</div>
            <div className="form-row form-row-3" style={{gap:12,alignItems:"flex-end"}}>
              <div className="form-group">
                <label className="form-label">Desde</label>
                <input type="date" className="form-input" value={reporteDesde} onChange={e=>setReporteDesde(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Hasta</label>
                <input type="date" className="form-input" value={reporteHasta} onChange={e=>setReporteHasta(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Cliente</label>
                <select className="form-select" value={reporteClienteId} onChange={e=>setReporteClienteId(e.target.value)}>
                  <option value="">Todos los clientes</option>
                  {clientes.slice().sort((a,b)=>a.nombre.localeCompare(b.nombre)).map(c=>(
                    <option key={c.id} value={String(c.id)}>{c.nombre}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-row form-row-2" style={{gap:12,marginTop:10,alignItems:"flex-end"}}>
              <div className="form-group">
                <label className="form-label">Estado</label>
                <select className="form-select" value={reporteEstado} onChange={e=>setReporteEstado(e.target.value)}>
                  <option value="todos">Todos</option>
                  <option value="pendiente">Solo con saldo pendiente</option>
                  <option value="al_dia">Solo al día</option>
                  <option value="vencido">Solo vencidos (+30 días)</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Días de mora mínimos</label>
                <input type="number" className="form-input" min={0} value={reporteDiasMin}
                  onChange={e=>setReporteDiasMin(e.target.value)} placeholder="0 = sin filtro" />
              </div>
            </div>
          </div>

          {/* Métricas */}
          <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:12,marginBottom:14}}>
            {[
              { label:"Deuda generada en período", val:fmt(reporteMetrics.totalDeuda), color:"var(--text1)" },
              { label:"Pagado en período", val:fmt(reporteMetrics.totalPagado), color:"var(--green)" },
              { label:"Saldo neto período", val:fmt(reporteMetrics.saldoNeto), color:reporteMetrics.saldoNeto>0?"var(--amber)":"var(--green)" },
              { label:"Clientes con saldo", val:reporteMetrics.conSaldo, color:"var(--text1)" },
              { label:"Monto vencido (+30d)", val:fmt(reporteMetrics.montoVencido), color:"var(--red)" },
            ].map((m,i)=>(
              <div key={i} style={{background:"var(--bg2)",border:"1px solid var(--border)",borderRadius:"var(--radius)",padding:"14px 16px"}}>
                <div style={{fontSize:11,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".04em",marginBottom:4,fontWeight:600}}>{m.label}</div>
                <div style={{fontSize:20,fontWeight:700,color:m.color}}>{m.val}</div>
              </div>
            ))}
          </div>

          {/* Tabla */}
          <div className="card">
            <div className="card-title">
              Cuenta corriente por período
              <span style={{marginLeft:8,fontWeight:400,color:"var(--text3)",fontSize:11}}>
                {reporteData.length} cliente{reporteData.length!==1?"s":""}
                {(reporteDesde||reporteHasta) && ` · ${reporteDesde||"inicio"} → ${reporteHasta||"hoy"}`}
              </span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>DNI</th>
                    <th>Primera deuda</th>
                    <th>Última deuda</th>
                    <th>Compras período</th>
                    <th>Pagos período</th>
                    <th>Saldo período</th>
                    <th>Saldo total</th>
                    <th>Días mora</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {reporteData.length === 0 && (
                    <tr><td colSpan={11} style={{textAlign:"center",padding:30,color:"var(--text3)"}}>
                      {(reporteDesde || reporteHasta) ? "Sin actividad en el período seleccionado" : "Sin clientes con cuenta corriente"}
                    </td></tr>
                  )}
                  {reporteData.map(c => {
                    const rowStyle = c.diasMora > 60
                      ? {background:"rgba(239,68,68,0.06)"}
                      : {};
                    const badgeClass = c.estadoBadge === "al_dia" ? "badge badge-ok"
                      : c.estadoBadge === "con_saldo" ? "badge badge-warn"
                      : "badge badge-danger";
                    const badgeLabel = _estadoLabel(c.estadoBadge);
                    const badgeStyle = c.estadoBadge === "vencido_60"
                      ? {background:"#7f1d1d",color:"#fff",borderColor:"transparent"}
                      : {};
                    return (
                      <tr key={c.id} style={{...rowStyle,cursor:"pointer"}}
                        onClick={()=>setReporteDetalleCliente(c)}>
                        <td style={{fontWeight:500,color:"var(--text1)"}}>{c.nombre}</td>
                        <td className="mono">{c.dni}</td>
                        <td style={{fontSize:12,color:"var(--text3)"}}>{c.primeraDeuda||"—"}</td>
                        <td style={{fontSize:12,color:"var(--text3)"}}>{c.ultimaDeuda||"—"}</td>
                        <td style={{textAlign:"right"}}>{fmt(c.comprasPeriodo)}</td>
                        <td style={{textAlign:"right",color:"var(--green)"}}>{fmt(c.pagosPeriodo)}</td>
                        <td style={{textAlign:"right",color:c.saldoPeriodo>0?"var(--amber)":"var(--green)",fontWeight:600}}>{fmt(c.saldoPeriodo)}</td>
                        <td style={{textAlign:"right",fontWeight:700,color:c.saldoTotal>0?"var(--red)":"var(--green)"}}>{fmt(c.saldoTotal)}</td>
                        <td style={{textAlign:"right"}}>
                          {c.diasMora > 0 ? (
                            <span style={{fontSize:12,color:c.diasMora>60?"var(--red)":c.diasMora>30?"var(--amber)":"var(--text2)"}}>{c.diasMora}d</span>
                          ) : "—"}
                        </td>
                        <td>
                          <span className={badgeClass} style={badgeStyle}>{badgeLabel}</span>
                        </td>
                        <td onClick={e=>e.stopPropagation()} style={{whiteSpace:"nowrap"}}>
                          {c.saldoTotal > 0 && (
                            <button className="btn btn-ghost btn-sm" onClick={() => { setPagoCliente(c); setPagoMonto(c.saldoConRecargo); setPagoObservacion(""); setPagoFormaPago("Efectivo"); }}>
                              <Icon name="plus" size={13}/> Pago
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {reporteData.length > 0 && (
              <div style={{padding:"10px 16px",borderTop:"1px solid var(--border)",fontSize:12,color:"var(--text3)"}}>
                Hacé clic en una fila para ver el movimiento cronológico del cliente en el período.
              </div>
            )}
          </div>
        </>
      )}

      {/* Modales existentes */}
      {showModal && (
        <ModalNuevoCliente
          usuarioActivo={usuarioActivo}
          onClose={()=>setShowModal(false)}
          onGuardar={(c)=>{
            setClientes(prev=>[...prev,{...c,id:prev.length+1}]);
            setShowModal(false);
          }}
        />
      )}

      {historialCliente && (
        <ModalHistorial
          cliente={historialCliente}
          ventas={ventas}
          pagos={pagosCtaCte}
          configMoraGlobal={configMora}
          usuarioActivo={usuarioActivo}
          onConfigMora={() => setEditConfigCliente(historialCliente)}
          onClose={()=>setHistorialCliente(null)}
        />
      )}

      {editConfigGlobal && (
        <ConfigMora
          globalConfig={configMora}
          setGlobalConfig={setConfigMora}
          onClose={()=>setEditConfigGlobal(false)}
          usuarioActivo={usuarioActivo}
        />
      )}

      {editConfigCliente && (
        <ConfigMora
          cliente={editConfigCliente}
          globalConfig={configMora}
          onGuardarClienteConfig={(config) => {
            setClientes(prev => prev.map(c => c.id === editConfigCliente.id ? { ...c, configMora: { ...config } } : c));
            setEditConfigCliente(null);
          }}
          onClose={()=>setEditConfigCliente(null)}
          usuarioActivo={usuarioActivo}
        />
      )}

      {pagoCliente && (
        <Modal onClose={()=>setPagoCliente(null)} size="modal-sm">
          <div className="modal-header">
            <div>
              <div className="modal-title">Registrar pago — Cta. Cte.</div>
              <div style={{fontSize:12,color:"var(--text3)",marginTop:2}}>{pagoCliente.nombre}</div>
            </div>
            <button className="close-btn" onClick={()=>setPagoCliente(null)}>×</button>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            {pagoCliente.recargo > 0 && (
              <div style={{background:"rgba(245,158,11,0.08)",border:"1px solid rgba(245,158,11,0.25)",borderRadius:"var(--radius)",padding:"10px 14px",fontSize:12}}>
                <div style={{display:"flex",justifyContent:"space-between",color:"var(--text2)",marginBottom:3}}>
                  <span>Saldo original</span>
                  <span>{fmt(pagoCliente.saldoOriginal ?? pagoCliente.saldoTotal)}</span>
                </div>
                <div style={{display:"flex",justifyContent:"space-between",color:"var(--amber)",marginBottom:3}}>
                  <span>Recargo por mora</span>
                  <span>+{fmt(pagoCliente.recargo)}</span>
                </div>
                <div style={{display:"flex",justifyContent:"space-between",fontWeight:700,color:"var(--red)",borderTop:"1px solid rgba(245,158,11,0.25)",paddingTop:4,marginTop:4}}>
                  <span>Total con mora</span>
                  <span>{fmt(pagoCliente.saldoConRecargo)}</span>
                </div>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Medio de pago</label>
              <select className="form-select" value={pagoFormaPago} onChange={e=>setPagoFormaPago(e.target.value)}>
                {FORMAS_PAGO_COBRO.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Monto cobrado</label>
              <input className="form-input" type="number" min={0} value={pagoMonto} onChange={e=>setPagoMonto(Number(e.target.value) || 0)} />
            </div>
            <div className="form-group">
              <label className="form-label">Observación</label>
              <input className="form-input" value={pagoObservacion} onChange={e=>setPagoObservacion(e.target.value)} placeholder="Ej: Pago parcial" />
            </div>
            {!caja?.abierta && (
              <div style={{fontSize:11,color:"var(--amber)",padding:"6px 10px",background:"rgba(245,158,11,0.08)",borderRadius:"var(--radius)",border:"1px solid rgba(245,158,11,0.2)"}}>
                La caja no está abierta. El pago se registrará en cuenta corriente pero aparecerá en caja al abrirla hoy.
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button className="btn" onClick={()=>setPagoCliente(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={() => {
              if (pagoMonto <= 0) return;
              const ahora = Date.now();
              const concepto = pagoObservacion || "Pago cta. cte.";
              const numero = nextReciboNumero(recibos);
              setPagosCtaCte(prev => [...(prev||[]), {
                id: ahora,
                clienteId: pagoCliente.id,
                fecha: today(),
                monto: pagoMonto,
                formaPago: pagoFormaPago,
                observacion: concepto,
              }]);
              setRecibos(prev => [...(prev||[]), {
                id: ahora + 1,
                tipo: "Recibo",
                numero,
                fecha: today(),
                clienteId: pagoCliente.id,
                cliente: pagoCliente.nombre,
                concepto,
                monto: pagoMonto,
                formaPago: pagoFormaPago,
                sessionId: caja?.abierta ? caja.sessionId : undefined,
              }]);
              setPagoCliente(null);
            }}>
              Registrar pago
            </button>
          </div>
        </Modal>
      )}

      {/* Modal detalle cronológico por cliente (reporte) */}
      {reporteDetalleCliente && (
        <ModalDetalleCtaCte
          cliente={reporteDetalleCliente}
          ventas={ventas}
          pagos={pagosCtaCte}
          fechaDesde={reporteDesde || undefined}
          fechaHasta={reporteHasta || undefined}
          onClose={() => setReporteDetalleCliente(null)}
        />
      )}
    </div>
  );
}
