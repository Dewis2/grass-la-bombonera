import { HttpError } from './errors.js';

export const ESTADOS_RESERVA = ['Pendiente', 'Confirmada', 'Cancelada', 'Pagada', 'Finalizada'];
export const TIPOS_TURNO = ['DIA', 'NOCHE'];
export const METODOS_PAGO = ['EFECTIVO', 'YAPE', 'PLIN', 'MIXTO'];
export const BILLETERAS = ['YAPE', 'PLIN'];
export const TIPOS_VENTA = ['PRODUCTOS', 'SERVICIO_GRASS', 'COCHERA'];
export const CATEGORIAS_GASTO = ['COMPRA_SNACKS', 'COMPRA_BEBIDAS', 'MANTENIMIENTO', 'SERVICIOS', 'OTRO'];
export const COMPROBANTES = ['SI', 'NO'];

const CELL_PHONE_RE = /^9\d{8}$/;
const MONEY_RE = /^\d+(\.\d{1,2})?$/;
const NAME_RE = /^[\p{L}\s]+$/u;

export function assertValidReserva(data) {
  const errors = [];
  const clienteNombre = clean(data.cliente_nombre ?? data.cliente);
  const clienteCelular = clean(data.cliente_celular ?? data.celular);
  const fecha = clean(data.fecha);
  const horaInicio = clean(data.hora_inicio);
  const horaFin = clean(data.hora_fin);
  const tipoTurno = normalizeTipoTurno(data.tipo_turno);
  const estado = normalizeEstadoReserva(data.estado || 'Pendiente');

  validateRequiredText(clienteNombre, 'cliente_nombre', errors);
  validateRequiredText(clienteCelular, 'cliente_celular', errors);
  validateClientName(clienteNombre, 'cliente_nombre', errors);
  validateCellPhone(clienteCelular, 'cliente_celular', errors);
  validateDate(fecha, 'fecha', errors);
  validateTodayOrFuture(fecha, 'fecha', errors);
  validateHour(horaInicio, 'hora_inicio', errors);
  validateHour(horaFin, 'hora_fin', errors);

  if (!tipoTurno) errors.push('tipo_turno debe ser DIA o NOCHE');
  if (!estado) errors.push('estado no es valido');

  const minutesStart = timeToMinutes(horaInicio);
  const minutesEnd = timeToMinutes(horaFin);
  if (minutesStart !== null && minutesEnd !== null && minutesEnd <= minutesStart) {
    errors.push('hora_fin debe ser mayor que hora_inicio');
  }

  const horasTotales = minutesStart !== null && minutesEnd !== null ? (minutesEnd - minutesStart) / 60 : 0;
  const precioPorHora = tipoTurno === 'NOCHE' ? 40 : 30;
  const montoTotal = roundMoney(precioPorHora * horasTotales);
  const adelantoTotal = parseMoneyValue(data.adelanto_total ?? 0, 'adelanto_total', errors, {
    required: false,
    allowZero: true
  });

  if (horasTotales <= 0) errors.push('horas_totales debe ser mayor que 0');
  if (adelantoTotal > montoTotal) errors.push('El adelanto no puede ser mayor al monto total');

  const pagoAdelanto = calculatePaymentBreakdown(
    {
      metodo_pago: data.metodo_adelanto,
      monto_efectivo: data.adelanto_efectivo,
      monto_billetera: data.adelanto_billetera,
      billetera_tipo: data.billetera_tipo
    },
    adelantoTotal,
    errors,
    { label: 'adelanto', requiredWhenTotalPositive: true }
  );

  throwIfErrors(errors);

  return {
    cliente_nombre: clienteNombre,
    cliente_celular: clienteCelular,
    fecha,
    hora_inicio: horaInicio,
    hora_fin: horaFin,
    tipo_turno: tipoTurno,
    precio_por_hora: precioPorHora,
    horas_totales: horasTotales,
    monto_total: montoTotal,
    adelanto_total: adelantoTotal,
    metodo_adelanto: adelantoTotal > 0 ? pagoAdelanto.metodo_pago : null,
    adelanto_efectivo: adelantoTotal > 0 ? pagoAdelanto.total_efectivo : 0,
    adelanto_billetera: adelantoTotal > 0 ? pagoAdelanto.monto_billetera : 0,
    billetera_tipo: adelantoTotal > 0 ? pagoAdelanto.billetera_tipo : null,
    saldo_pendiente: roundMoney(montoTotal - adelantoTotal),
    estado,
    observacion: normalizeOptional(data.observacion)
  };
}

