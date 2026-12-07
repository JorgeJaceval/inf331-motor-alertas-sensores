export type EstadoSensor = "NORMAL" | "ALERTA";

export type TipoEvento = "ALERTA_ABIERTA" | "ALERTA_CERRADA";

export type MotivoRechazo =
  | "SENSOR_NO_REGISTRADO"
  | "INSTANTE_INVALIDO"
  | "TEMPERATURA_INVALIDA"
  | "ORDEN_TEMPORAL_INVALIDO";

export interface EventoAlerta {
  readonly sensorId: string;
  readonly tipo: TipoEvento;
  readonly instante: number;
}

export interface ResultadoLectura {
  readonly aceptada: boolean;
  readonly motivoRechazo: MotivoRechazo | null;
  readonly eventos: EventoAlerta[];
}

export interface EstadoSensorSnapshot {
  readonly sensorId: string;
  readonly estado: EstadoSensor;
  readonly ultimoInstanteAceptado: number | null;
  readonly eventos: EventoAlerta[];
}
