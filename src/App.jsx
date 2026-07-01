import { useState, useRef, useEffect } from "react";
import { useLocalStorage } from "./hooks/useLocalStorage.js";
import "./styles/global.css";
import Icon from "./components/ui/Icon.jsx";
import PageDashboard from "./components/dashboard/PageDashboard.jsx";
import PageVentas from "./components/ventas/PageVentas.jsx";
import PageCompras from "./components/compras/PageCompras.jsx";
import PageCaja from "./components/caja/PageCaja.jsx";
import PageProductos from "./components/productos/PageProductos.jsx";
import PageDepositos from "./components/depositos/PageDepositos.jsx";
import PageClientes from "./components/clientes/PageClientes.jsx";
import PageTesoreria from "./components/tesoreria/PageTesoreria.jsx";
import PageGastos from "./components/gastos/PageGastos.jsx";
import PageUsuarios from "./components/usuarios/PageUsuarios.jsx";
import ModalPin from "./components/usuarios/ModalPin.jsx";
import { initialProductos, initialClientes, initialVentas, initialCompras, initialProveedores, initialPagosCtaCte, initialDepositos, initialStockDepositos, initialPasesDeposito, initialRecibos, initialTesoreria, initialPlanCuentas, initialAsientosManuales, initialOrdenesPago, initialGastos } from "./data/initialData.js";
import { USUARIOS, PERMISOS_DEFAULT, LISTAS, RECARGO_MORA_DEFAULT } from "./constants/index.js";

const PAGES = [
  { id:"dashboard",  label:"Dashboard",   icon:"dashboard", section:"Principal" },
  { id:"ventas",     label:"Ventas",      icon:"receipt",   section:"Operaciones" },
  { id:"compras",    label:"Compras",     icon:"box",       section:"Operaciones" },
  { id:"caja",       label:"Caja",        icon:"cash",      section:"Operaciones" },
  { id:"tesoreria",  label:"Tesorería",   icon:"lock",      section:"Operaciones" },
  { id:"gastos",     label:"Gastos",      icon:"cash",      section:"Operaciones" },
  { id:"productos",  label:"Productos",   icon:"chart",     section:"Inventario" },
  { id:"depositos",  label:"Depósitos",   icon:"box",       section:"Inventario" },
  { id:"clientes",   label:"Clientes",    icon:"users",     section:"Inventario" },
  { id:"usuarios",   label:"Usuarios",    icon:"user",      section:"Configuración", permiso:"gestionarUsuarios" },
];

