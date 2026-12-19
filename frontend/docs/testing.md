# Estrategia y Resultados de Pruebas

## 1. Evaluación de Herramientas

| Herramienta | Estado en MVP | Decisión |
|---|---|---|
| **Vitest** | Instalado y ejecutado | Motor principal nativo de Vite, rápido y compatible con ESM/TypeScript estricto. |
| **React Testing Library + `@testing-library/user-event`** | Instalado y ejecutado | Verifica comportamiento observable y accesibilidad (`getByRole`, `getByLabelText`, `role="alert"`, `role="dialog"`). |
| **Playwright** | Evaluado para Fase 2 | Recomendado para pruebas E2E en navegador real una vez disponible el backend FastAPI y las cookies `HttpOnly` reales; omitido en el MVP para mantener dependencias livianas. |

## 2. Suites Implementadas

1. `src/components/components.test.tsx` (3 pruebas):
   - Invariancia semántica de `StatusBadge` (`success`, `error`, `running`, `unknown`).
   - Anuncio accesible `role="alert"` en `AlertBanner`.
   - Interacción y tecla `Escape` en `ConfirmDialog`.
2. `src/components/ThemeSelector.test.tsx` (3 pruebas):
   - Tema predeterminado `cat-calico` y cambio automático entre temas de gato y perro (`data-coat-theme`).
   - Persistencia en `localStorage`, restauración al montar, modo `Manual` opcional y botón `Restablecer`.
   - Recuperación segura ante datos corruptos en `localStorage`.
3. `src/features/auth/LoginAndNav.test.tsx` (3 pruebas):
   - Redirección a `/login` para usuarios no autenticados, presencia de la ilustración editorial y validación accesible de correo/contraseña.
   - Manejo seguro de error `401`, acceso al dashboard tras login válido y verificación de que **ningún token JWT se guarda en `localStorage`**.
   - Navegación entre Dashboard, Horarios e Historial (incluyendo pestaña Sensor).
4. `src/features/feeding/FeedingPage.test.tsx` (5 pruebas):
   - Confirmación previa antes de enviar `POST /orders`, visualización de estado `pending` (sin mostrar como completada), deshabilitación mientras existe orden activa y cancelación de orden pendiente (`DELETE /orders/{orderId}`).
   - Bloqueo preventivo cuando el nivel de alimento es `EMPTY`.
   - Bloqueo preventivo cuando la lectura del sensor es inválida (`valid: false`).
   - Banner de desconexión y aviso de autonomía del reloj RTC cuando el dispositivo está `offline`.
   - Deduplicación por `Idempotency-Key` en `MockDispenserApi`.
5. `src/features/schedules/SchedulesPage.test.tsx` (2 pruebas):
   - Validación de formulario y creación de nuevo horario recurrente.
   - Manejo seguro de errores inesperados sin exponer detalles técnicos ni trazas internas.
6. `src/utils/schedule.test.ts` (2 pruebas):
   - Cálculo preciso de próxima alimentación habilitada y formato de días (`0=Dom..6=Sáb`).
   - Renderizado accesible de `CardSkeleton` durante estados de carga.
7. `src/services/api/wireCodec.test.ts` (3 pruebas):
   - Normalización `snake_case` → `camelCase` validada contra esquemas Zod OpenAPI.
   - Serialización `camelCase` → `snake_case` cuando `VITE_API_WIRE_CASE=snake`.
   - Adaptación de respuesta de `/history` tanto en formato OpenAPI `{ total, items }` como en lista plana de la rama `backend` (`b7dfc64`).

## 3. Resultados Verificados

Ejecutados desde `frontend/` (Node.js `v25.8.1`, npm `11.11.0`):

| Comando | Resultado | Detalle |
|---|---|---|
| `npm run api:types` | Exitoso | Generó `src/types/generated/openapi.d.ts` desde `../docs/api/openapi.yaml` (220 ms) |
| `npm run typecheck` | Exitoso | `tsc --noEmit` sin errores (incluye verificación de contrato `contractCheck.ts`) |
| `npm run lint` | Exitoso | ESLint + `typescript-eslint` + `jsx-a11y` con 0 errores y 0 advertencias |
| `npm run test` | Exitoso | **7 archivos, 21 pruebas aprobadas (21/21)** en 8.17 s |
| `npm run build` | Exitoso | `tsc --noEmit && vite build` sin errores (`dist/` generado en 4.14 s) |

### Nota sobre Node.js 25 + jsdom

Node.js 25 expone un objeto `globalThis.localStorage` experimental sin métodos completos de `Storage` cuando `--localstorage-file` no se configura. `vitest.setup.ts` inicializa un `Storage` en memoria conforme a la especificación para asegurar determinismo en todas las pruebas de persistencia local.
