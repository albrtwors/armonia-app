# Armonía — Backend

API REST con Node.js + Express + TypeScript, Turso (libSQL) y Drizzle ORM.

## Variables de entorno

Copia `.env.example` a `.env` y ajusta:

| Variable | Descripción |
| --- | --- |
| `PORT` | Puerto HTTP (default `4000`) |
| `NODE_ENV` | `development` o `production` (afecta cookie y CORS) |
| `CORS_ORIGIN` | Origen(es) permitidos, separados por coma |
| `JWT_SECRET` | Secreto para firmar tokens (7 días) |
| `TURSO_DATABASE_URL` | `libsql://...` o `file:./data/armonia.db` (default) |
| `TURSO_AUTH_TOKEN` | Token de Turso (solo para URLs remotas) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | SMTP con Google App Password |
| `SMTP_USER`, `SMTP_APP_PASSWORD`, `MAIL_FROM_NAME` | Remitente del correo de recuperación |

Si SMTP no está configurado, el código de recuperación se imprime en consola en desarrollo y la petición no falla.

## Comandos

```bash
npm install
npm run generate   # crea migraciones en ./drizzle desde src/db/schema.ts
npm run migrate    # aplica migraciones
npm run dev        # tsx watch
npm run typecheck  # tsc --noEmit
npm run build      # compila a dist/
npm start          # node dist/index.js
```

## Contrato API

Base: `/api`. Errores: `{ "error": string }` con el status adecuado. Autenticación: cookie httpOnly `armonia_token` o `Authorization: Bearer <token>`.

| Método | Ruta | Respuesta | Auth |
| --- | --- | --- | --- |
| GET | `/health` | `{status}` | no |
| POST | `/auth/register` | 201 `{user}` | no |
| POST | `/auth/login` | 200 `{user, token}` + cookie | no |
| POST | `/auth/logout` | `{message}` + limpia cookie | sí |
| GET | `/auth/me` | `{user}` | sí |
| POST | `/auth/forgot-password` | `{message}` | no |
| POST | `/auth/reset-password` | `{message}` | no |
| GET | `/users/:id/avatar` | binario con cache inmutable | no |
| PATCH | `/users/me` | `{user}` | sí |
| POST | `/users/me/avatar` | `{user}` (multipart `avatar`) | sí |
| GET | `/songs?query=&genres=&authors=` | `{songs}` con `authors: string[]`, `genres: string[]` y `versionCount` | sí |
| POST | `/songs` | 201 `{song}` (requiere `artist` o `authors`; acepta `authors`/`genres` como `string[]`) | sí |
| GET | `/songs/:id` | `{song, versions, presets}` | sí |
| PATCH | `/songs/:id` | `{song}` | sí |
| DELETE | `/songs/:id` | `{message}` | sí |
| GET | `/songs/:id/pdf?versionId=&offset=` | `application/pdf` (adjunto, `offset` -12..12) | sí |
| GET | `/songs/:id/comments` | `{comments}` ordenados por `createdAt` | sí |
| POST | `/songs/:id/comments` | 201 `{comment}` (`body` 1..2000) | sí |
| POST | `/songs/:id/versions` | 201 `{version}` | sí |
| PATCH | `/versions/:id` | `{version}` | sí |
| DELETE | `/versions/:id` | `{message}` | sí |
| POST | `/songs/:id/presets` | 201 `{preset}` | sí |
| DELETE | `/presets/:id` | `{message}` | sí |
| GET | `/songbooks?query=&from=&to=&date=` | `{songbooks}` con `date: string\|null` y `songCount` | sí |
| POST | `/songbooks` | 201 `{songbook}` (acepta `date: YYYY-MM-DD\|null`) | sí |
| GET | `/songbooks/:id` | `{songbook, songs}` | sí |
| PATCH | `/songbooks/:id` | `{songbook}` | sí |
| DELETE | `/songbooks/:id` | `{message}` | sí |
| GET | `/songbooks/:id/comments` | `{comments}` | sí |
| POST | `/songbooks/:id/comments` | 201 `{comment}` (`body` 1..2000) | sí |
| DELETE | `/comments/:id` | `{message}` (cualquier usuario autenticado) | sí |
| POST | `/songbooks/:id/songs` | 201 `{entry}` | sí |
| PATCH | `/songbooks/:id/songs/:songId` | `{entry}` | sí |
| DELETE | `/songbooks/:id/songs/:songId` | `{message}` | sí |
| PATCH | `/songbooks/:id/order` | `{songs}` | sí |

Notas:

- `contentJson` se envía como objeto y se almacena como string JSON (los clientes lo parsean). Formato actual: `{version?:2, paragraphs:[{id,title,text,repetitions,chords:[{id,chord,line,index}],repeatChords?:{'0':[...]}}]}`. El contenido legacy `{lines:[...]}` se convierte automáticamente a un párrafo `Estrofa` con una repetición. Los acordes se transponen en el PDF con `offset` (-12..12), conservando sufijos y bajo slash.
- `authors` y `genres` se guardan como JSON en la BD pero se devuelven como `string[]`, recortados, sin vacíos ni duplicados case-insensitive. En `GET /songs`, `genres` y `authors` aceptan listas separadas por coma (URL-encoded): OR dentro de cada lista, AND entre listas y `query`, comparando contra el JSON con comillas.
- `date` de cancionero es `YYYY-MM-DD` o `null` ( UTC 00:00 ), se devuelve en el mismo formato. En `GET /songbooks`, `from`/`to` son inclusivos y `date` filtra una fecha exacta; el orden es por fecha ascendente con nulos al final y luego título.
- Los comentarios son colaborativos: cualquier usuario autenticado puede borrar cualquiera. Se serializan como `{id,targetType,targetId,userId,userName,body,createdAt}` y el router también está montado en `/api/comments`.
- Las canciones, versiones, presets y cancioneros son colaborativos: cualquier usuario autenticado puede editarlos o borrarlos. El avatar se procesa con Sharp (máx. 256×256, webp salvo JPEG/PNG pequeños) y la URL devuelta incluye una versión hash para poder usar caché inmutable.

La migración `0001_tidy_corsair.sql` añade columnas con defaults (`authors`, `genres`) para no perder datos y crea la tabla `comments` con índice por `(target_type, target_id)`.
