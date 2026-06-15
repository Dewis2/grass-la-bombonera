import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import morgan from 'morgan';

import authRoutes from './routes/auth.routes.js';
import cocheraRoutes from './routes/cochera.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import gastosRoutes from './routes/gastos.routes.js';
import productosRoutes from './routes/productos.routes.js';
import reservasRoutes from './routes/reservas.routes.js';
import ventasRoutes from './routes/ventas.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';

dotenv.config();

export function createApp() {
  const app = express();
  const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:4200';

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || origin === allowedOrigin) {
          callback(null, true);
          return;
        }

        callback(new Error('Origen no permitido por CORS'));
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization']
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'Grass Sintetico La Bombonera' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/reservas', reservasRoutes);
  app.use('/api/productos', productosRoutes);
  app.use('/api/ventas', ventasRoutes);
  app.use('/api/cochera', cocheraRoutes);
  app.use('/api/gastos', gastosRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
