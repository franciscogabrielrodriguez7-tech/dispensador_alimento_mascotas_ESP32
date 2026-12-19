# Sistema de Diseño

## 1. Concepto Visual

Aplicación IoT doméstica cálida, amigable, elegante y minimalista. Combina claridad funcional de Smart Home con estética editorial de mascotas, colores naturales e ilustraciones orgánicas — evitando el aspecto de panel industrial o administrativo.

- **Sin nombre comercial inventado** ni logotipo definitivo (títulos descriptivos orientados al usuario).
- **Enfoque Mobile-First**: diseñado desde pantallas móviles pequeñas (`360px+`), escalando progresivamente a tablets (`640px+`) y escritorio (`1024px+`).

## 2. Tipografía y Escala

Definida en `src/styles/tokens.css`:

- **Display (`--font-display`)**: `Fraunces` (editorial cálida) con fallback `Georgia, serif` para títulos principales (`h1`, `h2`, `.card-title`).
- **Interfaz (`--font-sans`)**: `DM Sans` con fallback `system-ui, sans-serif` para lectura cómoda en móvil y escritorio.
- **Monoespaciada (`--font-mono`)**: para mediciones en `cm` y la clave de aprovisionamiento `deviceApiKey`.
- **Ritmo de espaciado**: múltiplos de `4px` (`--space-1` a `--space-12`).
- **Radios**: generosos y orgánicos (`--radius-md: 0.875rem`, `--radius-lg: 1.25rem`, `--radius-pill: 9999px` en botones y badges).

## 3. Estados Semánticos (Invariantes)

Los 6 estados semánticos del sistema mantienen **colores fijos e invariantes** en todos los temas de perros y gatos, verificados para contraste **WCAG 2.2 AA** ($\ge 4.5:1$):

| Estado | Clase / Tono | Significado | Colores (Fondo / Texto / Indicador) |
|---|---|---|---|
| Correcto | `success` | En línea, alimento disponible, ciclo completado | `#ecfdf3` / `#14532d` / `#15803d` |
| Advertencia | `warning` | Desconectado, nivel bajo, interrumpida, expirada | `#fffbeb` / `#78350f` / `#d97706` |
| Error | `error` | Depósito vacío, fallo, rechazada, error API | `#fef2f2` / `#7f1d1d` / `#dc2626` |
| Información | `info` | Orden pendiente, avisos de sincronización RTC | `#eff6ff` / `#1e3a8a` / `#2563eb` |
| En ejecución | `running` | Aceptada, midiendo, abriendo o dispensando | `#ecfeff` / `#164e63` / `#0891b2` |
| Desconocido | `unknown` | Lectura inválida/no confirmada, cancelada, pausado | `#f1f5f9` / `#334155` / `#64748b` |

Ningún color decorativo de pelaje puede sobrescribir ni confundir estos estados.

## 4. Catálogo de Componentes Reutilizables

Ubicados en `src/components/`:

- `Button`: variantes `primary`, `secondary`, `ghost`, `danger`, tamaños `md`/`sm`/`icon`, estado `loading` con `aria-busy` y área táctil mínima de `44px`.
- `Card` + `CoatSpotAccent`: tarjetas limpias con decoración orgánica opcional en esquinas (`decorated`) bajo intensidad equilibrada.
- `StatusBadge`: píldoras semánticas con indicador visual (punto animado en `running`) y texto claro (no depende únicamente del color).
- `AlertBanner`: avisos contextuales con `role="alert"` (errores/advertencias) o `role="status"` (información/éxito).
- `Input`: campos accesibles con vinculación `htmlFor`/`id`, `aria-required`, `aria-invalid` y `aria-describedby`.
- `ConfirmDialog`: modal accesible (`role="dialog"`, `aria-modal="true"`, cierre con `Escape` y manejo de foco inicial).
- `Skeleton` / `CardSkeleton` y `Spinner`: estados de carga no intrusivos.
- `ThemeSelector`: selector de animal, pelaje y ajuste manual opcional.
- `AppShell`: cabecera móvil compacta + navegación inferior de 5 accesos en móvil + barra lateral completa de 6 secciones en escritorio.

## 5. Identidad Ilustrada de Inicio de Sesión

- Archivo: `src/assets/login-editorial-pets.jpg` (ilustración editorial de un perro salchicha sable junto a un gato calicó sobre fondo crema cálido `#f9f5ed`, sin texto ni logotipo).
- **Móvil**: franja superior compacta con recorte centrado (`16:10`), mostrando inmediatamente el formulario con inputs grandes (`46px+`) y botón accesible sin desplazamiento innecesario.
- **Escritorio (`>= 960px`)**: composición dividida en dos paneles amplios (ilustración a la izquierda, formulario independiente a la derecha).

## 6. Accesibilidad (WCAG 2.2 AA)

- Enlace "Saltar al contenido principal" (`.skip-link`).
- Anillo de foco visible de alto contraste (`:focus-visible`, `3px solid #1d4ed8`).
- Áreas táctiles mínimas de `44x44px` en navegación, botones y píldoras de días.
- Soporte para `@media (prefers-reduced-motion: reduce)`.
- Verificación estática automática mediante `eslint-plugin-jsx-a11y`.
