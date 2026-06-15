import { Router } from 'express';

import { getDb } from '../db/database.js';
import { HttpError } from '../middleware/errors.js';
import { assertValidVenta, roundMoney, validatePaymentForTotal } from '../middleware/validation.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const db = await getDb();
    const ventas = await db.all(`
      SELECT id, fecha, tipo_venta, metodo_pago, total, total_efectivo, total_yape, total_plin, observacion, created_at
      FROM ventas
      ORDER BY id DESC
      LIMIT 80
    `);

    for (const venta of ventas) {
      venta.detalles = await getDetallesByVentaId(db, venta.id);
    }

    res.json(ventas);
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  const db = await getDb();

  try {
    const ventaData = assertValidVenta(req.body);
    const mergedItems = mergeItems(ventaData.items);

    await db.exec('BEGIN IMMEDIATE TRANSACTION');

    const detalles = [];
    let total = 0;

    for (const item of mergedItems) {
      const producto = await db.get(
        `SELECT id, nombre, precio_venta, stock, estado
         FROM productos
         WHERE id = ?`,
        item.producto_id
      );

      if (!producto || producto.estado !== 'ACTIVO') {
        throw new HttpError(404, `Producto no disponible: ${item.producto_id}`);
      }

      if (producto.stock < item.cantidad) {
        throw new HttpError(400, `Stock insuficiente para ${producto.nombre}. Stock actual: ${producto.stock}`);
      }

      const subtotal = roundMoney(producto.precio_venta * item.cantidad);
      total = roundMoney(total + subtotal);
      detalles.push({
        producto_id: producto.id,
        producto_nombre: producto.nombre,
        precio_unitario: producto.precio_venta,
        cantidad: item.cantidad,
        subtotal
      });
    }

    const pago = validatePaymentForTotal(ventaData, total, 'venta de productos');
    const ventaResult = await db.run(
      `INSERT INTO ventas (tipo_venta, metodo_pago, total, total_efectivo, total_yape, total_plin, observacion)
       VALUES ('PRODUCTOS', ?, ?, ?, ?, ?, ?)`,
      pago.metodo_pago,
      total,
      pago.total_efectivo,
      pago.total_yape,
      pago.total_plin,
      ventaData.observacion
    );

    for (const detalle of detalles) {
      await db.run(
        `INSERT INTO detalle_ventas (venta_id, producto_id, producto_nombre, precio_unitario, cantidad, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        ventaResult.lastID,
        detalle.producto_id,
        detalle.producto_nombre,
        detalle.precio_unitario,
        detalle.cantidad,
        detalle.subtotal
      );

      await db.run(
        'UPDATE productos SET stock = stock - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        detalle.cantidad,
        detalle.producto_id
      );
    }

    await db.exec('COMMIT');

    res.status(201).json(await getVentaById(db, ventaResult.lastID));
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    next(error);
  }
});

async function getVentaById(db, id) {
  const venta = await db.get(
    `SELECT id, fecha, tipo_venta, metodo_pago, total, total_efectivo, total_yape, total_plin, observacion, created_at
     FROM ventas
     WHERE id = ?`,
    id
  );

  if (!venta) {
    return null;
  }

  venta.detalles = await getDetallesByVentaId(db, venta.id);
  return venta;
}

async function getDetallesByVentaId(db, ventaId) {
  return db.all(
    `SELECT id, venta_id, producto_id, producto_nombre, precio_unitario, cantidad, subtotal
     FROM detalle_ventas
     WHERE venta_id = ?
     ORDER BY id ASC`,
    ventaId
  );
}

function mergeItems(items) {
  const grouped = new Map();
  for (const item of items) {
    grouped.set(item.producto_id, (grouped.get(item.producto_id) || 0) + item.cantidad);
  }

  return [...grouped.entries()].map(([producto_id, cantidad]) => ({ producto_id, cantidad }));
}

export default router;
