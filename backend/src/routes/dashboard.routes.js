import { Router } from 'express';

import { getDb } from '../db/database.js';
import { roundMoney } from '../middleware/validation.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const range = getDateRange(req.query);

    const ventas = await db.get(
      `SELECT COALESCE(SUM(total), 0) AS total_ventas,
              COALESCE(SUM(total_efectivo), 0) AS total_efectivo,
              COALESCE(SUM(total_yape), 0) AS total_yape,
              COALESCE(SUM(total_plin), 0) AS total_plin,
              COALESCE(SUM(CASE WHEN tipo_venta = 'COCHERA' THEN total ELSE 0 END), 0) AS total_cochera,
              COALESCE(SUM(CASE WHEN tipo_venta = 'SERVICIO_GRASS' THEN total ELSE 0 END), 0) AS total_alquiler_cobrado,
              COALESCE(SUM(CASE WHEN tipo_venta = 'PRODUCTOS' THEN total ELSE 0 END), 0) AS total_productos
       FROM ventas
       WHERE date(fecha) BETWEEN ? AND ?`,
      range.desde,
      range.hasta
    );

    const adelantos = await db.get(
      `SELECT COALESCE(SUM(adelanto_total), 0) AS total_adelantos,
              COALESCE(SUM(adelanto_efectivo), 0) AS adelanto_efectivo,
              COALESCE(SUM(CASE WHEN billetera_tipo = 'YAPE' THEN adelanto_billetera ELSE 0 END), 0) AS adelanto_yape,
              COALESCE(SUM(CASE WHEN billetera_tipo = 'PLIN' THEN adelanto_billetera ELSE 0 END), 0) AS adelanto_plin
       FROM reservas
       WHERE adelanto_total > 0
         AND date(created_at) BETWEEN ? AND ?`,
      range.desde,
      range.hasta
    );

    const gastos = await db.get(
      `SELECT COALESCE(SUM(monto), 0) AS total_gastos,
              COALESCE(SUM(CASE WHEN metodo_salida = 'EFECTIVO' THEN monto ELSE 0 END), 0) AS gastos_efectivo,
              COALESCE(SUM(CASE WHEN metodo_salida = 'YAPE' THEN monto ELSE 0 END), 0) AS gastos_yape,
              COALESCE(SUM(CASE WHEN metodo_salida = 'PLIN' THEN monto ELSE 0 END), 0) AS gastos_plin
       FROM gastos
       WHERE date(fecha) BETWEEN ? AND ?`,
      range.desde,
      range.hasta
    );

    const gastosPorCategoria = await db.all(
      `SELECT categoria, COALESCE(SUM(monto), 0) AS total
       FROM gastos
       WHERE date(fecha) BETWEEN ? AND ?
       GROUP BY categoria
       ORDER BY categoria ASC`,
      range.desde,
      range.hasta
    );

    const reservas = await db.get(
      `SELECT COUNT(*) AS total_reservas,
              COALESCE(SUM(CASE WHEN estado = 'Pendiente' THEN 1 ELSE 0 END), 0) AS reservas_pendientes,
              COALESCE(SUM(CASE WHEN estado = 'Confirmada' THEN 1 ELSE 0 END), 0) AS reservas_confirmadas
       FROM reservas
       WHERE date(fecha) BETWEEN ? AND ?`,
      range.desde,
      range.hasta
    );

    const productos = await db.get('SELECT COUNT(*) AS total FROM productos');
    const stockBajo = await db.all(`
      SELECT id, nombre, categoria, precio_venta, precio_venta AS precio, stock, stock_minimo, estado
      FROM productos
      WHERE estado = 'ACTIVO' AND stock <= stock_minimo
      ORDER BY stock ASC, nombre ASC
    `);

    const totalEfectivo = roundMoney(Number(ventas.total_efectivo) + Number(adelantos.adelanto_efectivo));
    const totalYape = roundMoney(Number(ventas.total_yape) + Number(adelantos.adelanto_yape));
    const totalPlin = roundMoney(Number(ventas.total_plin) + Number(adelantos.adelanto_plin));
    const totalIngresos = roundMoney(totalEfectivo + totalYape + totalPlin);
    const totalGastos = roundMoney(Number(gastos.total_gastos));
    const totalAlquiler = roundMoney(Number(ventas.total_alquiler_cobrado) + Number(adelantos.total_adelantos));
    const cajaEfectivo = roundMoney(totalEfectivo - Number(gastos.gastos_efectivo));

    res.json({
      rango: range,
      cantidad_reservas: Number(reservas.total_reservas || 0),
      cantidad_productos: Number(productos.total || 0),
      total_ventas: roundMoney(Number(ventas.total_ventas || 0)),
      productos_stock_bajo: stockBajo,
      total_ventas_dia: roundMoney(Number(ventas.total_ventas || 0)),
      total_ingresos: totalIngresos,
      total_efectivo: totalEfectivo,
      total_yape: totalYape,
      total_plin: totalPlin,
      total_gastos: totalGastos,
      gastos_efectivo: roundMoney(Number(gastos.gastos_efectivo || 0)),
      gastos_yape: roundMoney(Number(gastos.gastos_yape || 0)),
      gastos_plin: roundMoney(Number(gastos.gastos_plin || 0)),
      caja_estimada_efectivo: cajaEfectivo,
      total_reservas_dia: Number(reservas.total_reservas || 0),
      reservas_pendientes: Number(reservas.reservas_pendientes || 0),
      reservas_confirmadas: Number(reservas.reservas_confirmadas || 0),
      total_cochera: roundMoney(Number(ventas.total_cochera || 0)),
      total_alquiler_cancha: totalAlquiler,
      total_venta_productos: roundMoney(Number(ventas.total_productos || 0)),
      utilidad_estimada: roundMoney(totalIngresos - totalGastos),
      total_gastos_por_categoria: gastosPorCategoria.map((item) => ({
        categoria: item.categoria,
        total: roundMoney(Number(item.total || 0))
      }))
    });
  } catch (error) {
    next(error);
  }
});

function getDateRange(query) {
  const today = startOfDay(new Date());
  const filtro = String(query.filtro || query.filter || 'hoy').toLowerCase();

  if (filtro === 'rango' && isIsoDate(query.desde) && isIsoDate(query.hasta)) {
    return { filtro: 'rango', desde: String(query.desde), hasta: String(query.hasta) };
  }

  if (filtro === 'semana') {
    const day = today.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const start = addDays(today, diffToMonday);
    const end = addDays(start, 6);
    return { filtro: 'semana', desde: formatDate(start), hasta: formatDate(end) };
  }

  if (filtro === 'mes') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    return { filtro: 'mes', desde: formatDate(start), hasta: formatDate(end) };
  }

  return { filtro: 'hoy', desde: formatDate(today), hasta: formatDate(today) };
}

function isIsoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default router;
