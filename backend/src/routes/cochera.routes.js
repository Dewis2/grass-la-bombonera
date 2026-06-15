import { Router } from 'express';

import { getDb } from '../db/database.js';
import { assertValidCochera } from '../middleware/validation.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const db = await getDb();
    const registros = await db.all(`
      SELECT id, cliente_nombre, cliente_celular, placa, fecha, hora_inicio, hora_fin, monto,
             metodo_pago, monto_efectivo, monto_billetera, billetera_tipo, observacion, venta_id, created_at
      FROM cochera
      ORDER BY fecha DESC, id DESC
      LIMIT 80
    `);

    res.json(registros);
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  const db = await getDb();

  try {
    const cochera = assertValidCochera(req.body);

    await db.exec('BEGIN IMMEDIATE TRANSACTION');

    const ventaResult = await db.run(
      `INSERT INTO ventas (tipo_venta, metodo_pago, total, total_efectivo, total_yape, total_plin, observacion)
       VALUES ('COCHERA', ?, ?, ?, ?, ?, ?)`,
      cochera.metodo_pago,
      cochera.monto,
      cochera.monto_efectivo,
      cochera.total_yape,
      cochera.total_plin,
      cochera.observacion || `Cobro de cochera ${cochera.placa || ''}`.trim()
    );

    await db.run(
      `INSERT INTO detalle_ventas (venta_id, producto_id, producto_nombre, precio_unitario, cantidad, subtotal)
       VALUES (?, NULL, 'Cochera', ?, 1, ?)`,
      ventaResult.lastID,
      cochera.monto,
      cochera.monto
    );

    const cocheraResult = await db.run(
      `INSERT INTO cochera (
         cliente_nombre, cliente_celular, placa, fecha, hora_inicio, hora_fin, monto, metodo_pago,
         monto_efectivo, monto_billetera, billetera_tipo, observacion, venta_id
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      cochera.cliente_nombre,
      cochera.cliente_celular,
      cochera.placa,
      cochera.fecha,
      cochera.hora_inicio,
      cochera.hora_fin,
      cochera.monto,
      cochera.metodo_pago,
      cochera.monto_efectivo,
      cochera.monto_billetera,
      cochera.billetera_tipo,
      cochera.observacion,
      ventaResult.lastID
    );

    await db.exec('COMMIT');

    res.status(201).json(await getCocheraById(db, cocheraResult.lastID));
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    next(error);
  }
});

async function getCocheraById(db, id) {
  return db.get(
    `SELECT id, cliente_nombre, cliente_celular, placa, fecha, hora_inicio, hora_fin, monto,
            metodo_pago, monto_efectivo, monto_billetera, billetera_tipo, observacion, venta_id, created_at
     FROM cochera
     WHERE id = ?`,
    id
  );
}

export default router;
