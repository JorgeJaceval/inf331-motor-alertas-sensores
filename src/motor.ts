import type {
  EstadoSensor,
  EstadoSensorSnapshot,
  EventoAlerta,
  MotivoRechazo,
  ResultadoLectura
} from "./tipos.ts";

interface EstadoInternoSensor {
  estado: EstadoSensor;
  rachaActivacion: number;
  rachaRecuperacion: number;
  ultimoInstanteAceptado: number | null;
  eventos: EventoAlerta[];
}

function rechazo(motivoRechazo: MotivoRechazo): ResultadoLectura {
  return {
    aceptada: false,
    motivoRechazo,
    eventos: []
  };
}

export class MotorAlertas {
  private readonly sensores = new Map<string, EstadoInternoSensor>();

  constructor(sensores: Iterable<string>) {
    for (const sensorId of sensores) {
      if (!this.sensores.has(sensorId)) {
        this.sensores.set(sensorId, {
          estado: "NORMAL",
          rachaActivacion: 0,
          rachaRecuperacion: 0,
          ultimoInstanteAceptado: null,
          eventos: []
        });
      }
    }
  }

  procesarLectura(sensorId: string, instante: unknown, temperatura: unknown): ResultadoLectura {
    const registro = this.sensores.get(sensorId);
    if (registro === undefined) {
      return rechazo("SENSOR_NO_REGISTRADO");
    }

    if (typeof instante !== "number" || !Number.isInteger(instante) || instante < 0) {
      return rechazo("INSTANTE_INVALIDO");
    }

    if (
      typeof temperatura !== "number" ||
      !Number.isFinite(temperatura) ||
      temperatura < -40 ||
      temperatura > 150
    ) {
      return rechazo("TEMPERATURA_INVALIDA");
    }

    if (registro.ultimoInstanteAceptado !== null && instante <= registro.ultimoInstanteAceptado) {
      return rechazo("ORDEN_TEMPORAL_INVALIDO");
    }

    registro.ultimoInstanteAceptado = instante;

    if (registro.estado === "NORMAL") {
      if (temperatura >= 80) {
        registro.rachaActivacion += 1;
        if (registro.rachaActivacion >= 3) {
          registro.estado = "ALERTA";
          registro.rachaActivacion = 0;
          registro.rachaRecuperacion = 0;
          const evento: EventoAlerta = { sensorId, tipo: "ALERTA_ABIERTA", instante };
          registro.eventos.push(evento);
          return { aceptada: true, motivoRechazo: null, eventos: [{ ...evento }] };
        }
      } else {
        registro.rachaActivacion = 0;
      }
    } else {
      if (temperatura <= 75) {
        registro.rachaRecuperacion += 1;
        if (registro.rachaRecuperacion >= 2) {
          registro.estado = "NORMAL";
          registro.rachaActivacion = 0;
          registro.rachaRecuperacion = 0;
          const evento: EventoAlerta = { sensorId, tipo: "ALERTA_CERRADA", instante };
          registro.eventos.push(evento);
          return { aceptada: true, motivoRechazo: null, eventos: [{ ...evento }] };
        }
      } else {
        registro.rachaRecuperacion = 0;
      }
    }

    return { aceptada: true, motivoRechazo: null, eventos: [] };
  }

  consultarEstado(sensorId: string): EstadoSensorSnapshot {
    const registro = this.sensores.get(sensorId);
    if (registro === undefined) {
      throw new Error(`Sensor no registrado: ${sensorId}`);
    }
    return {
      sensorId,
      estado: registro.estado,
      ultimoInstanteAceptado: registro.ultimoInstanteAceptado,
      eventos: registro.eventos.map((e) => ({ ...e }))
    };
  }
}
