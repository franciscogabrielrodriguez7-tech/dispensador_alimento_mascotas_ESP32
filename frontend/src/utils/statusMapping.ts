import type { SemanticTone } from '@/components/StatusBadge';
import type {
  ConnectionStatus,
  EventSeverity,
  EventType,
  FoodLevel,
  OperationalState,
  OrderStatus,
  RejectionReason,
  SensorError,
} from '@/types/api';

export interface StatusPresentation {
  label: string;
  tone: SemanticTone;
  description: string;
}

export function mapConnectionStatus(
  status: ConnectionStatus
): StatusPresentation {
  if (status === 'online') {
    return {
      label: 'En línea',
      tone: 'success',
      description: 'El dispensador reportó actividad recientemente.',
    };
  }
  return {
    label: 'Desconectado',
    tone: 'warning',
    description:
      'Sin comunicación reciente. Los horarios guardados continúan ejecutándose localmente mediante el reloj RTC.',
  };
}

export function mapOperationalState(
  state: OperationalState
): StatusPresentation {
  switch (state) {
    case 'IDLE':
      return {
        label: 'En reposo',
        tone: 'success',
        description: 'Listo para recibir órdenes.',
      };
    case 'MEASURING':
      return {
        label: 'Midiendo depósito',
        tone: 'running',
        description: 'Consultando el sensor ultrasónico antes de dispensar.',
      };
    case 'OPENING':
      return {
        label: 'Abriendo compuerta',
        tone: 'running',
        description: 'Comando enviado al servo (sin sensor de confirmación física).',
      };
    case 'HOLDING':
      return {
        label: 'Dispensando',
        tone: 'running',
        description: 'Manteniendo apertura durante el tiempo configurado.',
      };
    case 'CLOSING':
      return {
        label: 'Cerrando compuerta',
        tone: 'running',
        description: 'Comando de cierre enviado al servo.',
      };
    case 'FAILED':
      return {
        label: 'Con fallo',
        tone: 'error',
        description: 'El dispositivo reportó un error operativo.',
      };
    case 'UNKNOWN':
      return {
        label: 'Desconocido',
        tone: 'unknown',
        description: 'No hay confirmación reciente del estado operativo.',
      };
  }
}

export function mapFoodLevel(
  level: FoodLevel | null | undefined,
  valid: boolean
): StatusPresentation {
  if (!valid || !level || level === 'UNKNOWN') {
    return {
      label: 'Lectura no confirmada',
      tone: 'unknown',
      description:
        'El sensor no entregó una medición válida. No se puede confirmar disponibilidad de alimento.',
    };
  }
  switch (level) {
    case 'AVAILABLE':
      return {
        label: 'Disponible',
        tone: 'success',
        description: 'Hay alimento disponible en el depósito.',
      };
    case 'LOW':
      return {
        label: 'Nivel bajo',
        tone: 'warning',
        description: 'Queda poco alimento; conviene recargar pronto.',
      };
    case 'EMPTY':
      return {
        label: 'Depósito vacío',
        tone: 'error',
        description:
          'El nivel vacío bloquea nuevas alimentaciones hasta recargar.',
      };
  }
}

export function mapOrderStatus(status: OrderStatus): StatusPresentation {
  switch (status) {
    case 'pending':
      return {
        label: 'Pendiente',
        tone: 'info',
        description: 'Aceptada por el servidor; esperando que el dispensador la recoja.',
      };
    case 'accepted':
      return {
        label: 'Aceptada por el equipo',
        tone: 'running',
        description: 'El ESP32 confirmó la recepción de la orden.',
      };
    case 'executing':
      return {
        label: 'En ejecución',
        tone: 'running',
        description: 'Comando enviado al servo. Aguardando resultado del ciclo.',
      };
    case 'completed':
      return {
        label: 'Completada',
        tone: 'success',
        description: 'Ciclo finalizado según el reporte del dispositivo.',
      };
    case 'failed':
      return {
        label: 'Fallida',
        tone: 'error',
        description: 'El ciclo no pudo completarse correctamente.',
      };
    case 'interrupted':
      return {
        label: 'Interrumpida',
        tone: 'warning',
        description:
          'Hubo un reinicio o corte durante el ciclo. Por seguridad no se reintenta automáticamente.',
      };
    case 'expired':
      return {
        label: 'Expirada',
        tone: 'warning',
        description:
          'El tiempo límite venció antes de que el dispensador aceptara la orden.',
      };
    case 'cancelled':
      return {
        label: 'Cancelada',
        tone: 'unknown',
        description: 'Cancelada por el usuario antes de ser tomada por el equipo.',
      };
    case 'rejected':
      return {
        label: 'Rechazada',
        tone: 'error',
        description: 'El dispensador rechazó ejecutar la orden por seguridad.',
      };
  }
}

export function mapRejectionReason(
  reason: RejectionReason | null | undefined
): string | null {
  if (!reason) return null;
  switch (reason) {
    case 'FOOD_EMPTY':
      return 'Depósito vacío detectado antes de dispensar.';
    case 'SENSOR_INVALID':
      return 'Lectura inválida del sensor ultrasónico.';
    case 'CYCLE_ACTIVE':
      return 'Ya había un ciclo de alimentación activo.';
    case 'ORDER_EXPIRED':
      return 'La orden expiró antes de ejecutarse.';
    case 'SERVO_FAULT':
      return 'Fallo al comandar el servo.';
  }
}

export function mapSensorError(error: SensorError | null | undefined): string | null {
  if (!error) return null;
  switch (error) {
    case 'TIMEOUT':
      return 'Tiempo de espera agotado (sin respuesta ECHO).';
    case 'OUT_OF_RANGE':
      return 'Distancia fuera del rango válido configurado.';
    case 'INSUFFICIENT_SAMPLES':
      return 'Muestras válidas insuficientes para calcular la mediana.';
  }
}

export function mapEventSeverity(severity: EventSeverity): SemanticTone {
  switch (severity) {
    case 'INFO':
      return 'info';
    case 'WARN':
      return 'warning';
    case 'ERROR':
      return 'error';
  }
}

export function mapEventTypeLabel(eventType: EventType): string {
  switch (eventType) {
    case 'BOOT':
      return 'Inicio del equipo';
    case 'RESET':
      return 'Reinicio inesperado';
    case 'INTERRUPTED_OPERATION':
      return 'Operación interrumpida';
    case 'SENSOR_FAILED':
      return 'Fallo de sensor HC-SR04';
    case 'RTC_HALTED':
      return 'Reloj RTC detenido';
    case 'STORAGE_FAILED':
      return 'Fallo de memoria NVS';
    case 'CONFIG_FALLBACK':
      return 'Configuración de respaldo aplicada';
    case 'DISPENSE_BLOCKED':
      return 'Dispensación bloqueada';
  }
}
