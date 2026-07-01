import { useState } from "react";
import Icon from "../ui/Icon.jsx";
import { Modal } from "../ui/Modal.jsx";
import { FORMAS_PAGO } from "../../constants/index.js";

export default function ModalGestionListas({ listas, setListas, productos, setProductos, onClose }) {
  const [ediciones, setEdiciones] = useState({}); // { [listaId]: { nombre, pct } }

  const valorNombre = (l) => ediciones[l.id]?.nombre ?? l.nombre;
  const valorPct    = (l) => ediciones[l.id]?.pct    ?? String(l.pct);

  const editar = (l, campo, valor) =>
    setEdiciones(prev => ({ ...prev, [l.id]: { nombre: valorNombre(l), pct: valorPct(l), ...prev[l.id], [campo]: valor } }));

  const guardarFila = (l) => {
    const edicion = ediciones[l.id];
    if (!edicion) return;
    const nombre = edicion.nombre.trim();
    const pct    = Number(edicion.pct);
    if (!nombre) return alert("El nombre de la lista no puede estar vacío.");
    if (isNaN(pct)) return alert("El porcentaje debe ser un número válido.");
    setListas(prev => prev.map(x => x.id === l.id ? { ...x, nombre, pct } : x));
    setEdiciones(prev => { const { [l.id]: _, ...rest } = prev; return rest; });
  };

  const descartarFila = (l) => setEdiciones(prev => { const { [l.id]: _, ...rest } = prev; return rest; });

  // Una lista puede aceptar varios medios de pago (ej: Efectivo, Transferencia
  // y Débito en la lista base; Crédito en la lista con recargo). Si no tiene
  // ninguno marcado, se entiende que acepta cualquier medio de pago.
  const toggleFormaPago = (lista, forma) => {
    setListas(prev => prev.map(l => {
      if (l.id !== lista.id) return l;
      const actuales = l.formasPago || [];
      const formasPago = actuales.includes(forma) ? actuales.filter(f => f !== forma) : [...actuales, forma];
      return { ...l, formasPago };
    }));
  };

  const agregarLista = () => {
    const newId = listas.length ? Math.max(...listas.map(l => l.id)) + 1 : 1;
    setListas(prev => [...prev, { id: newId, nombre: "Nueva lista", pct: 0 }]);
  };

  const eliminarLista = (l) => {
    if (listas.length <= 1) return alert("Debe existir al menos una lista de precio.");
    if (!confirm(`¿Eliminar "${l.nombre}"? Los precios manuales fijados para esta lista en productos se perderán.`)) return;
    setListas(prev => prev.filter(x => x.id !== l.id));
    setProductos(prev => prev.map(p => {
      if (!p.precios || p.precios[l.id] === undefined) return p;
      const { [l.id]: _, ...resto } = p.precios;
      return { ...p, precios: resto };
    }));
    setEdiciones(prev => { const { [l.id]: _, ...rest } = prev; return rest; });
  };

  return (
    <Modal onClose={onClose} size="modal-lg">
      <div className="modal-header">
        <div className="modal-title">Gestionar listas de precio</div>
        <button className="close-btn" onClick={onClose}><Icon name="close" size={16}/></button>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontSize: 12, color: "var(--text3)" }}>
          El % es el recargo sobre el costo (sin IVA) que se aplica por defecto, salvo que el producto tenga un precio manual fijado para esa lista.
          Marcá los medios de pago que acepta cada lista: al elegirla en una venta, "Forma de pago" se limita a esos medios. Sin ninguno marcado, acepta cualquier medio.
        </div>
        <button className="btn btn-sm btn-primary" onClick={agregarLista} style={{ flexShrink: 0, marginLeft: 12 }}>
          <Icon name="plus" size={13}/> Nueva lista
        </button>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>% recargo</th>
              <th>Medio de pago</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {listas.map(l => {
              const editado = ediciones[l.id] !== undefined;
              return (
                <tr key={l.id}>
                  <td>
                    <input
                      className="form-input"
                      style={{ padding: "6px 8px", fontSize: 13, minWidth: 160 }}
                      value={valorNombre(l)}
                      onChange={e => editar(l, "nombre", e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      className="form-input mono"
                      style={{ padding: "6px 8px", fontSize: 13, width: 90 }}
                      value={valorPct(l)}
                      onChange={e => editar(l, "pct", e.target.value)}
                    />
                  </td>
                  <td style={{ minWidth: 260 }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                      {FORMAS_PAGO.map(f => {
                        const activo = (l.formasPago || []).includes(f);
                        return (
                          <button
                            key={f}
                            type="button"
                            onClick={() => toggleFormaPago(l, f)}
                            style={{
                              padding: "3px 9px", borderRadius: 99, fontSize: 11, fontWeight: 600, cursor: "pointer",
                              border: `1px solid ${activo ? "var(--accent2)" : "var(--border2)"}`,
                              background: activo ? "color-mix(in srgb, var(--accent) 15%, transparent)" : "transparent",
                              color: activo ? "var(--accent2)" : "var(--text3)",
                            }}
                          >
                            {f}
                          </button>
                        );
                      })}
                    </div>
                    {!(l.formasPago || []).length && (
                      <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 4 }}>Acepta cualquier medio de pago</div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                      {editado && (
                        <>
                          <button className="btn btn-sm btn-success" title="Guardar" onClick={() => guardarFila(l)}>
                            <Icon name="check" size={13}/>
                          </button>
                          <button className="btn btn-sm btn-ghost" title="Descartar" onClick={() => descartarFila(l)}>
                            <Icon name="close" size={13}/>
                          </button>
                        </>
                      )}
                      <button className="btn btn-sm btn-ghost" title="Eliminar" onClick={() => eliminarLista(l)}>
                        <Icon name="trash" size={13} color="var(--red)"/>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="modal-footer">
        <button className="btn" onClick={onClose}>Cerrar</button>
      </div>
    </Modal>
  );
}
