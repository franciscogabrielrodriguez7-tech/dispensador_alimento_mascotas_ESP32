import { Cat, Dog, RotateCcw, Sliders } from 'lucide-react';
import { useTheme } from '@/app/providers/ThemeProvider';
import {
  COAT_THEMES,
  type ActionTone,
  type SpotIntensity,
  type SurfaceTone,
} from '@/types/theme';
import { Button } from './Button';

const ACTION_TONES: { id: ActionTone; label: string; color: string }[] = [
  { id: 'default', label: 'Automático', color: 'var(--color-primary)' },
  { id: 'charcoal', label: 'Carbón', color: '#222325' },
  { id: 'terracotta', label: 'Terracota', color: '#9e471c' },
  { id: 'honey-brown', label: 'Miel oscuro', color: '#5e3d1c' },
  { id: 'cocoa', label: 'Cacao', color: '#472b1d' },
  { id: 'slate', label: 'Pizarra', color: '#34404d' },
];

const SURFACE_TONES: { id: SurfaceTone; label: string }[] = [
  { id: 'default', label: 'Del pelaje' },
  { id: 'ivory', label: 'Marfil' },
  { id: 'neutral', label: 'Neutro claro' },
  { id: 'warm-sand', label: 'Arena cálida' },
];

const SPOT_INTENSITIES: { id: SpotIntensity; label: string }[] = [
  { id: 'minimal', label: 'Mínima' },
  { id: 'balanced', label: 'Equilibrada' },
  { id: 'expressive', label: 'Expresiva' },
];

export function ThemeSelector() {
  const {
    preferences,
    setAnimal,
    setCoatTheme,
    setThemeMode,
    updateManualOverrides,
    resetPreferences,
  } = useTheme();

  const animalCoats = COAT_THEMES.filter(
    (theme) => theme.animal === preferences.animal
  );

  return (
    <div className="stack">
      {/* Animal Selection */}
      <div className="stack-sm">
        <span className="field-label" id="animal-selector-label">
          Tipo de mascota
        </span>
        <div
          className="segmented"
          role="group"
          aria-labelledby="animal-selector-label"
        >
          <button
            type="button"
            className="segmented-btn"
            aria-pressed={preferences.animal === 'cat'}
            onClick={() => setAnimal('cat')}
          >
            <span className="row" style={{ gap: '0.4rem' }}>
              <Cat size={16} aria-hidden="true" />
              Gato
            </span>
          </button>
          <button
            type="button"
            className="segmented-btn"
            aria-pressed={preferences.animal === 'dog'}
            onClick={() => setAnimal('dog')}
          >
            <span className="row" style={{ gap: '0.4rem' }}>
              <Dog size={16} aria-hidden="true" />
              Perro
            </span>
          </button>
        </div>
      </div>

      {/* Coat Appearance Grid */}
      <div className="stack-sm">
        <span className="field-label" id="coat-selector-label">
          Pelaje ({preferences.animal === 'cat' ? 'Gatos' : 'Perros'})
        </span>
        <div
          className="theme-grid"
          role="group"
          aria-labelledby="coat-selector-label"
        >
          {animalCoats.map((coat) => {
            const active = preferences.coatTheme === coat.id;
            return (
              <button
                key={coat.id}
                type="button"
                className="theme-option"
                aria-pressed={active}
                onClick={() => setCoatTheme(coat.id)}
              >
                <div className="theme-swatches" aria-hidden="true">
                  {coat.swatches.map((hex, i) => (
                    <span
                      key={`${coat.id}-sw-${i}`}
                      className="theme-swatch-dot"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <strong style={{ fontSize: 'var(--text-sm)' }}>
                  {coat.name}
                </strong>
                <span
                  style={{
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  {coat.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Auto vs Optional Manual Customization */}
      <div className="card card--subtle stack-sm">
        <div className="row-between">
          <div className="row" style={{ gap: '0.5rem' }}>
            <Sliders size={18} aria-hidden="true" />
            <div>
              <strong style={{ fontSize: 'var(--text-sm)', display: 'block' }}>
                Modo de personalización
              </strong>
              <span className="field-hint">
                El modo automático aplica la paleta del pelaje. El ajuste manual
                es opcional y nunca altera los colores de alerta o error.
              </span>
            </div>
          </div>

          <div className="segmented" role="group" aria-label="Modo de tema">
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={preferences.mode === 'auto'}
              onClick={() => setThemeMode('auto')}
            >
              Automático
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={preferences.mode === 'manual'}
              onClick={() => setThemeMode('manual')}
            >
              Manual
            </button>
          </div>
        </div>

        {preferences.mode === 'manual' && (
          <div className="stack" style={{ marginTop: 'var(--space-2)' }}>
            <div className="stack-sm">
              <span className="field-label">Intensidad de manchas decorativas</span>
              <div className="segmented" role="group" aria-label="Intensidad decorativa">
                {SPOT_INTENSITIES.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="segmented-btn"
                    aria-pressed={preferences.manual.spotIntensity === opt.id}
                    onClick={() =>
                      updateManualOverrides({ spotIntensity: opt.id })
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="stack-sm">
              <span className="field-label">Tono de fondo</span>
              <div className="segmented" role="group" aria-label="Tono de fondo">
                {SURFACE_TONES.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="segmented-btn"
                    aria-pressed={preferences.manual.surfaceTone === opt.id}
                    onClick={() =>
                      updateManualOverrides({ surfaceTone: opt.id })
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="stack-sm">
              <span className="field-label">Tono de acción principal</span>
              <div className="row" role="group" aria-label="Tono de acción principal">
                {ACTION_TONES.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="btn btn--secondary btn--sm"
                    aria-pressed={preferences.manual.actionTone === opt.id}
                    style={{
                      borderColor:
                        preferences.manual.actionTone === opt.id
                          ? 'var(--color-primary)'
                          : undefined,
                      borderWidth:
                        preferences.manual.actionTone === opt.id ? 2 : 1,
                    }}
                    onClick={() =>
                      updateManualOverrides({ actionTone: opt.id })
                    }
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        background: opt.color,
                        display: 'inline-block',
                      }}
                    />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="row-between" style={{ marginTop: 'var(--space-1)' }}>
          <span className="field-hint">
            Las preferencias visuales se guardan localmente en este navegador (el
            contrato API v1.0.0 no define almacenamiento de temas en servidor).
          </span>
          <Button variant="ghost" size="sm" onClick={resetPreferences}>
            <RotateCcw size={14} aria-hidden="true" />
            Restablecer
          </Button>
        </div>
      </div>
    </div>
  );
}
