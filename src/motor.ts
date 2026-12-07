import { evaluarTransicion } from "./transiciones.ts";
import type {
  EstadoSensor,
  EstadoSensorSnapshot,
  EventoAlerta,
  ResultadoLectura
} from "./tipos.ts";
import { validarLectura } from "./validacion.ts";

interface EstadoInternoSensor {
  estado: EstadoSensor;
  racha: number;
  ultimoInstanteAceptado: number | null;
  eventos: EventoAlerta[];
}

export class MotorAlertas {
  private readonly sensores = new Map<string, EstadoInternoSensor>();

  constructor(sensores: Iterable<string>) {
    for (const sensorId of sensores) {
      if (!this.sensores.has(sensorId)) {
        this.sensores.set(sensorId, {
          estado: "NORMAL",
          racha: 0,
          ultimoInstanteAceptado: null,
          eventos: []
        });
      }
    }
  }

  procesarLectura(sensorId: string, instante: unknown, temperatura: unknown): ResultadoLectura {
    const registro = this.sensores.get(sensorId);
    if (registro === undefined) {
      return { aceptada: false, motivoRechazo: "SENSOR_NO_REGISTRADO", eventos: [] };
    }

    const motivo = validarLectura(registro.ultimoInstanteAceptado, instante, temperatura);
    if (motivo !== null) {
      return { aceptada: false, motivoRechazo: motivo, eventos: [] };
    }

    const instanteValido = instante as number;
    const temperaturaValida = temperatura as number;
    registro.ultimoInstanteAceptado = instanteValido;

    const transicion = evaluarTransicion(
      sensorId,
      registro.estado,
      registro.racha,
      instanteValido,
      temperaturaValida
    );
    registro.estado = transicion.estado;
    registro.racha = transicion.racha;

    if (transicion.evento === null) {
      return { aceptada: true, motivoRechazo: null, eventos: [] };
    }
    registro.eventos.push(transicion.evento);
    return { aceptada: true, motivoRechazo: null, eventos: [{ ...transicion.evento }] };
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
