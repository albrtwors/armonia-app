import 'dotenv/config';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { errorHandler } from './middleware/error.js';
import authRouter from './routes/auth.js';
import { commentDeleteRouter, commentsRouter } from './routes/comments.js';
import { presetsRouter, songsRouter, versionsRouter } from './routes/songs.js';
import songbooksRouter from './routes/songbooks.js';
import usersRouter from './routes/users.js';

const app = express();

const configuredOrigins = process.env.CORS_ORIGIN?.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const corsOrigin =
  configuredOrigins && configuredOrigins.length
    ? configuredOrigins.length === 1
      ? configuredOrigins[0]!
      : configuredOrigins
    : 'http://localhost:3000';

app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '12mb' }));
app.use(cookieParser());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'armonia', time: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/songs', songsRouter);
app.use('/api/versions', versionsRouter);
app.use('/api/presets', presetsRouter);
app.use('/api/songbooks', songbooksRouter);
app.use('/api', commentsRouter);
app.use('/api/comments', commentDeleteRouter);

app.use(errorHandler);

const port = Number(process.env.PORT ?? 4000);
app.listen(port, '0.0.0.0', () => {
  console.log(`[Armonía] API escuchando en http://localhost:${port}`);
});
