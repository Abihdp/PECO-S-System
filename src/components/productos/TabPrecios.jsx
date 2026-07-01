import { useState, useMemo } from "react";
import Icon from "../ui/Icon.jsx";
import { fmt, today, precioPorLista, labelLista } from "../../utils/helpers.js";
import ModalAjustePrecioPorcentaje from "./ModalAjustePrecioPorcentaje.jsx";
import ModalGestionListas from "./ModalGestionListas.jsx";

const PAGE_SIZE = 15;

export default function TabPrecios({ productos, setProductos, proveedores, categorias, listas, setListas }) {
  // Lista que se selecciona por defecto al entrar al tab (la de menor % de recargo).
  const listaBaseId = (listas.find(l => l.pct === 0) || listas[0]).id;
  // ── Importar listado de precios ─────────────────────────────────────────────
  const [previewImport, setPreviewImport] = useState(null); // null | filas[]

  const downloadCSV = (csv, nombre) => {
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = nombre; a.click();
    URL.revokeObjectURL(url);
  };

  const exportarPlantilla = () => {
    const headers = ["Código", "Nombre", "Precio sin IVA", "Precio con IVA", "Fecha"];
    const rows = productos.filter(p => (p.tipo || "simple") !== "madre").map(p => [
      p.codigo, `"${p.nombre}"`, Math.round(p.precio / 1.21), p.precio, today(),
    ]);
    downloadCSV([headers, ...rows].map(r => r.join(",")).join("\n"), `listado_precios_${today()}.csv`);
  };

  const handleArchivoPrecios = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const lines = ev.target.result.replace(/\r/g, "").split("\n").filter(Boolean);
      if (lines.length < 2) { alert("Archivo vacío o sin datos."); return; }
      const filas = lines.slice(1).map(line => {
        const cols = line.split(",").map(c => c.replace(/"/g, "").trim());
        const codigo       = cols[0] || "";
        const nombreArch   = cols[1] || "";
        const precioSinIva = parseFloat(cols[2]) || 0;
        const precioConIva = parseFloat(cols[3]) || 0;
        const fecha        = cols[4] || today();
        const prod = productos.find(p => p.codigo === codigo);
        return {
          codigo, nombreArch, precioSinIva, precioConIva, fecha,
          productoId:    prod?.id     ?? null,
          nombreSistema: prod?.nombre ?? null,
          precioActual:  prod?.precio ?? null,
        };
      });
      setPreviewImport(filas);
    };
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  };

  const encontradosImport = useMemo(
    () => (previewImport || []).filter(r => r.productoId != null),
    [previewImport]
  );

  const aplicarImportacion = () => {
    if (encontradosImport.length === 0) return;
    setProductos(prev => prev.map(p => {
      const r = encontradosImport.find(r => r.productoId === p.id);
      return r ? { ...p, precio: Math.round(r.precioConIva), precioSinIva: Math.round(r.precioSinIva), fechaPrecio: r.fecha } : p;
    }));
    const noEncontrados = previewImport.length - encontradosImport.length;
    alert(`${encontradosImport.length} producto(s) actualizados.` + (noEncontrados > 0 ? ` ${noEncontrados} código(s) no encontrados.` : ""));
    setPreviewImport(null);
  };

  // ── Tabla de precios por lista ───────────────────────────────────────────────
  const [listaId,     setListaId]     = useState(listaBaseId);
  const [fProveedor,  setFProveedor]  = useState("");
  const [fNombre,     setFNombre]     = useState("");
  const [fId,         setFId]         = useState("");
  const [pagina,      setPagina]      = useState(1);
  const [ediciones,   setEdiciones]   = useState({}); // { [productoId]: string }
  const [showAjuste,  setShowAjuste]  = useState(false);
  const [showGestionListas, setShowGestionListas] = useState(false);

  const listaSeleccionada = useMemo(
    () => listas.find(l => l.id === Number(listaId)) || listas[0],
    [listas, listaId]
  );

  const cambiarLista = (val) => { setListaId(val); setEdiciones({}); setPagina(1); };

  const productosFiltrados = useMemo(() => {
    const qNombre = fNombre.trim().toLowerCase();
    const qId     = fId.trim().toLowerCase();
    return productos.filter(p => {
      if ((p.tipo || "simple") === "madre") return false;
      if (fProveedor && String(p.proveedorId) !== String(fProveedor)) return false;
      if (qNombre && !p.nombre.toLowerCase().includes(qNombre)) return false;
      if (qId && !(p.codigo.toLowerCase().includes(qId) || String(p.id) === qId)) return false;
      return true;
    });
  }, [productos, fProveedor, fNombre, fId]);

  const totalPaginas = Math.max(1, Math.ceil(productosFiltrados.length / PAGE_SIZE));
  const paginaActual = Math.min(pagina, totalPaginas);
  const productosPagina = useMemo(
    () => productosFiltrados.slice((paginaActual - 1) * PAGE_SIZE, paginaActual * PAGE_SIZE),
    [productosFiltrados, paginaActual]
  );

  const setFiltro = (setter) => (val) => { setter(val); setPagina(1); };

  const valorFinal = (p) =>
    ediciones[p.id] !== undefined ? ediciones[p.id] : String(precioPorLista(p, listaSeleccionada));

  // % de recargo que representa el precio final actual sobre el costo sin IVA.
  const pctAplicado = (p) => {
    if (!p.costo) return null;
    const valor = Number(valorFinal(p));
    if (isNaN(valor)) return null;
    return Math.round(((valor - p.costo) / p.costo) * 100);
  };

  const handleEditarPrecio = (p, valor) => setEdiciones(prev => ({ ...prev, [p.id]: valor }));

  const cantidadCambios = Object.keys(ediciones).length;

  const guardarCambios = () => {
    for (const valor of Object.values(ediciones)) {
      const num = Number(valor);
      if (valor === "" || isNaN(num) || num < 0) {
        return alert("Hay precios inválidos sin guardar. Revisá los valores antes de continuar.");
      }
    }
    setProductos(prev => prev.map(p => {
      if (ediciones[p.id] === undefined) return p;
      const nuevoPrecio = Math.round(Number(ediciones[p.id]));
      // El precio final de una lista nunca pisa el costo ni el precio de venta
      // base del producto: siempre se guarda como override de esa lista puntual.
      return { ...p, precios: { ...p.precios, [listaSeleccionada.id]: nuevoPrecio } };
    }));
    alert(`Se guardaron ${cantidadCambios} precio(s) de "${listaSeleccionada.nombre}".`);
    setEdiciones({});
  };

  const descartarCambios = () => setEdiciones({});

  return (
    <div>
      {/* ══════════════════════════════════════════════════════════════════
          IMPORTAR LISTADO DE PRECIOS
      ══════════════════════════════════════════════════════════════════ */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Importar listado de precios</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-sm btn-ghost" onClick={exportarPlantilla} title="Descargar listado actual como plantilla">
              <Icon name="download" size={13}/> Descargar plantilla
            </button>
            <label className="btn btn-sm btn-primary" style={{ cursor: "pointer" }}>
              <Icon name="upload" size={13}/> Importar CSV
              <input type="file" accept=".csv" style={{ display: "none" }} onChange={handleArchivoPrecios}/>
            </label>
          </div>
        </div>
        <div style={{ fontSize: 12, color: "var(--text3)", marginBottom: 4 }}>
          Formato esperado (CSV): Código, Nombre, Precio sin IVA, Precio con IVA, Fecha. El precio con IVA es el que se aplica como precio de venta.
        </div>

        {previewImport && (
          <div style={{ marginTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ fontSize: 12, color: "var(--text3)" }}>
                {encontradosImport.length} de {previewImport.length} código(s) coinciden con productos existentes
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn btn-sm btn-ghost" onClick={() => setPreviewImport(null)}>Cancelar</button>
                <button className="btn btn-sm btn-success" disabled={encontradosImport.length === 0} onClick={aplicarImportacion}>
                  <Icon name="check" size={13}/> Aplicar importación
                </button>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Producto</th>
                    <th>Precio actual</th>
                    <th>Precio sin IVA</th>
                    <th>Precio con IVA (nuevo)</th>
                    <th>Fecha</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {previewImport.map((r, i) => (
                    <tr key={i} style={{ opacity: r.productoId == null ? 0.5 : 1 }}>
                      <td className="mono" style={{ fontSize: 12, color: "var(--text3)" }}>{r.codigo}</td>
                      <td style={{ color: "var(--text1)" }}>{r.nombreSistema || r.nombreArch}</td>
                      <td style={{ color: "var(--text2)" }}>{r.precioActual != null ? fmt(r.precioActual) : "—"}</td>
                      <td style={{ color: "var(--text2)" }}>{fmt(r.precioSinIva)}</td>
                      <td style={{ color: "var(--accent2)", fontWeight: 600 }}>{fmt(r.precioConIva)}</td>
                      <td className="mono" style={{ fontSize: 12, color: "var(--text3)" }}>{r.fecha}</td>
                      <td>
                        {r.productoId != null
                          ? <span className="badge badge-ok">Encontrado</span>
                          : <span className="badge badge-danger">Sin coincidencia</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          TABLA DE PRECIOS POR LISTA
      ══════════════════════════════════════════════════════════════════ */}
      <div className="card">
        <div className="card-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Precios por lista</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-sm btn-ghost" onClick={() => setShowGestionListas(true)}>
              <Icon name="edit" size={13}/> Gestionar listas
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => setShowAjuste(true)}>
              <Icon name="tag" size={13}/> Ajustar % por lista
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 12 }}>
          <div className="form-group" style={{ minWidth: 180 }}>
            <label className="form-label">Lista de precio</label>
            <select className="form-select" value={listaId} onChange={e => cambiarLista(e.target.value)}>
              {listas.map(l => (
                <option key={l.id} value={l.id}>{labelLista(l)}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ minWidth: 180 }}>
            <label className="form-label">Proveedor</label>
            <select className="form-select" value={fProveedor} onChange={e => setFiltro(setFProveedor)(e.target.value)}>
              <option value="">Todos</option>
              {proveedores.map(pr => <option key={pr.id} value={pr.id}>{pr.nombre}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ minWidth: 200 }}>
            <label className="form-label">Nombre</label>
            <input className="form-input" placeholder="Buscar por nombre..." value={fNombre} onChange={e => setFiltro(setFNombre)(e.target.value)}/>
          </div>
          <div className="form-group" style={{ width: 150 }}>
            <label className="form-label">Código / ID</label>
            <input className="form-input" placeholder="Ej: RO-NEG-M" value={fId} onChange={e => setFiltro(setFId)(e.target.value)}/>
          </div>
        </div>

        {/* Cambios sin guardar */}
        {cantidadCambios > 0 && (
          <div style={{
            display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10,
            padding: "8px 12px", background: "color-mix(in srgb, var(--accent) 8%, transparent)",
            border: "1px solid color-mix(in srgb, var(--accent) 25%, transparent)", borderRadius: "var(--radius-sm)",
          }}>
            <span style={{ fontSize: 12, color: "var(--text2)" }}>
              {cantidadCambios} precio{cantidadCambios !== 1 ? "s" : ""} de "{listaSeleccionada.nombre}" sin guardar
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-sm btn-ghost" onClick={descartarCambios}>Descartar</button>
              <button className="btn btn-sm btn-success" onClick={guardarCambios}>
                <Icon name="check" size={13}/> Guardar cambios
              </button>
            </div>
          </div>
        )}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Nombre</th>
                <th>Proveedor</th>
                <th>Costo sin IVA</th>
                <th>Costo con IVA</th>
                <th>Precio final ({listaSeleccionada.nombre})</th>
                <th>% aplicado</th>
              </tr>
            </thead>
            <tbody>
              {productosPagina.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", color: "var(--text3)", padding: 30 }}>
                    Sin resultados para los filtros aplicados
                  </td>
                </tr>
              )}
              {productosPagina.map(p => {
                const proveedorNombre = proveedores.find(pr => pr.id === p.proveedorId)?.nombre || "—";
                const editado = ediciones[p.id] !== undefined;
                const pct = pctAplicado(p);
                return (
                  <tr key={p.id} style={{ opacity: p.activo === false ? 0.5 : 1 }}>
                    <td className="mono" style={{ fontSize: 12, color: "var(--text3)" }}>{p.codigo}</td>
                    <td style={{ color: "var(--text1)" }}>{p.nombre}</td>
                    <td style={{ color: "var(--text2)", fontSize: 12 }}>{proveedorNombre}</td>
                    <td style={{ color: "var(--text2)" }}>{fmt(p.costo)}</td>
                    <td style={{ color: "var(--text2)" }}>{fmt(Math.round(p.costo * 1.21))}</td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        className="form-input mono"
                        style={{
                          width: 120, padding: "6px 8px", fontSize: 13,
                          borderColor: editado ? "var(--accent)" : undefined,
                          color: editado ? "var(--accent2)" : "var(--text1)",
                          fontWeight: editado ? 600 : 500,
                        }}
                        value={valorFinal(p)}
                        onChange={e => handleEditarPrecio(p, e.target.value)}
                      />
                    </td>
                    <td className="mono" style={{
                      fontSize: 12, fontWeight: 600,
                      color: pct === null ? "var(--text3)" : pct >= 0 ? "var(--green)" : "var(--red)",
                    }}>
                      {pct === null ? "—" : `${pct >= 0 ? "+" : ""}${pct}%`} <span style={{color:"var(--text3)", fontWeight:400}}>s/costo</span>
                      {p.tipo === "variante" && p.productoMadreId && editado && (
                        <button
                          className="btn btn-sm btn-ghost"
                          style={{ marginLeft: 8, fontSize: 10, padding: "2px 6px", fontFamily: "var(--font-sans)", fontWeight: 500 }}
                          title="Aplicar este precio a todas las variantes del mismo producto"
                          onClick={() => {
                            const precio = ediciones[p.id];
                            const hermanas = productos.filter(h => h.tipo === "variante" && h.productoMadreId === p.productoMadreId);
                            setEdiciones(prev => {
                              const next = { ...prev };
                              hermanas.forEach(h => { next[h.id] = precio; });
                              return next;
                            });
                          }}
                        >
                          Aplicar a grupo
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
          <span style={{ fontSize: 12, color: "var(--text3)" }}>
            {productosFiltrados.length === 0
              ? "0 productos"
              : `Mostrando ${(paginaActual - 1) * PAGE_SIZE + 1}–${Math.min(paginaActual * PAGE_SIZE, productosFiltrados.length)} de ${productosFiltrados.length}`}
          </span>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button className="btn btn-sm btn-ghost" disabled={paginaActual <= 1} onClick={() => setPagina(p => p - 1)}>
              ‹ Anterior
            </button>
            <span style={{ fontSize: 12, color: "var(--text3)" }}>Página {paginaActual} de {totalPaginas}</span>
            <button className="btn btn-sm btn-ghost" disabled={paginaActual >= totalPaginas} onClick={() => setPagina(p => p + 1)}>
              Siguiente ›
            </button>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          MODAL: AJUSTAR % POR LISTA
      ══════════════════════════════════════════════════════════════════ */}
      {showAjuste && (
        <ModalAjustePrecioPorcentaje
          productos={productos}
          setProductos={setProductos}
          proveedores={proveedores}
          categorias={categorias}
          listas={listas}
          listaInicial={listaId}
          onClose={() => setShowAjuste(false)}
        />
      )}

      {showGestionListas && (
        <ModalGestionListas
          listas={listas}
          setListas={setListas}
          productos={productos}
          setProductos={setProductos}
          onClose={() => setShowGestionListas(false)}
        />
      )}
    </div>
  );
}