export default function App() {
  const [page, setPage]               = useState("dashboard");
  const [theme, setTheme]             = useLocalStorage("peco_theme", "dark");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // ── Estado persistido en localStorage ────────────────────────────────
  const [productos,    setProductos]    = useLocalStorage("peco_productos",    initialProductos);
  const [clientes,     setClientes]     = useLocalStorage("peco_clientes",     initialClientes);
  const [ventas,       setVentas]       = useLocalStorage("peco_ventas",       initialVentas);
  const [compras,      setCompras]      = useLocalStorage("peco_compras",      initialCompras);
  const [proveedores,  setProveedores]  = useLocalStorage("peco_proveedores",  initialProveedores);
  const [ordenesPago,  setOrdenesPago]  = useLocalStorage("peco_ordenes_pago", initialOrdenesPago);
  const [pagosCtaCte,     setPagosCtaCte]     = useLocalStorage("peco_pagos_ctacte",    initialPagosCtaCte);
  const [caja,            setCaja]            = useLocalStorage("peco_caja",             { abierta: false, aprobada: false, inicio: 0, retiros: [], ultimoCierre: null });
  const [depositos,       setDepositos]       = useLocalStorage("peco_depositos",        initialDepositos);
  const [stockDepositos,  setStockDepositos]  = useLocalStorage("peco_stock_depositos",  initialStockDepositos);
  const [pasesDeposito,   setPasesDeposito]   = useLocalStorage("peco_pases_deposito",   initialPasesDeposito);
  const [movimientosStock, setMovimientosStock] = useLocalStorage("peco_movimientos_stock", []);
  const [recibos,          setRecibos]          = useLocalStorage("peco_recibos",            initialRecibos);
  const [tesoreria,        setTesoreria]        = useLocalStorage("peco_tesoreria",          initialTesoreria);
  const [planCuentas,      setPlanCuentas]      = useLocalStorage("peco_plan_cuentas",       initialPlanCuentas);
  const [asientosManuales, setAsientosManuales] = useLocalStorage("peco_asientos_manuales",  initialAsientosManuales);
  const [gastos,           setGastos]           = useLocalStorage("peco_gastos",             initialGastos);
  const [cambiosArticulo,  setCambiosArticulo]  = useLocalStorage("peco_cambios_articulo",  []);
  const [anulaciones,      setAnulaciones]      = useLocalStorage("peco_anulaciones",        []);
  const [historialCierres, setHistorialCierres] = useLocalStorage("peco_historial_cierres", []);
  const [cheques,          setCheques]          = useLocalStorage("peco_cheques",           []);
  const [periodosCerrados, setPeriodosCerrados] = useLocalStorage("peco_periodos_cerrados", []);
  const [usuarios,     setUsuarios]     = useLocalStorage("peco_usuarios",    USUARIOS);
  const [listas,       setListas]       = useLocalStorage("peco_listas",      LISTAS);
  const [configMora,  setConfigMora]  = useLocalStorage("peco_config_mora", {
    diasGracia: 30,
    tipo: "mensual",
    pct: 5,
    escala: [],
    usarEscala: false,
    aplicarPagoA: "capital_primero",
  });
  const [permisos,     setPermisos]     = useLocalStorage("peco_permisos",    PERMISOS_DEFAULT);
  const [usuarioActivo, setUsuarioActivo] = useLocalStorage("peco_usuario",    USUARIOS[0]);

  // Migración única hacia listas.formasPago (array): desde el mapeo pago→lista
  // que vivía aparte (Ventas → "Pago → lista") y desde el campo formaPago
  // (singular) de una versión intermedia, antes de admitir varios medios por lista.
  useEffect(() => {
    setListas(prev => {
      let cambio = false;
      let next = prev.map(l => {
        if (l.formaPago && !l.formasPago) {
          cambio = true;
          const { formaPago, ...resto } = l;
          return { ...resto, formasPago: [formaPago] };
        }
        return l;
      });

      const legacy = localStorage.getItem("peco_mapeo_pago_lista");
      if (legacy) {
        try {
          const mapeo = JSON.parse(legacy) || {};
          next = next.map(l => {
            const formaPago = Object.entries(mapeo).find(([, listaId]) => listaId === l.id)?.[0];
            if (!formaPago) return l;
            const formasPago = l.formasPago || [];
            if (formasPago.includes(formaPago)) return l;
            cambio = true;
            return { ...l, formasPago: [...formasPago, formaPago] };
          });
        } catch { /* mapeo corrupto: lo descartamos sin migrar */ }
        localStorage.removeItem("peco_mapeo_pago_lista");
      }

      return cambio ? next : prev;
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Mantiene sincronizado el usuario activo con la lista (por si se edita su
  // nombre/color/PIN) y cae al primero disponible si fue eliminado.
  useEffect(() => {
    if (usuarios.length === 0) return;
    const match = usuarios.find(u => u.id === usuarioActivo.id);
    setUsuarioActivo(match || usuarios[0]);
  }, [usuarios]); // eslint-disable-line react-hooks/exhaustive-deps

  // Asegura que exista un único depósito de tipo "transito" (usuarios con datos
  // guardados antes de esta función no lo tienen; el seed solo se usa si no hay
  // nada persistido). Las filas de stock del depósito de tránsito se crean solas,
  // al vuelo, cuando se envía o recibe un pase (igual que cualquier otro depósito).
  //
  // Cada llamada a setDepositos/setStockDepositos chequea el estado más reciente
  // y no hace nada si ya está resuelto, por lo que es seguro que se ejecute más
  // de una vez (p. ej. por el doble-invocado de efectos de StrictMode en desarrollo).
  useEffect(() => {
    setDepositos(prev => {
      const transitos = prev.filter(d => d.tipo === "transito");
      if (transitos.length === 1) return prev;

      if (transitos.length === 0) {
        const newId = Math.max(0, ...prev.map(d => d.id)) + 1;
        return [...prev, { id: newId, nombre: "Depósito Tránsito", tipo: "transito" }];
      }

      // Hay más de uno (datos corruptos de una versión anterior): nos quedamos con el de menor id
      const idMantener = Math.min(...transitos.map(d => d.id));
      return prev.filter(d => d.tipo !== "transito" || d.id === idMantener);
    });

    setStockDepositos(prev => {
      const transitos = depositos.filter(d => d.tipo === "transito");
      if (transitos.length <= 1) return prev;

      const idMantener = Math.min(...transitos.map(d => d.id));
      const idsQuitar  = transitos.filter(d => d.id !== idMantener).map(d => d.id);
      if (!prev.some(s => idsQuitar.includes(s.depositoId))) return prev;

      const upd = prev.filter(s => !idsQuitar.includes(s.depositoId));
      prev.forEach(s => {
        if (!idsQuitar.includes(s.depositoId)) return;
        const idx = upd.findIndex(u => u.productoId === s.productoId && u.depositoId === idMantener);
        if (idx >= 0) upd[idx] = { ...upd[idx], cantidad: upd[idx].cantidad + s.cantidad };
        else upd.push({ id: Date.now() + s.productoId, productoId: s.productoId, depositoId: idMantener, cantidad: s.cantidad });
      });
      return upd;
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Estado solo de UI (no persiste) ───────────────────────────────────
  const [showUserMenu, setShowUserMenu]   = useState(false);
  const [pinTarget, setPinTarget]         = useState(null); // usuario esperando confirmación de PIN
  const userMenuRef = useRef(null);

  const puedeGestionarUsuarios = !!permisos[usuarioActivo.rol]?.gestionarUsuarios;

  // Si se revoca el permiso mientras está en la pantalla de Usuarios, vuelve al dashboard.
  useEffect(() => {
    if (page === "usuarios" && !puedeGestionarUsuarios) setPage("dashboard");
  }, [page, puedeGestionarUsuarios]);

  // Cierra el menú al hacer clic afuera
  useEffect(() => {
    if (!showUserMenu) return;
    const handler = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showUserMenu]);

  const titles = { dashboard:"Dashboard", ventas:"Ventas", compras:"Compras", caja:"Caja", tesoreria:"Tesorería", gastos:"Gastos", productos:"Productos", depositos:"Depósitos", clientes:"Clientes", usuarios:"Usuarios" };

  const renderPage = () => {
    switch(page) {
      case "dashboard": return <PageDashboard ventas={ventas} productos={productos} caja={caja} clientes={clientes} pagosCtaCte={pagosCtaCte} configMora={configMora} setPage={setPage}/>;
      case "ventas":    return <PageVentas ventas={ventas} setVentas={setVentas} clientes={clientes} setClientes={setClientes} productos={productos} setProductos={setProductos} caja={caja} setCaja={setCaja} usuarioActivo={usuarioActivo} permisos={permisos} listas={listas} setListas={setListas} configMora={configMora} depositos={depositos} stockDepositos={stockDepositos} setStockDepositos={setStockDepositos} pasesDeposito={pasesDeposito} setPasesDeposito={setPasesDeposito} cambiosArticulo={cambiosArticulo} setCambiosArticulo={setCambiosArticulo} pagosCtaCte={pagosCtaCte} setPagosCtaCte={setPagosCtaCte} periodosCerrados={periodosCerrados} anulaciones={anulaciones} setAnulaciones={setAnulaciones}/>;
      case "compras":   return <PageCompras compras={compras} setCompras={setCompras} proveedores={proveedores} setProveedores={setProveedores} productos={productos} setProductos={setProductos} depositos={depositos} setStockDepositos={setStockDepositos} ordenesPago={ordenesPago} setOrdenesPago={setOrdenesPago} periodosCerrados={periodosCerrados}/>;
      case "caja":      return <PageCaja caja={caja} setCaja={setCaja} ventas={ventas} recibos={recibos} setRecibos={setRecibos} clientes={clientes} pagosCtaCte={pagosCtaCte} setPagosCtaCte={setPagosCtaCte} tesoreria={tesoreria} setTesoreria={setTesoreria} cambiosArticulo={cambiosArticulo} anulaciones={anulaciones} historialCierres={historialCierres} setHistorialCierres={setHistorialCierres} usuarioActivo={usuarioActivo}/>;
      case "tesoreria": return <PageTesoreria tesoreria={tesoreria} setTesoreria={setTesoreria} ventas={ventas} compras={compras} recibos={recibos} ordenesPago={ordenesPago} gastos={gastos} cheques={cheques} setCheques={setCheques} clientes={clientes} proveedores={proveedores} planCuentas={planCuentas} setPlanCuentas={setPlanCuentas} asientosManuales={asientosManuales} setAsientosManuales={setAsientosManuales} periodosCerrados={periodosCerrados} setPeriodosCerrados={setPeriodosCerrados} usuarioActivo={usuarioActivo} permisos={permisos}/>;
      case "gastos":    return <PageGastos gastos={gastos} setGastos={setGastos} planCuentas={planCuentas} proveedores={proveedores} periodosCerrados={periodosCerrados}/>;
      case "productos": return <PageProductos
        productos={productos}           setProductos={setProductos}
        depositos={depositos}
        stockDepositos={stockDepositos} setStockDepositos={setStockDepositos}
        movimientosStock={movimientosStock} setMovimientosStock={setMovimientosStock}
        ventas={ventas}
        compras={compras}
        pasesDeposito={pasesDeposito}
        cambiosArticulo={cambiosArticulo}
        proveedores={proveedores}
        usuarioActivo={usuarioActivo}
        permisos={permisos}
        listas={listas}             setListas={setListas}
      />;
      case "depositos": return <PageDepositos
        depositos={depositos}           setDepositos={setDepositos}
        stockDepositos={stockDepositos} setStockDepositos={setStockDepositos}
        pasesDeposito={pasesDeposito}   setPasesDeposito={setPasesDeposito}
        productos={productos}
        usuarioActivo={usuarioActivo}
        permisos={permisos}
      />;
      case "clientes":  return <PageClientes clientes={clientes} setClientes={setClientes} ventas={ventas} pagosCtaCte={pagosCtaCte} setPagosCtaCte={setPagosCtaCte} cambiosArticulo={cambiosArticulo} configMora={configMora} setConfigMora={setConfigMora} recibos={recibos} setRecibos={setRecibos} caja={caja} usuarioActivo={usuarioActivo}/>;
      case "usuarios":  return puedeGestionarUsuarios ? <PageUsuarios usuarios={usuarios} setUsuarios={setUsuarios} permisos={permisos} setPermisos={setPermisos} usuarioActivo={usuarioActivo}/> : null;
      default: return null;
    }
  };

  const ROL_LABEL = { admin: "Admin", cajero: "Cajero" };

  let lastSection = null;
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">P</div>
          <div>
            <div className="brand-text">PECO S.</div>
            <div className="brand-sub">Gestión Comercial</div>
          </div>
        </div>
        {PAGES.filter(p => !p.permiso || permisos[usuarioActivo.rol]?.[p.permiso]).map(p => {
          const showSection = p.section !== lastSection;
          lastSection = p.section;
          return (
            <div key={p.id}>
              {showSection && <div className="nav-section">{p.section}</div>}
              <div className={`nav-item ${page === p.id ? "active" : ""}`} onClick={() => setPage(p.id)}>
                <Icon name={p.icon} size={16}/> {p.label}
              </div>
            </div>
          );
        })}
      </aside>

      <div className="main">
        <div className="topbar">
          <div className="topbar-left">
            <h1>{titles[page]}</h1>
            {page === "caja" && (
              <span className={`badge ${caja.abierta ? "badge-ok" : "badge-danger"}`} style={{fontSize:11}}>
                {caja.abierta ? "Abierta" : "Cerrada"}
              </span>
            )}
          </div>

          <div style={{display:"flex", alignItems:"center", gap:16}}>
            <div style={{fontSize:12, color:"var(--text3)"}}>
              {new Date().toLocaleDateString("es-AR",{weekday:"long",day:"numeric",month:"long"})}
            </div>

            {/* Toggle modo claro/oscuro */}
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              title={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} size={15}/>
            </button>

            {/* Selector de usuario */}
            <div style={{position:"relative"}} ref={userMenuRef}>
              <button
                className="btn btn-sm btn-ghost"
                style={{gap:8, paddingLeft:8}}
                onClick={() => setShowUserMenu(v => !v)}
              >
                <div style={{
                  width:26, height:26, borderRadius:"50%",
                  background: usuarioActivo.color,
                  display:"flex", alignItems:"center", justifyContent:"center",
                  fontSize:12, fontWeight:700, color:"#fff", flexShrink:0
                }}>
                  {usuarioActivo.nombre[0]}
                </div>
                <div style={{display:"flex", flexDirection:"column", alignItems:"flex-start", lineHeight:1.2}}>
                  <span style={{fontSize:13, color:"var(--text1)", fontWeight:500}}>{usuarioActivo.nombre}</span>
                  <span style={{fontSize:10, color:"var(--text3)", textTransform:"uppercase", letterSpacing:".04em"}}>
                    {ROL_LABEL[usuarioActivo.rol]}
                  </span>
                </div>
                <Icon name="close" size={11} style={{transform: showUserMenu ? "rotate(0deg)" : "rotate(45deg)", transition:"transform .15s"}}/>
              </button>

              {showUserMenu && (
                <div style={{
                  position:"absolute", top:"calc(100% + 6px)", right:0, zIndex:200,
                  background:"var(--bg3)", border:"1px solid var(--border2)",
                  borderRadius:"var(--radius)", boxShadow:"0 8px 28px rgba(0,0,0,0.5)",
                  minWidth:210, overflow:"hidden"
                }}>
                  <div style={{padding:"8px 14px 6px", fontSize:10, color:"var(--text3)", fontWeight:600, textTransform:"uppercase", letterSpacing:".05em"}}>
                    Cambiar usuario
                  </div>
                  {usuarios.map(u => (
                    <div
                      key={u.id}
                      onClick={() => { setShowUserMenu(false); if (u.id !== usuarioActivo.id) setPinTarget(u); }}
                      style={{
                        display:"flex", alignItems:"center", gap:10,
                        padding:"9px 14px", cursor:"pointer",
                        background: u.id === usuarioActivo.id ? "color-mix(in srgb, var(--accent) 8%, transparent)" : "transparent",
                        borderTop:"1px solid var(--border)",
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = "var(--hover-strong)"}
                      onMouseLeave={e => e.currentTarget.style.background = u.id === usuarioActivo.id ? "color-mix(in srgb, var(--accent) 8%, transparent)" : "transparent"}
                    >
                      <div style={{
                        width:30, height:30, borderRadius:"50%", background:u.color,
                        display:"flex", alignItems:"center", justifyContent:"center",
                        fontSize:13, fontWeight:700, color:"#fff", flexShrink:0
                      }}>
                        {u.nombre[0]}
                      </div>
                      <div>
                        <div style={{fontSize:13, color:"var(--text1)", fontWeight:500}}>{u.nombre}</div>
                        <div style={{fontSize:11, color:"var(--text3)"}}>{ROL_LABEL[u.rol]}</div>
                      </div>
                      {u.id === usuarioActivo.id && (
                        <Icon name="check" size={13} style={{marginLeft:"auto", color:"var(--accent2)"}}/>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="page-content">
          {renderPage()}
        </div>
      </div>

      {pinTarget && (
        <ModalPin
          usuario={pinTarget}
          onClose={() => setPinTarget(null)}
          onSuccess={() => { setUsuarioActivo(pinTarget); setPinTarget(null); }}
        />
      )}
    </div>
  );
}
