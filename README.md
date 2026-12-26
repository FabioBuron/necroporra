# Necroporra — Liga entre Amigos

Aplicación web full-stack para gestionar la competición anual de **Necroporra**, manteniendo fielmente la estructura de la hoja de cálculo histórica (**2024, 2025 y 2026**): cuadro de picks con Capitán (×2), clasificación dinámica en tiempo real, reglas de puntuación por franjas de edad y restricciones de elección.

## Características principales

- **Consulta pública sin login**: cualquiera puede entrar (en local o en GitHub Pages) y ver al instante toda la información actualizada: ediciones (`2026`, `2025`, `2024`), cuadro de picks en vista tabla o tarjetas, clasificación, reglas, buscador, palmarés histórico, simulador de sorteo serpiente y exportación CSV.
- **Autenticación diferenciada y seguridad real**:
  - **Administrador (`admin`)**: gestión completa (añadir/editar/eliminar participantes, confirmar fallecimientos y puntuaciones oficiales con enlace a prensa, crear/cerrar ediciones, guardar orden del sorteo de draft, copias de seguridad JSON, panel de **Usuarios** y **Código de invitación**).
  - **Participante (`participant`)**: inicia sesión con usuario y contraseña (o se registra con el código de invitación del grupo) y puede inscribir/editar únicamente **su propio equipo**, capitán, cupos y bolsa de 15 candidatos en ediciones activas, sin poder modificar otros jugadores ni confirmar puntos.
  - **Seguridad**: contraseñas cifradas con `scrypt` + salt aleatorio y comparación en tiempo constante (`timingSafeEqual`), sesiones revocables en SQLite mediante tokens opacos con hash SHA-256, *rate limiting* anti fuerza bruta (`429`), cabeceras de seguridad (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) y aviso para cambiar la contraseña inicial de administrador.
- **Arquitectura híbrida (GitHub Pages + Backend local)**:
  - **Frontend (`frontend/`)**: React + TypeScript + Vite + Tailwind CSS, desplegado en **GitHub Pages** vía GitHub Actions.
  - **Backend local (`backend/`)**: Node.js ESM + Express 5 + SQLite (`node:sqlite`, sin compilación nativa) con persistencia en `backend/data/necroporra.db` y soporte **CORS + Private Network Access** (`Access-Control-Allow-Private-Network: true`) para conectarse desde GitHub Pages directamente a `http://localhost:3001`.
  - **Modo offline automático**: si el backend local está apagado (por ejemplo, si un amigo abre GitHub Pages sin túnel), la web sigue mostrando el snapshot completo de `2024–2026` en modo solo lectura sin romperse.

## Credenciales iniciales y variables de entorno

Al arrancar por primera vez con la base de datos vacía, el backend crea:

- **Administrador inicial**: usuario `admin` / contraseña `Necroporra2026!` (la app muestra un aviso de seguridad para cambiarla al iniciar sesión).
- **Código de invitación para registro de participantes**: `NECRO2026` (editable y desactivable desde el panel de **Usuarios** del administrador).

Puedes personalizarlos con variables de entorno antes del primer arranque:

```bash
ADMIN_USERNAME=admin \
ADMIN_PASSWORD="TuPasswordSegura!" \
INVITE_CODE="MI_CODIGO_SECRETO" \
PORT=3001 \
npm start
```

## Puesta en marcha en local

```bash
# 1. Instalar dependencias de backend y frontend
npm run install:all

# 2. Modo desarrollo (backend en :3001 + frontend Vite en :5173)
npm run dev
```

O compilar el frontend y servir todo desde el propio backend local:

```bash
npm run build
npm start
# Abre http://localhost:3001
```

## Conectar GitHub Pages con tu Backend Local

1. Arranca el backend en tu máquina (`npm start` o `npm run dev:backend`).
2. Abre la web publicada en GitHub Pages (`https://fabioburon.github.io/necroporra/`).
3. Desde tu propio equipo (Chrome/Edge/Brave), el indicador superior conectará automáticamente con `http://localhost:3001`.
4. Para que tus amigos vean cambios en tiempo real o inicien sesión desde sus dispositivos, expón tu puerto local `3001` con un túnel seguro (por ejemplo `cloudflared tunnel --url http://localhost:3001`) y comparte el enlace `https://fabioburon.github.io/necroporra/?api=https://tu-tunel.trycloudflare.com` (o configúralo desde el botón de conexión en la barra superior).

## Tests

```bash
npm test
```
