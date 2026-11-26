# ChordHub Mobile

App Expo (React Native + Expo Router + TypeScript + NativeWind) para gestionar canciones, acordes, cancioneros y armonización.

## Uso

```bash
cp .env.example .env
npm install
npm run start
```

Scripts: `start`, `android`, `ios`, `web`, `typecheck`.

La API por defecto es `http://localhost:4000/api`. El token de sesión se guarda en `expo-secure-store` y se envía como `Authorization: Bearer <token>`.

## Armonizador

La UI, el detector YIN y la conversión frecuencia -> nota están implementados. `expo-audio@58` expone `useAudioStream` con buffers PCM `float32` en tiempo real (en iOS/Android; el stub web no entrega muestras). El motor consume esos `Float32Array`, calcula frecuencia, nota (A4=440) y desviación en cents.
