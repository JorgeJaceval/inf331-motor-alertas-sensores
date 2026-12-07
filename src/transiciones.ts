import type { EstadoSensor, EventoAlerta, TipoEvento } from "./tipos.ts";

interface ReglaTransicion {
  readonly destino: EstadoSensor;
  readonly tipoEvento: TipoEvento;
  readonly lecturasRequeridas: number;
}

export interface ResultadoTransicion {
  readonly estado: EstadoSensor;
  readonly racha: number;
  readonly evento: EventoAlerta | null;
}

const REGLAS: Record<EstadoSensor, ReglaTransicion> = {
  NORMAL: {
    destino: "ALERTA",
    tipoEvento: "ALERTA_ABIERTA",
    lecturasRequeridas: 3
  },
  ALERTA: {
    destino: "NORMAL",
    tipoEvento: "ALERTA_CERRADA",
    lecturasRequeridas: 2
  }
};

export function cumpleUmbral(estado: EstadoSensor, temperatura: number): boolean {
  if (estado === "NORMAL") {
    return temperatura >= 80;
  }
  return temperatura <= 75;
}

export function evaluarTransicion(
  sensorId: string,
  estadoActual: EstadoSensor,
  rachaActual: number,
  instante: number,
  temperatura: number
): ResultadoTransicion {
  if (!cumpleUmbral(estadoActual, temperatura)) {
    return { estado: estadoActual, racha: 0, evento: null };
  }

  const regla = REGLAS[estadoActual];
  const siguienteRacha = rachaActual + 1;
  if (siguienteRacha < regla.lecturasRequeridas) {
    return { estado: estadoActual, racha: siguienteRacha, evento: null };
  }

  return {
    estado: regla.destino,
    racha: 0,
    evento: {
      sensorId,
      tipo: regla.tipoEvento,
      instante
    }
  };
}
