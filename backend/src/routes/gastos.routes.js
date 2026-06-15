import { Router } from 'express';

import { getDb } from '../db/database.js';
import { HttpError } from '../middleware/errors.js';
import { assertValidGasto } from '../middleware/validation.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const db = await getDb();
    const gastos = await db.all(`
      SELECT id, fecha, concepto, categoria, monto, metodo_salida, comprobante, observacion, created_at
      FROM gastos
      ORDER BY fecha DESC, id DESC
      LIMIT 100
    `);

    res.json(gastos);
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const gasto = assertValidGasto(req.body);
    const db = await getDb();
    const result = await db.run(
      `INSERT INTO gastos (fecha, concepto, categoria, monto, metodo_salida, comprobante, observacion)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      gasto.fecha,
      gasto.concepto,
      gasto.categoria,
      gasto.monto,
      gasto.metodo_salida,
      gasto.comprobante,
      gasto.observacion
    );

    res.status(201).json(await getGastoById(db, result.lastID));
  } catch (error) {
    next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const gasto = assertValidGasto(req.body);
    const db = await getDb();
    const exists = await getGastoById(db, id);

    if (!exists) {
      throw new HttpError(404, 'Gasto no encontrado');
    }

    await db.run(
      `UPDATE gastos
       SET fecha = ?, concepto = ?, categoria = ?, monto = ?, metodo_salida = ?,
           comprobante = ?, observacion = ?
       WHERE id = ?`,
      gasto.fecha,
      gasto.concepto,
      gasto.categoria,
      gasto.monto,
      gasto.metodo_salida,
      gasto.comprobante,
      gasto.observacion,
      id
    );

    res.json(await getGastoById(db, id));
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    const result = await db.run('DELETE FROM gastos WHERE id = ?', id);

    if (result.changes === 0) {
      throw new HttpError(404, 'Gasto no encontrado');
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

async function getGastoById(db, id) {
  return db.get(
    `SELECT id, fecha, concepto, categoria, monto, metodo_salida, comprobante, observacion, created_at
     FROM gastos
     WHERE id = ?`,
    id
  );
}

export default router;