export function assertValidProducto(data) {
  const errors = [];
  const nombre = clean(data.nombre);
  const categoria = clean(data.categoria);
  const estado = clean(data.estado || 'ACTIVO').toUpperCase();
  const precioVenta = parseMoneyValue(data.precio_venta ?? data.precio, 'precio_venta', errors, {
    required: true,
    allowZero: false
  });
  const stock = parseStockValue(data.stock, 'stock', errors);
  const stockMinimo = parseStockValue(data.stock_minimo ?? 5, 'stock_minimo', errors);

  validateRequiredText(nombre, 'nombre', errors);
  validateRequiredText(categoria, 'categoria', errors);
  if (!['ACTIVO', 'INACTIVO'].includes(estado)) {
    errors.push('estado debe ser ACTIVO o INACTIVO');
  }

  throwIfErrors(errors);

  return { nombre, categoria, precio_venta: precioVenta, precio: precioVenta, stock, stock_minimo: stockMinimo, estado };
}

export function assertValidVenta(data) {
  const errors = [];
  const items = Array.isArray(data.items)
    ? data.items
    : data.producto_id
      ? [{ producto_id: data.producto_id, cantidad: data.cantidad }]
      : [];

  if (items.length === 0) {
    errors.push('La venta debe tener al menos un producto');
  }

  const cleanItems = items.map((item, index) => {
    const productoId = parseIntegerValue(item.producto_id, `items[${index}].producto_id`, errors, { min: 1 });
    const cantidad = parseIntegerValue(item.cantidad, `items[${index}].cantidad`, errors, { min: 1 });
    return { producto_id: productoId, cantidad };
  });

  throwIfErrors(errors);

  return {
    items: cleanItems,
    metodo_pago: normalizePaymentMethod(data.metodo_pago),
    monto_efectivo: data.monto_efectivo,
    monto_billetera: data.monto_billetera,
    billetera_tipo: data.billetera_tipo,
    observacion: normalizeOptional(data.observacion)
  };
}

export function assertValidCochera(data) {
  const errors = [];
  const clienteNombre = normalizeOptional(data.cliente_nombre);
  const clienteCelular = normalizeOptional(data.cliente_celular);
  const placa = normalizeOptional(data.placa)?.toUpperCase() || null;
  const fecha = clean(data.fecha);
  const horaInicio = normalizeOptional(data.hora_inicio);
  const horaFin = normalizeOptional(data.hora_fin);
  const monto = parseMoneyValue(data.monto, 'monto', errors, { required: true, allowZero: false });

  if (clienteNombre) validateClientName(clienteNombre, 'cliente_nombre', errors);
  if (clienteCelular) validateCellPhone(clienteCelular, 'cliente_celular', errors);
  validateDate(fecha, 'fecha', errors);
  if (horaInicio) validateHour(horaInicio, 'hora_inicio', errors);
  if (horaFin) validateHour(horaFin, 'hora_fin', errors);
  if (horaInicio && horaFin && timeToMinutes(horaFin) <= timeToMinutes(horaInicio)) {
    errors.push('hora_fin debe ser mayor que hora_inicio');
  }

  const pago = calculatePaymentBreakdown(data, monto, errors, { label: 'cochera' });

  throwIfErrors(errors);

  return {
    cliente_nombre: clienteNombre,
    cliente_celular: clienteCelular,
    placa,
    fecha,
    hora_inicio: horaInicio,
    hora_fin: horaFin,
    monto,
    metodo_pago: pago.metodo_pago,
    monto_efectivo: pago.total_efectivo,
    monto_billetera: pago.monto_billetera,
    billetera_tipo: pago.billetera_tipo,
    total_yape: pago.total_yape,
    total_plin: pago.total_plin,
    observacion: normalizeOptional(data.observacion)
  };
}

export function assertValidGasto(data) {
  const errors = [];
  const fecha = clean(data.fecha);
  const concepto = clean(data.concepto);
  const categoria = clean(data.categoria).toUpperCase();
  const metodoSalida = normalizePaymentMethod(data.metodo_salida);
  const comprobante = clean(data.comprobante || 'NO').toUpperCase();
  const monto = parseMoneyValue(data.monto, 'monto', errors, { required: true, allowZero: false });

  validateDate(fecha, 'fecha', errors);
  validateRequiredText(concepto, 'concepto', errors);
  if (!CATEGORIAS_GASTO.includes(categoria)) errors.push('categoria de gasto no es valida');
  if (!['EFECTIVO', 'YAPE', 'PLIN'].includes(metodoSalida)) {
    errors.push('metodo_salida debe ser EFECTIVO, YAPE o PLIN');
  }
  if (!COMPROBANTES.includes(comprobante)) errors.push('comprobante debe ser SI o NO');

  throwIfErrors(errors);

  return {
    fecha,
    concepto,
    categoria,
    monto,
    metodo_salida: metodoSalida,
    comprobante,
    observacion: normalizeOptional(data.observacion)
  };
}

