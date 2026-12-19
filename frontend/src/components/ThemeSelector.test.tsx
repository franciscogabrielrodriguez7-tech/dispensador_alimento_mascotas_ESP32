import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY } from '@/app/providers/ThemeProvider';
import { ThemeSelector } from '@/components/ThemeSelector';
import { renderWithTheme } from '@/test/testUtils';

describe('Theme system and local persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.coatTheme;
    delete document.documentElement.dataset.spotIntensity;
    delete document.documentElement.dataset.surfaceTone;
    delete document.documentElement.dataset.actionTone;
  });

  it('applies cat-calico by default and switches automatically across dog and cat coat themes', async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeSelector />);

    expect(document.documentElement.dataset.coatTheme).toBe('cat-calico');

    await user.click(screen.getByRole('button', { name: /Atigrado gris/i }));
    expect(document.documentElement.dataset.coatTheme).toBe('cat-gray-tabby');

    await user.click(screen.getByRole('button', { name: /Perro/i }));
    expect(document.documentElement.dataset.coatTheme).toBe('dog-golden');

    await user.click(screen.getByRole('button', { name: /Labrador chocolate/i }));
    expect(document.documentElement.dataset.coatTheme).toBe('dog-chocolate-lab');

    const stored = JSON.parse(
      window.localStorage.getItem(THEME_STORAGE_KEY) ?? '{}'
    );
    expect(stored.animal).toBe('dog');
    expect(stored.coatTheme).toBe('dog-chocolate-lab');
  });

  it('restores persisted preferences on mount and supports optional manual mode', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({
        animal: 'dog',
        coatTheme: 'dog-black-lab',
        mode: 'auto',
        manual: {
          spotIntensity: 'balanced',
          surfaceTone: 'default',
          actionTone: 'default',
        },
      })
    );

    renderWithTheme(<ThemeSelector />);
    expect(document.documentElement.dataset.coatTheme).toBe('dog-black-lab');

    await user.click(screen.getByRole('button', { name: 'Manual' }));
    await user.click(screen.getByRole('button', { name: 'Mínima' }));
    expect(document.documentElement.dataset.spotIntensity).toBe('minimal');

    await user.click(screen.getByRole('button', { name: 'Restablecer' }));
    expect(document.documentElement.dataset.coatTheme).toBe('cat-calico');
  });

  it('falls back safely when localStorage contains corrupted preferences', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, '{broken-json');
    renderWithTheme(<ThemeSelector />);
    expect(document.documentElement.dataset.coatTheme).toBe('cat-calico');
  });
});
