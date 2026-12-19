export interface SkeletonProps {
  width?: string;
  height?: string;
}

export function Skeleton({ width = '100%', height = '1.25rem' }: SkeletonProps) {
  return (
    <div
      className="skeleton"
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}

export function CardSkeleton() {
  return (
    <div className="card stack-sm" aria-busy="true" aria-label="Cargando contenido">
      <Skeleton width="42%" height="1.4rem" />
      <Skeleton width="75%" height="1rem" />
      <Skeleton width="100%" height="2.75rem" />
    </div>
  );
}
