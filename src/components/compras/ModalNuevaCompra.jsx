import { useState, useMemo } from "react";
import Icon from "../ui/Icon.jsx";
import { Modal } from "../ui/Modal.jsx";
import { fmt, today, mesLabel, periodoCerrado } from "../../utils/helpers.js";
import { FORMAS_PAGO_COMPRA, ALICUOTAS_IVA, TIPOS_FACTURA_COMPRA } from "../../constants/index.js";
import ModalNuevoProveedor from "./ModalNuevoProveedor.jsx";
import ModalProducto from "../productos/ModalProducto.jsx";

export default function ModalNuevaCompra({ proveedores, setProveedores, productos, setProductos, depositos = [], setStockDepositos, onClose, onConfirm, onEditar, editandoCompra, fromRemito, tipoInicial, periodosCerrados = [] }) {
  const esEdicion = Boolean(editandoCompra);
  const [tipo, setTipo] = useState(
    editandoCompra?.tipo || (fromRemito ? "Factura" : (tipoInicial || "Factura"))
  );
  const [nro, setNro]                       = useState(editandoCompra?.nro || "");
  const [proveedorInput, setProveedorInput] = useState(
    editandoCompra?.proveedor || (fromRemito ? fromRemito.proveedor : "")
  );
  const [proveedorSel, setProveedorSel]     = useState(
    editandoCompra?.proveedorId
      ? (proveedores.find(p => p.id === editandoCompra.proveedorId) || null)
      : null
  );
  const [formaPago, setFormaPago]           = useState(editandoCompra?.formaPago || FORMAS_PAGO_COMPRA[0]);
  const [tipoFactura, setTipoFactura]       = useState(editandoCompra?.tipoFactura || "B");
  const [alicuotaIva, setAlicuotaIva]       = useState(editandoCompra?.alicuotaIva || 21);
  const [busqueda, setBusqueda]             = useState("");
  const [showResults, setShowResults]       = useState(false);
  const [items, setItems]                   = useState(() => {
    if (editandoCompra) return editandoCompra.items.map(i => ({ ...i, id: Date.now() + Math.random() }));
    if (fromRemito)     return fromRemito.items.map(i => ({ ...i, id: Date.now() + Math.random() }));
    return [];
  });
  const [showNuevoProv, setShowNuevoProv]   = useState(false);
  const [showNuevoProd, setShowNuevoProd]   = useState(false);
  const [depositoDestino, setDepositoDestino] = useState(
    editandoCompra?.depositoId || fromRemito?.depositoId || (depositos.length === 1 ? depositos[0].id : "")
  );

  const provSugs = useMemo(() =>
    proveedores.filter(p => p.nombre.toLowerCase().includes(proveedorInput.toLowerCase())).slice(0, 5),
    [proveedores, proveedorInput]
  );

  const resultados = useMemo(() => {
      if (!busqueda.trim()) return [];
      if (!proveedorSel) return []; // sin proveedor no muestra nada
      const q = busqueda.toLowerCase();
      return productos.filter(p =>
        (p.tipo || "simple") !== "madre" &&
        p.proveedorId === proveedorSel.id && (
          p.nombre.toLowerCase().includes(q) ||
          p.codigo.toLowerCase().includes(q) ||
          p.categoria.toLowerCase().includes(q)
        )
      ).slice(0, 8);
    }, [busqueda, productos, proveedorSel]);

  const addItem = (prod) => {
    setItems(prev => {
      const ex = prev.find(i => i.productoId === prod.id);
      if (ex) return prev.map(i => i.productoId === prod.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { id: Date.now(), productoId: prod.id, nombre: prod.nombre, qty: 1, costo: prod.costo }];
    });
    setBusqueda("");
    setShowResults(false);
  };

  const changeQty    = (id, d) => setItems(prev => prev.map(i => i.id === id ? { ...i, qty: Math.max(1, i.qty + d) } : i));
  const changeCosto  = (id, v) => setItems(prev => prev.map(i => i.id === id ? { ...i, costo: parseFloat(v) || 0 } : i));
  const removeItem   = (id)    => setItems(prev => prev.filter(i => i.id !== id));

  const handleNuevoProducto = (data) => {
    const newId = Math.max(0, ...productos.map(p => p.id)) + 1;
    const newProd = { ...data, id: newId, stock: 0, activo: true };
    setProductos(prev => [...prev, newProd]);
    if (depositos.length > 0 && setStockDepositos) {
      setStockDepositos(prev => {
        const maxId = prev.length > 0 ? Math.max(...prev.map(s => s.id)) : 0;
        return [...prev, ...depositos.map((d, i) => ({
          id: maxId + i + 1, productoId: newId, depositoId: d.id, cantidad: 0,
        }))];
      });
    }
    addItem(newProd);
    setShowNuevoProd(false);
  };

  const total          = items.reduce((a, i) => a + i.qty * i.costo, 0);
  const proveedorFinal = proveedorSel ? proveedorSel.nombre : (proveedorInput || "Sin proveedor");
  const nroFinal       = nro || (tipo === "Factura" ? "0001-00000000" : "R-0001-00000000");
  const esFactura      = tipo === "Factura";
  const neto           = esFactura ? total / (1 + alicuotaIva / 100) : total;
  const iva            = esFactura ? total - neto : 0;

  const buildCompra = () => {
    const depNombre = depositoDestino
      ? (depositos.find(d => d.id === depositoDestino)?.nombre || "")
      : "";
    return {
      tipo, nro: nroFinal, fecha: esEdicion ? (editandoCompra.fecha || today()) : today(),
      proveedor: proveedorFinal, proveedorId: proveedorSel ? proveedorSel.id : (editandoCompra?.proveedorId ?? fromRemito?.proveedorId ?? null), formaPago, total,
      estado: esEdicion ? editandoCompra.estado : (tipo === "Factura" ? "recibida" : "pendiente_factura"),
      items: items.map(i => ({ nombre: i.nombre, qty: i.qty, costo: i.costo, productoId: i.productoId })),
      remitoOrigen: fromRemito ? fromRemito.nro : (editandoCompra?.remitoOrigen ?? null),
      depositoId: depositoDestino || null,
      depositoNombre: depNombre,
      stockActualizado: esEdicion ? editandoCompra.stockActualizado : true,
      ...(esFactura ? { tipoFactura, alicuotaIva, neto, iva } : {}),
    };
  };

  const confirmar = () => {
    if (items.length === 0) { alert("Agregá al menos un producto"); return; }
    if (depositos.length > 0 && !depositoDestino) { alert("Seleccioná el depósito donde entra la mercadería"); return; }
    const cerrado = periodoCerrado(today(), periodosCerrados);
    if (cerrado) { alert(`El período ${mesLabel(cerrado.mes)} está cerrado. Pedile al administrador que lo reabra desde Tesorería → Cierre de Período.`); return; }

    if (esEdicion) {
      onEditar(buildCompra());
      return;
    }

    // Nuevo documento — actualizar stock
    const yaActualizóStock = fromRemito?.stockActualizado === true;
    if (!yaActualizóStock) {
      setProductos(prev => prev.map(p => {
        const item = items.find(i => i.productoId === p.id);
        if (!item) return p;
        return { ...p, stock: p.stock + item.qty, costo: item.costo };
      }));
      if (depositoDestino && setStockDepositos) {
        setStockDepositos(prev => prev.map(sd => {
          if (sd.depositoId !== depositoDestino) return sd;
          const item = items.find(i => i.productoId === sd.productoId);
          if (!item) return sd;
          return { ...sd, cantidad: sd.cantidad + item.qty };
        }));
      }
    } else {
      setProductos(prev => prev.map(p => {
        const item = items.find(i => i.productoId === p.id);
        if (!item) return p;
        return { ...p, costo: item.costo };
      }));
    }

    onConfirm(buildCompra());
  };

  return (
    <Modal onClose={onClose} size="modal-xl">
      <div className="modal-header">
        <div className="modal-title">
          {fromRemito ? `Facturar remito ${fromRemito.nro}` : esEdicion ? `Editar ${tipo}` : `Nuevo ${tipo}`}
        </div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      <div style={{display:"grid", gridTemplateColumns:"1fr 300px", gap:20}}>

        {/* ── Columna izquierda ── */}
        <div style={{display:"flex", flexDirection:"column", gap:14}}>

          {/* Tipo de documento */}
          {!fromRemito && (
            <div className="card" style={{padding:"14px 16px"}}>
              <div className="card-title">Tipo de documento</div>
              <div className="form-row form-row-3" style={{gap:10}}>
                <div className="form-group">
                  <label className="form-label">Tipo</label>
                  <select className="form-select" value={tipo} onChange={e => setTipo(e.target.value)}>
                    <option>Remito</option>
                    <option>Factura</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">N° de comprobante</label>
                  <input className="form-input" value={nro} onChange={e => setNro(e.target.value)}
                    placeholder={tipo === "Factura" ? "0001-00005345" : "R-0001-00000211"}/>
                </div>
                <div className="form-group">
                  <label className="form-label">Forma de pago</label>
                  <select className="form-select" value={formaPago} onChange={e => setFormaPago(e.target.value)}>
                    {FORMAS_PAGO_COMPRA.map(f => <option key={f}>{f}</option>)}
                  </select>
                </div>
              </div>
              {tipo === "Remito" && (
                <div style={{marginTop:10, padding:"8px 12px", background:"rgba(96,165,250,0.07)",
                  border:"1px solid rgba(96,165,250,0.2)", borderRadius:6, fontSize:12, color:"var(--blue)"}}>
                  El remito actualiza el stock y los costos de los productos. Cuando llegue la factura, podés generarla desde el remito.
                </div>
              )}
              {tipo === "Factura" && (
                <div style={{marginTop:10, padding:"8px 12px", background:"rgba(62,207,142,0.07)",
                  border:"1px solid rgba(62,207,142,0.2)", borderRadius:6, fontSize:12, color:"var(--green)"}}>
                  La factura actualiza el stock y los costos de los productos.
                </div>
              )}
            </div>
          )}
          {/* fin tipo documento */}

          {/* IVA discriminado — solo para Factura */}
          {esFactura && (
            <div className="card" style={{padding:"14px 16px"}}>
              <div className="card-title">IVA discriminado</div>
              <div className="form-row form-row-2" style={{gap:10}}>
                <div className="form-group">
                  <label className="form-label">Tipo de factura</label>
                  <select className="form-select" value={tipoFactura} onChange={e => setTipoFactura(e.target.value)}>
                    {TIPOS_FACTURA_COMPRA.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Alícuota IVA</label>
                  <select className="form-select" value={alicuotaIva} onChange={e => setAlicuotaIva(parseFloat(e.target.value))}>
                    {ALICUOTAS_IVA.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Proveedor */}
          <div className="card" style={{padding:"14px 16px"}}>
            <div className="card-title">Proveedor</div>
            {!fromRemito ? (
              <div style={{position:"relative"}}>
                <input
                  className="form-input"
                  placeholder="Buscar proveedor..."
                  value={proveedorInput}
                  onChange={e => { setProveedorInput(e.target.value); setProveedorSel(null); }}
                />
                {proveedorInput && !proveedorSel && provSugs.length > 0 && (
                  <div style={{
                    position:"absolute", zIndex:20, width:"100%", top:"100%", left:0,
                    background:"var(--bg3)", border:"1px solid var(--border2)",
                    borderRadius:"var(--radius)", marginTop:4,
                    maxHeight:200, overflowY:"auto",
                    boxShadow:"0 8px 24px rgba(0,0,0,0.4)"
                  }}>
                    {provSugs.map(p => (
                      <div
                        key={p.id}
                        onMouseDown={e => {
                          e.preventDefault();
                          setProveedorSel(p);
                          setProveedorInput(p.nombre);
                        }}
                        style={{
                          padding:"10px 14px", cursor:"pointer",
                          display:"flex", justifyContent:"space-between", alignItems:"center",
                          borderBottom:"1px solid var(--border)", fontSize:13,
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = "color-mix(in srgb, var(--accent) 10%, transparent)"}
                        onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                      >
                        <span style={{color:"var(--text1)", fontWeight:500}}>{p.nombre}</span>
                        <span style={{fontSize:11, color:"var(--text3)"}}>{p.cuit} · {p.iva}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{display:"flex", gap:8, marginTop:8, alignItems:"center"}}>
                  <span style={{fontSize:12, color:"var(--text3)"}}>
                    {proveedorSel ? `${proveedorSel.nombre} — CUIT: ${proveedorSel.cuit}` : "Sin selección"}
                  </span>
                  <button className="btn btn-sm btn-ghost" style={{marginLeft:"auto"}}
                    onClick={() => setShowNuevoProv(true)}>
                    <Icon name="plus" size={13}/> Nuevo proveedor
                  </button>
                </div>
              </div>
            ) : (
              <div style={{fontSize:13, color:"var(--text1)", fontWeight:500}}>{fromRemito.proveedor}</div>
            )}
          </div>
          {/* fin proveedor */}

          {/* Depósito de entrada */}
          {depositos.length > 0 && (
            <div className="card" style={{padding:"14px 16px"}}>
              <div className="card-title">Depósito de entrada</div>
              <div className="form-group">
                <label className="form-label">¿Dónde entra la mercadería? *</label>
                <select
                  className="form-select"
                  value={depositoDestino}
                  onChange={e => setDepositoDestino(Number(e.target.value) || "")}
                  disabled={fromRemito?.stockActualizado === true}
                >
                  <option value="">Seleccionar depósito...</option>
                  {depositos.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
                </select>
                {fromRemito?.stockActualizado && (
                  <div style={{fontSize:12, color:"var(--text3)", marginTop:4}}>
                    El depósito se fijó al registrar el remito original. El stock ya fue acreditado.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Productos */}
          <div className="card" style={{padding:"14px 16px"}}>
            <div className="card-title">Productos</div>

            {/* Buscador */}
            <div style={{position:"relative", marginBottom:12}}>
              {!proveedorSel && !fromRemito ? (
                <div style={{
                  padding:"12px 14px", borderRadius:"var(--radius-sm)",
                  background:"rgba(245,158,11,0.08)", border:"1px solid rgba(245,158,11,0.2)",
                  fontSize:12, color:"var(--amber)", display:"flex", alignItems:"center", gap:8
                }}>
                  <Icon name="warning" size={14}/> Seleccioná un proveedor primero para ver sus artículos
                </div>
              ) : (
                <>
                  <div style={{position:"absolute", left:10, top:"50%", transform:"translateY(-50%)",
                    color:"var(--text3)", pointerEvents:"none"}}>
                    <Icon name="search" size={14}/>
                  </div>
                  <input
                    className="form-input"
                    style={{paddingLeft:32}}
                    placeholder="Buscar por nombre, código o categoría..."
                    value={busqueda}
                    onChange={e => { setBusqueda(e.target.value); setShowResults(true); }}
                    onFocus={() => busqueda && setShowResults(true)}
                    onBlur={() => setTimeout(() => setShowResults(false), 150)}
                  />
                  {showResults && resultados.length > 0 && (
                    <div style={{
                      position:"absolute", zIndex:20, width:"100%", top:"100%", left:0,
                      background:"var(--bg3)", border:"1px solid var(--border2)",
                      borderRadius:"var(--radius)", marginTop:4,
                      maxHeight:220, overflowY:"auto",
                      boxShadow:"0 8px 24px rgba(0,0,0,0.4)"
                    }}>
                      {resultados.map(p => (
                        <div
                          key={p.id}
                          onMouseDown={e => {
                            e.preventDefault();
                            addItem(p);
                            setBusqueda("");
                            setShowResults(false);
                          }}
                          style={{
                            padding:"10px 14px", cursor:"pointer",
                            display:"flex", justifyContent:"space-between", alignItems:"center",
                            borderBottom:"1px solid var(--border)", fontSize:13,
                          }}
                          onMouseEnter={e => e.currentTarget.style.background = "color-mix(in srgb, var(--accent) 10%, transparent)"}
                          onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                        >
                          <div>
                            <div style={{color:"var(--text1)", fontWeight:500}}>{p.nombre}</div>
                            <div style={{fontSize:11, color:"var(--text3)", marginTop:2}}>{p.codigo} · {p.categoria}</div>
                          </div>
                          <div style={{textAlign:"right", flexShrink:0, marginLeft:12}}>
                            <div style={{fontSize:12, color:"var(--text2)"}}>Costo: {fmt(p.costo)}</div>
                            <div style={{fontSize:11, color:"var(--text3)"}}>Stock: {p.stock}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {showResults && busqueda && resultados.length === 0 && (
                    <div style={{
                      position:"absolute", zIndex:20, width:"100%", top:"100%", left:0,
                      background:"var(--bg3)", border:"1px solid var(--border2)",
                      borderRadius:"var(--radius)", marginTop:4,
                      padding:"14px", fontSize:13, color:"var(--text3)",
                      boxShadow:"0 8px 24px rgba(0,0,0,0.4)"
                    }}>
                      Sin resultados para "{busqueda}" en artículos de {proveedorSel?.nombre}
                    </div>
                  )}
                </>
              )}
            </div>
            {/* fin buscador */}

            <div style={{display:"flex", justifyContent:"flex-end", marginBottom:8}}>
              <button className="btn btn-sm btn-ghost" onClick={() => setShowNuevoProd(true)}>
                <Icon name="plus" size={13}/> Nuevo producto
              </button>
            </div>

            {/* Items */}
            <div style={{background:"var(--bg3)", border:"1px solid var(--border)",
              borderRadius:"var(--radius)", overflow:"hidden"}}>
              {items.length === 0 ? (
                <div style={{padding:40, textAlign:"center", color:"var(--text3)", fontSize:13}}>
                  <Icon name="box" size={28}/><br/>
                  Buscá un producto para agregar
                </div>
              ) : (
                items.map(item => (
                  <div key={item.id} style={{
                    display:"flex", alignItems:"center", gap:12,
                    padding:"10px 14px", borderBottom:"1px solid var(--border)"
                  }}>
                    {/* Nombre */}
                    <div style={{flex:1, minWidth:0}}>
                      <div style={{fontSize:13, color:"var(--text1)", fontWeight:500,
                        whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis"}}>
                        {item.nombre}
                      </div>
                    </div>

                    {/* Cantidad */}
                    <div style={{display:"flex", alignItems:"center", gap:6, flexShrink:0}}>
                      <button onClick={() => changeQty(item.id, -1)} style={{
                        width:26, height:26, borderRadius:6,
                        border:"1px solid var(--border2)", background:"var(--bg4)",
                        color:"var(--text2)", cursor:"pointer", fontSize:15,
                        display:"flex", alignItems:"center", justifyContent:"center"
                      }}>−</button>
                      <span style={{fontSize:13, minWidth:24, textAlign:"center",
                        color:"var(--text1)", fontWeight:600}}>
                        {item.qty}
                      </span>
                      <button onClick={() => changeQty(item.id, +1)} style={{
                        width:26, height:26, borderRadius:6,
                        border:"1px solid var(--border2)", background:"var(--bg4)",
                        color:"var(--text2)", cursor:"pointer", fontSize:15,
                        display:"flex", alignItems:"center", justifyContent:"center"
                      }}>+</button>
                    </div>

                    {/* Costo editable */}
                    <div style={{flexShrink:0, width:110}}>
                      <div style={{fontSize:10, color:"var(--text3)", marginBottom:2}}>Costo unit.</div>
                      <input
                        className="form-input"
                        type="number"
                        style={{padding:"4px 8px", fontSize:12}}
                        value={item.costo}
                        onChange={e => changeCosto(item.id, e.target.value)}
                      />
                    </div>

                    {/* Subtotal */}
                    <div style={{minWidth:80, textAlign:"right",
                      fontWeight:600, color:"var(--accent2)", flexShrink:0}}>
                      {fmt(item.qty * item.costo)}
                    </div>

                    {/* Eliminar */}
                    <button onClick={() => removeItem(item.id)} style={{
                      background:"none", border:"none", cursor:"pointer",
                      color:"var(--red)", padding:"4px", borderRadius:4,
                      display:"flex", alignItems:"center", flexShrink:0
                    }}>
                      <Icon name="trash" size={14}/>
                    </button>
                  </div>
                ))
              )}
            </div>
            {/* fin items */}

          </div>
          {/* fin card productos */}

        </div>
        {/* fin columna izquierda */}

        {/* ── Panel derecho ── */}
        <div className="venta-panel">
          <div>
            <div style={{fontSize:11, color:"var(--text3)", marginBottom:16,
              fontWeight:600, textTransform:"uppercase", letterSpacing:".04em"}}>
              Resumen
            </div>
            <div style={{display:"flex", justifyContent:"space-between", fontSize:13, color:"var(--text2)", marginBottom:6}}>
              <span>Tipo</span>
              <span>{fromRemito ? "Factura (desde remito)" : tipo}</span>
            </div>
            <div style={{display:"flex", justifyContent:"space-between", fontSize:13, color:"var(--text2)", marginBottom:6}}>
              <span>Proveedor</span>
              <span style={{fontSize:11, textAlign:"right", maxWidth:140}}>{proveedorFinal}</span>
            </div>
            <div style={{display:"flex", justifyContent:"space-between", fontSize:13, color:"var(--text2)", marginBottom:6}}>
              <span>Forma de pago</span>
              <span>{formaPago}</span>
            </div>
            {fromRemito && (
              <div style={{display:"flex", justifyContent:"space-between", fontSize:13, color:"var(--text2)", marginBottom:6}}>
                <span>Remito origen</span>
                <span style={{fontSize:11}}>{fromRemito.nro}</span>
              </div>
            )}
            {depositoDestino && depositos.length > 0 && (
              <div style={{display:"flex", justifyContent:"space-between", fontSize:13, color:"var(--text2)", marginBottom:6}}>
                <span>Depósito</span>
                <span style={{fontSize:11, textAlign:"right", maxWidth:140}}>
                  {depositos.find(d => d.id === depositoDestino)?.nombre || "—"}
                </span>
              </div>
            )}
            <div style={{height:1, background:"var(--border)", margin:"16px 0"}}/>
            <div style={{display:"flex", justifyContent:"space-between", fontSize:13, color:"var(--text2)", marginBottom:6}}>
              <span>Artículos</span>
              <span>{items.reduce((a, i) => a + i.qty, 0)}</span>
            </div>
            {esFactura && (
              <>
                <div style={{display:"flex", justifyContent:"space-between", fontSize:13, color:"var(--text2)", marginBottom:6}}>
                  <span>Neto</span>
                  <span style={{color:"var(--text1)"}}>{fmt(neto)}</span>
                </div>
                <div style={{display:"flex", justifyContent:"space-between", fontSize:13, color:"var(--text2)", marginBottom:6}}>
                  <span>IVA ({alicuotaIva}%)</span>
                  <span style={{color:"var(--text1)"}}>{fmt(iva)}</span>
                </div>
                <div style={{height:1, background:"var(--border)", margin:"10px 0"}}/>
              </>
            )}
            <div style={{display:"flex", justifyContent:"space-between", alignItems:"baseline"}}>
              <span style={{fontSize:15, color:"var(--text2)", fontWeight:500}}>Total</span>
              <span style={{fontSize:28, fontWeight:700, color:"var(--accent2)"}}>
                {fmt(total)}
              </span>
            </div>
          </div>
          <div style={{display:"flex", flexDirection:"column", gap:8, marginTop:"auto"}}>
            <button className="btn btn-primary" onClick={confirmar}
              style={{width:"100%", justifyContent:"center"}}>
              <Icon name="check" size={15}/> {esEdicion ? "Guardar cambios" : `Confirmar ${fromRemito ? "factura" : tipo}`}
            </button>
            <button className="btn" onClick={onClose}
              style={{width:"100%", justifyContent:"center"}}>
              Cancelar
            </button>
          </div>
        </div>
        {/* fin panel derecho */}

      </div>
      {/* fin grid */}

      {showNuevoProv && (
        <ModalNuevoProveedor
          onClose={() => setShowNuevoProv(false)}
          onGuardar={(p) => {
            const np = { ...p, id: Date.now() };
            setProveedores(prev => [...prev, np]);
            setProveedorSel(np);
            setProveedorInput(np.nombre);
            setShowNuevoProv(false);
          }}
        />
      )}

      {showNuevoProd && (
        <ModalProducto
          producto={proveedorSel ? { proveedorId: proveedorSel.id } : {}}
          proveedores={proveedores}
          onGuardar={handleNuevoProducto}
          onClose={() => setShowNuevoProd(false)}
        />
      )}

    </Modal>
  );
}