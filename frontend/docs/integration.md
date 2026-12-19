# Guía de Integración con el Backend (FastAPI)

El frontend está diseñado para desarrollarse y probarse de forma independiente mediante un adaptador mock, y conectarse al backend FastAPI sin modificar pantallas ni componentes.

## 1. Configuración por Variables de Entorno

Copia `frontend/.env.example` a `frontend/.env` (nunca se incluye `.env` en Git):

```dotenv
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_API_MODE=http
VITE_API_WIRE_CASE=snake
VITE_ORDER_POLL_INTERVAL_MS=3000
VITE_STALE_DATA_THRESHOLD_SEC=120
```

- `VITE_API_MODE=mock` (predeterminado): usa `MockDispenserApi` en memoria.
- `VITE_API_MODE=http`: usa `HttpDispenserApi` contra FastAPI.
- `VITE_API_WIRE_CASE`: `camel` (contrato OpenAPI v1.0.0) o `snake` (compatibilidad con la rama `backend` commit `b7dfc64`, cuyos esquemas Pydantic serializan en `snake_case`). Las respuestas se normalizan automáticamente a `camelCase` en la capa `HttpClient`.
- En producción `VITE_API_BASE_URL` **debe usar HTTPS** (conforme a `API_CONTRACT.md` Sección 8).

## 2. Requisitos del Backend FastAPI para Integración Limpia

1. **Prefijo de rutas**: todas las rutas deben servirse bajo `/api/v1` (como define `docs/api/openapi.yaml`).
2. **CORS con credenciales**:
   - Como el refresh token viaja en una cookie `HttpOnly` (`credentials: 'include'`), FastAPI debe configurar `CORSMiddleware` con:
     - `allow_origins=["http://localhost:5173"]` (o el dominio HTTPS de producción; nunca `*` con credenciales).
     - `allow_credentials=True`
     - `allow_headers=["Authorization", "Content-Type", "Idempotency-Key"]`
     - `allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]`
3. **Cookies de sesión**:
   - `POST /api/v1/auth/login` devuelve `{ "accessToken": "...", "expiresIn": 900 }` en JSON y establece el refresh token en cookie `HttpOnly`, `SameSite=Lax` (o `None; Secure` si los dominios difieren) y `Path=/api/v1/auth`.
   - `POST /api/v1/auth/refresh` lee la cookie y emite un nuevo `accessToken`.
   - `POST /api/v1/auth/logout` revoca el refresh token y limpia la cookie.
4. **Formato de errores**:
   - Mantener estrictamente la envolvente `ErrorResponse`:
     ```json
     {
       "error": {
         "code": "CONFLICT",
         "message": "The order has already been accepted.",
         "details": {}
       }
     }
     ```
5. **Validación estricta de contrato**:
   - `HttpClient` valida todas las respuestas con esquemas Zod derivados de `openapi.yaml`. Si algún campo cambia de nombre o tipo respecto a la v1.0.0, la UI mostrará un error controlado (`INVALID_RESPONSE`) en lugar de fallar silenciosamente.

## 3. Generación y Verificación de Tipos OpenAPI

Cuando el contrato en `docs/api/openapi.yaml` evolucione (en una versión futura aprobada):

```bash
npm run api:types
npm run typecheck
```

`src/types/contractCheck.ts` detectará automáticamente cualquier incompatibilidad entre el esquema OpenAPI y los tipos consumidos por la aplicación.

## 4. Brechas y Riesgos de Integración Detectados

1. **Telemetría detallada del dispositivo (`DeviceStatusReport`)**: `GET /devices/{deviceId}` devuelve el esquema `Device` y no expone `wifiRssi`, `uptime`, `rtcDatetime`, `sensorStatus`, `servoStatus`, `rtcStatus`, `storageStatus` ni `lastResetReason`. Se recomienda evaluar añadir `GET /devices/{deviceId}/status` en v1.1.
2. **Formato de fechas RTC sin zona horaria**: `Measurement.recordedAt` y `Event.occurredAt` no llevan sufijo `Z` según `openapi.yaml`, mientras `Device.lastSeenAt` y `FeedingOrder.createdAt` son UTC ISO 8601. El backend debe preservar esta distinción consistentemente.
3. **Latencia de sondeo del ESP32**: el polling por defecto de órdenes es de 10 s y el TTL es de 5 min; el frontend sondea `GET /orders/{orderId}` cada 3 s mientras la orden está activa para reflejar `pending → accepted → executing → completed`.
