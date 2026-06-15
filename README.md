# Sistema Web de Gestion de Reservas y Ventas para el Grass Sintetico La Bombonera

Proyecto academico full stack para un grass sintetico ubicado en El Tambo, Huancayo. Administra reservas de cancha, adelantos, cobro de alquiler, ventas de bebidas/snacks, cochera, gastos de caja e inventario basico.

## Tecnologias

- Frontend: Angular 21, rutas protegidas, servicios HTTP y formularios reactivos.
- Backend: Node.js, Express 5 y API REST.
- Base de datos: SQLite local.
- Seguridad basica: bcrypt, CORS controlado, validaciones en frontend/backend y consultas parametrizadas.
- Diseno: Bootstrap 5 y CSS responsive.

## Estructura

```text
grass-la-bombonera/
  backend/
    src/
      db/database.js
      middleware/
      routes/
      app.js
      server.js
    data/
  frontend/
    src/app/
      components/
      guards/
      models/
      pages/
      services/
      shared/
```

## Usuario administrador

```text
email: admin@bombonera.com
password: admin123
```

La contrasena se registra con bcrypt al inicializar SQLite.

## Instalacion

```bash
cd outputs/grass-la-bombonera
npm run install:all
```

## Ejecucion

Backend:

```bash
cd backend
npm run dev
```

Frontend:

```bash
cd frontend
npm start
```

URLs:

```text
API: http://localhost:3000/api
Frontend: http://localhost:4200
SQLite: backend/data/bombonera.sqlite
```

## Variables de entorno

Puedes copiar `backend/.env.example` como `backend/.env`:

```text
PORT=3000
FRONTEND_URL=http://localhost:4200
DB_PATH=./data/bombonera.sqlite
```

## Modulos implementados

- Inicio y login.
- Dashboard con filtros: hoy, semana, mes y rango personalizado.
- Reservas con vista lista y calendario semanal.
- Calculo de alquiler: DIA S/ 30.00 por hora, NOCHE S/ 40.00 por hora.
- Adelantos de reserva en EFECTIVO, YAPE, PLIN o MIXTO.
- Cobro de saldo de reserva como venta tipo `SERVICIO_GRASS`.
- Productos con precio de venta, stock, stock minimo y estado.
- Ventas multiproducto con descuento automatico de stock.
- Cochera registrada como venta tipo `COCHERA`.
- Gastos de caja con categorias y metodo de salida.
- Comprobante simulado en ventas: subtotal, IGV 18% y total.

Nota: el comprobante es simulado para fines academicos. No tiene validez tributaria.

## Reglas de pago

Metodos permitidos:

- `EFECTIVO`
- `YAPE`
- `PLIN`
- `MIXTO`

Si el metodo es `MIXTO`, se solicita:

- `monto_efectivo`
- `monto_billetera`
- `billetera_tipo`: `YAPE` o `PLIN`

El backend valida que `monto_efectivo + monto_billetera` sea igual al total a pagar.

## Validaciones principales

- Celular: exactamente 9 digitos y empieza con 9.
- Nombre: letras y espacios; no acepta numeros.
- Montos: no aceptan `e`, `E`, `+`, `-`, negativos, NaN, Infinity ni mas de 2 decimales.
- Stock: entero mayor o igual a 0.
- Horarios de reserva: formato `HH:00`, hora fin mayor que hora inicio.
- Reservas: fecha actual o futura y sin cruces de horario.
- Venta: no permite vender mas unidades que el stock disponible.

## Endpoints

```text
POST   /api/auth/login
GET    /api/reservas
POST   /api/reservas
PUT    /api/reservas/:id
DELETE /api/reservas/:id
POST   /api/reservas/:id/cobrar
GET    /api/productos
POST   /api/productos
PUT    /api/productos/:id
DELETE /api/productos/:id
GET    /api/ventas
POST   /api/ventas
GET    /api/cochera
POST   /api/cochera
GET    /api/gastos
POST   /api/gastos
PUT    /api/gastos/:id
DELETE /api/gastos/:id
GET    /api/dashboard
```

## Datos iniciales

Al iniciar el backend por primera vez se crean:

- Usuario administrador.
- Productos:
  - Caja de cerveza
  - Agua mineral
  - Gaseosa
  - Papas Lays
  - Chizitos
  - Snacks varios

## Pruebas manuales sugeridas

Reservas:

- Registrar reserva con celular valido: `987654321`.
- Intentar celular invalido: `123456789`; debe fallar.
- Intentar celular con menos de 9 digitos; debe fallar.
- Intentar nombre con numeros: `Carlos123`; debe fallar.
- Registrar reserva de dia y validar S/ 30 por hora.
- Registrar reserva de noche y validar S/ 40 por hora.
- Registrar reserva sin adelanto.
- Registrar reserva con adelanto en efectivo.
- Registrar reserva con adelanto mixto.
- Intentar reserva cruzada; debe fallar.

Ventas:

- Registrar venta en efectivo.
- Registrar venta por Yape.
- Registrar venta por Plin.
- Registrar venta mixta.
- Intentar pago mixto donde efectivo + billetera no coincide con total; debe fallar.
- Intentar escribir `1e5` como precio o monto; debe bloquearse o fallar.
- Intentar precio negativo; debe fallar.
- Verificar descuento de stock.

Cochera:

- Registrar cobro de cochera en efectivo.
- Registrar cobro de cochera por Yape.
- Registrar cochera con pago mixto.

Gastos:

- Registrar gasto de snacks.
- Registrar gasto de mantenimiento.
- Verificar que gastos en efectivo resten caja estimada.

Dashboard:

- Verificar total de ingresos.
- Verificar total efectivo.
- Verificar total Yape.
- Verificar total Plin.
- Verificar gastos.
- Verificar utilidad estimada.

## Compilacion

```bash
cd frontend
npm run build
```
