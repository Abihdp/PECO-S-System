import { useState } from "react";
import Icon from "../ui/Icon.jsx";
import { Modal } from "../ui/Modal.jsx";
import { ROLES, COLORES_USUARIO } from "../../constants/index.js";

export default function ModalUsuario({ usuario, onClose, onGuardar }) {
  const esEdicion = !!usuario;
  const [form, setForm] = useState({
    nombre: usuario?.nombre || "",
    rol:    usuario?.rol    || "cajero",
    color:  usuario?.color  || COLORES_USUARIO[0],
  });
  const [pin, setPin]               = useState("");
  const [pinConfirm, setPinConfirm] = useState("");

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const guardar = () => {
    if (!form.nombre.trim()) return alert("El nombre es obligatorio");
    if (!esEdicion || pin) {
      if (!/^\d{4,6}$/.test(pin)) return alert("El PIN debe tener entre 4 y 6 dígitos");
      if (pin !== pinConfirm) return alert("Los PIN no coinciden");
    }
    onGuardar({ ...form, ...(pin ? { pin } : {}) });
  };

  return (
    <Modal onClose={onClose} size="modal-sm">
      <div className="modal-header">
        <div className="modal-title">{esEdicion ? "Editar usuario" : "Nuevo usuario"}</div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Nombre *</label>
          <input className="form-input" value={form.nombre} onChange={e => set("nombre", e.target.value)} placeholder="Ej: Juan Pérez"/>
        </div>
        <div className="form-group">
          <label className="form-label">Rol</label>
          <select className="form-select" value={form.rol} onChange={e => set("rol", e.target.value)}>
            {ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Color</label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {COLORES_USUARIO.map(c => (
              <div
                key={c}
                onClick={() => set("color", c)}
                style={{
                  width: 26, height: 26, borderRadius: "50%", background: c, cursor: "pointer",
                  border: form.color === c ? "2px solid var(--text1)" : "2px solid transparent",
                  boxShadow: form.color === c ? "0 0 0 2px var(--bg2)" : "none",
                }}
              />
            ))}
          </div>
        </div>
        <div className="form-row form-row-2">
          <div className="form-group">
            <label className="form-label">{esEdicion ? "Nuevo PIN" : "PIN *"}</label>
            <input
              className="form-input" type="password" inputMode="numeric" maxLength={6}
              placeholder={esEdicion ? "Dejar vacío para no cambiar" : "4 a 6 dígitos"}
              value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ""))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Confirmar PIN</label>
            <input
              className="form-input" type="password" inputMode="numeric" maxLength={6}
              placeholder="Repetir PIN"
              value={pinConfirm} onChange={e => setPinConfirm(e.target.value.replace(/\D/g, ""))}
            />
          </div>
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn btn-primary" onClick={guardar}>
          <Icon name="check" size={14}/> Guardar usuario
        </button>
      </div>
    </Modal>
  );
}
