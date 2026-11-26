import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { describeZodError, HttpError } from '../lib/http.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) return;

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({ error: describeZodError(err) });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'JSON inválido' });
    return;
  }

  if (err?.name === 'MulterError') {
    res.status(400).json({ error: err.message || 'Archivo inválido' });
    return;
  }

  if (
    err?.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    err?.code === 'SQLITE_CONSTRAINT_PRIMARYKEY' ||
    err?.code === 'SQLITE_CONSTRAINT'
  ) {
    res.status(409).json({ error: 'Ya existe un registro con esos datos' });
    return;
  }

  console.error('[Armonía] Error no controlado:', err);
  res.status(500).json({ error: 'Error interno del servidor' });
};
