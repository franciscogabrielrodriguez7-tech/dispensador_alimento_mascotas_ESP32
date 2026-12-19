export type AnimalKind = 'cat' | 'dog';

export type CoatThemeId =
  | 'cat-calico'
  | 'cat-gray-tabby'
  | 'cat-gray-white'
  | 'cat-bicolor'
  | 'dog-golden'
  | 'dog-yellow-lab'
  | 'dog-chocolate-lab'
  | 'dog-black-lab';

export type ThemeMode = 'auto' | 'manual';
export type SpotIntensity = 'minimal' | 'balanced' | 'expressive';
export type SurfaceTone = 'default' | 'ivory' | 'neutral' | 'warm-sand';
export type ActionTone =
  | 'default'
  | 'charcoal'
  | 'terracotta'
  | 'honey-brown'
  | 'cocoa'
  | 'slate';

export interface ManualThemeOverrides {
  spotIntensity: SpotIntensity;
  surfaceTone: SurfaceTone;
  actionTone: ActionTone;
}

export interface ThemePreferences {
  animal: AnimalKind;
  coatTheme: CoatThemeId;
  mode: ThemeMode;
  manual: ManualThemeOverrides;
}

export interface CoatThemeDefinition {
  id: CoatThemeId;
  animal: AnimalKind;
  name: string;
  description: string;
  swatches: [string, string, string, string];
}

export const COAT_THEMES: readonly CoatThemeDefinition[] = [
  {
    id: 'cat-calico',
    animal: 'cat',
    name: 'Calicó',
    description: 'Blanco cálido, naranja suave y negro carbón.',
    swatches: ['#fcf9f4', '#e07b39', '#262220', '#e8cfa8'],
  },
  {
    id: 'cat-gray-tabby',
    animal: 'cat',
    name: 'Atigrado gris',
    description: 'Gris perla, plateado, gris medio y carbón.',
    swatches: ['#f5f6f8', '#cbd2d9', '#727c87', '#2c3238'],
  },
  {
    id: 'cat-gray-white',
    animal: 'cat',
    name: 'Gris y blanco',
    description: 'Blanco predominante, gris claro y negro suave.',
    swatches: ['#fafbfc', '#dce2e8', '#8b949e', '#23272c'],
  },
  {
    id: 'cat-bicolor',
    animal: 'cat',
    name: 'Bicolor blanco y negro',
    description: 'Blanco limpio, negro carbón y gris suave.',
    swatches: ['#fbfbfb', '#d9dde1', '#5b6168', '#1a1c1f'],
  },
  {
    id: 'dog-golden',
    animal: 'dog',
    name: 'Golden',
    description: 'Crema, dorado suave, miel y marrón oscuro.',
    swatches: ['#fcf9f1', '#ebd29b', '#c78a32', '#5b3a1d'],
  },
  {
    id: 'dog-yellow-lab',
    animal: 'dog',
    name: 'Labrador amarillo',
    description: 'Marfil, amarillo mantequilla, arena y marrón oscuro.',
    swatches: ['#fdfbf4', '#efe1b2', '#d2b26e', '#4f3920'],
  },
  {
    id: 'dog-chocolate-lab',
    animal: 'dog',
    name: 'Labrador chocolate',
    description: 'Marfil, beige, cacao y marrón profundo.',
    swatches: ['#faf7f2', '#dcc4ae', '#825238', '#472b1d'],
  },
  {
    id: 'dog-black-lab',
    animal: 'dog',
    name: 'Labrador negro',
    description: 'Blanco cálido, gris humo, gris oscuro y negro carbón.',
    swatches: ['#f8f8f7', '#c7cacd', '#52575e', '#1d2023'],
  },
] as const;

export const DEFAULT_THEME_PREFERENCES: ThemePreferences = {
  animal: 'cat',
  coatTheme: 'cat-calico',
  mode: 'auto',
  manual: {
    spotIntensity: 'balanced',
    surfaceTone: 'default',
    actionTone: 'default',
  },
};