export function assertValidCobroReserva(data, total) {
  const errors = [];
  const totalCobrar = roundMoney(total);
  if (totalCobrar <= 0) {
    errors.push('La reserva no tiene saldo pendiente por cobrar');
  }

  const pago = calculatePaymentBreakdown(data, totalCobrar, errors, { label: 'cobro de reserva' });
  throwIfErrors(errors);
  return { ...pago, observacion: normalizeOptional(data.observacion) };
}

export function validatePaymentForTotal(data, total, label = 'pago') {
  const errors = [];
  const pago = calculatePaymentBreakdown(data, total, errors, { label });
  throwIfErrors(errors);
  return pago;
}

export function calculatePaymentBreakdown(data, total, errors, options = {}) {
  const label = options.label || 'pago';
  const metodoPago = normalizePaymentMethod(data.metodo_pago);
  const totalPago = roundMoney(total);

  if (!metodoPago && (totalPago > 0 || options.requiredWhenTotalPositive)) {
    errors.push(`metodo_pago de ${label} es obligatorio`);
  }

  let totalEfectivo = 0;
  let totalYape = 0;
  let totalPlin = 0;
  let montoBilletera = 0;
  let billeteraTipo = null;

  if (!metodoPago || totalPago === 0) {
    return { metodo_pago: metodoPago, total_efectivo: 0, total_yape: 0, total_plin: 0, monto_billetera: 0, billetera_tipo: null };
  }

  if (!METODOS_PAGO.includes(metodoPago)) {
    errors.push('metodo_pago debe ser EFECTIVO, YAPE, PLIN o MIXTO');
    return { metodo_pago: metodoPago, total_efectivo: 0, total_yape: 0, total_plin: 0, monto_billetera: 0, billetera_tipo: null };
  }

  if (metodoPago === 'EFECTIVO') {
    totalEfectivo = totalPago;
  } else if (metodoPago === 'YAPE') {
    totalYape = totalPago;
  } else if (metodoPago === 'PLIN') {
    totalPlin = totalPago;
  } else {
    const montoEfectivo = parseMoneyValue(data.monto_efectivo, 'monto_efectivo', errors, {
      required: true,
      allowZero: true
    });
    montoBilletera = parseMoneyValue(data.monto_billetera, 'monto_billetera', errors, {
      required: true,
      allowZero: true
    });
    billeteraTipo = normalizeBilletera(data.billetera_tipo);

    if (!billeteraTipo) errors.push('billetera_tipo debe ser YAPE o PLIN');
    if (roundMoney(montoEfectivo + montoBilletera) !== totalPago) {
      errors.push('monto_efectivo + monto_billetera debe ser igual al total a pagar');
    }

    totalEfectivo = montoEfectivo;
    if (billeteraTipo === 'YAPE') totalYape = montoBilletera;
    if (billeteraTipo === 'PLIN') totalPlin = montoBilletera;
  }

  return {
    metodo_pago: metodoPago,
    total_efectivo: roundMoney(totalEfectivo),
    total_yape: roundMoney(totalYape),
    total_plin: roundMoney(totalPlin),
    monto_billetera: roundMoney(montoBilletera),
    billetera_tipo: billeteraTipo
  };
}

export function requireText(value, fieldName) {
  if (!hasText(value)) {
    throw new HttpError(400, `${fieldName} es obligatorio`);
  }
}

export function normalizePaymentMethod(value) {
  const cleanValue = clean(value).toUpperCase();
  const aliases = {
    EFECTIVO: 'EFECTIVO',
    YAPE: 'YAPE',
    PLIN: 'PLIN',
    MIXTO: 'MIXTO'
  };
  return aliases[cleanValue] || '';
}

export function normalizeTipoTurno(value) {
  const cleanValue = clean(value || 'DIA').toUpperCase();
  return TIPOS_TURNO.includes(cleanValue) ? cleanValue : '';
}

