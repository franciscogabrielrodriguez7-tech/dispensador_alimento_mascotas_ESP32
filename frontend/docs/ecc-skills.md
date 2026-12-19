# ECC Skills (Everything Claude Code)

## 1. Procedencia y Auditoría

- **Repositorio oficial verificado**: `https://github.com/affaan-m/everything-claude-code` (`affaan-m/ECC`)
- **Paquete**: `ecc-universal` versión **`2.2.3`**
- **Commit inspeccionado**: `9e53ecea6400ec3ded1c1dfeaff1a88ed7b50b79` (2026-12-17)
- **Licencia**: MIT (Autor: Affaan Mustafa)

Antes de instalar cualquier skill:
1. Se realizó un clon superficial y disperso (`--depth 1 --filter=blob:none --sparse`) en un directorio temporal fuera del repositorio del proyecto.
2. Se inspeccionaron `package.json`, `.antigravity-plugin/plugin.json` y el contenido íntegro de cada carpeta de skill seleccionada.
3. Se comprobó que las skills instaladas contienen **exclusivamente archivos Markdown (`SKILL.md` y referencias)**, sin scripts ejecutables ni dependencias externas, y que cumplen el formato de frontmatter YAML (`name`, `description`) requerido por Antigravity.
4. No se ejecutó ningún script instalador global (`install.ps1`, `install.sh` ni `ecc-install`) ni se alteró la configuración global de la máquina.

## 2. Skills Instaladas (Ámbito del Workspace Frontend)

Ubicación: `frontend/.agents/skills/` (descubiertas jerárquicamente por Antigravity dentro de `frontend/` sin afectar a `main`, `backend` ni `firmware`).

| Skill | Versión ECC | Área cubierta | Aplicación concreta en este MVP |
|---|---|---|---|
| `react-patterns` | `2.2.3` | React 18/19, hooks, composición | Separación de estado local vs Context, limpieza de intervalos de polling, render puro |
| `typescript-patterns` | `2.2.3` | TypeScript estricto | `strict: true`, `noUncheckedIndexedAccess: true`, cero `any`, narrowing con Zod |
| `vite-patterns` | `2.2.3` | Configuración Vite y build | Variables `VITE_*`, `tsc --noEmit` explícito antes de `vite build`, alias `@/` |
| `frontend-patterns` | `2.2.3` | Arquitectura frontend | Organización por features, composición de componentes y separación de servicios |
| `design-system` | `2.2.3` | Diseño visual y tokens | Tokens centralizados en CSS Custom Properties, jerarquía clara, sin patrones genéricos |
| `frontend-a11y` | `2.2.3` | Accesibilidad WCAG 2.2 AA | Labels `htmlFor`/`id`, `aria-invalid`, `aria-describedby`, `role="dialog"`, `role="alert"` |
| `contract-first` | `2.2.3` | Integración OpenAPI | Generación `openapi-typescript` desde `docs/api/openapi.yaml` y chequeo `contractCheck.ts` |
| `security-review` | `2.2.3` | Seguridad frontend | Access token solo en memoria, validación Zod en entrada/salida, sin secretos en bundle |
| `react-testing` | `2.2.3` | Pruebas de componentes | Vitest + React Testing Library + `userEvent` con consultas accesibles (`getByRole`, `getByLabelText`) |

## 3. Limitaciones de Compatibilidad Detectadas

- **Adaptador experimental `.antigravity-plugin/`**: el archivo `.antigravity-plugin/plugin.json` de ECC `2.2.3` indica explícitamente `"Experimental ECC adapter metadata for Antigravity 2.0 and agy CLI; native acceptance pending"`, y `.antigravity-plugin/hooks.json` depende de scripts de hooks externos. Por seguridad y estabilidad, **no se instaló el plugin ni sus hooks**; únicamente se adoptaron las 9 skills en formato estándar `SKILL.md` plenamente compatibles con Antigravity.
