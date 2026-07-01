// Listas de precios, formas de pago, condiciones IVA, usuarios

export const COLOR_CODES = {
  "Negro":      "N",
  "Blanco":     "B",
  "Rojo":       "R",
  "Azul":       "A",
  "Verde":      "V",
  "Gris":       "G",
  "Amarillo":   "AM",
  "Naranja":    "OR",
  "Rosa":       "RO",
  "Violeta":    "VL",
  "Marrón":     "MR",
  "Celeste":    "CE",
  "Beige":      "BG",
  "Bordó":      "BD",
  "Multicolor": "MC",
  "Sin color":  "SC",
};

export const COLORES = Object.keys(COLOR_CODES);

export const CATEGORIAS = ["Indumentaria", "Calzado", "Accesorios", "Deportes", "Otros"];

export const MOTIVOS_ENTRADA = [
  "Compra a proveedor",
  "Devolución de cliente",
  "Ajuste positivo",
  "Producción propia",
  "Otro",
];

export const MOTIVOS_SALIDA = [
  "Venta directa",
  "Merma / Daño",
  "Ajuste negativo",
  "Pérdida",
  "Muestra",
  "Otro",
];


export const USUARIOS = [
  { id: 1, nombre: "Administrador", rol: "admin",   color: "#7c6fef", pin: "1111" },
  { id: 2, nombre: "María V.",      rol: "cajero",  color: "#3ecf8e", pin: "2222" },
  { id: 3, nombre: "Carlos R.",     rol: "cajero",  color: "#60a5fa", pin: "3333" },
];

export const ROLES = [
  { id: "admin",  label: "Administrador" },
  { id: "cajero", label: "Cajero"        },
];

export const ROL_LABEL = { admin: "Administrador", cajero: "Cajero" };

export const COLORES_USUARIO = ["#7c6fef", "#3ecf8e", "#60a5fa", "#f59e0b", "#f26b5b", "#ec4899", "#14b8a6", "#a78bfa"];

// Permisos por rol — configurables desde la pantalla de Usuarios.
// Cuando la caja está cerrada o el período contable está cerrado, ninguna de
// estas reglas habilita nada: esas restricciones se evalúan aparte.
export const PERMISOS_LABELS = {
  gestionarProductos: { label: "Gestionar productos",            desc: "Crear, editar y eliminar productos; ver/editar precios por lista; importar stock." },
  gestionarDepositos: { label: "Gestionar depósitos",             desc: "Crear, editar y eliminar depósitos." },
  editarVentaAjena:   { label: "Editar ventas de otros usuarios", desc: "Sin este permiso, cada usuario solo puede editar las ventas que registró él mismo." },
  reabrirPeriodo:     { label: "Reabrir período contable",        desc: "Permite reabrir un período ya cerrado en Tesorería." },
  gestionarUsuarios:  { label: "Gestionar usuarios",               desc: "Acceso a la pantalla de Usuarios: alta, edición, baja y permisos por rol." },
  anularVenta:        { label: "Anular ventas",                    desc: "Permite anular una venta: revierte el stock, el impacto en caja y el saldo de cuenta corriente. Requiere caja abierta; de lo contrario el sistema exige Nota de Crédito." },
};

export const PERMISOS_DEFAULT = {
  admin:  { gestionarProductos: true,  gestionarDepositos: true,  editarVentaAjena: true,  reabrirPeriodo: true,  gestionarUsuarios: true,  anularVenta: true  },
  cajero: { gestionarProductos: false, gestionarDepositos: false, editarVentaAjena: false, reabrirPeriodo: false, gestionarUsuarios: false, anularVenta: false },
};

export const LISTAS = [
  { id: 1, nombre: "Lista Mayorista",   pct: 0   },
  { id: 2, nombre: "Lista Minorista",   pct: 15  },
  { id: 3, nombre: "Lista VIP",         pct: 25  },
];

export const FORMAS_PAGO = ["Efectivo", "Tarjeta Débito", "Tarjeta Crédito", "Transferencia", "Cheque", "Mercado Pago", "Cuenta Corriente"];
export const FORMAS_PAGO_COMPRA = ["Efectivo", "Transferencia", "Cheque", "Cuenta Corriente Proveedor"];

// Etiqueta de venta.formaPago cuando se cobró con más de un medio de pago
// (el detalle real queda en venta.pagos: [{ formaPago, monto }]).
export const PAGO_COMBINADO = "Pago combinado";

// Recargo por mora en cuenta corriente — tramos por días de atraso, editables
// desde Clientes. Se aplica el % del tramo más alto cuya cantidad de días sea
// menor o igual a los días de mora de la deuda más antigua sin cubrir.
export const RECARGO_MORA_DEFAULT = [
  { id: 1, dias: 30, pct: 5  },
  { id: 2, dias: 60, pct: 10 },
  { id: 3, dias: 90, pct: 15 },
];

// IVA discriminado (facturación electrónica)
export const ALICUOTAS_IVA = [
  { label: "21%",    value: 21   },
  { label: "10,5%",  value: 10.5 },
  { label: "Exento", value: 0    },
];
export const TIPOS_FACTURA_VENTA  = ["A", "B", "C", "Ticket"];
export const TIPOS_FACTURA_COMPRA = ["A", "B"];

export const COND_IVA = [
  "Responsable Inscripto",
  "Monotributista",
  "Consumidor Final",
  "Exento",
  "No Responsable",
];

export const CUENTAS_CONTABLES = [
  { id:  1, codigo: "1.1.1", nombre: "Caja" },
  { id:  2, codigo: "1.1.2", nombre: "Banco Cuenta Corriente" },
  { id:  3, codigo: "1.1.3", nombre: "Banco Caja de Ahorro" },
  { id:  4, codigo: "2.1.1", nombre: "Proveedores" },
  { id:  5, codigo: "3.1.1", nombre: "Capital Social" },
  { id:  6, codigo: "5.1.1", nombre: "Sueldos y Jornales" },
  { id:  7, codigo: "5.1.2", nombre: "Alquiler" },
  { id:  8, codigo: "5.1.3", nombre: "Servicios Públicos" },
  { id:  9, codigo: "5.1.4", nombre: "Gastos de Administración" },
  { id: 10, codigo: "5.1.5", nombre: "Gastos Bancarios" },
  { id: 11, codigo: "5.1.6", nombre: "Gastos Generales" },
  { id: 12, codigo: "5.1.7", nombre: "Publicidad y Marketing" },
  { id: 13, codigo: "5.1.8", nombre: "Impuestos y Tasas" },
];
