import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MockDispenserApi } from '@/services/api/mockDispenserApi';
import { renderApp } from '@/test/testUtils';

const PRIMARY_DEVICE_ID = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';

describe('Manual feeding safety, lifecycle, offline state and duplicate prevention', () => {
  it('requires confirmation, displays pending state (not completed) and allows cancelling pending order', async () => {
    const user = userEvent.setup();
    const api = new MockDispenserApi({ latencyMs: 0, autoAdvanceOrders: false });
    const createOrderSpy = vi.spyOn(api, 'createOrder');

    renderApp({
      initialEntries: ['/feeding'],
      authenticated: true,
      api,
    });

    const requestBtn = await screen.findByRole('button', {
      name: /Solicitar alimentación/i,
    });
    await user.click(requestBtn);

    // Confirmation dialog opens before any API call is made
    expect(createOrderSpy).not.toHaveBeenCalled();
    expect(
      screen.getByRole('dialog')
    ).toHaveTextContent(/Confirmar alimentación manual/i);

    await user.click(screen.getByRole('button', { name: /Enviar orden/i }));

    await waitFor(() => {
      expect(createOrderSpy).toHaveBeenCalledTimes(1);
    });

    // Order is pending, NOT shown as completed
    expect(
      await screen.findByText(/Aceptada por el servidor; esperando que el dispensador la recoja/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Ciclo reportado como completado/i)
    ).not.toBeInTheDocument();

    // Primary button is disabled while an active non-terminal order exists (prevents duplicates)
    expect(
      screen.getByRole('button', { name: /Orden en curso/i })
    ).toBeDisabled();

    // User can cancel pending order
    await user.click(
      screen.getByRole('button', { name: /Cancelar orden pendiente/i })
    );
    expect(
      await screen.findByText(/Cancelada por el usuario antes de ser tomada/i)
    ).toBeInTheDocument();
  });

  it('blocks manual feeding when food level is EMPTY', async () => {
    const api = new MockDispenserApi({ latencyMs: 0, autoAdvanceOrders: false });
    api.mockControls.updateSimulationState(PRIMARY_DEVICE_ID, {
      foodLevel: 'EMPTY',
      sensorValid: true,
    });

    renderApp({ initialEntries: ['/feeding'], authenticated: true, api });

    expect(
      await screen.findByText(/Alimentación bloqueada: depósito vacío/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Solicitar alimentación/i })
    ).toBeDisabled();
  });

  it('warns (but does not block) when sensor reading is invalid', async () => {
    const api = new MockDispenserApi({ latencyMs: 0, autoAdvanceOrders: false });
    api.mockControls.updateSimulationState(PRIMARY_DEVICE_ID, {
      foodLevel: 'UNKNOWN',
      sensorValid: false,
    });

    renderApp({ initialEntries: ['/feeding'], authenticated: true, api });

    expect(
      await screen.findByText(/Nivel de alimento no confirmado por el servidor/i)
    ).toBeInTheDocument();
    // The order button stays enabled: the ESP32 measures at cycle start and
    // rejects server-side if the tank is empty (firmware safety rule).
    expect(
      screen.getByRole('button', { name: /Solicitar alimentación/i })
    ).toBeEnabled();
  });

  it('displays disconnection banner and RTC autonomy notice when device is offline', async () => {
    const api = new MockDispenserApi({ latencyMs: 0, autoAdvanceOrders: false });
    api.mockControls.updateSimulationState(PRIMARY_DEVICE_ID, {
      deviceOffline: true,
    });

    renderApp({ initialEntries: ['/'], authenticated: true, api });

    expect(
      await screen.findByText(/Dispensador desconectado/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/reloj RTC del dispositivo/i)
    ).toBeInTheDocument();
  });

  it('deduplicates manual orders sharing the same Idempotency-Key', async () => {
    const api = new MockDispenserApi({ latencyMs: 0, autoAdvanceOrders: false });
    api.setAccessToken('test-token');

    const key = '12345678-1234-4123-8123-123456789abc';
    const first = await api.createOrder(
      PRIMARY_DEVICE_ID,
      { openDuration: 2.5 },
      key
    );
    const second = await api.createOrder(
      PRIMARY_DEVICE_ID,
      { openDuration: 2.5 },
      key
    );

    expect(second.orderId).toBe(first.orderId);
  });
});
