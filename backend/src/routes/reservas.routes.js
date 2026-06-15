import { Router } from 'express';

import { getDb } from '../db/database.js';
import { HttpError } from '../middleware/errors.js';
import { assertValidCobroReserva, assertValidReserva, normalizeOptional, roundMoney } from '../middleware/validation.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const db = await getDb();
    const reservas = await db.all(`
      SELECT id, cliente_id, cliente_nombre, cliente_celular, cliente_nombre AS cliente, cliente_celular AS celular,
             fecha, hora_inicio, hora_fin, tipo_turno, precio_por_hora, horas_totales, monto_total,
             adelanto_total, metodo_adelanto, adelanto_efectivo, adelanto_billetera, billetera_tipo,
             saldo_pendiente, estado, observacion, created_at, updated_at
      FROM reservas
      ORDER BY fecha ASC, hora_inicio ASC, id ASC
    `);

    res.json(reservas);
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const reservaData = assertValidReserva(req.body);
    const db = await getDb();

    await assertNoOverlap(db, reservaData, null);
    const clienteId = await findOrCreateCliente(db, reservaData.cliente_nombre, reservaData.cliente_celular);
    const result = await db.run(
      `INSERT INTO reservas (
         cliente_id, cliente, celular, cliente_nombre, cliente_celular, fecha, hora_inicio, hora_fin,
         tipo_turno, precio_por_hora, horas_totales, monto_total, adelanto_total, metodo_adelanto,
         adelanto_efectivo, adelanto_billetera, billetera_tipo, saldo_pendiente, estado, observacion
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      clienteId,
      reservaData.cliente_nombre,
      reservaData.cliente_celular,
      reservaData.cliente_nombre,
      reservaData.cliente_celular,
      reservaData.fecha,
      reservaData.hora_inicio,
      reservaData.hora_fin,
      reservaData.tipo_turno,
      reservaData.precio_por_hora,
      reservaData.horas_totales,
      reservaData.monto_total,
      reservaData.adelanto_total,
      reservaData.metodo_adelanto,
      reservaData.adelanto_efectivo,
      reservaData.adelanto_billetera,
      reservaData.billetera_tipo,
      reservaData.saldo_pendiente,
      reservaData.estado,
      reservaData.observacion
    );

    res.status(201).json(await getReservaById(db, result.lastID));
  } catch (error) {
    next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const reservaData = assertValidReserva(req.body);
    const db = await getDb();

    const exists = await getReservaById(db, id);
    if (!exists) {
      throw new HttpError(404, 'Reserva no encontrada');
    }

    await assertNoOverlap(db, reservaData, id);
    const clienteId = await findOrCreateCliente(db, reservaData.cliente_nombre, reservaData.cliente_celular);

    await db.run(
      `UPDATE reservas
       SET cliente_id = ?, cliente = ?, celular = ?, cliente_nombre = ?, cliente_celular = ?,
           fecha = ?, hora_inicio = ?, hora_fin = ?, tipo_turno = ?, precio_por_hora = ?,
           horas_totales = ?, monto_total = ?, adelanto_total = ?, metodo_adelanto = ?,
           adelanto_efectivo = ?, adelanto_billetera = ?, billetera_tipo = ?, saldo_pendiente = ?,
           estado = ?, observacion = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      clienteId,
      reservaData.cliente_nombre,
      reservaData.cliente_celular,
      reservaData.cliente_nombre,
      reservaData.cliente_celular,
      reservaData.fecha,
      reservaData.hora_inicio,
      reservaData.hora_fin,
      reservaData.tipo_turno,
      reservaData.precio_por_hora,
      reservaData.horas_totales,
      reservaData.monto_total,
      reservaData.adelanto_total,
      reservaData.metodo_adelanto,
      reservaData.adelanto_efectivo,
      reservaData.adelanto_billetera,
      reservaData.billetera_tipo,
      reservaData.saldo_pendiente,
      reservaData.estado,
      reservaData.observacion,
      id
    );

    res.json(await getReservaById(db, id));
  } catch (error) {
    next(error);
  }
});

