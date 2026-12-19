import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AlertBanner } from '@/components/AlertBanner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatusBadge } from '@/components/StatusBadge';
import { renderWithTheme } from '@/test/testUtils';

describe('Design system components', () => {
  it('renders semantic status badges with invariant tone classes', () => {
    renderWithTheme(
      <>
        <StatusBadge tone="success">En línea</StatusBadge>
        <StatusBadge tone="error">Depósito vacío</StatusBadge>
        <StatusBadge tone="running">En ejecución</StatusBadge>
        <StatusBadge tone="unknown">Desconocido</StatusBadge>
      </>
    );

    expect(screen.getByText('En línea').parentElement).toHaveClass(
      'status-badge--success'
    );
    expect(screen.getByText('Depósito vacío').parentElement).toHaveClass(
      'status-badge--error'
    );
    expect(screen.getByText('En ejecución').parentElement).toHaveClass(
      'status-badge--running'
    );
    expect(screen.getByText('Desconocido').parentElement).toHaveClass(
      'status-badge--unknown'
    );
  });

  it('announces error alerts with role="alert"', () => {
    renderWithTheme(
      <AlertBanner tone="error" title="Error de conexión">
        No fue posible contactar al servidor.
      </AlertBanner>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Error de conexión');
  });

  it('handles confirmation dialog actions and Escape key', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    renderWithTheme(
      <ConfirmDialog
        open
        title="Confirmar acción"
        description="Esta operación abrirá la compuerta."
        confirmLabel="Confirmar"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
