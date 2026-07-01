import { useState, useMemo } from "react";
import Icon from "../ui/Icon";
import { fmt, today, uid, mesLabel, pagosDeVenta } from "../../utils/helpers";
import TabCheques from "./TabCheques.jsx";

// ─── Mapeo de medios de pago → cuentas contables ──────────────────────────────
const PAGO_CTAS = {
  "Efectivo":                  "111",
  "Transferencia":             "112",
  "Cheque":                    "112",
  "Tarjeta Débito":            "113",
  "Tarjeta Crédito":           "113",
  "Mercado Pago":              "113",
  "Cuenta Corriente":          "114",
};
const PAGO_CTAS_COMPRA = {
  "Efectivo":                   "111",
  "Transferencia":              "112",
  "Cheque":                     "112",
  "Cuenta Corriente Proveedor": "211",
};
const TIPO_COLOR = { activo:"var(--blue)", pasivo:"var(--red)", patrimonio:"var(--amber)", ingreso:"var(--green)", egreso:"var(--text2)" };
const TIPO_LABEL = { activo:"Activo", pasivo:"Pasivo", patrimonio:"Patrimonio", ingreso:"Ingreso", egreso:"Egreso" };
const ORIGEN_COLOR = { venta:"var(--green)", compra:"var(--amber)", recibo:"var(--blue)", orden_pago:"var(--red)", gasto:"var(--red)", manual:"var(--accent2)" };

// ─── Genera asientos automáticos desde las operaciones ────────────────────────
function generarAsientosAuto(ventas, compras, recibos, ordenesPago, gastos, planCuentas) {
  const ctaMap = {};
  (planCuentas || []).forEach(c => { ctaMap[c.id] = c; });
  const mkL = (id, debe, haber) => {
    const c = ctaMap[id] || { codigo: id, nombre: `Cta. ${id}` };
    return { cuentaId: id, cuentaCodigo: c.codigo, cuentaNombre: c.nombre, debe, haber };
  };
  const items = [];
  (ventas || []).forEach(v => {
    // Pago dividido: una línea de débito por cada medio de pago usado en la venta.
    const lineasPago = pagosDeVenta(v).map(p => mkL(PAGO_CTAS[p.formaPago] || "111", p.monto, 0));
    items.push({
      id: `v${v.id}`, fecha: v.fecha, hora: v.hora || "00:00",
      descripcion: `Venta · ${v.cliente}`, origen: "venta", origenId: v.id,
      lineas: [...lineasPago, mkL("411", 0, v.total)],
    });
  });
  (compras || []).forEach(c => {
    const h = PAGO_CTAS_COMPRA[c.formaPago] || "111";
    items.push({
      id: `c${c.id}`, fecha: c.fecha, hora: "00:00",
      descripcion: `Compra · ${c.proveedor} · ${c.nro || c.tipo}`, origen: "compra", origenId: c.id,
      lineas: [mkL("115", c.total, 0), mkL(h, 0, c.total)],
    });
  });
  (recibos || []).filter(r => r.tipo === "Recibo").forEach(r => {
    const d = PAGO_CTAS[r.formaPago] || "111";
    items.push({
      id: `r${r.id}`, fecha: r.fecha, hora: r.hora || "00:00",
      descripcion: `${r.numero} · ${r.cliente} · Cobro cta. cte.`, origen: "recibo", origenId: r.id,
      lineas: [mkL(d, r.monto, 0), mkL("114", 0, r.monto)],
    });
  });
  (ordenesPago || []).filter(op => op.estado !== "anulada").forEach(op => {
    const h = PAGO_CTAS_COMPRA[op.formaPago] || "111";
    items.push({
      id: `op${op.id}`, fecha: op.fecha, hora: op.hora || "00:00",
      descripcion: `${op.nro} · ${op.proveedor} · Pago a proveedor`, origen: "orden_pago", origenId: op.id,
      lineas: [mkL("211", op.monto, 0), mkL(h, 0, op.monto)],
    });
  });
  (gastos || []).filter(g => g.estado !== "anulado").forEach(g => {
    const h = PAGO_CTAS_COMPRA[g.formaPago] || "111";
    items.push({
      id: `g${g.id}`, fecha: g.fecha, hora: g.hora || "00:00",
      descripcion: `${g.nro} · ${g.concepto}`, origen: "gasto", origenId: g.id,
      lineas: [mkL(g.cuentaId, g.monto, 0), mkL(h, 0, g.monto)],
    });
  });
  items.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora));
  return items;
}

// ─── DiffBadge ────────────────────────────────────────────────────────────────
const DiffBadge = ({ dif }) => {
  if (dif == null) return null;
  const color = dif === 0 ? "var(--green)" : dif > 0 ? "var(--blue)" : "var(--red)";
  const label = dif === 0 ? "Sin diferencia" : dif > 0 ? `Sobrante ${fmt(dif)}` : `Faltante ${fmt(Math.abs(dif))}`;
  return <span style={{ fontSize:11, padding:"2px 8px", borderRadius:4, background:`color-mix(in srgb, ${color} 12%, transparent)`, color, border:`1px solid color-mix(in srgb, ${color} 30%, transparent)`, whiteSpace:"nowrap" }}>{label}</span>;
};

