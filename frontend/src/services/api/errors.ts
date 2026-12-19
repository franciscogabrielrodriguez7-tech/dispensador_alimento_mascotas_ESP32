import { apiErrorBodySchema } from '@/schemas/apiSchemas';

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'ORDER_EXPIRED'
  | 'UNPROCESSABLE'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: Record<string, unknown> | null;

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> | null = null
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const SAFE_ERROR_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: 'Tu sesión expiró o las credenciales no son válidas.',
  FORBIDDEN: 'No tienes permiso para acceder a este dispositivo.',
  NOT_FOUND: 'No se encontró el recurso solicitado.',
  CONFLICT: 'La operación ya cambió de estado y no puede modificarse.',
  ORDER_EXPIRED: 'La orden expiró antes de ser tomada por el dispensador.',
  VALIDATION_ERROR: 'Revisa los datos ingresados; hay valores fuera de rango.',
  UNPROCESSABLE: 'El servidor rechazó la solicitud por una regla de negocio.',
  RATE_LIMITED: 'Se enviaron demasiadas solicitudes. Espera unos segundos.',
  INTERNAL_ERROR: 'Ocurrió un error temporal en el servicio. Intenta más tarde.',
  NETWORK_ERROR: 'No se pudo conectar con el servidor. Verifica tu conexión.',
  INVALID_RESPONSE: 'La respuesta del servidor no coincide con el contrato esperado.',
};

export function toSafeUserMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return (
      SAFE_ERROR_MESSAGES[error.code] ??
      'No fue posible completar la operación. Intenta nuevamente.'
    );
  }
  return 'Ocurrió un problema inesperado. Intenta nuevamente.';
}

export async function parseApiErrorResponse(response: Response): Promise<ApiError> {
  const status = response.status;
  let code: string = statusToDefaultCode(status);
  let message = SAFE_ERROR_MESSAGES[code] ?? 'Error en la solicitud.';
  let details: Record<string, unknown> | null = null;

  try {
    const raw: unknown = await response.json();
    const parsed = apiErrorBodySchema.safeParse(raw);
    if (parsed.success) {
      code = parsed.data.error.code;
      message = SAFE_ERROR_MESSAGES[code] ?? parsed.data.error.message;
      details = parsed.data.error.details ?? null;
    }
  } catch {
    // Non-JSON error body: fall back safely without exposing internals
  }

  return new ApiError(status, code, message, details);
}

function statusToDefaultCode(status: number): ApiErrorCode {
  switch (status) {
    case 400:
      return 'VALIDATION_ERROR';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 410:
      return 'ORDER_EXPIRED';
    case 422:
      return 'UNPROCESSABLE';
    case 429:
      return 'RATE_LIMITED';
    default:
      return 'INTERNAL_ERROR';
  }
}
