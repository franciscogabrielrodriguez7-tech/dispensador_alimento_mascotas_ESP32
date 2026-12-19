import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MockDispenserApi } from '@/services/api/mockDispenserApi';
import { renderApp } from '@/test/testUtils';

describe('Schedules CRUD and form validation', () => {
  it('validates empty label and creates a new schedule', async () => {
    const user = userEvent.setup();
    const api = new MockDispenserApi({ latencyMs: 0, autoAdvanceOrders: false });

    renderApp({ initialEntries: ['/schedules'], authenticated: true, api });

    await user.click(
      await screen.findByRole('button', { name: /Nuevo horario/i })
    );

    // Submit empty label -> shows validation error
    await user.click(screen.getByRole('button', { name: /Crear horario/i }));
    expect(
      await screen.findByText(/Ingresa un nombre para el horario/i)
    ).toBeInTheDocument();

    // Fill valid schedule and submit
    await user.type(
      screen.getByLabelText(/Nombre del horario/i),
      'Merienda tarde'
    );
    await user.click(screen.getByRole('button', { name: /Crear horario/i }));

    await waitFor(() => {
      expect(screen.getByText('Merienda tarde')).toBeInTheDocument();
    });
  });

  it('handles API errors safely without exposing internal stack traces', async () => {
    const api = new MockDispenserApi({ latencyMs: 0, autoAdvanceOrders: false });
    api.listSchedules = async () => {
      throw new Error('Internal SQL error stack trace');
    };

    renderApp({ initialEntries: ['/schedules'], authenticated: true, api });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Ocurrió un problema inesperado/i);
    expect(alert).not.toHaveTextContent(/SQL/);
  });
});