// ─── Fila de asiento (expandible) ─────────────────────────────────────────────
function AsientoCard({ asiento: a }) {
  const [open, setOpen] = useState(false);
  const totalDebe  = a.lineas.reduce((s, l) => s + l.debe,  0);
  const totalHaber = a.lineas.reduce((s, l) => s + l.haber, 0);
  const oc = ORIGEN_COLOR[a.origen] || "var(--text3)";
  return (
    <div style={{ background:"var(--bg2)", border:"1px solid var(--border)", borderRadius:8, overflow:"hidden" }}>
      <div style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 14px", cursor:"pointer" }} onClick={() => setOpen(o => !o)}>
        <div style={{ minWidth:36, textAlign:"center", fontFamily:"var(--font-mono)", fontSize:11, fontWeight:700, color:"var(--text3)", padding:"3px 6px", background:"var(--bg4)", borderRadius:5 }}>{a.numero}</div>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:13, fontWeight:500, color:"var(--text1)", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{a.descripcion}</div>
          <div style={{ fontSize:11, color:"var(--text3)", marginTop:1 }}>{a.fecha} · {a.hora?.slice(0,5)}</div>
        </div>
        <span style={{ fontSize:10, padding:"2px 7px", borderRadius:3, background:`color-mix(in srgb, ${oc} 10%, transparent)`, color:oc, border:`1px solid color-mix(in srgb, ${oc} 25%, transparent)`, textTransform:"uppercase", whiteSpace:"nowrap" }}>{a.origen}</span>
        <span style={{ fontFamily:"var(--font-mono)", fontSize:13, fontWeight:600, color:"var(--text1)", minWidth:80, textAlign:"right" }}>{fmt(totalDebe)}</span>
        <Icon name={open ? "minus" : "plus"} size={12} />
      </div>
      {open && (
        <div style={{ borderTop:"1px solid var(--border)", background:"var(--bg3)" }}>
          <table style={{ width:"100%" }}>
            <thead>
              <tr style={{ background:"var(--bg4)", borderBottom:"1px solid var(--border)" }}>
                {["Cuenta","Debe","Haber"].map((h,i) => (
                  <th key={i} style={{ padding:"5px 12px", fontSize:10, fontWeight:600, color:"var(--text3)", textTransform:"uppercase", letterSpacing:".05em", textAlign:i>0?"right":"left" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {a.lineas.map((l, i) => (
                <tr key={i} style={{ borderBottom:"1px solid var(--border)" }}>
                  <td style={{ padding:"7px 12px", fontSize:12, color:"var(--text2)" }}>
                    <span style={{ fontFamily:"var(--font-mono)", fontSize:11, color:"var(--text3)", marginRight:8 }}>{l.cuentaCodigo}</span>{l.cuentaNombre}
                  </td>
                  <td style={{ padding:"7px 12px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:12, color:l.debe>0?"var(--text1)":"var(--text3)" }}>{l.debe>0?fmt(l.debe):"—"}</td>
                  <td style={{ padding:"7px 12px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:12, color:l.haber>0?"var(--text1)":"var(--text3)" }}>{l.haber>0?fmt(l.haber):"—"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ borderTop:"2px solid var(--border2)", background:"var(--bg4)" }}>
                <td style={{ padding:"6px 12px", fontSize:12, fontWeight:600, color:"var(--text1)" }}>Total</td>
                <td style={{ padding:"6px 12px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:12, fontWeight:700, color:"var(--green)" }}>{fmt(totalDebe)}</td>
                <td style={{ padding:"6px 12px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:12, fontWeight:700, color:"var(--green)" }}>{fmt(totalHaber)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Tab: Caja Mayor ──────────────────────────────────────────────────────────
function TabCajaMayor({ tesoreria, setTesoreria }) {
  const [selectedId, setSelectedId] = useState(null);
  const pendientes = (tesoreria||[]).filter(t=>t.estado==="pendiente").sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.hora.localeCompare(a.hora));
  const cajaMayor  = (tesoreria||[]).filter(t=>t.estado==="en_caja_mayor").sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.hora.localeCompare(a.hora));
  const totalPendiente = pendientes.reduce((s,t)=>s+t.monto,0);
  const totalMayor     = cajaMayor.reduce((s,t)=>s+t.monto,0);
  const pasarACajaMayor = (id) => {
    setTesoreria(prev=>prev.map(t=>t.id===id?{...t,estado:"en_caja_mayor",horaCierre:new Date().toLocaleTimeString()}:t));
    setSelectedId(null);
  };
  return (
    <div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14, marginBottom:20 }}>
        <div className="metric-card"><div className="metric-label">Cajas pendientes</div><div className="metric-value">{pendientes.length}</div></div>
        <div className="metric-card"><div className="metric-label">Efectivo pendiente</div><div className="metric-value" style={{ color:pendientes.length>0?"var(--amber)":"var(--text1)" }}>{fmt(totalPendiente)}</div></div>
        <div className="metric-card"><div className="metric-label">Total en Caja Mayor</div><div className="metric-value" style={{ color:"var(--green)" }}>{fmt(totalMayor)}</div></div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, alignItems:"start" }}>
        <div className="card" style={{ margin:0 }}>
          <div className="card-title" style={{ marginBottom:12 }}>Pendientes de revisión</div>
          {pendientes.length===0 ? (
            <div style={{ padding:"28px 0", textAlign:"center", fontSize:13, color:"var(--text3)" }}>No hay cajas pendientes</div>
          ) : (
            <div style={{ background:"var(--bg3)", border:"1px solid var(--border)", borderRadius:8, overflow:"hidden" }}>
              {pendientes.map(t=>(
                <div key={t.id} onClick={()=>setSelectedId(selectedId===t.id?null:t.id)}
                  style={{ borderBottom:"1px solid var(--border)", cursor:"pointer", background:selectedId===t.id?"color-mix(in srgb, var(--accent) 7%, transparent)":"transparent" }}>
                  <div style={{ display:"flex", alignItems:"center", padding:"10px 14px", gap:10 }}>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:13, fontWeight:600, color:"var(--text1)" }}>{t.fecha} · {t.hora}</div>
                      <div style={{ fontSize:11, color:"var(--text3)", marginTop:2 }}>Cierre de Caja</div>
                    </div>
                    <DiffBadge dif={t.diferencia}/>
                    <div style={{ fontFamily:"var(--font-mono)", fontSize:14, fontWeight:700, color:"var(--green)" }}>{fmt(t.monto)}</div>
                    <span style={{ fontSize:10, padding:"2px 7px", borderRadius:4, background:"rgba(245,158,11,0.12)", color:"var(--amber)", border:"1px solid rgba(245,158,11,0.3)" }}>Pendiente</span>
                  </div>
                  {selectedId===t.id&&t.detalle&&(
                    <div style={{ padding:"0 14px 14px", borderTop:"1px solid var(--border)" }}>
                      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginTop:12 }}>
                        <div>
                          <div style={{ fontSize:10, fontWeight:700, color:"var(--text3)", textTransform:"uppercase", letterSpacing:".05em", marginBottom:6 }}>Entregado a Tesorería</div>
                          {[{label:"Efectivo",val:t.montoEfectivo||0,color:"var(--green)"},{label:"Tarjeta",val:t.montoTarjeta||0},{label:"Transferencia",val:t.montoTransf||0},{label:"Cheque",val:t.montoCheque||0},{label:"Mercado Pago",val:t.montoMpago||0}].filter(r=>r.val>0).map((r,i)=>(
                            <div key={i} className="total-line sub"><span style={{ color:r.color }}>{r.label}</span><span style={{ color:r.color||"var(--text1)", fontFamily:"var(--font-mono)" }}>{fmt(r.val)}</span></div>
                          ))}
                          <div style={{ height:1, background:"var(--border)", margin:"6px 0" }}/>
                          <div className="total-line sub" style={{ fontWeight:700 }}><span>Total</span><span style={{ fontFamily:"var(--font-mono)", color:"var(--accent2)" }}>{fmt(t.monto||0)}</span></div>
                          <div className="total-line sub" style={{ marginTop:8 }}><span style={{ color:"var(--text3)" }}>Saldo en caja</span><span style={{ fontFamily:"var(--font-mono)", color:"var(--green)" }}>{fmt(t.saldoInicial??t.detalle?.real??0)}</span></div>
                        </div>
                        <div>
                          <div style={{ fontSize:10, fontWeight:700, color:"var(--text3)", textTransform:"uppercase", letterSpacing:".05em", marginBottom:6 }}>Cuadre de efectivo</div>
                          <div className="total-line sub"><span>Inicio</span><span style={{ fontFamily:"var(--font-mono)" }}>{fmt(t.detalle?.inicio||0)}</span></div>
                          <div className="total-line sub"><span>+ Efectivo</span><span style={{ color:"var(--green)", fontFamily:"var(--font-mono)" }}>+{fmt(t.detalle?.totalEfectivo||0)}</span></div>
                          <div className="total-line sub"><span>− Retiros</span><span style={{ color:"var(--red)", fontFamily:"var(--font-mono)" }}>−{fmt(t.detalle?.totalRetiros||0)}</span></div>
                          <div style={{ height:1, background:"var(--border)", margin:"6px 0" }}/>
                          <div className="total-line sub"><span>Esperado</span><span style={{ fontFamily:"var(--font-mono)" }}>{fmt(t.detalle?.esperado||0)}</span></div>
                          <div className="total-line sub"><span>Real</span><span style={{ fontFamily:"var(--font-mono)", color:"var(--green)" }}>{fmt(t.detalle?.real||0)}</span></div>
                        </div>
                      </div>
                      <button className="btn btn-primary btn-sm" style={{ marginTop:12, width:"100%", justifyContent:"center" }}
                        onClick={e=>{e.stopPropagation();pasarACajaMayor(t.id);}}>
                        <Icon name="check" size={13}/> Revisar y pasar a Caja Mayor
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card" style={{ margin:0 }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 }}>
            <div className="card-title" style={{ margin:0 }}>Caja Mayor</div>
            {cajaMayor.length>0&&<span style={{ fontFamily:"var(--font-mono)", fontSize:14, fontWeight:700, color:"var(--green)" }}>{fmt(totalMayor)}</span>}
          </div>
          {cajaMayor.length===0 ? (
            <div style={{ padding:"28px 0", textAlign:"center", fontSize:13, color:"var(--text3)" }}>Sin movimientos en Caja Mayor</div>
          ) : (
            <div style={{ background:"var(--bg3)", border:"1px solid var(--border)", borderRadius:8, overflow:"hidden" }}>
              {cajaMayor.map(t=>(
                <div key={t.id} style={{ display:"flex", alignItems:"center", padding:"10px 14px", borderBottom:"1px solid var(--border)", gap:10 }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, color:"var(--text1)" }}>{t.fecha} · {t.hora}</div>
                    <div style={{ fontSize:11, color:"var(--text3)", marginTop:1 }}>Cerrado {t.horaCierre}</div>
                  </div>
                  <DiffBadge dif={t.diferencia}/>
                  <div style={{ fontFamily:"var(--font-mono)", fontSize:13, fontWeight:700, color:"var(--green)" }}>{fmt(t.monto)}</div>
                  <span style={{ fontSize:10, padding:"2px 7px", borderRadius:4, background:"rgba(62,207,142,0.1)", color:"var(--green)", border:"1px solid rgba(62,207,142,0.25)" }}>En Caja Mayor</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Modal: Cuenta (agregar / editar) ────────────────────────────────────────
function ModalCuenta({ cuenta, planCuentas, onClose, onConfirm }) {
  const editando = !!cuenta;
  const [codigo,    setCodigo]    = useState(cuenta?.codigo    || "");
  const [nombre,    setNombre]    = useState(cuenta?.nombre    || "");
  const [tipo,      setTipo]      = useState(cuenta?.tipo      || "activo");
  const [nivel,     setNivel]     = useState(cuenta?.nivel     || 3);
  const [imputable, setImputable] = useState(cuenta?.imputable ?? true);
  const [error,     setError]     = useState("");

  const confirmar = () => {
    setError("");
    const cod = codigo.trim();
    const nom = nombre.trim();
    if (!cod) { setError("El código es obligatorio."); return; }
    if (!nom) { setError("El nombre es obligatorio."); return; }
    const existe = (planCuentas||[]).some(c=>c.codigo===cod && c.id!==cuenta?.id);
    if (existe) { setError(`Ya existe una cuenta con código ${cod}.`); return; }
    onConfirm({ id: cuenta?.id || uid(), codigo:cod, nombre:nom, tipo, nivel:Number(nivel), imputable });
  };

  return (
    <div style={{ position:"fixed", inset:0, zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(0,0,0,0.65)", backdropFilter:"blur(4px)" }} onClick={onClose}>
      <div className="card" style={{ width:460, maxWidth:"95vw", margin:0 }} onClick={e=>e.stopPropagation()}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:18 }}>
          <div className="card-title" style={{ margin:0 }}>{editando ? "Editar cuenta" : "Nueva cuenta"}</div>
          <button className="btn btn-sm btn-ghost" onClick={onClose}><Icon name="x" size={14}/></button>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
          <div className="form-group">
            <label className="form-label">Código</label>
            <input className="form-input" placeholder="Ej: 1.1.3" value={codigo} onChange={e=>setCodigo(e.target.value)}/>
            <div style={{ fontSize:10, color:"var(--text3)", marginTop:3 }}>Jerarquía: 1 → 1.1 → 1.1.1</div>
          </div>
          <div className="form-group">
            <label className="form-label">Nivel</label>
            <select className="form-select" value={nivel} onChange={e=>setNivel(e.target.value)}>
              <option value={1}>1 — Rubro principal</option>
              <option value={2}>2 — Grupo</option>
              <option value={3}>3 — Cuenta imputable</option>
            </select>
          </div>
        </div>

        <div className="form-group" style={{ marginBottom:10 }}>
          <label className="form-label">Nombre</label>
          <input className="form-input" placeholder="Nombre de la cuenta..." value={nombre} onChange={e=>setNombre(e.target.value)}/>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:14 }}>
          <div className="form-group">
            <label className="form-label">Tipo</label>
            <select className="form-select" value={tipo} onChange={e=>setTipo(e.target.value)}>
              {Object.entries(TIPO_LABEL).map(([k,v])=><option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">¿Imputable?</label>
            <div style={{ display:"flex", alignItems:"center", gap:10, height:36 }}>
              <label style={{ display:"flex", alignItems:"center", gap:6, cursor:"pointer", fontSize:13 }}>
                <input type="checkbox" checked={imputable} onChange={e=>setImputable(e.target.checked)} style={{ width:15, height:15 }}/>
                Acepta movimientos
              </label>
            </div>
          </div>
        </div>

        {error && <div style={{ padding:"8px 12px", background:"rgba(242,107,91,0.08)", border:"1px solid rgba(242,107,91,0.25)", borderRadius:8, fontSize:13, color:"var(--red)", marginBottom:12 }}>{error}</div>}

        <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={confirmar}>
            <Icon name="check" size={13}/> {editando ? "Guardar cambios" : "Agregar cuenta"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Plan de Cuentas ─────────────────────────────────────────────────────
function TabPlanCuentas({ planCuentas, setPlanCuentas }) {
  const [modal,   setModal]   = useState(null); // null | "nueva" | cuenta
  const [confirm, setConfirm] = useState(null); // cuenta a eliminar

  const sorted = [...(planCuentas||[])].sort((a,b)=>a.codigo.localeCompare(b.codigo));
  const grupos = ["1","2","3","4","5"];

  const guardarCuenta = (data) => {
    setPlanCuentas(prev => {
      const existe = prev.find(c=>c.id===data.id);
      return existe ? prev.map(c=>c.id===data.id?data:c) : [...prev, data];
    });
    setModal(null);
  };

  const eliminarCuenta = (c) => {
    setPlanCuentas(prev => prev.filter(x=>x.id!==c.id));
    setConfirm(null);
  };

  return (
    <div>
      {modal && (
        <ModalCuenta
          cuenta={modal==="nueva" ? null : modal}
          planCuentas={planCuentas||[]}
          onClose={()=>setModal(null)}
          onConfirm={guardarCuenta}
        />
      )}
      {confirm && (
        <div style={{ position:"fixed", inset:0, zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(0,0,0,0.65)", backdropFilter:"blur(4px)" }} onClick={()=>setConfirm(null)}>
          <div className="card" style={{ width:380, maxWidth:"95vw", margin:0 }} onClick={e=>e.stopPropagation()}>
            <div style={{ display:"flex", gap:12, alignItems:"flex-start", marginBottom:16 }}>
              <Icon name="warning" size={22} color="var(--red)"/>
              <div>
                <div style={{ fontSize:14, fontWeight:700, color:"var(--text1)", marginBottom:4 }}>Eliminar cuenta</div>
                <div style={{ fontSize:13, color:"var(--text2)" }}>
                  ¿Eliminás <strong>{confirm.codigo} — {confirm.nombre}</strong>? Esta acción no se puede deshacer y puede afectar asientos existentes.
                </div>
              </div>
            </div>
            <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
              <button className="btn btn-ghost" onClick={()=>setConfirm(null)}>Cancelar</button>
              <button className="btn btn-sm" style={{ background:"var(--red)", color:"#fff" }} onClick={()=>eliminarCuenta(confirm)}>
                <Icon name="trash" size={13}/> Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16 }}>
          <div className="card-title" style={{ margin:0 }}>Plan de Cuentas</div>
          <button className="btn btn-primary btn-sm" onClick={()=>setModal("nueva")}>
            <Icon name="plus" size={13}/> Nueva cuenta
          </button>
        </div>

        {grupos.map(g => {
          const rows = sorted.filter(c => c.codigo.startsWith(g));
          if (!rows.length) return null;
          return (
            <div key={g} style={{ marginBottom:14 }}>
              <div style={{ background:"var(--bg3)", border:"1px solid var(--border)", borderRadius:8, overflow:"hidden" }}>
                {rows.map((c) => {
                  const col = TIPO_COLOR[c.tipo]||"var(--text2)";
                  const ind = (c.nivel-1)*20;
                  return (
                    <div key={c.id} style={{ display:"flex", alignItems:"center", padding:"7px 14px", paddingLeft:14+ind, borderBottom:"1px solid var(--border)", background:c.nivel===1?"var(--bg4)":c.nivel===2?"rgba(0,0,0,0.08)":"transparent", gap:8 }}>
                      <span style={{ fontFamily:"var(--font-mono)", fontSize:11, color:"var(--text3)", minWidth:60, flexShrink:0 }}>{c.codigo}</span>
                      <span style={{ flex:1, fontSize:c.nivel<3?13:12, fontWeight:c.nivel<3?700:400, color:c.nivel===3?"var(--text1)":col }}>{c.nombre}</span>
                      <span style={{ fontSize:10, padding:"1px 7px", borderRadius:3, background:`color-mix(in srgb, ${col} 10%, transparent)`, color:col, border:`1px solid color-mix(in srgb, ${col} 25%, transparent)`, flexShrink:0 }}>
                        {TIPO_LABEL[c.tipo]}
                      </span>
                      {c.imputable && <span style={{ fontSize:10, color:"var(--text3)", flexShrink:0 }}>imputable</span>}
                      <button className="btn btn-ghost btn-sm" style={{ padding:"3px 6px", flexShrink:0 }} onClick={()=>setModal(c)} title="Editar">
                        <Icon name="edit" size={12}/>
                      </button>
                      <button className="btn btn-ghost btn-sm" style={{ padding:"3px 6px", flexShrink:0 }} onClick={()=>setConfirm(c)} title="Eliminar">
                        <Icon name="trash" size={12} color="var(--red)"/>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Modal: Nuevo Asiento Manual ──────────────────────────────────────────────
function ModalNuevoAsiento({ planCuentas, onClose, onConfirm }) {
  const [fecha,      setFecha]      = useState(today());
  const [descripcion,setDescripcion]= useState("");
  const [lineas,     setLineas]     = useState([
    { id:1, cuentaId:"", debe:"", haber:"" },
    { id:2, cuentaId:"", debe:"", haber:"" },
  ]);
  const [error, setError] = useState("");

  const imputables = (planCuentas||[]).filter(c=>c.imputable).sort((a,b)=>a.codigo.localeCompare(b.codigo));
  const totalDebe  = lineas.reduce((s,l)=>s+(parseFloat(l.debe)||0),0);
  const totalHaber = lineas.reduce((s,l)=>s+(parseFloat(l.haber)||0),0);
  const balanceado = totalDebe>0 && Math.abs(totalDebe-totalHaber)<0.01;

  const addLinea    = () => setLineas(prev=>[...prev,{id:Date.now(),cuentaId:"",debe:"",haber:""}]);
  const removeLinea = (id)=> setLineas(prev=>prev.filter(l=>l.id!==id));
  const updLinea    = (id,f,v)=> setLineas(prev=>prev.map(l=>l.id===id?{...l,[f]:v}:l));

  const confirmar = () => {
    setError("");
    if (!descripcion.trim()) { setError("Ingresá una descripción."); return; }
    const validas = lineas.filter(l=>l.cuentaId&&(parseFloat(l.debe)>0||parseFloat(l.haber)>0));
    if (validas.length<2) { setError("Se necesitan al menos 2 líneas con cuenta y monto."); return; }
    if (!balanceado) { setError(`El asiento no está balanceado. Debe: ${fmt(totalDebe)} / Haber: ${fmt(totalHaber)}`); return; }
    const ctaMap = {};
    (planCuentas||[]).forEach(c=>{ctaMap[c.id]=c;});
    const now = new Date();
    const hora = String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
    onConfirm({
      id:uid(), fecha, hora,
      descripcion:descripcion.trim(), origen:"manual",
      lineas: validas.map(l=>{
        const c=ctaMap[l.cuentaId]||{codigo:l.cuentaId,nombre:l.cuentaId};
        return { cuentaId:l.cuentaId, cuentaCodigo:c.codigo, cuentaNombre:c.nombre, debe:parseFloat(l.debe)||0, haber:parseFloat(l.haber)||0 };
      }),
    });
  };

  return (
    <div style={{ position:"fixed", inset:0, zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(0,0,0,0.65)", backdropFilter:"blur(4px)" }} onClick={onClose}>
      <div className="card" style={{ width:680, maxWidth:"95vw", maxHeight:"85vh", overflowY:"auto", margin:0 }} onClick={e=>e.stopPropagation()}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16 }}>
          <div className="card-title" style={{ margin:0 }}>Nuevo Asiento Manual</div>
          <button className="btn btn-sm btn-ghost" onClick={onClose}><Icon name="x" size={14}/></button>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 2fr", gap:10, marginBottom:14 }}>
          <div className="form-group">
            <label className="form-label">Fecha</label>
            <input className="form-input" type="date" value={fecha} onChange={e=>setFecha(e.target.value)}/>
          </div>
          <div className="form-group">
            <label className="form-label">Descripción</label>
            <input className="form-input" placeholder="Concepto del asiento..." value={descripcion} onChange={e=>setDescripcion(e.target.value)}/>
          </div>
        </div>

        <div style={{ background:"var(--bg3)", border:"1px solid var(--border)", borderRadius:8, overflow:"hidden", marginBottom:10 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 120px 120px 32px", gap:0, padding:"5px 10px", background:"var(--bg4)", borderBottom:"1px solid var(--border)" }}>
            {["Cuenta","Debe","Haber",""].map((h,i)=>(
              <div key={i} style={{ fontSize:10, fontWeight:600, color:"var(--text3)", textTransform:"uppercase", letterSpacing:".05em", textAlign:i>0?"right":"left" }}>{h}</div>
            ))}
          </div>
          {lineas.map(l=>(
            <div key={l.id} style={{ display:"grid", gridTemplateColumns:"1fr 120px 120px 32px", gap:6, padding:"6px 10px", borderTop:"1px solid var(--border)", alignItems:"center" }}>
              <select className="form-select" style={{ fontSize:12 }} value={l.cuentaId} onChange={e=>updLinea(l.id,"cuentaId",e.target.value)}>
                <option value="">— Cuenta —</option>
                {imputables.map(c=><option key={c.id} value={c.id}>{c.codigo} · {c.nombre}</option>)}
              </select>
              <input type="number" className="form-input" style={{ textAlign:"right", fontSize:12 }} placeholder="0" value={l.debe} onChange={e=>updLinea(l.id,"debe",e.target.value)}/>
              <input type="number" className="form-input" style={{ textAlign:"right", fontSize:12 }} placeholder="0" value={l.haber} onChange={e=>updLinea(l.id,"haber",e.target.value)}/>
              <button className="btn btn-sm btn-ghost" style={{ padding:"3px 6px" }} onClick={()=>removeLinea(l.id)} disabled={lineas.length<=2}>
                <Icon name="x" size={11} color="var(--red)"/>
              </button>
            </div>
          ))}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 120px 120px 32px", padding:"6px 10px", borderTop:"2px solid var(--border2)", background:"var(--bg4)" }}>
            <div style={{ fontSize:12, fontWeight:600, color:"var(--text2)" }}>Total</div>
            <div style={{ textAlign:"right", fontFamily:"var(--font-mono)", fontSize:12, fontWeight:700, color:balanceado?"var(--green)":totalDebe>0?"var(--amber)":"var(--text3)" }}>{fmt(totalDebe)}</div>
            <div style={{ textAlign:"right", fontFamily:"var(--font-mono)", fontSize:12, fontWeight:700, color:balanceado?"var(--green)":totalHaber>0?"var(--amber)":"var(--text3)" }}>{fmt(totalHaber)}</div>
            <div/>
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={addLinea} style={{ marginBottom:12 }}>
          <Icon name="plus" size={13}/> Agregar línea
        </button>
        {!balanceado && totalDebe>0 && (
          <div style={{ fontSize:12, color:"var(--amber)", marginBottom:8, display:"flex", alignItems:"center", gap:6 }}>
            <Icon name="warning" size={13}/> Debe ({fmt(totalDebe)}) ≠ Haber ({fmt(totalHaber)}) — el asiento debe balancear para registrarse
          </div>
        )}
        {error&&<div style={{ padding:"9px 12px", background:"rgba(242,107,91,0.08)", border:"1px solid rgba(242,107,91,0.25)", borderRadius:8, fontSize:13, color:"var(--red)", marginBottom:12 }}>{error}</div>}
        <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={confirmar}>
            <Icon name="check" size={13}/> Registrar asiento
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Libro Diario ────────────────────────────────────────────────────────
function TabLibroDiario({ allAsientos, planCuentas, onNuevoAsiento }) {
  const primerDia = today().slice(0,7)+"-01";
  const [desde, setDesde] = useState(primerDia);
  const [hasta, setHasta] = useState(today());

  const filtered  = allAsientos.filter(a=>a.fecha>=desde&&a.fecha<=hasta);
  const totalDebe  = filtered.reduce((s,a)=>s+a.lineas.reduce((ls,l)=>ls+l.debe,0),0);
  const totalHaber = filtered.reduce((s,a)=>s+a.lineas.reduce((ls,l)=>ls+l.haber,0),0);

  return (
    <div>
      <div className="card" style={{ marginBottom:16 }}>
        <div style={{ display:"flex", alignItems:"flex-end", gap:10, flexWrap:"wrap", marginBottom:14 }}>
          <div className="form-group" style={{ flex:"0 0 160px" }}>
            <label className="form-label">Desde</label>
            <input className="form-input" type="date" value={desde} onChange={e=>setDesde(e.target.value)}/>
          </div>
          <div className="form-group" style={{ flex:"0 0 160px" }}>
            <label className="form-label">Hasta</label>
            <input className="form-input" type="date" value={hasta} onChange={e=>setHasta(e.target.value)}/>
          </div>
          <div style={{ marginLeft:"auto" }}>
            <button className="btn btn-primary btn-sm" onClick={onNuevoAsiento}>
              <Icon name="plus" size={13}/> Nuevo Asiento
            </button>
          </div>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:10 }}>
          <div className="metric-card"><div className="metric-label">Asientos en el período</div><div className="metric-value">{filtered.length}</div></div>
          <div className="metric-card"><div className="metric-label">Total Debe</div><div className="metric-value" style={{ fontSize:16 }}>{fmt(totalDebe)}</div></div>
          <div className="metric-card"><div className="metric-label">Total Haber</div><div className="metric-value" style={{ fontSize:16 }}>{fmt(totalHaber)}</div></div>
        </div>
      </div>
      {filtered.length===0 ? (
        <div className="card" style={{ textAlign:"center", padding:"40px 0", color:"var(--text3)", fontSize:13 }}>
          No hay asientos en el período seleccionado
        </div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
          {filtered.map(a=><AsientoCard key={a.id} asiento={a}/>)}
        </div>
      )}
    </div>
  );
}

// ─── Tab: Libro Mayor ─────────────────────────────────────────────────────────
function TabLibroMayor({ allAsientos, planCuentas }) {
  const primerDia = today().slice(0,7)+"-01";
  const [desde,    setDesde]    = useState(primerDia);
  const [hasta,    setHasta]    = useState(today());
  const [cuentaId, setCuentaId] = useState("");

  const imputables = (planCuentas||[]).filter(c=>c.imputable).sort((a,b)=>a.codigo.localeCompare(b.codigo));
  const ctaSelec   = (planCuentas||[]).find(c=>c.id===cuentaId);
  const normalDebe = ctaSelec&&["activo","egreso"].includes(ctaSelec.tipo);

  const movAntes = useMemo(()=> !cuentaId ? [] :
    allAsientos.filter(a=>a.fecha<desde).flatMap(a=>a.lineas.filter(l=>l.cuentaId===cuentaId).map(l=>({...l,fecha:a.fecha,descripcion:a.descripcion,asientoNum:a.numero}))),
  [allAsientos, cuentaId, desde]);

  const saldoAntDebe  = movAntes.reduce((s,l)=>s+l.debe,0);
  const saldoAntHaber = movAntes.reduce((s,l)=>s+l.haber,0);
  const saldoAnt      = normalDebe ? saldoAntDebe-saldoAntHaber : saldoAntHaber-saldoAntDebe;

  const movs = useMemo(()=> !cuentaId ? [] :
    allAsientos.filter(a=>a.fecha>=desde&&a.fecha<=hasta)
      .flatMap(a=>a.lineas.filter(l=>l.cuentaId===cuentaId).map(l=>({...l,fecha:a.fecha,hora:a.hora,descripcion:a.descripcion,asientoNum:a.numero})))
      .sort((a,b)=>a.fecha.localeCompare(b.fecha)||a.hora.localeCompare(b.hora)),
  [allAsientos, cuentaId, desde, hasta]);

  let runSaldo = saldoAnt;
  const movsConSaldo = movs.map(m=>{
    runSaldo += normalDebe ? m.debe-m.haber : m.haber-m.debe;
    return {...m, saldo:runSaldo};
  });

  const totalDebe   = movs.reduce((s,m)=>s+m.debe,0);
  const totalHaber  = movs.reduce((s,m)=>s+m.haber,0);
  const saldoFinal  = movsConSaldo.length>0 ? movsConSaldo[movsConSaldo.length-1].saldo : saldoAnt;

  const SaldoLabel = ({v}) => {
    if (v===0) return <span style={{ fontFamily:"var(--font-mono)", fontSize:12, fontWeight:600, color:"var(--text3)" }}>0</span>;
    return <span style={{ fontFamily:"var(--font-mono)", fontSize:12, fontWeight:600, color:v>0?"var(--text1)":"var(--red)" }}>{v>0?"+":""}{fmt(v)}</span>;
  };

  return (
    <div>
      <div className="card">
        <div style={{ display:"flex", alignItems:"flex-end", gap:10, flexWrap:"wrap", marginBottom:14 }}>
          <div className="form-group" style={{ flex:"0 0 260px" }}>
            <label className="form-label">Cuenta</label>
            <select className="form-select" value={cuentaId} onChange={e=>setCuentaId(e.target.value)}>
              <option value="">— Seleccionar cuenta —</option>
              {imputables.map(c=><option key={c.id} value={c.id}>{c.codigo} · {c.nombre}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ flex:"0 0 150px" }}>
            <label className="form-label">Desde</label>
            <input className="form-input" type="date" value={desde} onChange={e=>setDesde(e.target.value)}/>
          </div>
          <div className="form-group" style={{ flex:"0 0 150px" }}>
            <label className="form-label">Hasta</label>
            <input className="form-input" type="date" value={hasta} onChange={e=>setHasta(e.target.value)}/>
          </div>
          {cuentaId&&(
            <div className="metric-card" style={{ marginLeft:"auto", padding:"8px 16px", flexShrink:0 }}>
              <div className="metric-label">Saldo Final</div>
              <div style={{ fontFamily:"var(--font-mono)", fontWeight:700, fontSize:16, marginTop:2, color:saldoFinal>=0?"var(--green)":"var(--red)" }}>
                {saldoFinal>=0?"+":""}{fmt(saldoFinal)}
              </div>
            </div>
          )}
        </div>

        {!cuentaId ? (
          <div style={{ padding:"36px 0", textAlign:"center", fontSize:13, color:"var(--text3)" }}>
            Seleccioná una cuenta para ver su Libro Mayor
          </div>
        ) : (
          <>
            <div style={{ marginBottom:10 }}>
              <div style={{ fontSize:14, fontWeight:700, color:"var(--text1)" }}>{ctaSelec?.codigo} — {ctaSelec?.nombre}</div>
              <div style={{ fontSize:11, color:"var(--text3)", marginTop:2 }}>Período: {desde} al {hasta}</div>
            </div>
            <div style={{ background:"var(--bg3)", border:"1px solid var(--border)", borderRadius:8, overflow:"hidden" }}>
              <table style={{ width:"100%" }}>
                <thead>
                  <tr style={{ background:"var(--bg4)", borderBottom:"1px solid var(--border)" }}>
                    {["N°","Fecha","Descripción","Debe","Haber","Saldo"].map((h,i)=>(
                      <th key={i} style={{ padding:"7px 10px", fontSize:10, fontWeight:600, color:"var(--text3)", textTransform:"uppercase", letterSpacing:".05em", textAlign:i>2?"right":"left" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ background:"rgba(0,0,0,0.12)", borderBottom:"1px solid var(--border)" }}>
                    <td style={{ padding:"7px 10px", fontSize:11, color:"var(--text3)" }}>—</td>
                    <td style={{ padding:"7px 10px", fontSize:11, color:"var(--text3)" }}>&lt; {desde}</td>
                    <td style={{ padding:"7px 10px", fontSize:12, color:"var(--text3)", fontStyle:"italic" }}>Saldo anterior</td>
                    <td style={{ padding:"7px 10px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:11, color:"var(--text3)" }}>{saldoAntDebe>0?fmt(saldoAntDebe):"—"}</td>
                    <td style={{ padding:"7px 10px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:11, color:"var(--text3)" }}>{saldoAntHaber>0?fmt(saldoAntHaber):"—"}</td>
                    <td style={{ padding:"7px 10px", textAlign:"right" }}><SaldoLabel v={saldoAnt}/></td>
                  </tr>
                  {movs.length===0&&(
                    <tr style={{ borderBottom:"1px solid var(--border)" }}>
                      <td colSpan={6} style={{ padding:"16px 10px", textAlign:"center", fontSize:12, color:"var(--text3)" }}>Sin movimientos en el período</td>
                    </tr>
                  )}
                  {movsConSaldo.map((m,i)=>(
                    <tr key={i} style={{ borderBottom:"1px solid var(--border)" }}>
                      <td style={{ padding:"7px 10px", fontSize:11, color:"var(--text3)", fontFamily:"var(--font-mono)" }}>{m.asientoNum}</td>
                      <td style={{ padding:"7px 10px", fontSize:12, color:"var(--text3)", whiteSpace:"nowrap" }}>{m.fecha}</td>
                      <td style={{ padding:"7px 10px", fontSize:12, color:"var(--text2)", maxWidth:240, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{m.descripcion}</td>
                      <td style={{ padding:"7px 10px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:12, color:m.debe>0?"var(--text1)":"var(--text3)" }}>{m.debe>0?fmt(m.debe):"—"}</td>
                      <td style={{ padding:"7px 10px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:12, color:m.haber>0?"var(--text1)":"var(--text3)" }}>{m.haber>0?fmt(m.haber):"—"}</td>
                      <td style={{ padding:"7px 10px", textAlign:"right" }}><SaldoLabel v={m.saldo}/></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop:"2px solid var(--border2)", background:"var(--bg4)" }}>
                    <td colSpan={3} style={{ padding:"8px 10px", fontSize:12, fontWeight:600, color:"var(--text1)" }}>Subtotal período</td>
                    <td style={{ padding:"8px 10px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:13, fontWeight:700, color:"var(--green)" }}>{fmt(totalDebe)}</td>
                    <td style={{ padding:"8px 10px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:13, fontWeight:700, color:"var(--green)" }}>{fmt(totalHaber)}</td>
                    <td style={{ padding:"8px 10px", textAlign:"right" }}><SaldoLabel v={saldoFinal}/></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Tab: Balance / Estado de Resultados ──────────────────────────────────────
function TabBalance({ allAsientos, planCuentas }) {
  const primerDia = today().slice(0,7)+"-01";
  const [desde, setDesde] = useState(primerDia);
  const [hasta, setHasta] = useState(today());
  const [vista, setVista] = useState("sumas");

  const imputables = (planCuentas||[]).filter(c=>c.imputable);

  const saldosCuentas = useMemo(()=>{
    const filtered = allAsientos.filter(a=>a.fecha>=desde&&a.fecha<=hasta);
    const r = {};
    filtered.forEach(a=>a.lineas.forEach(l=>{
      if (!r[l.cuentaId]) r[l.cuentaId]={totalDebe:0,totalHaber:0};
      r[l.cuentaId].totalDebe  += l.debe;
      r[l.cuentaId].totalHaber += l.haber;
    }));
    return r;
  },[allAsientos,desde,hasta]);

  const rows = imputables
    .filter(c=>saldosCuentas[c.id])
    .map(c=>{
      const {totalDebe=0,totalHaber=0}=saldosCuentas[c.id]||{};
      const saldo = totalDebe - totalHaber;
      return { ...c, totalDebe, totalHaber, saldoDeudor:saldo>0?saldo:0, saldoAcreedor:saldo<0?Math.abs(saldo):0 };
    })
    .sort((a,b)=>a.codigo.localeCompare(b.codigo));

  const grand = {
    debe:rows.reduce((s,r)=>s+r.totalDebe,0),
    haber:rows.reduce((s,r)=>s+r.totalHaber,0),
    deudor:rows.reduce((s,r)=>s+r.saldoDeudor,0),
    acreedor:rows.reduce((s,r)=>s+r.saldoAcreedor,0),
  };

  const ingrRows = rows.filter(r=>r.tipo==="ingreso");
  const egrRows  = rows.filter(r=>r.tipo==="egreso");
  const totalIngresos = ingrRows.reduce((s,r)=>s+(r.totalHaber-r.totalDebe),0);
  const totalEgresos  = egrRows.reduce((s,r)=>s+(r.totalDebe-r.totalHaber),0);
  const resultado     = totalIngresos - totalEgresos;

  const Th = ({children,right}) => <th style={{ padding:"7px 10px", fontSize:10, fontWeight:600, color:"var(--text3)", textTransform:"uppercase", letterSpacing:".05em", textAlign:right?"right":"left" }}>{children}</th>;
  const Td = ({children,right,bold,color}) => <td style={{ padding:"7px 10px", fontSize:12, textAlign:right?"right":"left", fontWeight:bold?700:400, color:color||"var(--text2)", fontFamily:right?"var(--font-mono)":undefined }}>{children}</td>;

  return (
    <div>
      <div className="card" style={{ marginBottom:16 }}>
        <div style={{ display:"flex", alignItems:"flex-end", gap:10, flexWrap:"wrap" }}>
          <div className="form-group" style={{ flex:"0 0 160px" }}>
            <label className="form-label">Desde</label>
            <input className="form-input" type="date" value={desde} onChange={e=>setDesde(e.target.value)}/>
          </div>
          <div className="form-group" style={{ flex:"0 0 160px" }}>
            <label className="form-label">Hasta</label>
            <input className="form-input" type="date" value={hasta} onChange={e=>setHasta(e.target.value)}/>
          </div>
          <div style={{ marginLeft:"auto", display:"flex", gap:4, background:"var(--bg2)", padding:4, borderRadius:8 }}>
            {[{id:"sumas",label:"Sumas y Saldos"},{id:"resultados",label:"Estado de Resultados"}].map(v=>(
              <button key={v.id} className={`btn btn-sm ${vista===v.id?"btn-primary":"btn-ghost"}`}
                style={{ borderRadius:6 }} onClick={()=>setVista(v.id)}>{v.label}</button>
            ))}
          </div>
        </div>
      </div>

      {vista==="sumas" ? (
        <div className="card">
          <div className="card-title" style={{ marginBottom:12 }}>Balance de Sumas y Saldos · {desde} al {hasta}</div>
          {rows.length===0 ? (
            <div style={{ padding:"28px 0", textAlign:"center", fontSize:13, color:"var(--text3)" }}>Sin movimientos en el período</div>
          ) : (
            <div style={{ background:"var(--bg3)", border:"1px solid var(--border)", borderRadius:8, overflow:"hidden" }}>
              <table style={{ width:"100%" }}>
                <thead>
                  <tr style={{ background:"var(--bg4)", borderBottom:"1px solid var(--border)" }}>
                    <Th>Cuenta</Th><Th right>Debe</Th><Th right>Haber</Th><Th right>Saldo Deudor</Th><Th right>Saldo Acreedor</Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r,i)=>{
                    const col = TIPO_COLOR[r.tipo]||"var(--text2)";
                    return (
                      <tr key={i} style={{ borderBottom:"1px solid var(--border)" }}>
                        <td style={{ padding:"7px 10px" }}>
                          <span style={{ fontFamily:"var(--font-mono)", fontSize:11, color:"var(--text3)", marginRight:8 }}>{r.codigo}</span>
                          <span style={{ fontSize:12, color:"var(--text1)" }}>{r.nombre}</span>
                          <span style={{ marginLeft:8, fontSize:10, padding:"1px 5px", borderRadius:3, background:`color-mix(in srgb, ${col} 10%, transparent)`, color:col }}>{TIPO_LABEL[r.tipo]}</span>
                        </td>
                        <Td right color="var(--text1)">{fmt(r.totalDebe)}</Td>
                        <Td right color="var(--text1)">{fmt(r.totalHaber)}</Td>
                        <Td right color={r.saldoDeudor>0?"var(--blue)":"var(--text3)"}>{r.saldoDeudor>0?fmt(r.saldoDeudor):"—"}</Td>
                        <Td right color={r.saldoAcreedor>0?"var(--red)":"var(--text3)"}>{r.saldoAcreedor>0?fmt(r.saldoAcreedor):"—"}</Td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop:"2px solid var(--border2)", background:"var(--bg4)" }}>
                    <td style={{ padding:"8px 10px", fontSize:12, fontWeight:700, color:"var(--text1)" }}>TOTALES</td>
                    <td style={{ padding:"8px 10px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:13, fontWeight:700, color:"var(--text1)" }}>{fmt(grand.debe)}</td>
                    <td style={{ padding:"8px 10px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:13, fontWeight:700, color:"var(--text1)" }}>{fmt(grand.haber)}</td>
                    <td style={{ padding:"8px 10px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:13, fontWeight:700, color:"var(--blue)" }}>{fmt(grand.deudor)}</td>
                    <td style={{ padding:"8px 10px", textAlign:"right", fontFamily:"var(--font-mono)", fontSize:13, fontWeight:700, color:"var(--red)" }}>{fmt(grand.acreedor)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="card-title" style={{ marginBottom:12 }}>Estado de Resultados · {desde} al {hasta}</div>

          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:12, marginBottom:16 }}>
            <div className="metric-card"><div className="metric-label">Total Ingresos</div><div className="metric-value" style={{ color:"var(--green)" }}>{fmt(totalIngresos)}</div></div>
            <div className="metric-card"><div className="metric-label">Total Egresos</div><div className="metric-value" style={{ color:"var(--red)" }}>{fmt(totalEgresos)}</div></div>
            <div className="metric-card"><div className="metric-label">Resultado Neto</div>
              <div className="metric-value" style={{ color:resultado>=0?"var(--green)":"var(--red)" }}>
                {resultado>=0?"GANANCIA":"PÉRDIDA"} {fmt(Math.abs(resultado))}
              </div>
            </div>
          </div>

          {[{tipo:"ingreso",titulo:"INGRESOS",rows:ingrRows,total:totalIngresos,color:"var(--green)"},{tipo:"egreso",titulo:"EGRESOS",rows:egrRows,total:totalEgresos,color:"var(--red)"}].map(sec=>(
            <div key={sec.tipo} style={{ background:"var(--bg3)", border:"1px solid var(--border)", borderRadius:8, overflow:"hidden", marginBottom:14 }}>
              <div style={{ padding:"7px 12px", background:"var(--bg4)", borderBottom:"1px solid var(--border)", fontSize:11, fontWeight:700, color:sec.color, textTransform:"uppercase", letterSpacing:".05em", display:"flex", justifyContent:"space-between" }}>
                <span>{sec.titulo}</span>
                <span style={{ fontFamily:"var(--font-mono)" }}>{fmt(sec.total)}</span>
              </div>
              {sec.rows.length===0 ? (
                <div style={{ padding:"12px", fontSize:12, color:"var(--text3)" }}>Sin movimientos</div>
              ) : (
                sec.rows.map((r,i)=>{
                  const netResult = sec.tipo==="ingreso" ? r.totalHaber-r.totalDebe : r.totalDebe-r.totalHaber;
                  return (
                    <div key={i} style={{ display:"flex", alignItems:"center", padding:"8px 12px", borderBottom:"1px solid var(--border)" }}>
                      <span style={{ fontFamily:"var(--font-mono)", fontSize:11, color:"var(--text3)", minWidth:60 }}>{r.codigo}</span>
                      <span style={{ flex:1, fontSize:12, color:"var(--text1)" }}>{r.nombre}</span>
                      <span style={{ fontFamily:"var(--font-mono)", fontSize:13, fontWeight:600, color:sec.color }}>{fmt(netResult)}</span>
                    </div>
                  );
                })
              )}
            </div>
          ))}

          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"14px 16px", background:resultado>=0?"rgba(62,207,142,0.08)":"rgba(242,107,91,0.08)", border:`1px solid ${resultado>=0?"rgba(62,207,142,0.3)":"rgba(242,107,91,0.3)"}`, borderRadius:8 }}>
            <span style={{ fontSize:14, fontWeight:700, color:"var(--text1)" }}>{resultado>=0?"RESULTADO DEL PERÍODO (GANANCIA)":"RESULTADO DEL PERÍODO (PÉRDIDA)"}</span>
            <span style={{ fontFamily:"var(--font-mono)", fontSize:20, fontWeight:700, color:resultado>=0?"var(--green)":"var(--red)" }}>{fmt(Math.abs(resultado))}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tab: Cierre de Período ───────────────────────────────────────────────────
function TabCierrePeriodo({ ventas, compras, gastos, periodosCerrados, setPeriodosCerrados, usuarioActivo, permisos }) {
  const [mes, setMes] = useState(today().slice(0, 7));

  const periodoActual = (periodosCerrados || []).find(p => p.mes === mes) || null;
  const cerrado = !!periodoActual?.cerrado;

  const ventasMes  = (ventas  || []).filter(v => v.fecha.slice(0, 7) === mes);
  const comprasMes = (compras || []).filter(c => c.fecha.slice(0, 7) === mes);
  const gastosMes  = (gastos  || []).filter(g => g.fecha.slice(0, 7) === mes && g.estado !== "anulado");

  const totalVentas  = ventasMes.reduce((s, v) => s + v.total, 0);
  const totalCompras = comprasMes.reduce((s, c) => s + c.total, 0);
  const totalGastos  = gastosMes.reduce((s, g) => s + g.monto, 0);

  const ivaDebito  = ventasMes.reduce((s, v) => s + (v.iva || 0), 0);
  const ivaCredito = comprasMes.reduce((s, c) => s + (c.iva || 0), 0);
  const saldoIva    = ivaDebito - ivaCredito;

  const resultadoBruto = totalVentas - totalCompras - totalGastos;

  const horaActual = () => {
    const d = new Date();
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  };

  const cerrarPeriodo = () => {
    if (!confirm(`¿Cerrar el período ${mesLabel(mes)}? Una vez cerrado, no se podrán cargar ni editar ventas, compras o gastos de ese mes.`)) return;
    const registro = {
      mes, cerrado: true,
      cerradoPor: usuarioActivo?.nombre || "—",
      fechaCierre: today(), horaCierre: horaActual(),
      reabiertoPor: null, fechaReapertura: null, horaReapertura: null,
      resumen: { totalVentas, totalCompras, totalGastos, ivaDebito, ivaCredito, saldoIva, resultadoBruto },
    };
    setPeriodosCerrados(prev => [...(prev || []).filter(p => p.mes !== mes), registro]);
  };

  const reabrirPeriodo = () => {
    if (!confirm(`¿Reabrir el período ${mesLabel(mes)}? Se volverán a permitir cargas y ediciones de ese mes.`)) return;
    setPeriodosCerrados(prev => (prev || []).map(p => p.mes === mes
      ? { ...p, cerrado: false, reabiertoPor: usuarioActivo?.nombre || "—", fechaReapertura: today(), horaReapertura: horaActual() }
      : p
    ));
  };

  const historial = [...(periodosCerrados || [])].sort((a, b) => b.mes.localeCompare(a.mes));

  return (
    <div>
      <div className="card" style={{ marginBottom:16 }}>
        <div style={{ display:"flex", alignItems:"flex-end", gap:14, flexWrap:"wrap" }}>
          <div className="form-group" style={{ flex:"0 0 200px" }}>
            <label className="form-label">Período</label>
            <input className="form-input" type="month" value={mes} onChange={e=>setMes(e.target.value)}/>
          </div>
          <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:10 }}>
            {cerrado ? (
              <>
                <span style={{ display:"inline-flex", alignItems:"center", gap:6, fontSize:12, padding:"5px 12px", borderRadius:6, background:"rgba(62,207,142,0.1)", color:"var(--green)", border:"1px solid rgba(62,207,142,0.25)" }}>
                  <Icon name="lock" size={13}/> Cerrado por {periodoActual.cerradoPor} · {periodoActual.fechaCierre}
                </span>
                {permisos?.[usuarioActivo?.rol]?.reabrirPeriodo && (
                  <button className="btn btn-sm" onClick={reabrirPeriodo}>
                    <Icon name="unlock" size={13}/> Reabrir período
                  </button>
                )}
              </>
            ) : (
              <button className="btn btn-danger btn-sm" onClick={cerrarPeriodo}>
                <Icon name="lock" size={13}/> Cerrar {mesLabel(mes)}
              </button>
            )}
          </div>
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14, marginBottom:16 }}>
        <div className="metric-card"><div className="metric-label">Ventas del período</div><div className="metric-value" style={{ color:"var(--green)" }}>{fmt(totalVentas)}</div></div>
        <div className="metric-card"><div className="metric-label">Compras del período</div><div className="metric-value" style={{ color:"var(--amber)" }}>{fmt(totalCompras)}</div></div>
        <div className="metric-card"><div className="metric-label">Gastos del período</div><div className="metric-value" style={{ color:"var(--red)" }}>{fmt(totalGastos)}</div></div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:16, alignItems:"start" }}>
        <div className="card" style={{ margin:0 }}>
          <div className="card-title" style={{ marginBottom:12 }}>IVA discriminado</div>
          <div className="total-line sub"><span>IVA Débito (ventas)</span><span style={{ color:"var(--blue)" }}>{fmt(ivaDebito)}</span></div>
          <div className="total-line sub"><span>IVA Crédito (compras)</span><span style={{ color:"var(--green)" }}>{fmt(ivaCredito)}</span></div>
          <div style={{ height:1, background:"var(--border)", margin:"8px 0" }}/>
          <div className="total-line" style={{ fontWeight:700 }}>
            <span>{saldoIva >= 0 ? "Saldo a pagar" : "Saldo a favor"}</span>
            <span style={{ color: saldoIva >= 0 ? "var(--red)" : "var(--green)" }}>{fmt(Math.abs(saldoIva))}</span>
          </div>
        </div>
        <div className="card" style={{ margin:0 }}>
          <div className="card-title" style={{ marginBottom:12 }}>Resultado bruto</div>
          <div className="total-line sub"><span>Ventas</span><span style={{ color:"var(--green)" }}>+{fmt(totalVentas)}</span></div>
          <div className="total-line sub"><span>Compras</span><span style={{ color:"var(--red)" }}>−{fmt(totalCompras)}</span></div>
          <div className="total-line sub"><span>Gastos</span><span style={{ color:"var(--red)" }}>−{fmt(totalGastos)}</span></div>
          <div style={{ height:1, background:"var(--border)", margin:"8px 0" }}/>
          <div className="total-line" style={{ fontWeight:700 }}>
            <span>{resultadoBruto >= 0 ? "Ganancia" : "Pérdida"}</span>
            <span style={{ color: resultadoBruto >= 0 ? "var(--green)" : "var(--red)" }}>{fmt(Math.abs(resultadoBruto))}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title" style={{ marginBottom:12 }}>Historial de cierres</div>
        {historial.length === 0 ? (
          <div style={{ padding:"28px 0", textAlign:"center", fontSize:13, color:"var(--text3)" }}>Sin períodos cerrados todavía</div>
        ) : (
          <div style={{ background:"var(--bg3)", border:"1px solid var(--border)", borderRadius:8, overflow:"hidden" }}>
            {historial.map(p => (
              <div key={p.mes} style={{ display:"flex", alignItems:"center", padding:"10px 14px", borderBottom:"1px solid var(--border)", gap:10 }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, fontWeight:600, color:"var(--text1)" }}>{mesLabel(p.mes)}</div>
                  <div style={{ fontSize:11, color:"var(--text3)", marginTop:2 }}>
                    Cerrado por {p.cerradoPor} · {p.fechaCierre} {p.horaCierre}
                    {p.reabiertoPor && <> · Reabierto por {p.reabiertoPor} · {p.fechaReapertura} {p.horaReapertura}</>}
                  </div>
                </div>
                <span style={{ fontSize:10, padding:"2px 8px", borderRadius:4, background: p.cerrado ? "rgba(62,207,142,0.1)" : "rgba(245,158,11,0.12)", color: p.cerrado ? "var(--green)" : "var(--amber)", border:`1px solid ${p.cerrado ? "rgba(62,207,142,0.25)" : "rgba(245,158,11,0.3)"}` }}>
                  {p.cerrado ? "Cerrado" : "Reabierto"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── PAGE TESORERÍA ───────────────────────────────────────────────────────────
export default function PageTesoreria({ tesoreria, setTesoreria, ventas, compras, recibos, ordenesPago, gastos, cheques, setCheques, clientes, proveedores, planCuentas, setPlanCuentas, asientosManuales, setAsientosManuales, periodosCerrados, setPeriodosCerrados, usuarioActivo, permisos }) {
  const [activeTab,        setActiveTab]        = useState("caja");
  const [showNuevoAsiento, setShowNuevoAsiento] = useState(false);

  const asientosAuto = useMemo(()=>generarAsientosAuto(ventas, compras, recibos, ordenesPago, gastos, planCuentas),[ventas,compras,recibos,ordenesPago,gastos,planCuentas]);

  const allAsientos = useMemo(()=>{
    const merged = [
      ...asientosAuto,
      ...(asientosManuales||[]).map(a=>({...a,origen:a.origen||"manual"})),
    ];
    merged.sort((a,b)=>a.fecha.localeCompare(b.fecha)||(a.hora||"").localeCompare(b.hora||""));
    return merged.map((a,i)=>({...a,numero:i+1}));
  },[asientosAuto,asientosManuales]);

  const agregarAsiento = (data) => {
    setAsientosManuales(prev=>[...(prev||[]),data]);
    setShowNuevoAsiento(false);
  };

  const TABS = [
    { id:"caja",      label:"Caja Mayor",         icon:"cash"    },
    { id:"cheques",   label:"Cheques",             icon:"receipt" },
    { id:"diario",    label:"Libro Diario",        icon:"receipt" },
    { id:"mayor",     label:"Libro Mayor",         icon:"chart"   },
    { id:"balance",   label:"Balance / Resultados",icon:"tag"     },
    { id:"cierre",    label:"Cierre de Período",   icon:"lock"    },
    { id:"cuentas",   label:"Plan de Cuentas",     icon:"lock"    },
  ];

  return (
    <div style={{ maxWidth:1200 }}>
      {showNuevoAsiento&&(
        <ModalNuevoAsiento
          planCuentas={planCuentas||[]}
          onClose={()=>setShowNuevoAsiento(false)}
          onConfirm={agregarAsiento}
        />
      )}

      {/* Tab nav */}
      <div style={{ display:"flex", gap:4, marginBottom:20, background:"var(--bg2)", borderRadius:10, padding:4, flexWrap:"wrap" }}>
        {TABS.map(tab=>(
          <button key={tab.id}
            className={`btn btn-sm ${activeTab===tab.id?"btn-primary":"btn-ghost"}`}
            style={{ flex:1, justifyContent:"center", borderRadius:7, minWidth:130 }}
            onClick={()=>setActiveTab(tab.id)}>
            <Icon name={tab.icon} size={13}/> {tab.label}
          </button>
        ))}
      </div>

      {activeTab==="caja"    && <TabCajaMayor    tesoreria={tesoreria} setTesoreria={setTesoreria}/>}
      {activeTab==="cheques" && <TabCheques     cheques={cheques} setCheques={setCheques} clientes={clientes} proveedores={proveedores}/>}
      {activeTab==="diario"  && <TabLibroDiario  allAsientos={allAsientos} planCuentas={planCuentas||[]} onNuevoAsiento={()=>setShowNuevoAsiento(true)}/>}
      {activeTab==="mayor"   && <TabLibroMayor   allAsientos={allAsientos} planCuentas={planCuentas||[]}/>}
      {activeTab==="balance" && <TabBalance       allAsientos={allAsientos} planCuentas={planCuentas||[]}/>}
      {activeTab==="cierre"  && <TabCierrePeriodo ventas={ventas} compras={compras} gastos={gastos} periodosCerrados={periodosCerrados} setPeriodosCerrados={setPeriodosCerrados} usuarioActivo={usuarioActivo} permisos={permisos}/>}
      {activeTab==="cuentas" && <TabPlanCuentas  planCuentas={planCuentas||[]} setPlanCuentas={setPlanCuentas}/>}
    </div>
  );
}