export function normalizeEstadoReserva(value) {
  const cleanValue = clean(value || 'Pendiente').toLowerCase();
  const match = ESTADOS_RESERVA.find((estado) => estado.toLowerCase() === cleanValue);
  return match || '';
}

export function normalizeBilletera(value) {
  const cleanValue = clean(value).toUpperCase();
  return BILLETERAS.includes(cleanValue) ? cleanValue : null;
}

export function parseMoney(value, fieldName = 'monto') {
  const errors = [];
  const parsed = parseMoneyValue(value, fieldName, errors, { required: true, allowZero: true });
  throwIfErrors(errors);
  return parsed;
}

export function parseStock(value, fieldName = 'stock') {
  const errors = [];
  const parsed = parseStockValue(value, fieldName, errors);
  throwIfErrors(errors);
  return parsed;
}

export function parseInteger(value, fieldName = 'valor', min = 0) {
  const errors = [];
  const parsed = parseIntegerValue(value, fieldName, errors, { min });
  throwIfErrors(errors);
  return parsed;
}

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function timeToMinutes(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value))) {
    return null;
  }

  const [hours, minutes] = String(value).split(':').map(Number);
  return hours * 60 + minutes;
}

export function normalizeOptional(value) {
  return hasText(value) ? String(value).trim() : null;
}

function validateRequiredText(value, fieldName, errors) {
  if (!hasText(value)) errors.push(`${fieldName} es obligatorio`);
}

function validateClientName(value, fieldName, errors) {
  if (hasText(value) && !NAME_RE.test(String(value).trim())) {
    errors.push(`${fieldName}: El nombre no debe contener numeros.`);
  }
}

function validateCellPhone(value, fieldName, errors) {
  if (hasText(value) && !CELL_PHONE_RE.test(String(value).trim())) {
    errors.push(`${fieldName}: El celular debe tener 9 digitos y empezar con 9.`);
  }
}

function validateDate(value, fieldName, errors) {
  if (!hasText(value)) {
    errors.push(`${fieldName} es obligatorio`);
    return;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    errors.push(`${fieldName} debe tener formato YYYY-MM-DD`);
  }
}

function validateTodayOrFuture(value, fieldName, errors) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return;
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const todayIso = `${year}-${month}-${day}`;
  if (String(value) < todayIso) {
    errors.push(`${fieldName} debe ser fecha actual o futura`);
  }
}

function validateHour(value, fieldName, errors) {
  if (!hasText(value)) {
    errors.push(`${fieldName} es obligatorio`);
    return;
  }

  if (!/^([01]\d|2[0-3]):00$/.test(String(value))) {
    errors.push(`${fieldName} debe ser una hora exacta con formato HH:00`);
  }
}

function parseMoneyValue(value, fieldName, errors, options = {}) {
  const required = options.required ?? true;
  const allowZero = options.allowZero ?? true;

  if (value === null || value === undefined || value === '') {
    if (required) errors.push(`${fieldName} es obligatorio`);
    return 0;
  }

  const text = typeof value === 'number' ? String(value) : String(value).trim();
  if (!MONEY_RE.test(text) || /[eE+-]/.test(text)) {
    errors.push(`${fieldName} debe ser un monto valido con maximo 2 decimales`);
    return 0;
  }

  const parsed = Number(text);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
    errors.push(`${fieldName} debe ser un monto valido`);
    return 0;
  }

  if (parsed < 0) errors.push(`${fieldName} no puede ser negativo`);
  if (!allowZero && parsed <= 0) errors.push(`${fieldName} debe ser mayor a 0`);

  return roundMoney(parsed);
}

function parseStockValue(value, fieldName, errors) {
  return parseIntegerValue(value, fieldName, errors, { min: 0 });
}

function parseIntegerValue(value, fieldName, errors, options = {}) {
  const min = options.min ?? 0;
  if (value === null || value === undefined || value === '') {
    errors.push(`${fieldName} es obligatorio`);
    return 0;
  }

  const text = typeof value === 'number' ? String(value) : String(value).trim();
  if (!/^\d+$/.test(text) || /[eE+-]/.test(text)) {
    errors.push(`${fieldName} debe ser un entero valido`);
    return 0;
  }

  const parsed = Number(text);
  if (!Number.isInteger(parsed) || parsed < min) {
    errors.push(`${fieldName} debe ser un entero mayor o igual a ${min}`);
  }

  return parsed;
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : value === null || value === undefined ? '' : String(value).trim();
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function throwIfErrors(errors) {
  if (errors.length > 0) {
    throw new HttpError(400, 'Datos invalidos', errors);
  }
}
