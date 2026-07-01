// Funciones utilitarias globales

// ─── HELPERS ───────────────────────────────────────────────────────────────────
const fmt = n => "$" + Math.round(n).toLocaleString("es-AR");
const today = () => new Date().toISOString().slice(0,10);
const uid = () => Math.random().toString(36).slice(2,8).toUpperCase();

const MESES_LARGO = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

// "2026-05" → "Mayo 2026"
const mesLabel = (mes) => {
  const [anio, mm] = mes.split("-");
  return `${MESES_LARGO[Number(mm) - 1]} ${anio}`;
};

// Busca si el mes de una fecha ("YYYY-MM-DD") está cerrado en Tesorería
const periodoCerrado = (fecha, periodosCerrados) => {
  const mes = fecha.slice(0, 7);
  return (periodosCerrados || []).find(p => p.mes === mes && p.cerrado) || null;
};

// Precio de un producto para una lista dada: usa el precio propio de la lista
// si fue fijado manualmente (producto.precios[listaId]); si no, lo calcula
// aplicando el % de recargo de la lista sobre el costo (sin IVA) del producto.
const precioPorLista = (producto, lista) =>
  producto.precios?.[lista.id] ?? Math.round(producto.costo * (1 + lista.pct / 100));

// Etiqueta de una lista de precio para selects: nombre + % + medios de pago
// que acepta, si tiene alguno marcado (ver Productos → Precios → Gestionar listas).
const labelLista = (lista) =>
  `${lista.nombre}${lista.pct > 0 ? ` (+${lista.pct}%)` : " (base)"}${lista.formasPago?.length ? ` · ${lista.formasPago.join(", ")}` : ""}`;

// Stock mínimo de un producto antes de avisar "stock bajo" (editable por
// producto en Productos; si no se definió, se usa el valor por defecto).
const STOCK_MINIMO_DEFAULT = 5;
const stockMinimo = (producto) => producto.stockMinimo ?? STOCK_MINIMO_DEFAULT;

// ── Proyección de stock / sugerido de compra ──────────────────────────────────
// Pensado para reposición por viaje (no por punto de pedido continuo):
// se calcula cuánto vender hasta la próxima fecha de compra + un colchón de
// seguridad, y se compara contra el stock actual.
//
//   ventaPromedioDiaria = unidades vendidas en los últimos N días / N
//   diasACubrir         = días hasta el próximo viaje + días de colchón
//   necesario           = ventaPromedioDiaria * diasACubrir
//   sugerido            = max(0, necesario - stockActual)

const DIAS_VENTANA_DEFAULT = 30;

function ventaPromedioDiaria(nombreProducto, ventas, diasVentana = DIAS_VENTANA_DEFAULT) {
  const hoy = new Date(today());
  const desde = new Date(hoy);
  desde.setDate(desde.getDate() - diasVentana);
  const desdeStr = desde.toISOString().slice(0, 10);

  let unidades = 0;
  (ventas || []).forEach(v => {
    if (v.fecha < desdeStr) return;
    (v.items || []).forEach(it => {
      if (it.nombre === nombreProducto) unidades += it.qty;
    });
  });
  return unidades / diasVentana;
}

function diasHastaFecha(fechaStr) {
  if (!fechaStr) return null;
  const hoy = new Date(today());
  const objetivo = new Date(fechaStr);
  return Math.ceil((objetivo - hoy) / (1000 * 60 * 60 * 24));
}

