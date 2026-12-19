# Mapeo del Contrato API y Matriz de Trazabilidad

**Fuente oficial analizada:** `docs/api/openapi.yaml` (v1.0.0 — Aprobado, 2026-12-17) y documentos complementarios (`API_CONTRACT.md`, `DATA_MODELS.md`, `API_FLOWS.md`, `API_DECISIONS.md`, `DEVICE_COMMUNICATION.md`, `API_CHANGELOG.md`).

El contrato define **21 operaciones HTTP** distribuidas entre dos actores consumidores: **Frontend** (autenticación `userBearerAuth`) y **ESP32 Firmware** (autenticación `deviceBearerAuth`). El frontend consume únicamente los endpoints autorizados para usuario.

## 1. Matriz de Trazabilidad Funcional

| Funcionalidad Visual (Frontend) | Endpoint y Método | Esquemas (Req → Res) | Códigos HTTP | Clasificación | Notas de Implementación |
|---|---|---|---|---|---|
| Inicio de sesión ilustrado | `POST /auth/login` | `LoginRequest` → `LoginResponse` | 200, 401, 422 | **IMPLEMENTABLE** | Solo email + contraseña (`minLength: 8`). Sin registro ni recuperación en v1. |
| Renovación silenciosa de sesión | `POST /auth/refresh` | Cookie `HttpOnly` → `LoginResponse` | 200, 401 | **IMPLEMENTABLE** | Ejecutado al iniciar en modo `http` y en `401` sobre lecturas `GET`. |
| Cierre de sesión | `POST /auth/logout` | Bearer → `204` | 204, 401 | **IMPLEMENTABLE** | Revoca sesión en servidor y limpia `accessToken` en memoria. |
| Ver perfil de usuario | `GET /users/me` | — → `User` | 200, 401 | **IMPLEMENTABLE** | Muestra `displayName`, `email` y `createdAt`. |
| Editar nombre de perfil | `PATCH /users/me` | `UserPatch` → `User` | 200, 401, 422 | **IMPLEMENTABLE** | Solo permite modificar `displayName` (1–100 caracteres). |
| Listar y cambiar dispensador | `GET /devices` | — → `Device[]` | 200, 401 | **IMPLEMENTABLE** | Muestra `label`, `connectionStatus`, `operationalState`, `lastSeenAt`, versiones. |
| Registrar nuevo dispensador | `POST /devices` | `DeviceRegistrationRequest` → `DeviceRegistrationResponse` | 201, 401, 422 | **IMPLEMENTABLE** | Muestra `deviceApiKey` **una sola vez** con advertencia de seguridad. |
| Detalle y estado del dispositivo | `GET /devices/{deviceId}` | — → `Device` | 200, 401, 403, 404 | **PARCIAL** | Expone conectividad, `operationalState`, `lastSeenAt` y versiones, pero **no expone** `uptime`, `wifiRssi`, `rtcStatus`, `rtcDatetime`, `sensorStatus`, `servoStatus`, `storageStatus` ni `lastResetReason` (que el ESP32 envía en `PUT /status`). |
| Desvincular dispensador | `DELETE /devices/{deviceId}` | — → `204` | 204, 401, 403, 404 | **IMPLEMENTABLE** | Protegido con diálogo de confirmación. |
| Consultar configuración remota | `GET /devices/{deviceId}/config` | — → `DeviceConfig` | 200, 401, 403, 404 | **IMPLEMENTABLE** | Permite comparar `config.version` vs `device.configVersion` para indicar sincronización pendiente. |
| Actualizar configuración remota | `PUT /devices/{deviceId}/config` | `DeviceConfigUpdate` → `DeviceConfig` | 200, 401, 403, 422 | **IMPLEMENTABLE** | Valida rangos de servo, sensor HC-SR04, RTC `timezoneOffset` y sondeo. |
| Crear orden de alimentación manual | `POST /devices/{deviceId}/orders` | `CreateOrderRequest` + `Idempotency-Key` → `FeedingOrder` | 201, 401, 403, 404, 422 | **IMPLEMENTABLE** | Confirmación previa, prevención de duplicados, nunca se marca como completada al recibir `201`. |
| Consultar estado y seguimiento de orden | `GET /devices/{deviceId}/orders/{orderId}` | — → `FeedingOrder` | 200, 401, 403, 404 | **IMPLEMENTABLE** | Sondeo periódico hasta alcanzar un estado terminal (`completed`, `failed`, `interrupted`, `expired`, `cancelled`, `rejected`). |
| Listar órdenes filtrables | `GET /devices/{deviceId}/orders` | Query `status`, `limit`, `offset` → `OrderList` | 200, 401, 403 | **IMPLEMENTABLE** | Detecta órdenes activas no terminales para bloquear envíos duplicados. |
| Cancelar orden pendiente | `DELETE /devices/{deviceId}/orders/{orderId}` | — → `FeedingOrder` | 200, 401, 403, 404, 409 | **IMPLEMENTABLE** | Solo disponible en estado `pending`; maneja `409 Conflict` si ya fue aceptada. |
| Gestión completa de horarios (CRUD) | `GET/POST/PUT/DELETE /devices/{deviceId}/schedules` | `CreateScheduleRequest` ↔ `Schedule` | 200, 201, 204, 401, 403, 404, 422 | **IMPLEMENTABLE** | Usa convención `daysOfWeek` `0=Dom..6=Sáb` e informa ejecución local por RTC sin Wi-Fi. |
| Nivel de alimento e historial de sensor | `GET /devices/{deviceId}/measurements` | Query `from`, `to`, `limit` → `Measurement[]` | 200, 401, 403 | **IMPLEMENTABLE** | Muestra `foodLevel`, `distanceCm` solo si `valid=true`, y `sensorError` si es inválida. Nunca inventa porcentajes. |
| Historial de alimentaciones | `GET /devices/{deviceId}/history` | Query `limit`, `offset`, `from`, `to` → `HistoryResponse` | 200, 401, 403 | **IMPLEMENTABLE** | Combina ejecuciones manuales y programadas con `openDuration` y `rejectionReason`. |
| Eventos y diagnósticos del sistema | `GET /devices/{deviceId}/events` | Query `limit`, `offset` → `Event[]` | 200, 401, 403 | **IMPLEMENTABLE** | Muestra `BOOT`, `RESET`, `INTERRUPTED_OPERATION`, `SENSOR_FAILED`, `RTC_HALTED`, `STORAGE_FAILED`, `CONFIG_FALLBACK`, `DISPENSE_BLOCKED`. |
| Telemetría detallada en vivo (`wifiRssi`, `uptime`, `rtcDatetime`, estado de hardware) | Sin endpoint GET en v1.0.0 (`PUT /devices/{deviceId}/status` es solo ESP32) | — | — | **PENDIENTE DE ACLARACIÓN** | El ESP32 reporta `DeviceStatusReport`, pero el contrato v1.0.0 no define `GET /devices/{deviceId}/status` ni incluye esos campos en `Device`. |
| Preferencias de usuario / tema / mascota en servidor | No existe en v1.0.0 | — | — | **NO SOPORTADA** | Gestionado localmente en el navegador (`localStorage`) sin inventar endpoints. |
| Sincronización horaria manual del RTC desde web | No existe en v1.0.0 (listada en Open Questions #4 de `API_DECISIONS.md`) | — | — | **NO SOPORTADA** | Pendiente de futura versión del contrato. |
| Registro de usuarios / recuperación de contraseña / multiusuario | No existe en v1.0.0 | — | — | **NO SOPORTADA** | Fuera de alcance del contrato v1.0.0. |

### Endpoints exclusivos del firmware ESP32 (no consumidos por el frontend)

- `POST /auth/device/token`
- `PUT /devices/{deviceId}/status`
- `GET /devices/{deviceId}/config/version`
- `GET /devices/{deviceId}/orders/pending`
- `POST /devices/{deviceId}/orders/{orderId}/accept`
- `POST /devices/{deviceId}/orders/{orderId}/result`
- `GET /devices/{deviceId}/schedules/sync`
- `POST /devices/{deviceId}/measurements`
- `POST /devices/{deviceId}/events`

## 2. Evaluación de Potencial del Contrato

| Capacidad | Soporte API | Aprovechamiento frontend | Requisitos adicionales |
|---|---|---|---|
| 1. Preferencias de usuario | **No soportado** (`User` solo tiene `displayName`) | Persistencia local en `localStorage` validada con Zod para preferencias visuales no sensibles | Endpoint opcional `/users/me/preferences` en v1.1+ si se desea sincronización multidispositivo |
| 2. Configuración de interfaz (temas/pelaje) | **No soportado** | Sistema completo de 8 temas automáticos (perros/gatos) + ajuste manual opcional aplicado con CSS Custom Properties | Sin bloqueos para el MVP; migrable a backend en el futuro |
| 3. Preferencias de mascota (animal, pelaje, nombre) | **No soportado** | Selector de animal y pelaje local para identidad visual | Entidad `PetProfile` en backend si se requiere ficha de mascota compartida |
| 4. Historial de alimentación | **Soportado** (`GET /history`, `GET /orders`) | Listado paginable diferenciando fuente (`manual`/`scheduled`), duración en segundos, estados y `rejectionReason` | Ninguno para MVP; filtros por `source` o `status` en `/history` serían una mejora útil |
| 5. Configuración de horarios | **Soportado** (CRUD completo `/schedules`) | Creación, edición, activación/pausa, eliminación y cálculo local de próxima alimentación | Aclaración opcional de desfase entre hora del navegador y hora local del RTC |
| 6. Estado y conectividad | **Parcial** (`Device` incluye `connectionStatus`, `lastSeenAt`, `operationalState`, versiones; faltan `wifiRssi` y `uptime`) | Banners de desconexión, detección de datos desactualizados (`lastSeenAt`) y estado de sincronización de configuración (`device.configVersion < config.version`) | Exponer `GET /devices/{deviceId}/status` o incrustar último `DeviceStatusReport` en `GET /devices/{deviceId}` |
| 7. Configuración del dispositivo | **Soportado** (`GET/PUT /config`) | Editor completo con validación Zod de servo, sensor HC-SR04, RTC `timezoneOffset` y tiempos de sondeo | Calibración física pendiente en hardware real |
| 8. Información de sensores | **Soportado** (`GET /measurements`) | Visualización de `foodLevel`, `distanceCm` (solo cuando `valid=true`), `sensorError` y bloqueo preventivo en UI ante vacío o lectura inválida | Gráfica temporal opcional en v2 aprovechando parámetros `from`/`to` |
| 9. Sincronización de datos | **Soportado indirectamente** (`configVersion`, `scheduleVersion`, `lastSeenAt`, `updatedAt`) | Comparación de versiones para informar si la configuración ya fue aplicada por el ESP32 | Ninguno para MVP; SSE/WebSockets solo si en v2 se requiere tiempo real sin polling |
| 10. Personalización de la experiencia | **Local** | Selección de mascota/pelaje, modo automático/manual y respeto a `prefers-reduced-motion` | Opcionalmente sincronizable en backend en v1.1+ |
