export interface SpinnerProps {
  label?: string;
}

export function Spinner({ label = 'Cargando' }: SpinnerProps) {
  return (
    <span role="status" aria-label={label} className="spinner" />
  );
}
