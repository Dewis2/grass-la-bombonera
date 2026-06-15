import { Router } from 'express';

import { getDb } from '../db/database.js';
import { HttpError } from '../middleware/errors.js';
import { assertValidProducto } from '../middleware/validation.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const db = await getDb();
    const productos = await db.all(`
      SELECT id, nombre, categoria, precio_venta, precio_venta AS precio, stock, stock_minimo, estado, created_at, updated_at
      FROM productos
      ORDER BY nombre ASC
    `);

    res.json(productos);
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const producto = assertValidProducto(req.body);
    const db = await getDb();
    const result = await db.run(
      `INSERT INTO productos (nombre, categoria, precio, precio_venta, stock, stock_minimo, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      producto.nombre,
      producto.categoria,
      producto.precio_venta,
      producto.precio_venta,
      producto.stock,
      producto.stock_minimo,
      producto.estado
    );

    res.status(201).json(await getProductoById(db, result.lastID));
  } catch (error) {
    next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const producto = assertValidProducto(req.body);
    const id = Number(req.params.id);
    const db = await getDb();
    const exists = await getProductoById(db, id);

    if (!exists) {
      throw new HttpError(404, 'Producto no encontrado');
    }

    await db.run(
      `UPDATE productos
       SET nombre = ?, categoria = ?, precio = ?, precio_venta = ?, stock = ?,
           stock_minimo = ?, estado = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      producto.nombre,
      producto.categoria,
      producto.precio_venta,
      producto.precio_venta,
      producto.stock,
      producto.stock_minimo,
      producto.estado,
      id
    );

    res.json(await getProductoById(db, id));
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    const result = await db.run('DELETE FROM productos WHERE id = ?', id);

    if (result.changes === 0) {
      throw new HttpError(404, 'Producto no encontrado');
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

async function getProductoById(db, id) {
  return db.get(
    `SELECT id, nombre, categoria, precio_venta, precio_venta AS precio, stock, stock_minimo, estado, created_at, updated_at
     FROM productos
     WHERE id = ?`,
    id
  );
}

export default router;
