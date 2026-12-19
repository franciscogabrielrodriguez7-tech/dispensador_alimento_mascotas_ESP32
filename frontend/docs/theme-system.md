# Sistema de Temas y Personalización

## 1. Filosofía y Comportamiento

La identidad visual se adapta al pelaje de la mascota del usuario con un comportamiento inicial **AUTOMÁTICO**: al elegir **Gato** o **Perro** y seleccionar una apariencia, toda la aplicación actualiza coherentemente sus tokens CSS (`--color-bg`, `--color-surface-subtle`, `--color-primary`, `--color-accent`, `--color-nav-active-*` y `--spot-1/2/3`).

### Intensidad Visual Aprobada: EQUILIBRADO

- Fondo general siempre claro y descansado.
- Manchas orgánicas (`CoatSpotAccent`) con opacidad moderada (`--spot-opacity: 0.16`) solo en tarjetas destacadas.
- Botones principales inspirados en los tonos oscuros de alto contraste del pelaje (carbón, marrón miel, cacao, negro suave).
- Separación clara entre contenido y decoración; cero fondos recargados.

## 2. Los 8 Temas Implementados

Definidos en `src/styles/themes.css` y catalogados en `src/types/theme.ts`:

### Gatos

| ID | Nombre | Paleta principal |
|---|---|---|
| `cat-calico` | Calicó *(predeterminado)* | Blanco cálido `#fcf9f4`, naranja suave `#e07b39`, negro carbón `#262220`, crema `#e8cfa8` |
| `cat-gray-tabby` | Atigrado gris | Gris perla `#f5f6f8`, plateado `#cbd2d9`, gris medio `#727c87`, carbón `#2c3238` |
| `cat-gray-white` | Gris y blanco | Blanco predominante `#fafbfc`, gris claro `#dce2e8`, gris medio `#8b949e`, negro suave `#23272c` |
| `cat-bicolor` | Bicolor blanco y negro | Blanco `#fbfbfb`, negro carbón `#1a1c1f`, gris suave `#5b6168`, detalles discretos `#d9dde1` |

### Perros

| ID | Nombre | Paleta principal |
|---|---|---|
| `dog-golden` | Golden | Crema `#fcf9f1`, dorado suave `#ebd29b`, miel `#c78a32`, marrón oscuro `#5b3a1d` |
| `dog-yellow-lab` | Labrador amarillo | Marfil `#fdfbf4`, amarillo mantequilla `#efe1b2`, arena `#d2b26e`, marrón oscuro `#4f3920` |
| `dog-chocolate-lab` | Labrador chocolate | Marfil `#faf7f2`, beige `#dcc4ae`, cacao `#825238`, marrón profundo `#472b1d` |
| `dog-black-lab` | Labrador negro | Blanco cálido `#f8f8f7`, gris humo `#c7cacd`, gris oscuro `#52575e`, negro carbón `#1d2023` |

## 3. Personalización Manual Opcional

En **Ajustes → Modo de personalización**, el usuario puede cambiar opcionalmente de `Automático` a `Manual` para ajustar tres controles seguros y prevalidados:

1. **Intensidad de manchas decorativas**: `Mínima` (`0.07`), `Equilibrada` (`0.16`), `Expresiva` (`0.24`).
2. **Tono de fondo**: del pelaje, `Marfil`, `Neutro claro` o `Arena cálida`.
3. **Tono de acción principal**: selección curada de tonos oscuros con contraste WCAG AA garantizado (`Carbón`, `Terracota`, `Miel oscuro`, `Cacao`, `Pizarra`).

No se ofrece selector libre de color arbitrario para evitar combinaciones ilegibles ni interferir jamás con los estados semánticos (`success`, `warning`, `error`, `info`, `running`, `unknown`).

## 4. Decisión Arquitectónica sobre Persistencia

- **Hallazgo del contrato API v1.0.0**: el recurso `User` (`/users/me`) únicamente define `userId`, `email`, `displayName` y `createdAt`. No existen endpoints ni campos para guardar preferencias de interfaz o pelaje en el servidor.
- **Decisión**: persistir únicamente las preferencias visuales no sensibles en `localStorage` bajo la clave `dispenser_ui_preferences_v1`, con validación estricta mediante Zod (`themePreferencesSchema`) y recuperación segura al valor por defecto (`cat-calico`) ante datos corruptos.
- **Seguridad**: esta persistencia nunca almacena tokens de sesión, contraseñas ni claves de dispositivo.
- **Evolución futura**: si una versión posterior del contrato agrega `/users/me/preferences`, `ThemeProvider` puede sincronizar el mismo objeto `ThemePreferences` sin modificar los componentes visuales.