// Devuelve el detalle de proyección para UN producto.
function proyeccionProducto(producto, ventas, proveedor, diasVentana = DIAS_VENTANA_DEFAULT) {
  const promedioDiario = ventaPromedioDiaria(producto.nombre, ventas, diasVentana);
  const diasHastaViaje = diasHastaFecha(proveedor?.proximoViaje);
  const colchon = proveedor?.diasColchon ?? 5;

  // Si no hay fecha de próximo viaje configurada, no se puede proyectar
  if (diasHastaViaje === null) {
    return {
      promedioDiario, diasHastaViaje: null, colchon,
      diasACubrir: null, necesario: null, sugerido: null, sinFecha: true,
    };
  }

  const diasACubrir = Math.max(0, diasHastaViaje) + colchon;
  const necesario = promedioDiario * diasACubrir;
  const sugerido = Math.max(0, Math.ceil(necesario - producto.stock));

  return { promedioDiario, diasHastaViaje, colchon, diasACubrir, necesario, sugerido, sinFecha: false };
}

// ── Pago dividido ───────────────────────────────────────────────────────────────
// Desglose de pagos de una venta: usa venta.pagos si la venta se cobró con
// varios medios de pago; si no, lo arma con su único formaPago/total (incluye
// ventas anteriores a la existencia de pago dividido).
const pagosDeVenta = (venta) =>
  (venta.pagos && venta.pagos.length) ? venta.pagos : [{ formaPago: venta.formaPago, monto: venta.total }];

// Monto de una venta que corresponde específicamente a "Cuenta Corriente"
// (puede ser parte del total si el resto se pagó con otros medios).
const montoCtaCte = (venta) =>
  pagosDeVenta(venta).filter(p => p.formaPago === "Cuenta Corriente").reduce((a, p) => a + p.monto, 0);

// Suma, dentro de un conjunto de ventas, lo cobrado por un medio de pago puntual
// (tiene en cuenta pagos divididos: cada venta puede aportar solo una parte).
const totalPorFormaPago = (ventas, forma) =>
  (ventas || []).reduce((a, v) => a + pagosDeVenta(v).filter(p => p.formaPago === forma).reduce((s, p) => s + p.monto, 0), 0);

// ── Recargo por mora en cuenta corriente ───────────────────────────────────────
// Días transcurridos desde una fecha pasada ("YYYY-MM-DD") hasta hoy.
function diasDesde(fechaStr) {
  if (!fechaStr) return null;
  const hoy = new Date(today());
  const desde = new Date(fechaStr);
  return Math.floor((hoy - desde) / (1000 * 60 * 60 * 24));
}

// Antigüedad (en días) de la deuda más vieja de un cliente que todavía no fue
// cubierta por sus pagos. Asigna los pagos a las ventas a cta. cte. en orden
// cronológico (FIFO): la primera venta no cubierta del todo marca la mora.
// Si una venta se pagó con varios medios, solo cuenta la porción a cta. cte.
// Devuelve null si el cliente no tiene deuda pendiente.
function diasMoraCliente(clienteId, ventas, pagos) {
  const ventasCtaCte = (ventas || [])
    .filter(v => v.clienteId === clienteId && montoCtaCte(v) > 0)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (ventasCtaCte.length === 0) return null;

  let disponible = (pagos || []).filter(p => p.clienteId === clienteId).reduce((a, p) => a + p.monto, 0);
  for (const v of ventasCtaCte) {
    const monto = montoCtaCte(v);
    if (disponible >= monto) { disponible -= monto; continue; }
    return diasDesde(v.fecha);
  }
  return null;
}

// % de recargo aplicable según los días de mora y los tramos configurados
// (cada tramo es { dias, pct }). Se usa el % del tramo más alto cuyo umbral
// de días ya fue superado; si ninguno aplica todavía, no hay recargo.
function pctRecargoMora(diasMora, tramos) {
  if (diasMora == null) return 0;
  const aplicables = (tramos || []).filter(t => diasMora >= t.dias);
  if (aplicables.length === 0) return 0;
  return Math.max(...aplicables.map(t => t.pct));
}

const MORA_CONFIG_DEFAULT = {
  diasGracia: 30,
  tipo: "mensual",
  pct: 5,
  escala: [],
  usarEscala: false,
  aplicarPagoA: "capital_primero",
};

