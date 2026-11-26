# Armonía

Monorepo con tres proyectos independientes:

| Carpeta | Tecnología | Descripción |
| --- | --- | --- |
| `backend/` | Express + TypeScript + Turso/Drizzle | API REST, auth, canciones con autores/géneros, versiones, presets, cancioneros con fecha, comentarios, avatares, correo y PDF |
| `web/` | Next.js App Router + Tailwind | Cliente web oscuro con editor por párrafos/repeticiones, preview, filtros, PDF, comentarios y armonizador |
| `mobile/` | Expo Router + NativeWind | App móvil con las mismas 4 pestañas, editor táctil por párrafos, filtros, PDF y comentarios |

## Requisitos

- Node.js 20+ y npm
- Cuenta de Turso (o SQLite local con `file:./data/armonia.db`)
- Opcional: Gmail con App Password para la recuperación de contraseña
- Para móvil: Expo Go o emulador iOS/Android

## Arranque

### 1. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run migrate
npm run dev
```

API en `http://localhost:4000/api` (`GET /api/health`).

Sin configurar Turso se usa `file:./data/armonia.db`, creado automáticamente. Sin SMTP configurado, el código de recuperación se imprime por consola en desarrollo.

### 2. Web

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

Web en `http://localhost:3000`. El backend permite ese origen por defecto; para cambiarlo ajusta `CORS_ORIGIN` en `backend/.env`.

### 3. Móvil

```bash
cd mobile
cp .env.example .env
npm install
npm run start
```

- En emulador: `http://localhost:4000/api` funciona.
- En dispositivo físico: cambia `EXPO_PUBLIC_API_URL` a la IP LAN de tu máquina, por ejemplo `http://192.168.1.20:4000/api`.
- El backend debe escuchar en `0.0.0.0` (ya configurado) y el firewall debe permitir el puerto 4000.
- La descarga de PDF usa `expo-file-system` + `expo-sharing`; requiere dev client o build nativo (no Expo Go).

## Verificación

```bash
(cd backend && npm run typecheck)
(cd web && npm run typecheck && npm run build)
(cd mobile && npm run typecheck)
```

## Flujo mínimo

1. Regístrate desde `/register` (web o móvil).
2. Crea una canción con autores y géneros; añade una versión y escribe párrafos (`Estrofa`, `Coro`, etc.) con textarea, título y número de repeticiones.
3. Coloca acordes por caret o selección múltiple. Para cada repetición puedes usar los acordes base o personalizarla.
4. Previsualiza dentro del editor, transpone con `−½`/`+½`, guarda presets y descarga el PDF con la tonalidad actual.
5. Busca por texto y filtra por género/autor; comenta canciones y cancioneros.
6. Crea cancioneros con fecha, filtra por rango y añade canciones; cualquier usuario autenticado puede editarlos o borrarlos.
7. Usa el Armonizador con micrófono para detectar nota, Hz y cents.

La documentación detallada de endpoints está en `backend/README.md`.
