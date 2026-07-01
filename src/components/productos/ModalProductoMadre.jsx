import { useState } from "react";
import { COLORES, COLOR_CODES, CATEGORIAS } from "../../constants/index.js";

export default function ModalProductoMadre({
  productoMadre,
  variantesExistentes,
  productos,
  proveedores,
  onGuardar,
  onClose,
}) {
  const esNueva = !productoMadre?.id;

  const [form, setForm] = useState({
    codigoBase:  productoMadre?.codigoBase || productoMadre?.codigo || "",
    nombre:      productoMadre?.nombre     || "",
    categoria:   productoMadre?.categoria  || CATEGORIAS[0],
    costo:       productoMadre?.costo      ?? "",
    precio:      productoMadre?.precio     ?? "",
    proveedorId: productoMadre?.proveedorId != null ? String(productoMadre.proveedorId) : "",
  });

  const [variantes, setVariantes] = useState(
    (variantesExistentes || []).map(v => ({
      id:     v.id,
      codigo: v.codigo || "",
      color:  v.color  || "",
      talle:  v.talle  || "",
      costo:  v.costo  ?? "",
      precio: v.precio ?? "",
      stock:  v.stock  ?? 0,
      activo: v.activo ?? true,
    }))
  );

  const [genColores,        setGenColores]        = useState(new Map()); // Map<nombre, codigo>
  const [genTalles,         setGenTalles]         = useState("");
  const [customColorNombre, setCustomColorNombre] = useState("");
  const [customColorCodigo, setCustomColorCodigo] = useState("");
  const [error,             setError]             = useState("");

  const setF = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const genCodigo = (base, colorCodigo, talle) => {
    const tc = talle ? talle.replace(/\s+/g, "").slice(0, 4).toUpperCase() : "";
    return [base, colorCodigo, tc].filter(Boolean).join("-");
  };

  const toggleColor = (nombre) => {
    setGenColores(prev => {
      const m = new Map(prev);
      m.has(nombre) ? m.delete(nombre) : m.set(nombre, COLOR_CODES[nombre]);
      return m;
    });
  };

  const addCustomColor = () => {
    const nombre = customColorNombre.trim();
    const codigo = customColorCodigo.trim().toUpperCase();
    if (!nombre || !codigo) return;

    // Verificar abreviatura duplicada contra predefinidos + ya agregados
    const abreviaturas = new Set([
      ...Object.values(COLOR_CODES),
      ...[...genColores.values()],
    ]);
    if (abreviaturas.has(codigo)) {
      const conflicto = Object.entries(COLOR_CODES).find(([, v]) => v === codigo)?.[0]
        || [...genColores.entries()].find(([, v]) => v === codigo)?.[0];
      setError(`La abreviatura "${codigo}" ya está en uso por "${conflicto}".`);
      return;
    }
    if (genColores.has(nombre) || COLOR_CODES[nombre]) {
      setError(`El color "${nombre}" ya existe.`);
      return;
    }

    setError("");
    setGenColores(prev => new Map(prev).set(nombre, codigo));
    setCustomColorNombre("");
    setCustomColorCodigo("");
  };

  const removeColor = (nombre) => {
    setGenColores(prev => { const m = new Map(prev); m.delete(nombre); return m; });
  };

  const generarVariantes = () => {
    if (!form.codigoBase.trim()) {
      setError("Ingresá el código base antes de generar variantes.");
      return;
    }
    const tallesArr  = genTalles.split("\n").map(t => t.trim()).filter(Boolean);
    const coloresArr = [...genColores.entries()]; // [[nombre, codigo], ...]
    if (!tallesArr.length && !coloresArr.length) {
      setError("Seleccioná al menos un color o ingresá talles para generar variantes.");
      return;
    }

    let combos = [];
    if (coloresArr.length && tallesArr.length) {
      coloresArr.forEach(([cNombre, cCodigo]) => tallesArr.forEach(t => combos.push({ color: cNombre, colorCodigo: cCodigo, talle: t })));
    } else if (coloresArr.length) {
      coloresArr.forEach(([cNombre, cCodigo]) => combos.push({ color: cNombre, colorCodigo: cCodigo, talle: "" }));
    } else {
      tallesArr.forEach(t => combos.push({ color: "", colorCodigo: "", talle: t }));
    }

    const existing = new Set(variantes.map(v => v.codigo));
    const nuevas = combos
      .map(({ color, colorCodigo, talle }) => ({
        color,
        talle,
        codigo: genCodigo(form.codigoBase.trim(), colorCodigo, talle),
        costo:  form.costo,
        precio: form.precio,
        activo: true,
      }))
      .filter(v => !existing.has(v.codigo));

    if (!nuevas.length) {
      setError("Todas las combinaciones ya existen en la tabla de variantes.");
      return;
    }
    setVariantes(prev => [...prev, ...nuevas]);
    setError("");
  };

  const removeVariante  = (idx) => setVariantes(prev => prev.filter((_, i) => i !== idx));
  const updateVariante  = (idx, k, v) =>
    setVariantes(prev => prev.map((x, i) => i === idx ? { ...x, [k]: v } : x));

  const handleGuardar = () => {
    setError("");
    if (!form.nombre.trim())     { setError("El nombre del producto es obligatorio."); return; }
    if (!form.codigoBase.trim()) { setError("El código base es obligatorio."); return; }

    const codigos = variantes.map(v => v.codigo).filter(Boolean);
    const dupes   = codigos.filter((c, i) => codigos.indexOf(c) !== i);
    if (dupes.length) {
      setError(`Códigos duplicados: ${[...new Set(dupes)].join(", ")}`);
      return;
    }

    const propiosIds = new Set([
      ...(variantesExistentes || []).map(v => v.id),
      ...(productoMadre?.id ? [productoMadre.id] : []),
    ]);
    const codigosOtros = new Set(
      (productos || []).filter(p => !propiosIds.has(p.id)).map(p => p.codigo)
    );
    const conflicto = variantes.find(v => v.codigo && codigosOtros.has(v.codigo));
    if (conflicto) {
      setError(`El código "${conflicto.codigo}" ya existe en otro producto.`);
      return;
    }

    const base = form.codigoBase.trim();
    const madre = {
      ...(productoMadre?.id ? { id: productoMadre.id } : {}),
      codigoBase:  base,
      codigo:      base,
      nombre:      form.nombre.trim(),
      categoria:   form.categoria,
      costo:       Number(form.costo)  || 0,
      precio:      Number(form.precio) || 0,
      proveedorId: form.proveedorId !== "" ? Number(form.proveedorId) : null,
    };

    const variantesData = variantes.map(v => ({
      ...(v.id ? { id: v.id, stock: v.stock } : {}),
      codigoBase:  base,
      codigo:      v.codigo,
      nombre:      `${form.nombre.trim()}${v.color ? " " + v.color : ""}${v.talle ? " " + v.talle : ""}`,
      color:       v.color,
      talle:       v.talle,
      categoria:   form.categoria,
      costo:       Number(v.costo)  || 0,
      precio:      Number(v.precio) || 0,
      proveedorId: form.proveedorId !== "" ? Number(form.proveedorId) : null,
      activo:      v.activo ?? true,
    }));

    onGuardar({ madre, variantes: variantesData });
  };

  const tallesCount = genTalles.split("\n").filter(t => t.trim()).length;
  const coloresCount = genColores.size;
  const comboCount  = coloresCount > 0 && tallesCount > 0
    ? coloresCount * tallesCount
    : coloresCount + tallesCount;

  return (
    <div className="modal-bg" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg" style={{ maxHeight: "90vh", overflowY: "auto" }}>
        <div className="modal-header">
          <div className="modal-title">
            {esNueva ? "Nuevo producto con variantes" : `Editar: ${productoMadre.nombre}`}
          </div>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div style={{ padding: "0 20px 20px" }}>
          {error && (
            <div style={{
              background: "rgba(220,38,38,0.1)", border: "1px solid var(--red)",
              borderRadius: 8, padding: "10px 14px", marginBottom: 14,
              fontSize: 13, color: "var(--red)",
            }}>
              {error}
            </div>
          )}

          {/* Datos del producto */}
          <div className="card" style={{ marginBottom: 14 }}>
            <div className="card-title">Datos del producto</div>
            <div className="form-row form-row-3">
              <div className="form-group">
                <label className="form-label">Código base *</label>
                <input
                  className="form-input"
                  value={form.codigoBase}
                  onChange={e => setF("codigoBase", e.target.value.toUpperCase())}
                  placeholder="Ej: REM-OV"
                />
              </div>
              <div className="form-group" style={{ gridColumn: "2 / 4" }}>
                <label className="form-label">Nombre *</label>
                <input
                  className="form-input"
                  value={form.nombre}
                  onChange={e => setF("nombre", e.target.value)}
                  placeholder="Ej: Remera Oversize"
                />
              </div>
            </div>
            <div className="form-row form-row-3">
              <div className="form-group">
                <label className="form-label">Categoría</label>
                <select className="form-select" value={form.categoria} onChange={e => setF("categoria", e.target.value)}>
                  {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Costo base</label>
                <input
                  className="form-input" type="number" min="0"
                  value={form.costo}
                  onChange={e => setF("costo", e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Precio base</label>
                <input
                  className="form-input" type="number" min="0"
                  value={form.precio}
                  onChange={e => setF("precio", e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Proveedor</label>
              <select
                className="form-select"
                value={form.proveedorId}
                onChange={e => setF("proveedorId", e.target.value)}
              >
                <option value="">Sin proveedor</option>
                {(proveedores || []).map(p => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Generador de variantes */}
          <div className="card" style={{ marginBottom: 14 }}>
            <div className="card-title">Generar variantes en masa</div>
            <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>

              {/* Colores */}
              <div style={{ flex: "0 0 auto", maxWidth: 330 }}>
                <div className="form-label" style={{ marginBottom: 6 }}>Colores predefinidos</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 8 }}>
                  {COLORES.map(c => {
                    const sel = genColores.has(c);
                    return (
                      <button key={c} type="button" onClick={() => toggleColor(c)} style={{
                        padding: "3px 10px", fontSize: 12, borderRadius: 99, cursor: "pointer",
                        border: `1px solid ${sel ? "var(--accent)" : "var(--border)"}`,
                        background: sel ? "var(--accent)" : "var(--bg3)",
                        color: sel ? "#fff" : "var(--text2)",
                      }}>
                        {c}
                      </button>
                    );
                  })}
                </div>

                {/* Colores personalizados ya agregados */}
                {[...genColores.entries()].filter(([n]) => !COLOR_CODES[n]).length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 8 }}>
                    {[...genColores.entries()].filter(([n]) => !COLOR_CODES[n]).map(([nombre, codigo]) => (
                      <span key={nombre} style={{
                        display: "inline-flex", alignItems: "center", gap: 4,
                        padding: "3px 8px", fontSize: 12, borderRadius: 99,
                        background: "var(--accent)", color: "#fff",
                        border: "1px solid var(--accent)",
                      }}>
                        {nombre} <span style={{ fontSize: 10, opacity: 0.8 }}>({codigo})</span>
                        <button type="button" onClick={() => removeColor(nombre)}
                          style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", padding: 0, fontSize: 13, lineHeight: 1 }}>
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Agregar color personalizado */}
                <div className="form-label" style={{ marginBottom: 4 }}>Color personalizado</div>
                <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                  <input
                    className="form-input" style={{ width: 130, fontSize: 12 }}
                    placeholder="Nombre (Ej: Azul Francia)"
                    value={customColorNombre}
                    onChange={e => setCustomColorNombre(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && addCustomColor()}
                  />
                  <input
                    className="form-input mono" style={{ width: 60, fontSize: 12 }}
                    placeholder="Abrev."
                    maxLength={4}
                    value={customColorCodigo}
                    onChange={e => setCustomColorCodigo(e.target.value.toUpperCase())}
                    onKeyDown={e => e.key === "Enter" && addCustomColor()}
                  />
                  <button className="btn btn-sm btn-ghost" type="button" onClick={addCustomColor}>
                    + Agregar
                  </button>
                </div>
              </div>

              {/* Talles */}
              <div style={{ flex: "1 1 110px" }}>
                <div className="form-label" style={{ marginBottom: 6 }}>Talles (uno por línea)</div>
                <textarea
                  className="form-input"
                  rows={5}
                  placeholder={"S\nM\nL\nXL\n42\n43"}
                  value={genTalles}
                  onChange={e => setGenTalles(e.target.value)}
                  style={{ resize: "vertical", fontFamily: "var(--font-mono)", fontSize: 13 }}
                />
              </div>

              {/* Botón generar */}
              <div style={{ flex: "0 0 auto", paddingTop: 20, display: "flex", flexDirection: "column", gap: 8 }}>
                <button className="btn btn-primary" type="button" onClick={generarVariantes}>
                  Generar combinaciones
                </button>
                {comboCount > 0 && (
                  <div style={{ fontSize: 11, color: "var(--text3)", textAlign: "center" }}>
                    {coloresCount > 0 && tallesCount > 0
                      ? `${coloresCount} × ${tallesCount} = `
                      : ""}
                    <strong>{comboCount}</strong> combo{comboCount !== 1 ? "s" : ""}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Tabla de variantes */}
          <div className="card">
            <div className="card-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Variantes ({variantes.length})</span>
              <button
                className="btn btn-sm btn-ghost" type="button"
                onClick={() => setVariantes(prev => [...prev, {
                  color: "", talle: "", codigo: "",
                  costo: form.costo, precio: form.precio, activo: true,
                }])}
              >
                + Agregar variante
              </button>
            </div>

            {variantes.length === 0 ? (
              <div style={{ padding: "20px 0", textAlign: "center", color: "var(--text3)", fontSize: 13 }}>
                Usá el generador o agregá variantes manualmente
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Color</th>
                      <th>Talle</th>
                      <th>Costo</th>
                      <th>Precio</th>
                      {!esNueva && <th style={{ textAlign: "right" }}>Stock</th>}
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {variantes.map((v, idx) => (
                      <tr key={idx}>
                        <td>
                          <input
                            className="form-input" style={{ width: 130, fontSize: 12 }}
                            value={v.codigo}
                            onChange={e => updateVariante(idx, "codigo", e.target.value.toUpperCase())}
                          />
                        </td>
                        <td>
                          <input
                            className="form-input"
                            list="madre-colores-datalist"
                            style={{ width: 130, fontSize: 12 }}
                            placeholder="Color"
                            value={v.color}
                            onChange={e => updateVariante(idx, "color", e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className="form-input" style={{ width: 72, fontSize: 12 }}
                            value={v.talle}
                            onChange={e => updateVariante(idx, "talle", e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className="form-input" type="number" min="0" style={{ width: 88, fontSize: 12 }}
                            value={v.costo}
                            onChange={e => updateVariante(idx, "costo", e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className="form-input" type="number" min="0" style={{ width: 88, fontSize: 12 }}
                            value={v.precio}
                            onChange={e => updateVariante(idx, "precio", e.target.value)}
                          />
                        </td>
                        {!esNueva && (
                          <td className="mono" style={{ fontSize: 13, color: "var(--text3)", textAlign: "right" }}>
                            {v.stock ?? 0}
                          </td>
                        )}
                        <td>
                          <button
                            className="btn btn-sm btn-ghost"
                            style={{ color: "var(--red)" }}
                            type="button"
                            onClick={() => removeVariante(idx)}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleGuardar}>
            {esNueva ? "Crear producto con variantes" : "Guardar cambios"}
          </button>
        </div>
      </div>

      <datalist id="madre-colores-datalist">
        {COLORES.map(c => <option key={c} value={c}/>)}
        {[...genColores.keys()].filter(n => !COLOR_CODES[n]).map(n => <option key={n} value={n}/>)}
      </datalist>
    </div>
  );
}
