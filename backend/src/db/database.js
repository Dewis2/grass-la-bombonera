import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultDbPath = path.resolve(__dirname, '../../data/bombonera.sqlite');
const dbPath = path.resolve(process.cwd(), process.env.DB_PATH || defaultDbPath);

let connection;

export async function getDb() {
  if (!connection) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    connection = await open({
      filename: dbPath,
      driver: sqlite3.Database
    });
    await connection.exec('PRAGMA foreign_keys = ON');
  }

  return connection;
}

export async function initDatabase() {
  const db = await getDb();

  await db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      rol TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      celular TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS reservas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER,
      cliente TEXT,
      celular TEXT,
      cliente_nombre TEXT NOT NULL,
      cliente_celular TEXT NOT NULL,
      fecha TEXT NOT NULL,
      hora_inicio TEXT NOT NULL,
      hora_fin TEXT NOT NULL,
      tipo_turno TEXT NOT NULL DEFAULT 'DIA',
      precio_por_hora REAL NOT NULL DEFAULT 30,
      horas_totales REAL NOT NULL DEFAULT 1,
      monto_total REAL NOT NULL DEFAULT 30,
      adelanto_total REAL NOT NULL DEFAULT 0,
      metodo_adelanto TEXT,
      adelanto_efectivo REAL NOT NULL DEFAULT 0,
      adelanto_billetera REAL NOT NULL DEFAULT 0,
      billetera_tipo TEXT,
      saldo_pendiente REAL NOT NULL DEFAULT 30,
      estado TEXT NOT NULL DEFAULT 'Pendiente',
      observacion TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS productos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      categoria TEXT NOT NULL,
      precio REAL NOT NULL DEFAULT 0 CHECK(precio >= 0),
      precio_venta REAL NOT NULL DEFAULT 0 CHECK(precio_venta >= 0),
      stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0),
      stock_minimo INTEGER NOT NULL DEFAULT 5 CHECK(stock_minimo >= 0),
      estado TEXT NOT NULL DEFAULT 'ACTIVO',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS ventas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      tipo_venta TEXT NOT NULL DEFAULT 'PRODUCTOS',
      metodo_pago TEXT NOT NULL,
      total REAL NOT NULL CHECK(total >= 0),
      total_efectivo REAL NOT NULL DEFAULT 0 CHECK(total_efectivo >= 0),
      total_yape REAL NOT NULL DEFAULT 0 CHECK(total_yape >= 0),
      total_plin REAL NOT NULL DEFAULT 0 CHECK(total_plin >= 0),
      observacion TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS detalle_ventas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      venta_id INTEGER NOT NULL,
      producto_id INTEGER,
      producto_nombre TEXT NOT NULL,
      precio_unitario REAL NOT NULL CHECK(precio_unitario >= 0),
      cantidad INTEGER NOT NULL CHECK(cantidad > 0),
      subtotal REAL NOT NULL CHECK(subtotal >= 0),
      FOREIGN KEY (venta_id) REFERENCES ventas(id) ON DELETE CASCADE,
      FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS cochera (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_nombre TEXT,
      cliente_celular TEXT,
      placa TEXT,
      fecha TEXT NOT NULL,
      hora_inicio TEXT,
      hora_fin TEXT,
      monto REAL NOT NULL CHECK(monto >= 0),
      metodo_pago TEXT NOT NULL,
      monto_efectivo REAL NOT NULL DEFAULT 0,
      monto_billetera REAL NOT NULL DEFAULT 0,
      billetera_tipo TEXT,
      observacion TEXT,
      venta_id INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (venta_id) REFERENCES ventas(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS gastos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL,
      concepto TEXT NOT NULL,
      categoria TEXT NOT NULL,
      monto REAL NOT NULL CHECK(monto >= 0),
      metodo_salida TEXT NOT NULL,
      comprobante TEXT NOT NULL DEFAULT 'NO',
      observacion TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await migrateExistingTables(db);
  await seedDatabase(db);
}

async function migrateExistingTables(db) {
  await ensureColumns(db, 'reservas', [
    ['cliente_nombre', 'TEXT'],
    ['cliente_celular', 'TEXT'],
    ['tipo_turno', "TEXT NOT NULL DEFAULT 'DIA'"],
    ['precio_por_hora', 'REAL NOT NULL DEFAULT 30'],
    ['horas_totales', 'REAL NOT NULL DEFAULT 1'],
    ['monto_total', 'REAL NOT NULL DEFAULT 30'],
    ['adelanto_total', 'REAL NOT NULL DEFAULT 0'],
    ['metodo_adelanto', 'TEXT'],
    ['adelanto_efectivo', 'REAL NOT NULL DEFAULT 0'],
    ['adelanto_billetera', 'REAL NOT NULL DEFAULT 0'],
    ['billetera_tipo', 'TEXT'],
    ['saldo_pendiente', 'REAL NOT NULL DEFAULT 30']
  ]);

  await ensureColumns(db, 'productos', [
    ['precio_venta', 'REAL NOT NULL DEFAULT 0'],
    ['stock_minimo', 'INTEGER NOT NULL DEFAULT 5'],
    ['estado', "TEXT NOT NULL DEFAULT 'ACTIVO'"]
  ]);

  await ensureColumns(db, 'ventas', [
    ['tipo_venta', "TEXT NOT NULL DEFAULT 'PRODUCTOS'"],
    ['total_efectivo', 'REAL NOT NULL DEFAULT 0'],
    ['total_yape', 'REAL NOT NULL DEFAULT 0'],
    ['total_plin', 'REAL NOT NULL DEFAULT 0'],
    ['observacion', 'TEXT']
  ]);

  await ensureColumns(db, 'detalle_ventas', [
    ['producto_nombre', 'TEXT']
  ]);

  await db.exec(`
    UPDATE reservas
    SET cliente_nombre = COALESCE(NULLIF(cliente_nombre, ''), cliente, 'Cliente sin nombre'),
        cliente_celular = COALESCE(NULLIF(cliente_celular, ''), celular, '900000000'),
        cliente = COALESCE(NULLIF(cliente, ''), cliente_nombre),
        celular = COALESCE(NULLIF(celular, ''), cliente_celular),
        saldo_pendiente = ROUND(monto_total - adelanto_total, 2)
    WHERE cliente_nombre IS NULL
       OR cliente_celular IS NULL
       OR cliente IS NULL
       OR celular IS NULL;

    UPDATE productos
    SET precio_venta = CASE WHEN precio_venta = 0 THEN precio ELSE precio_venta END,
        precio = CASE WHEN precio = 0 THEN precio_venta ELSE precio END
    WHERE precio_venta = 0 OR precio = 0;

    UPDATE ventas
    SET total_efectivo = CASE WHEN UPPER(metodo_pago) = 'EFECTIVO' THEN total ELSE total_efectivo END,
        total_yape = CASE WHEN UPPER(metodo_pago) = 'YAPE' THEN total ELSE total_yape END,
        total_plin = CASE WHEN UPPER(metodo_pago) = 'PLIN' THEN total ELSE total_plin END
    WHERE total > 0
      AND total_efectivo = 0
      AND total_yape = 0
      AND total_plin = 0;
  `);
}

async function ensureColumns(db, table, columns) {
  const existing = await db.all(`PRAGMA table_info(${table})`);
  const names = new Set(existing.map((column) => column.name));

  for (const [name, definition] of columns) {
    if (!names.has(name)) {
      await db.run(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
    }
  }
}

async function seedDatabase(db) {
  const admin = await db.get('SELECT id FROM usuarios WHERE email = ?', 'admin@bombonera.com');
  if (!admin) {
    const passwordHash = await bcrypt.hash('admin123', 10);
    await db.run(
      'INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES (?, ?, ?, ?)',
      'Administrador',
      'admin@bombonera.com',
      passwordHash,
      'admin'
    );
  }

  const productos = [
    ['Caja de cerveza', 'Bebidas', 65.0, 10, 3],
    ['Agua mineral', 'Bebidas', 2.5, 40, 8],
    ['Gaseosa', 'Bebidas', 8.0, 20, 5],
    ['Papas Lays', 'Snacks', 3.0, 25, 6],
    ['Chizitos', 'Snacks', 2.5, 25, 6],
    ['Snacks varios', 'Snacks', 3.5, 30, 6]
  ];

  for (const [nombre, categoria, precioVenta, stock, stockMinimo] of productos) {
    const exists = await db.get('SELECT id FROM productos WHERE nombre = ?', nombre);
    if (!exists) {
      await db.run(
        `INSERT INTO productos (nombre, categoria, precio, precio_venta, stock, stock_minimo, estado)
         VALUES (?, ?, ?, ?, ?, ?, 'ACTIVO')`,
        nombre,
        categoria,
        precioVenta,
        precioVenta,
        stock,
        stockMinimo
      );
    }
  }
}
