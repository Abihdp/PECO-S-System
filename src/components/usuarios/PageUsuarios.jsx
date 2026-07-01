import { useState } from "react";
import Icon from "../ui/Icon.jsx";
import ModalUsuario from "./ModalUsuario.jsx";
import { ROLES, ROL_LABEL, PERMISOS_LABELS } from "../../constants/index.js";

export default function PageUsuarios({ usuarios, setUsuarios, permisos, setPermisos, usuarioActivo }) {
  const [tab, setTab]               = useState("usuarios"); // "usuarios" | "permisos"
  const [modalUsuario, setModalUsuario] = useState(null);    // null cerrado | {} nuevo | usuario editar

  const guardarUsuario = (datos) => {
    if (modalUsuario && modalUsuario.id) {
      setUsuarios(prev => prev.map(u => u.id === modalUsuario.id ? { ...u, ...datos } : u));
    } else {
      const nuevoId = usuarios.length ? Math.max(...usuarios.map(u => u.id)) + 1 : 1;
      setUsuarios(prev => [...prev, { id: nuevoId, ...datos }]);
    }
    setModalUsuario(null);
  };

  const eliminarUsuario = (u) => {
    if (usuarios.length <= 1) return alert("Debe existir al menos un usuario.");
    const otrosAdmins = usuarios.filter(x => x.rol === "admin" && x.id !== u.id);
    if (u.rol === "admin" && otrosAdmins.length === 0) {
      return alert("No se puede eliminar al único administrador.");
    }
    if (!confirm(`¿Eliminar a "${u.nombre}"?`)) return;
    setUsuarios(prev => prev.filter(x => x.id !== u.id));
  };

  const togglePermiso = (rol, key) => {
    setPermisos(prev => ({ ...prev, [rol]: { ...prev[rol], [key]: !prev[rol]?.[key] } }));
  };

  return (
    <div>
      <div style={{ display: "flex", background: "var(--bg2)", border: "1px solid var(--border)",
        borderRadius: 8, overflow: "hidden", marginBottom: 16, width: "fit-content" }}>
        {[["usuarios", "Usuarios"], ["permisos", "Permisos por rol"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} style={{
            padding: "7px 16px", fontSize: 13, fontWeight: 500, border: "none", cursor: "pointer",
            background: tab === k ? "var(--accent)" : "transparent",
            color: tab === k ? "#fff" : "var(--text2)",
          }}>{l}</button>
        ))}
      </div>

      {tab === "usuarios" && (
        <div className="card">
          <div className="card-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>Usuarios del sistema</span>
            <button className="btn btn-sm btn-primary" onClick={() => setModalUsuario({})}>
              <Icon name="plus" size={14}/> Nuevo usuario
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{
                          width: 28, height: 28, borderRadius: "50%", background: u.color,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: 12, fontWeight: 700, color: "#fff", flexShrink: 0,
                        }}>{u.nombre[0]}</div>
                        <span style={{ color: "var(--text1)", fontWeight: 500 }}>
                          {u.nombre}{u.id === usuarioActivo?.id ? " (activo)" : ""}
                        </span>
                      </div>
                    </td>
                    <td><span className="badge badge-accent">{ROL_LABEL[u.rol] || u.rol}</span></td>
                    <td>
                      <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                        <button className="btn btn-sm btn-ghost" title="Editar" onClick={() => setModalUsuario(u)}>
                          <Icon name="edit" size={13}/>
                        </button>
                        <button className="btn btn-sm btn-ghost" title="Eliminar" onClick={() => eliminarUsuario(u)}>
                          <Icon name="trash" size={13} color="var(--red)"/>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "permisos" && (
        <div className="card">
          <div className="card-title">Permisos por rol</div>
          <div style={{ fontSize: 12, color: "var(--text3)", marginBottom: 12 }}>
            Define qué puede hacer cada rol más allá de las operaciones básicas (vender, cobrar, registrar gastos).
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Permiso</th>
                  {ROLES.map(r => <th key={r.id} style={{ textAlign: "center" }}>{r.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {Object.entries(PERMISOS_LABELS).map(([key, info]) => (
                  <tr key={key}>
                    <td>
                      <div style={{ color: "var(--text1)", fontWeight: 500 }}>{info.label}</div>
                      <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>{info.desc}</div>
                    </td>
                    {ROLES.map(r => (
                      <td key={r.id} style={{ textAlign: "center" }}>
                        <input
                          type="checkbox"
                          checked={!!permisos[r.id]?.[key]}
                          onChange={() => togglePermiso(r.id, key)}
                          style={{ width: 16, height: 16, accentColor: "var(--accent)" }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalUsuario && (
        <ModalUsuario
          usuario={modalUsuario.id ? modalUsuario : null}
          onClose={() => setModalUsuario(null)}
          onGuardar={guardarUsuario}
        />
      )}
    </div>
  );
}
