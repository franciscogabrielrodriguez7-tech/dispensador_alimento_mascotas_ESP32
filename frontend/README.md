# Frontend — Cliente Web del Dispensador Automático de Alimento

Aplicación web **mobile-first** construida con **React 19 + TypeScript + Vite** para gestionar el dispensador automático de alimento basado en ESP32, alineada estrictamente con el contrato REST API v1.0.0 (`../docs/api/openapi.yaml`).

## Estado Actual

**MVP funcional completado** en la rama `frontend`, operable de manera independiente mediante un adaptador mock fiel al contrato y preparado para conectarse a FastAPI por configuración.

## Funcionalidades Implementadas

- **Autenticación segura (`/login`)**: pantalla ilustrada (estilo editorial: perro salchicha sable y gato calicó), validación Zod, `accessToken` almacenado únicamente en memoria y refresh token delegado a cookies `HttpOnly`.
- **Dashboard prioritario (`/`)**: estado de conexión, estado operativo, disponibilidad de alimento a partir de mediciones válidas del sensor HC-SR04 (sin inventar porcentajes), próxima alimentación programada, última actualización y detección de datos desactualizados.
- **Alimentación manual (`/feeding`)**: control por duración en segundos (`0.1–30.0 s`), confirmaciones previas, bloqueo ante depósito vacío o lectura inválida, clave `Idempotency-Key` (UUID v4) contra duplicados, seguimiento completo del ciclo de vida (`enviada → pendiente → aceptada → en ejecución → completada / fallida / interrumpida / expirada / cancelada / rechazada`) y cancelación de órdenes pendientes.
- **Horarios recurrentes (`/schedules`)**: listado, creación, edición, activación/pausa y eliminación con días `0=Dom..6=Sáb` y aviso de ejecución autónoma por reloj RTC sin Wi-Fi.
- **Historial y diagnósticos (`/history`)**: pestañas para historial de alimentación, mediciones del sensor y eventos del sistema.
- **Dispositivos y configuración (`/device`)**: registro con entrega única de `deviceApiKey`, desvinculación confirmada, estado de sincronización de configuración y editor validado (servo, sensor, RTC y sondeo).
- **Sistema de temas de perros y gatos (`/settings`)**: 8 paletas automáticas equilibradas (4 gatos: Calicó, Atigrado gris, Gris y blanco, Bicolor; 4 perros: Golden, Labrador amarillo, Labrador chocolate, Labrador negro) + personalización manual opcional y perfil de usuario (`/users/me`).
- **Simulador de escenarios (solo modo mock)**: en `/settings` permite alternar conectividad (`online`/`offline`), nivel de alimento (`AVAILABLE`/`LOW`/`EMPTY`/`INVALID`) y resultado de órdenes sin requerir backend.

## Requisitos Previos

- Node.js `>= 20` (probado en `v25.8.1`)
- npm `>= 10` (probado en `11.11.0`)

## Ejecución Rápida (Modo Mock)

```bash
cd frontend
npm install
npm run dev
```

Abre la URL local mostrada por Vite (por defecto `http://localhost:5173`). En modo mock (`VITE_API_MODE=mock`), inicia sesión con cualquier contraseña de al menos 8 caracteres (usa `wrongpassword` para probar un error `401`).

## Conexión con Backend FastAPI Real

```bash
cp .env.example .env
# Editar .env:
# VITE_API_MODE=http
# VITE_API_BASE_URL=http://localhost:8000/api/v1
npm run dev
```

Consulta [docs/integration.md](docs/integration.md) para los requisitos de CORS y cookies `HttpOnly`.

## Scripts Disponibles

| Script | Descripción |
|---|---|
| `npm run dev` | Inicia el servidor de desarrollo Vite |
| `npm run build` | Ejecuta `tsc --noEmit` seguido del build de producción (`dist/`) |
| `npm run preview` | Previsualiza el build de producción localmente |
| `npm run typecheck` | Verificación estricta de TypeScript y alineación OpenAPI |
| `npm run lint` | Ejecuta ESLint con reglas TypeScript, React Hooks y accesibilidad (`jsx-a11y`) |
| `npm run test` | Ejecuta las pruebas unitarias e integración con Vitest |
| `npm run api:types` | Regenera `src/types/generated/openapi.d.ts` desde `../docs/api/openapi.yaml` |

## Documentación Técnica

- [Arquitectura](docs/architecture.md)
- [Mapeo del contrato API y matriz de trazabilidad](docs/api-mapping.md)
- [Integración con FastAPI](docs/integration.md)
- [Sistema de diseño](docs/design-system.md)
- [Sistema de temas y personalización](docs/theme-system.md)
- [Pruebas y resultados](docs/testing.md)
- [ECC Skills utilizadas](docs/ecc-skills.md)
