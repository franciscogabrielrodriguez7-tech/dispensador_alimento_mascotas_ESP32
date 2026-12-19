# Arquitectura del Frontend

## 1. Principios Arquitectónicos

El frontend del dispensador automático de alimento está construido con **React 19 + TypeScript (modo estricto) + Vite** siguiendo una arquitectura **organizada por funcionalidades (feature-based)** y estrictamente desacoplada tanto del backend FastAPI como del firmware ESP32:

1. **Separación de responsabilidades**:
   - **Firmware (ESP32)**: ejecución física del servo SG90, medición HC-SR04, reloj DS1302 RTC, operación autónoma sin Wi-Fi.
   - **Backend (FastAPI)**: autenticación JWT, persistencia, máquina de estados de órdenes y exposición de la REST API (`/api/v1`).
   - **Frontend (este paquete)**: visualización, interacción mobile-first, validaciones preventivas de UX y coordinación con la API. Nunca accede a pines, servo ni sensores.
2. **Desacoplamiento del transporte HTTP**:
   - Ningún componente ni pantalla realiza llamadas `fetch` directas ni depende de detalles internos de FastAPI.
   - Toda la comunicación pasa por la interfaz `DispenserApiClient` (`src/services/api/client.ts`), con dos implementaciones intercambiables:
     - `HttpDispenserApi`: cliente REST real sobre `HttpClient`.
     - `MockDispenserApi`: simulador en memoria fiel a los esquemas y reglas de `docs/api/openapi.yaml`.
3. **Contrato como fuente única de verdad**:
   - Los tipos OpenAPI 3.1 se generan automáticamente en `src/types/generated/openapi.d.ts` mediante `npm run api:types`.
   - `src/types/contractCheck.ts` verifica en tiempo de compilación (`tsc --noEmit`) que los tipos de dominio (`src/types/api.ts`) coincidan con el contrato.
   - Las respuestas JSON de red se validan en tiempo de ejecución con **Zod** (`src/schemas/apiSchemas.ts`).

## 2. Estructura de Carpetas

```text
frontend/
├── .agents/skills/          # Skills auditadas de Everything Claude Code (v2.2.3)
├── docs/                    # Documentación técnica del frontend
├── src/
│   ├── app/                 # Punto de entrada, enrutador y proveedores globales
│   │   ├── App.tsx
│   │   ├── router.tsx       # Rutas protegidas (RequireAuth / PublicOnly)
│   │   └── providers/       # ApiProvider, AuthProvider, DeviceProvider, ThemeProvider
│   ├── assets/              # Ilustración editorial de inicio de sesión
│   ├── components/          # Primitivas reutilizables del sistema de diseño
│   ├── config/              # Variables de entorno validadas (env.ts)
│   ├── features/            # Módulos por dominio funcional
│   │   ├── auth/            # Login ilustrado (POST /auth/login)
│   │   ├── dashboard/       # Resumen prioritario del dispensador
│   │   ├── feeding/         # Alimentación manual, confirmaciones y ciclo de vida
│   │   ├── schedules/       # CRUD de horarios recurrentes (RTC)
│   │   ├── history/         # Alimentaciones, mediciones HC-SR04 y eventos
│   │   ├── device/          # Gestión de equipos y configuración remota
│   │   └── settings/        # Perfil (/users/me), temas de pelaje y simulador mock
│   ├── schemas/             # Validación de entradas y respuestas (Zod)
│   ├── services/api/        # Interfaz de cliente, HttpClient, HTTP adapter, Mock adapter, errores
│   ├── styles/              # tokens.css, themes.css, global.css
│   ├── test/                # Utilidades de pruebas (testUtils.tsx)
│   ├── types/               # Tipos de dominio, tipos de temas y tipos generados OpenAPI
│   └── utils/               # Formateo, horarios, mapeo semántico e idempotencia UUID v4
└── vitest.setup.ts
```

## 3. Gestión de Estado

Siguiendo el principio de mínimo estado global:

| Alcance | Mecanismo | Uso |
|---|---|---|
| Autenticación y sesión | `AuthProvider` (React Context) | Usuario actual y ciclo de sesión; **accessToken solo en memoria** |
| Apariencia y pelaje | `ThemeProvider` (React Context) | Animal, tema de pelaje y modo manual opcional; persistencia local no sensible |
| Selección de dispositivo | `DeviceProvider` (React Context) | Lista de equipos del usuario y dispositivo activo |
| Inyección de servicios API | `ApiProvider` (React Context) | Alternancia transparente entre `MockDispenserApi` y `HttpDispenserApi` |
| Datos de pantalla | Estado local + callbacks asíncronos | Mediciones, órdenes, horarios, historial y configuración del dispositivo activo |

## 4. Decisiones de Seguridad en Frontend

- **Almacenamiento de tokens**: el `accessToken` JWT reside únicamente en memoria (`HttpClient.accessToken`). No se utiliza `localStorage` ni `sessionStorage` para tokens ni contraseñas.
- **Refresh token**: delegado a cookies `HttpOnly` mediante `credentials: 'include'` en `fetch`.
- **Idempotencia**: toda creación de orden manual (`POST /devices/{deviceId}/orders`) genera un UUID v4 único en el encabezado `Idempotency-Key` por confirmación del usuario, bloquea dobles envíos mientras existe una solicitud en vuelo u orden activa, y nunca reintenta automáticamente operaciones físicas fallidas.
- **Manejo seguro de errores**: `parseApiErrorResponse` y `toSafeUserMessage` traducen los códigos del contrato a mensajes claros para el usuario sin exponer trazas ni errores internos.
- **Sin secretos en el bundle**: únicamente se leen variables `VITE_*` públicas de configuración de URL/modo/intervalos.

## 5. Justificación de Dependencias

| Dependencia | Propósito | Justificación |
|---|---|---|
| `react`, `react-dom` | UI declarativa | Stack definido del proyecto |
| `react-router-dom` | Enrutamiento y protección de rutas | Estándar maduro para SPA React + Vite |
| `zod` | Validación de formularios y respuestas API | Garantiza cumplimiento estricto del contrato en tiempo de ejecución |
| `lucide-react` | Iconografía minimalista | Ligera, tree-shakeable y compatible con accesibilidad |
| `openapi-typescript` (dev) | Generación de tipos desde `docs/api/openapi.yaml` | Previene deriva entre frontend y contrato OpenAPI 3.1 |
| `vitest`, `@testing-library/*`, `jsdom` (dev) | Pruebas unitarias e integración | Integración nativa con Vite y enfoque centrado en el usuario |
| `eslint`, `typescript-eslint`, `eslint-plugin-jsx-a11y` (dev) | Calidad estática y accesibilidad | Valida tipado estricto y reglas WCAG en JSX |

No se instalaron frameworks CSS pesados ni librerías de estado global adicionales (Redux/Zustand) porque CSS Custom Properties resuelve el sistema de 8 temas de pelaje con cero sobrecarga en runtime y React Context cubre adecuadamente el estado de baja frecuencia.