router.post('/:id/cobrar', async (req, res, next) => {
  const db = await getDb();

  try {
    const id = Number(req.params.id);
    const reserva = await getReservaById(db, id);
    if (!reserva) {
      throw new HttpError(404, 'Reserva no encontrada');
    }

    if (['Pagada', 'Finalizada'].includes(reserva.estado)) {
      throw new HttpError(400, 'La reserva ya fue cobrada');
    }

    const saldoPendiente = roundMoney(reserva.saldo_pendiente);
    const pago = assertValidCobroReserva(req.body, saldoPendiente);

    await db.exec('BEGIN IMMEDIATE TRANSACTION');

    const ventaResult = await db.run(
      `INSERT INTO ventas (tipo_venta, metodo_pago, total, total_efectivo, total_yape, total_plin, observacion)
       VALUES ('SERVICIO_GRASS', ?, ?, ?, ?, ?, ?)`,
      pago.metodo_pago,
      saldoPendiente,
      pago.total_efectivo,
      pago.total_yape,
      pago.total_plin,
      pago.observacion || `Cobro de saldo de reserva ${id}`
    );

    await db.run(
      `INSERT INTO detalle_ventas (venta_id, producto_id, producto_nombre, precio_unitario, cantidad, subtotal)
       VALUES (?, NULL, ?, ?, 1, ?)`,
      ventaResult.lastID,
      `Alquiler de cancha - reserva ${id}`,
      saldoPendiente,
      saldoPendiente
    );

    await db.run(
      `UPDATE reservas
       SET saldo_pendiente = 0, estado = 'Pagada', updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      id
    );

    await db.exec('COMMIT');

    res.status(201).json({
      reserva: await getReservaById(db, id),
      venta: await getVentaById(db, ventaResult.lastID)
    });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    const result = await db.run('DELETE FROM reservas WHERE id = ?', id);

    if (result.changes === 0) {
      throw new HttpError(404, 'Reserva no encontrada');
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

async function assertNoOverlap(db, reserva, idToIgnore) {
  const overlap = await db.get(
    `SELECT id
     FROM reservas
     WHERE fecha = ?
       AND estado NOT IN ('Cancelada')
       AND (? IS NULL OR id <> ?)
       AND hora_inicio < ?
       AND hora_fin > ?
     LIMIT 1`,
    reserva.fecha,
    idToIgnore,
    idToIgnore,
    reserva.hora_fin,
    reserva.hora_inicio
  );

  if (overlap) {
    throw new HttpError(400, 'Ya existe una reserva cruzada en la misma fecha y horario');
  }
}

async function getReservaById(db, id) {
  return db.get(
    `SELECT id, cliente_id, cliente_nombre, cliente_celular, cliente_nombre AS cliente, cliente_celular AS celular,
            fecha, hora_inicio, hora_fin, tipo_turno, precio_por_hora, horas_totales, monto_total,
            adelanto_total, metodo_adelanto, adelanto_efectivo, adelanto_billetera, billetera_tipo,
            saldo_pendiente, estado, observacion, created_at, updated_at
     FROM reservas
     WHERE id = ?`,
    id
  );
}

async function getVentaById(db, id) {
  const venta = await db.get(
    `SELECT id, fecha, tipo_venta, metodo_pago, total, total_efectivo, total_yape, total_plin, observacion, created_at
     FROM ventas
     WHERE id = ?`,
    id
  );

  if (!venta) return null;
  venta.detalles = await db.all(
    `SELECT id, venta_id, producto_id, producto_nombre, precio_unitario, cantidad, subtotal
     FROM detalle_ventas
     WHERE venta_id = ?`,
    id
  );
  return venta;
}

async function findOrCreateCliente(db, nombre, celular) {
  const cleanNombre = nombre.trim();
  const cleanCelular = celular.trim();
  const existing = await db.get('SELECT id FROM clientes WHERE celular = ?', cleanCelular);

  if (existing) {
    await db.run('UPDATE clientes SET nombre = ? WHERE id = ?', cleanNombre, existing.id);
    return existing.id;
  }

  const result = await db.run(
    'INSERT INTO clientes (nombre, celular) VALUES (?, ?)',
    cleanNombre,
    cleanCelular
  );
  return result.lastID;
}

export default router;
