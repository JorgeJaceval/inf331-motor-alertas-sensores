import type { MotivoRechazo } from "./tipos.ts";

const TEMP_MIN = -40;
const TEMP_MAX = 150;

export function esInstanteValido(instante: unknown): instante is number {
  return typeof instante === "number" && Number.isInteger(instante) && instante >= 0;
}

export function esTemperaturaValida(temperatura: unknown): temperatura is number {
  return (
    typeof temperatura === "number" &&
    Number.isFinite(temperatura) &&
    temperatura >= TEMP_MIN &&
    temperatura <= TEMP_MAX
  );
}

export function validarLectura(
  ultimoInstanteAceptado: number | null,
  instante: unknown,
  temperatura: unknown
): MotivoRechazo | null {
  if (!esInstanteValido(instante)) {
    return "INSTANTE_INVALIDO";
  }
  if (!esTemperaturaValida(temperatura)) {
    return "TEMPERATURA_INVALIDA";
  }
  if (ultimoInstanteAceptado !== null && instante <= ultimoInstanteAceptado) {
    return "ORDEN_TEMPORAL_INVALIDO";
  }
  return null;
}