function obtenerConfigMora(configGlobal = {}, configCliente = null) {
  const global = { ...MORA_CONFIG_DEFAULT, ...(configGlobal || {}) };
  if (!configCliente || configCliente.usarGlobal !== false) {
    return global;
  }
  return { ...MORA_CONFIG_DEFAULT, ...(configCliente || {}) };
}

function calcularMoraCliente(clienteId, ventas, pagos, configMoraGlobal = {}, configMoraCliente = null) {
  const config = obtenerConfigMora(configMoraGlobal, configMoraCliente);
  const ventasCtaCte = (ventas || [])
    .filter(v => v.clienteId === clienteId && montoCtaCte(v) > 0)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const pagosCliente = (pagos || []).filter(p => p.clienteId === clienteId);
  const deudaOriginal = ventasCtaCte.reduce((a, v) => a + montoCtaCte(v), 0);
  const pagado = pagosCliente.reduce((a, p) => a + p.monto, 0);
  const saldoOriginal = Math.max(0, deudaOriginal - pagado);

  const diasMora = diasMoraCliente(clienteId, ventas, pagos);
  const diasEnMora = diasMora != null ? Math.max(0, diasMora - config.diasGracia) : 0;

  let pctAplicado = 0;
  if (diasMora != null && diasEnMora > 0 && config.tipo !== "sin_recargo") {
    if (config.usarEscala && Array.isArray(config.escala) && config.escala.length > 0) {
      const escalas = [...config.escala].sort((a, b) => a.hastaDias - b.hastaDias);
      const tramo = escalas.find(t => diasEnMora <= t.hastaDias) || escalas[escalas.length - 1];
      pctAplicado = tramo?.pct || 0;
    } else {
      pctAplicado = config.pct || 0;
    }
  }

  let recargo = 0;
  if (diasMora != null && diasEnMora > 0 && pctAplicado > 0 && saldoOriginal > 0) {
    if (config.tipo === "mensual") {
      const mesesTranscurridos = Math.floor(diasEnMora / 30);
      recargo = Math.round(saldoOriginal * (pctAplicado / 100) * mesesTranscurridos);
    } else if (config.tipo === "diario") {
      recargo = Math.round(saldoOriginal * (pctAplicado / 100) * diasEnMora);
    }
  }

  const saldoConRecargo = saldoOriginal + recargo;
  let estado = "al_dia";

  if (diasMora == null) {
    estado = "al_dia";
  } else if (diasMora <= config.diasGracia) {
    estado = "en_gracia";
  } else if (diasMora <= 60) {
    estado = "vencido_leve";
  } else {
    estado = "vencido_grave";
  }

  return {
    saldoOriginal,
    recargo,
    saldoConRecargo,
    diasMora,
    estado,
    config: { ...config, pctAplicado, diasEnMora },
  };
}

function detalleVentasCtaCte(clienteId, ventas, pagos) {
  const ventasCtaCte = (ventas || [])
    .filter(v => v.clienteId === clienteId && montoCtaCte(v) > 0)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  let disponible = (pagos || []).filter(p => p.clienteId === clienteId).reduce((a, p) => a + p.monto, 0);

  return ventasCtaCte.map(v => {
    const monto = montoCtaCte(v);
    const saldoPendiente = Math.max(0, monto - disponible);
    disponible = Math.max(0, disponible - monto);
    return {
      ...v,
      saldoPendiente,
      diasMora: saldoPendiente > 0 ? diasDesde(v.fecha) : 0,
    };
  });
}

export {
  fmt, today, uid, mesLabel, periodoCerrado, precioPorLista, labelLista, stockMinimo, STOCK_MINIMO_DEFAULT,
  ventaPromedioDiaria, diasHastaFecha, proyeccionProducto, DIAS_VENTANA_DEFAULT,
  diasDesde, diasMoraCliente, pctRecargoMora, MORA_CONFIG_DEFAULT, obtenerConfigMora, calcularMoraCliente, detalleVentasCtaCte,
  pagosDeVenta, montoCtaCte, totalPorFormaPago,
};
