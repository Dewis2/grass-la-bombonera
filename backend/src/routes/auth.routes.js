import bcrypt from 'bcryptjs';
import { Router } from 'express';

import { getDb } from '../db/database.js';
import { HttpError } from '../middleware/errors.js';
import { requireText } from '../middleware/validation.js';

const router = Router();

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    requireText(email, 'email');
    requireText(password, 'password');

    const db = await getDb();
    const user = await db.get('SELECT * FROM usuarios WHERE email = ?', email);
    const passwordOk = user ? await bcrypt.compare(password, user.password_hash) : false;

    if (!user || !passwordOk) {
      throw new HttpError(401, 'Credenciales invalidas');
    }

    res.json({
      message: 'Login correcto',
      token: `demo-token-${user.id}`,
      user: {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
