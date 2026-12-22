import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { saveTabSession } from '@/services/api/sessionCache';
import { renderApp } from '@/test/testUtils';

describe('Authentication, login form validation and navigation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('redirects unauthenticated users to /login with editorial illustration and validates inputs', async () => {
    const user = userEvent.setup();
    renderApp({ initialEntries: ['/'], authenticated: false });

    expect(
      await screen.findByRole('heading', { name: /Iniciar sesión/i })
    ).toBeInTheDocument();
    expect(
      screen.getByAltText(/perro salchicha de pelaje sable junto a un gato calicó/i)
    ).toBeInTheDocument();

    // Short password triggers accessible validation error
    const emailInput = screen.getByLabelText(/Correo electrónico/i);
    const passInput = screen.getByLabelText(/Contraseña/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'correo-invalido');
    await user.type(passInput, '123');
    await user.click(screen.getByRole('button', { name: /Entrar/i }));

    expect(await screen.findByText(/correo electrónico válido/i)).toBeInTheDocument();
    expect(
      screen.getByText(/La contraseña debe tener al menos 8 caracteres\./i)
    ).toBeInTheDocument();
  });

  it('shows safe error message on 401 login failure and keeps tokens out of localStorage on success', async () => {
    const user = userEvent.setup();
    renderApp({ initialEntries: ['/login'], authenticated: false });

    const passInput = await screen.findByLabelText(/Contraseña/i);
    await user.type(passInput, 'wrongpassword');
    await user.click(screen.getByRole('button', { name: /Entrar/i }));

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(/credenciales no son válidas/i);

    await user.clear(passInput);
    await user.type(passInput, 'clave-segura-2026');
    await user.click(screen.getByRole('button', { name: /Entrar/i }));

    expect(
      await screen.findByRole('heading', { name: /Dispensador Sala/i })
    ).toBeInTheDocument();

    // Verify no access token is stored in localStorage
    const allStorageValues = Object.values(window.localStorage).join(' ');
    expect(allStorageValues).not.toContain('mock-jwt-');
  });

  it('stays on the exact route after page reload when a valid tab session exists', async () => {
    saveTabSession('mock-jwt-persisted-tab', 900, 'mock');

    // Simulate full reload directly on /schedules with fresh in-memory API instance
    renderApp({ initialEntries: ['/schedules'], authenticated: false });

    expect(
      await screen.findByRole('heading', { name: /Horarios programados/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Iniciar sesión/i })
    ).not.toBeInTheDocument();
  });

  it('returns to the originally requested protected route after logging in', async () => {
    const user = userEvent.setup();
    renderApp({ initialEntries: ['/feeding'], authenticated: false });

    expect(
      await screen.findByRole('heading', { name: /Iniciar sesión/i })
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Contraseña/i), 'clave-segura-2026');
    await user.click(screen.getByRole('button', { name: /Entrar/i }));

    expect(
      await screen.findByRole('heading', { name: /Alimentación manual/i })
    ).toBeInTheDocument();
  });

  it('navigates cleanly across dashboard, schedules, history and settings', async () => {
    const user = userEvent.setup();
    renderApp({ initialEntries: ['/'], authenticated: true });

    expect(
      await screen.findByRole('heading', { name: /Dispensador Sala/i })
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole('link', { name: /Horarios/i })[0]!);
    expect(
      await screen.findByRole('heading', { name: /Horarios programados/i })
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole('link', { name: /Historial/i })[0]!);
    expect(
      await screen.findByRole('heading', { name: /Historial y registros/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Sensor/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Mediciones del sensor HC-SR04/i)
      ).toBeInTheDocument();
    });
  });
});
