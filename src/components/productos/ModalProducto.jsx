import { useState, useEffect } from "react";
import Icon from "../ui/Icon.jsx";
import { COLOR_CODES, COLORES, CATEGORIAS } from "../../constants/index.js";
import { STOCK_MINIMO_DEFAULT } from "../../utils/helpers.js";

export default function ModalProducto({ producto, proveedores, onGuardar, onClose }) {
  const esEdicion = Boolean(producto?.id);

  const initColorCodigo = (color) =>
    COLOR_CODES[color] || (color ? color.replace(/\s+/g, "").slice(0, 3).toUpperCase() : "");

  const [form, setForm] = useState({
    codigoBase:  producto?.codigoBase || "",
    codigo:      producto?.codigo     || "",
    nombre:      producto?.nombre     || "",
    categoria:   producto?.categoria  || CATEGORIAS[0],
    color:       producto?.color      || "",
    colorCodigo: initColorCodigo(producto?.color || ""),
    talle:       producto?.talle      || "",
    costo:       producto?.costo      || "",
    stockMinimo: producto?.stockMinimo ?? STOCK_MINIMO_DEFAULT,
    proveedorId: producto?.proveedorId != null ? String(producto.proveedorId) : "",
    activo:      producto?.activo ?? true,
  });

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  // Auto-fill colorCodigo when a known color is selected
  useEffect(() => {
    if (esEdicion) return;
    if (COLOR_CODES[form.color]) set("colorCodigo", COLOR_CODES[form.color]);
  }, [form.color]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-generate codigo when codigoBase, colorCodigo or talle changes (only on create)
  useEffect(() => {
    if (esEdicion) return;
    if (!form.codigoBase.trim()) { set("codigo", ""); return; }
    const cc = form.colorCodigo.trim();
    const talleCode = form.talle.trim() ? `-${form.talle.trim().replace(/\s+/g, "").toUpperCase()}` : "";
    set("codigo", cc ? `${form.codigoBase.trim()}-${cc}${talleCode}` : `${form.codigoBase.trim()}${talleCode}`);
  }, [form.codigoBase, form.colorCodigo, form.talle]); // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = () => {
    if (!form.nombre.trim())  return alert("El nombre es obligatorio.");
    if (!form.codigo.trim())  return alert("El código es obligatorio.");
    if (!form.costo || isNaN(Number(form.costo)) || Number(form.costo) < 0)
      return alert("El costo debe ser un número válido.");
    if (form.stockMinimo === "" || isNaN(Number(form.stockMinimo)) || Number(form.stockMinimo) < 0)
      return alert("El stock mínimo debe ser un número válido.");

    onGuardar({
      // El precio de venta por lista se define en Productos → Precios, no acá.
      ...(esEdicion ? producto : { precio: Number(form.costo) }),
      codigoBase:  form.codigoBase.trim() || form.codigo.trim(),
      codigo:      form.codigo.trim(),
      nombre:      form.nombre.trim(),
      categoria:   form.categoria,
      color:       form.color,
      talle:       form.talle.trim(),
      costo:       Number(form.costo),
      stockMinimo: Number(form.stockMinimo),
      proveedorId: form.proveedorId ? Number(form.proveedorId) : null,
      activo:      form.activo,
    });
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal modal-md" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            {esEdicion ? "Editar producto" : "Nuevo producto"}
          </div>
          <button className="close-btn" onClick={onClose}>
            <Icon name="close" size={16}/>
          </button>
        </div>

        <div style={{display:"flex", flexDirection:"column", gap:16}}>

          {/* Código */}
          <div className="form-row form-row-2">
            <div className="form-group">
              <label className="form-label">Código base</label>
              <input
                className="form-input mono"
                placeholder="Ej: 001"
                value={form.codigoBase}
                onChange={e => set("codigoBase", e.target.value)}
                disabled={esEdicion}
                style={{fontFamily:"'DM Mono',monospace"}}
              />
            </div>
            <div className="form-group">
              <label className="form-label">
                Código generado
                {!esEdicion && <span style={{color:"var(--text3)", fontWeight:400, marginLeft:6, textTransform:"none", letterSpacing:0}}>
                  (automático por color y talle)
                </span>}
              </label>
              <input
                className="form-input"
                value={form.codigo}
                onChange={e => set("codigo", e.target.value)}
                readOnly={!esEdicion}
                placeholder="Se genera automáticamente"
                style={{fontFamily:"'DM Mono',monospace", color:"var(--accent2)",
                  background: !esEdicion ? "var(--bg4)" : undefined,
                  cursor: !esEdicion ? "default" : "text"}}
              />
            </div>
          </div>

          {/* Nombre */}
          <div className="form-group">
            <label className="form-label">Nombre del producto</label>
            <input
              className="form-input"
              placeholder="Ej: Remera Oversize Roja M"
              value={form.nombre}
              onChange={e => set("nombre", e.target.value)}
            />
          </div>

          {/* Categoría */}
          <div className="form-group">
            <label className="form-label">Categoría</label>
            <select className="form-select" value={form.categoria} onChange={e => set("categoria", e.target.value)}>
              {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Color · Abreviatura · Talle */}
          <div className="form-row form-row-3">
            <div className="form-group">
              <label className="form-label">Color</label>
              <input
                className="form-input"
                list="modal-producto-colores"
                placeholder="Ej: Negro, Azul Francia"
                value={form.color}
                onChange={e => set("color", e.target.value)}
              />
              <datalist id="modal-producto-colores">
                {COLORES.map(c => <option key={c} value={c}/>)}
              </datalist>
            </div>
            <div className="form-group">
              <label className="form-label">
                Abreviatura
                <span style={{color:"var(--text3)", fontWeight:400, marginLeft:5, textTransform:"none", letterSpacing:0, fontSize:11}}>
                  (se usa en el código)
                </span>
              </label>
              <input
                className="form-input mono"
                placeholder="Ej: N, AF"
                maxLength={4}
                value={form.colorCodigo}
                onChange={e => set("colorCodigo", e.target.value.toUpperCase())}
                style={{textTransform:"uppercase"}}
              />
              {(() => {
                const abrev = form.colorCodigo.trim();
                const dueño = abrev
                  ? Object.entries(COLOR_CODES).find(([n, v]) => v === abrev && n !== form.color)?.[0]
                  : null;
                return dueño
                  ? <div style={{fontSize:11, color:"var(--amber)", marginTop:3}}>
                      ⚠ "{abrev}" ya la usa "{dueño}". Usá una abreviatura diferente.
                    </div>
                  : null;
              })()}
            </div>
            <div className="form-group">
              <label className="form-label">Talle</label>
              <input
                className="form-input"
                placeholder="Ej: M, L, 42"
                value={form.talle}
                onChange={e => set("talle", e.target.value)}
              />
            </div>
          </div>

          {/* Costo · Stock mínimo */}
          <div className="form-row form-row-2">
            <div className="form-group">
              <label className="form-label">
                Costo (compra, sin IVA)
                <span style={{color:"var(--text3)", fontWeight:400, marginLeft:6, textTransform:"none", letterSpacing:0}}>
                  — el precio de venta por lista se define en Productos → Precios
                </span>
              </label>
              <input
                className="form-input"
                type="number"
                min="0"
                placeholder="0"
                value={form.costo}
                onChange={e => set("costo", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">
                Stock mínimo
                <span style={{color:"var(--text3)", fontWeight:400, marginLeft:6, textTransform:"none", letterSpacing:0}}>
                  — avisa "stock bajo" por debajo de este número
                </span>
              </label>
              <input
                className="form-input"
                type="number"
                min="0"
                placeholder={String(STOCK_MINIMO_DEFAULT)}
                value={form.stockMinimo}
                onChange={e => set("stockMinimo", e.target.value)}
              />
            </div>
          </div>

          {/* Proveedor */}
          <div className="form-group">
            <label className="form-label">Proveedor</label>
            <select className="form-select" value={form.proveedorId} onChange={e => set("proveedorId", e.target.value)}>
              <option value="">Sin proveedor asignado</option>
              {proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </div>

          {/* Activo — solo en edición */}
          {esEdicion && (
            <div style={{
              display:"flex", alignItems:"center", gap:10, padding:"12px 14px",
              background:"var(--bg3)", borderRadius:"var(--radius-sm)", border:"1px solid var(--border)",
            }}>
              <input
                type="checkbox"
                id="prod-activo"
                checked={form.activo !== false}
                onChange={e => set("activo", e.target.checked)}
                style={{width:16, height:16, cursor:"pointer", accentColor:"var(--accent)"}}
              />
              <label htmlFor="prod-activo" style={{fontSize:13, color:"var(--text2)", cursor:"pointer", userSelect:"none"}}>
                Producto activo (disponible para ventas y búsquedas)
              </label>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-sm btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-sm btn-primary" onClick={guardar}>
            <Icon name="check" size={13}/>
            {esEdicion ? "Guardar cambios" : "Crear producto"}
          </button>
        </div>
      </div>
    </div>
  );
}
