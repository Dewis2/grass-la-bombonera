import { initDatabase } from './db/database.js';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 3000);

async function startServer() {
  await initDatabase();

  const app = createApp();
  app.listen(port, () => {
    console.log(`API La Bombonera escuchando en http://localhost:${port}`);
  });
}

startServer().catch((error) => {
  console.error('No se pudo iniciar el servidor:', error);
  process.exit(1);
});
